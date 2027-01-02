import { Browser, Cache, Errors, EventListenerPriorities, Events, UI } from '@aerogel/core';
import { LocalFirst } from '@aerogel/plugin-local-first';
import { Solid } from '@aerogel/plugin-solid';
import { getTrackedModels, loadTrackedModels } from '@aerogel/reactivity';
import {
    DAY_MILLISECONDS,
    MONTH_MILLISECONDS,
    WEEK_MILLISECONDS,
    facade,
    isInstanceOf,
    isTruthy,
    required,
    toError,
} from '@noeldemartin/utils';
import type { Nullable } from '@noeldemartin/utils';
import { isLocalUrl } from 'soukai-bis';
import type { ModelWithUrl } from 'soukai-bis';

import EpisodesSyncToast from '@/components/EpisodesSyncToast.vue';
import SynchronizeEpisodes from '@/jobs/SynchronizeEpisodes';
import type { SynchronizeShowResult } from '@/jobs/SynchronizeEpisodes';
import TMDBUnavailableError from '@/lib/errors/TMDBUnavailableError';
import {
    getShowEndDate,
    getShowState,
    hasWatchedAllEpisodes,
    restoreRelationsUnloadedWhileFetching,
    saveShowSeasons,
    updateStatusAfterChanges,
} from '@/lib/show-episodes';
import { ignoresSeasons } from '@/lib/shows';
import Show from '@/models/Show';
import type { WatchProgress } from '@/models/Show';
import ShowSyncAction from '@/models/ShowSyncAction';

import Service from './EpisodesSync.state';
import TMDB from './TMDB';
import type { TMDBSeasonEpisodes, TMDBShowUpdates } from './TMDB';

const AIRING_WINDOW = 14 * DAY_MILLISECONDS;
const MIN_SYNC_INTERVAL = DAY_MILLISECONDS;
const DEFAULT_SYNC_INTERVAL = WEEK_MILLISECONDS;
const MAX_SYNC_INTERVAL = MONTH_MILLISECONDS;
const MAX_PENDING_EPISODES = 5;

export class EpisodesSyncService extends Service {
    private job: SynchronizeEpisodes | null = null;

    public async sync(options: { force?: boolean } = {}): Promise<void> {
        if (this.running) {
            return;
        }

        const { force = false } = options;

        if (force) {
            this.startProgress();
        }

        try {
            await this.job?.cancel();

            const shows = await this.getOutdatedShows();
            const interrupted = this.progress?.status === 'paused' || (force && !this.running);

            if (this.job || interrupted || (shows.length === 0 && !force)) {
                return;
            }

            await this.runJob(shows);
        } catch (error) {
            this.dismiss();

            throw error;
        }
    }

    public async pause(): Promise<void> {
        if (this.progress?.status === 'running') {
            this.progress = { ...this.progress, status: 'paused' };
        }

        await this.job?.cancel();
    }

    public async resume(): Promise<void> {
        if (this.progress?.status !== 'paused') {
            return;
        }

        await this.sync({ force: true });
    }

    public async stop(): Promise<void> {
        await this.job?.cancel();

        this.dismiss();
    }

    public dismiss(): void {
        void this.job?.cancel();

        this.progress = null;
    }

    public async markAsSynced(show: Show, syncAction?: Nullable<ShowSyncAction>): Promise<void> {
        const syncedAt = new Date();

        await this.cacheSyncDate(show, syncedAt);

        if (!this.canSync(show)) {
            return;
        }

        try {
            await ShowSyncAction.updateForShow(show, syncedAt, syncAction);
        } catch (error) {
            Errors.reportDevelopmentError(toError(error), `Could not save '${show.name}' sync date`);
        }
    }

    public async completeShowIfFinished(show: Show): Promise<void> {
        await show.loadRelationIfUnloaded('watching');

        if (show.watchingStatus !== 'watching') {
            return;
        }

        await show.loadAllRelationsIfUnloaded();

        if (!hasWatchedAllEpisodes(show)) {
            return;
        }

        if (show.endDate) {
            await show.updateWatchingStatus('completed');

            return;
        }

        if (!Browser.online || this.job || !this.hasEpisodesToSync(show) || !(await this.isOutdated(show))) {
            return;
        }

        await this.syncShow(show);
    }

    protected override async boot(): Promise<void> {
        await super.boot();

        Events.once('application-mounted', () => void this.syncOnStartup());
        Events.on('purge-storage', { priority: EventListenerPriorities.High }, () => this.stop());
    }

    private async syncOnStartup(): Promise<void> {
        await Solid.sessionRestored;

        if (!this.runOnStartup || !Browser.online) {
            return;
        }

        try {
            await this.sync();
        } catch (error) {
            Errors.reportDevelopmentError(toError(error), 'Could not synchronize episodes on startup');
        }
    }

    private async getSyncableShows(): Promise<ModelWithUrl<Show>[]> {
        await loadTrackedModels(Show);

        return getTrackedModels(Show).filter((show) => this.hasEpisodesToSync(show));
    }

    private async getOutdatedShows(): Promise<ModelWithUrl<Show>[]> {
        const shows = await this.getSyncableShows();
        const outdatedShows = await Promise.all(
            shows.map(async (show) => {
                const isOutdated = (await this.isOutdated(show)) && !(await this.hasTooManyPendingEpisodes(show));

                return isOutdated ? show : null;
            }),
        );

        return outdatedShows.filter(isTruthy);
    }

    private async hasTooManyPendingEpisodes(show: Show): Promise<boolean> {
        if (show.watchingStatus !== 'watching') {
            return false;
        }

        const progress = await show.watchProgress.updateValue();

        return !!progress && progress.releasedPendingCount > MAX_PENDING_EPISODES;
    }

    private hasEpisodesToSync(show: Show): boolean {
        return !!show.tmdbId && !ignoresSeasons(show.watchingStatus);
    }

    private async isOutdated(show: Show): Promise<boolean> {
        if (!show.tmdbId) {
            return false;
        }

        if (await Cache.get(this.getFailureCacheKey(show.tmdbId), { maxAge: DAY_MILLISECONDS })) {
            return false;
        }

        const syncedAt = await Cache.get<Date>(this.getCacheKey(show.tmdbId));

        return !syncedAt || this.isDue(show, syncedAt);
    }

    private async isDue(show: Show, syncedAt: Date): Promise<boolean> {
        const elapsed = Date.now() - syncedAt.getTime();

        if (elapsed < MIN_SYNC_INTERVAL) {
            return false;
        }

        const progress = show.watchingStatus === 'watching' ? await show.watchProgress.updateValue() : null;

        return elapsed >= this.getSyncInterval(show, progress);
    }

    private getSyncInterval(show: Show, progress?: Nullable<WatchProgress>): number {
        if (show.endDate) {
            return MAX_SYNC_INTERVAL;
        }

        const isAiring =
            this.isWithinAiringWindow(progress?.lastReleasedAt) ||
            progress?.unreleasedEpisodes.some(({ publishedAt }) => this.isWithinAiringWindow(publishedAt));

        return isAiring && show.watchingStatus === 'watching' ? MIN_SYNC_INTERVAL : DEFAULT_SYNC_INTERVAL;
    }

    private isWithinAiringWindow(date?: Nullable<Date>): boolean {
        return !!date && Math.abs(date.getTime() - Date.now()) <= AIRING_WINDOW;
    }

    private canSync(show: Show): boolean {
        return Solid.isLoggedIn() && !!show.url && !isLocalUrl(show.url);
    }

    private async findShowSyncAction(show: Show): Promise<ShowSyncAction | null> {
        if (!this.canSync(show)) {
            return null;
        }

        try {
            return await ShowSyncAction.findForShow(show);
        } catch (error) {
            Errors.reportDevelopmentError(toError(error), `Could not read '${show.name}' sync date`);

            return null;
        }
    }

    private async syncShow(show: Show): Promise<SynchronizeShowResult> {
        try {
            const syncAction = await this.findShowSyncAction(show);

            if (syncAction && !(await this.isDue(show, syncAction.syncedAt))) {
                await this.cacheSyncDate(show, syncAction.syncedAt);

                return 'unchanged';
            }

            const result = await this.pullShowUpdates(show);

            if (result === 'discarded') {
                return 'unchanged';
            }

            await this.markAsSynced(show, syncAction);

            return result;
        } catch (error) {
            if (isInstanceOf(error, TMDBUnavailableError)) {
                return 'unavailable';
            }

            Errors.reportDevelopmentError(toError(error), `Could not synchronize episodes for '${show.name}'`);

            await this.cacheFailure(show);

            return 'failed';
        }
    }

    private async pullShowUpdates(show: Show): Promise<'updated' | 'unchanged' | 'discarded'> {
        const tmdbId = required(show.tmdbId);

        await show.loadAllRelationsIfUnloaded();

        const { details, seasons } = await this.fetchShowUpdates(show, tmdbId);

        if (!show.exists() || show.isSoftDeleted() || show.tmdbId !== tmdbId) {
            return 'discarded';
        }

        await restoreRelationsUnloadedWhileFetching(show);

        const hasNewEpisodes = await this.saveShowUpdates(show, details, seasons);

        return hasNewEpisodes ? 'updated' : 'unchanged';
    }

    private async fetchShowUpdates(
        show: Show,
        tmdbId: number,
    ): Promise<{ details: TMDBShowUpdates; seasons: TMDBSeasonEpisodes[] }> {
        const episodeCounts = new Map(show.seasons?.map((season) => [season.number, season.episodes?.length ?? 0]));
        const lastSeason = Math.max(
            0,
            ...Array.from(episodeCounts.keys()).filter((number) => episodeCounts.get(number)),
        );
        const { details, seasons } = await TMDB.getShowUpdates(tmdbId, [lastSeason, lastSeason + 1]);
        const outdatedSeasons = details.seasons
            .filter(({ season_number: number }) => !seasons.some((season) => season.season_number === number))
            .filter((season) => (season.episode_count ?? 0) > (episodeCounts.get(season.season_number) ?? 0))
            .map((season) => season.season_number);

        if (outdatedSeasons.length === 0) {
            return { details, seasons };
        }

        const { seasons: missingSeasons } = await TMDB.getShowUpdates(tmdbId, outdatedSeasons);

        return { details, seasons: [...seasons, ...missingSeasons] };
    }

    private async saveShowUpdates(
        show: Show,
        details: TMDBShowUpdates,
        seasons: TMDBSeasonEpisodes[],
    ): Promise<boolean> {
        const previousState = getShowState(show);

        await LocalFirst.withDeferredSync(async () => {
            show.setAttributes({
                endDate: getShowEndDate(details),
                _numberOfSeasons: details.number_of_seasons ?? show._numberOfSeasons,
                _numberOfEpisodes: details.number_of_episodes ?? show._numberOfEpisodes,
            });

            await saveShowSeasons(
                show,
                seasons.filter((season) => season.episodes.length > 0),
            );
            await updateStatusAfterChanges(show, previousState);
            await show.watchProgress.updateValue({ refresh: true, loadRelations: true });
        });

        return getShowState(show).episodesCount > previousState.episodesCount;
    }

    private async cacheSyncDate(show: Show, syncedAt: Date): Promise<void> {
        if (!show.tmdbId) {
            return;
        }

        await Cache.set(this.getCacheKey(show.tmdbId), syncedAt, { maxAge: MAX_SYNC_INTERVAL });
    }

    private async cacheFailure(show: Show): Promise<void> {
        if (!show.tmdbId) {
            return;
        }

        await Cache.set(this.getFailureCacheKey(show.tmdbId), true, { maxAge: DAY_MILLISECONDS });
    }

    private getCacheKey(tmdbId: number): string {
        return `episodes-sync:${tmdbId}`;
    }

    private getFailureCacheKey(tmdbId: number): string {
        return `episodes-sync-failed:${tmdbId}`;
    }

    private async runJob(shows: Show[]): Promise<void> {
        this.job = new SynchronizeEpisodes(shows, async (show) => {
            const result = await this.syncShow(show);

            this.trackSynchronizedShow(result);

            return result;
        });

        this.progress = { status: 'running', completed: 0, total: shows.length, updated: 0 };
        this.showToast();

        try {
            await this.job.process();

            const synchronizedAllShows = this.progress?.completed === shows.length;

            if (synchronizedAllShows || !this.job.cancelled) {
                this.finish();
            }
        } finally {
            this.job = null;
        }
    }

    private startProgress(): void {
        this.progress =
            this.progress?.status === 'paused'
                ? { ...this.progress, status: 'running' }
                : { status: 'running', completed: 0, total: 0, updated: 0 };

        this.showToast();
    }

    private showToast(): void {
        const alreadyShown = UI.toasts.some(({ component }) => component === EpisodesSyncToast);

        if (alreadyShown || Solid.hasLoggedIn()) {
            return;
        }

        UI.toast('', { component: EpisodesSyncToast });
    }

    private trackSynchronizedShow(result: SynchronizeShowResult): void {
        if (!this.progress?.total) {
            return;
        }

        this.progress = {
            ...this.progress,
            completed: this.progress.completed + 1,
            updated: this.progress.updated + (result === 'updated' ? 1 : 0),
        };
    }

    private finish(): void {
        const hasUnseenEpisodes = !!this.progress?.updated && !Solid.hasLoggedIn();

        this.progress = hasUnseenEpisodes && this.progress ? { ...this.progress, status: 'completed' } : null;
    }
}

export default facade(EpisodesSyncService);
