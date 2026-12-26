import { Browser, translate } from '@aerogel/core';
import { LocalFirst } from '@aerogel/plugin-local-first';
import { getTrackedModels, loadTrackedModels } from '@aerogel/reactivity';
import { arrayFilter, isNullable, stringToSlug } from '@noeldemartin/utils';
import { ComputedAttribute } from 'soukai-bis';

import MediaNotFoundError from '@/lib/errors/MediaNotFoundError';
import { getMediaType, mediaDisplayName, type Media, type MediaType } from '@/lib/media';
import {
    isInvalidExternalMedia,
    isSkippedExternalMedia,
    MOVIE_WATCHING_STATUS_VALUES,
    SHOW_WATCHING_STATUS_VALUES,
    type ExternalEpisode,
    type ExternalMedia,
} from '@/lib/parsers/MediaParser';
import { ignoresSeasons } from '@/lib/shows';
import type Episode from '@/models/Episode';
import Movie from '@/models/Movie';
import type Season from '@/models/Season';
import Show from '@/models/Show';
import type { ShowWatchingStatus } from '@/models/ShowWatching';
import type { MovieWatchingStatus } from '@/models/WatchAction';
import Catalog, { type ResolvedExternalMedia } from '@/services/Catalog';
import EpisodesSync from '@/services/EpisodesSync';

import ProcessingJob from './ProcessingJob';

export interface ImportedWatchedEpisode {
    show: Show;
    seasonNumber: number;
    episode: Episode;
}

export interface ImportMediaJobResult {
    added: Media[];
    episodesWatched: ImportedWatchedEpisode[];
    ignored: {
        reason: string;
        data: unknown;
    }[];
    invalid: {
        reason: string;
        data: unknown;
    }[];
    failed: {
        notFound: boolean;
        error: Error;
        data: unknown;
    }[];
    unprocessed: ExternalMedia[];
}

export default class ImportMedia extends ProcessingJob<ExternalMedia, ImportMediaJobResult> {
    private readonly failedShows = new Set<string>();
    private readonly showsToRefresh = new Set<Show>();
    private readonly existingMedia = new Map<string, Media>();

    constructor(data: ExternalMedia[]) {
        super(data);
    }

    public async run(): Promise<ImportMediaJobResult> {
        return Browser.withScreenLock(() => LocalFirst.withDeferredSync(() => this.importItems()));
    }

    private async importItems(): Promise<ImportMediaJobResult> {
        const result: ImportMediaJobResult = {
            added: [],
            episodesWatched: [],
            ignored: [],
            invalid: [],
            failed: [],
            unprocessed: [],
        };

        await Promise.all([loadTrackedModels(Movie), loadTrackedModels(Show)]);

        const existingMovies = getTrackedModels(Movie);
        const existingShows = getTrackedModels(Show);

        this.failedShows.clear();
        this.showsToRefresh.clear();
        this.existingMedia.clear();

        [...existingMovies, ...existingShows].forEach((media) => this.trackExistingMedia(media));

        try {
            for (const [index, media] of this.items.entries()) {
                if (this.cancellationRequested) {
                    result.unprocessed = this.items.slice(index);

                    this.assertNotCancelled(result);
                }

                try {
                    await this.importMediaItem(media, existingShows, result);
                } catch (error) {
                    if (!isInvalidExternalMedia(media) && !isSkippedExternalMedia(media) && media.type === 'show') {
                        this.recordFailedShow(media);
                    }

                    result.failed.push({
                        notFound: error instanceof MediaNotFoundError,
                        error: error as Error,
                        data: media.raw,
                    });
                } finally {
                    await this.markItemCompleted(index);
                }
            }
        } finally {
            await Promise.all(
                Array.from(this.showsToRefresh).map(async (show) => {
                    await show.watchProgress.updateValue({ refresh: true, loadRelations: true });
                    await EpisodesSync.completeShowIfFinished(show);
                }),
            );
        }

        return result;
    }

    private async importMediaItem(
        media: ExternalMedia,
        existingShows: Show[],
        result: ImportMediaJobResult,
    ): Promise<void> {
        if (isInvalidExternalMedia(media)) {
            result.invalid.push({
                reason: media.validationError,
                data: media.raw,
            });

            return;
        }

        if (isSkippedExternalMedia(media)) {
            result.ignored.push({
                reason: media.skippedMessage,
                data: media.raw,
            });

            return;
        }

        if (media.type === 'episode') {
            await this.importEpisode(media, existingShows, result);

            return;
        }

        const resolved = await Catalog.resolveFromExternal(media);
        const statusError = this.validateResolvedStatus(resolved.type, media.watchingStatus);

        if (statusError) {
            if (resolved.type === 'show') {
                this.recordFailedShow(media);
            }

            result.invalid.push({
                reason: statusError,
                data: media.raw,
            });

            return;
        }

        const matchingInCollection = this.findExistingMedia(resolved, media);

        if (matchingInCollection) {
            await matchingInCollection.loadRelationIfUnloaded('review');

            const importedRating = matchingInCollection.rating === null ? media.rating : null;

            if (!isNullable(importedRating)) {
                await matchingInCollection.rate(importedRating);
            }

            result.ignored.push({
                reason: translate(
                    !isNullable(importedRating)
                        ? 'import.result.mediaAlreadyInCollectionRated'
                        : 'import.result.mediaAlreadyInCollection',
                    { title: mediaDisplayName(matchingInCollection) },
                ),
                data: media.raw,
            });

            return;
        }

        if (resolved.type === 'movie') {
            const watchedAt = 'watchedAt' in media ? media.watchedAt : undefined;
            const watchingStatus: MovieWatchingStatus =
                (media.watchingStatus as MovieWatchingStatus | undefined) ?? (watchedAt ? 'watched' : 'pending');
            const savedMovie = await Catalog.importMovieFromTMDB(resolved.tmdb.id, {
                watchingStatus,
                watchedAt,
                rating: media.rating,
            });

            result.added.push(savedMovie);
            this.trackExistingMedia(savedMovie);

            return;
        }

        const watchingStatus: ShowWatchingStatus =
            (media.watchingStatus as ShowWatchingStatus | undefined) ?? 'pending';
        const savedShow = await Catalog.importShowFromTMDB(resolved.tmdb.id, {
            watchingStatus,
            rating: media.rating,
        });

        result.added.push(savedShow);
        existingShows.push(savedShow);
        this.trackExistingMedia(savedShow);
    }

    private async importEpisode(
        media: ExternalEpisode,
        existingShows: Show[],
        result: ImportMediaJobResult,
    ): Promise<void> {
        const show = this.findShowForEpisode(media, existingShows);

        if (!show) {
            if (this.isFromFailedShow(media)) {
                result.ignored.push({
                    reason: translate('import.result.episodeShowFailed', {
                        show: media.showName ?? media.showImdbId ?? media.showWikidataId ?? String(media.showTmdbId),
                    }),
                    data: media.raw,
                });

                return;
            }

            throw new MediaNotFoundError();
        }

        await show.loadAllRelationsIfUnloaded();

        if (!show.seasons?.length) {
            if (ignoresSeasons(show.watchingStatus)) {
                await show.updateWatchingStatus('watching');
            }

            await Catalog.sync(show);
        }

        const matched = this.findMatchingEpisode(show, media);

        if (!matched) {
            throw new MediaNotFoundError();
        }

        if (matched.episode.watched) {
            result.ignored.push({
                reason: translate('import.result.episodeAlreadyWatched', {
                    show: show.name,
                    episode: matched.episode.name,
                }),
                data: media.raw,
            });

            return;
        }

        ComputedAttribute.disableRefreshes();
        ComputedAttribute.disableLoadingRelations();

        try {
            await matched.episode.watch(media.watchedAt);
        } finally {
            ComputedAttribute.enableRefreshes();
            ComputedAttribute.enableLoadingRelations();
        }

        this.showsToRefresh.add(show);

        result.episodesWatched.push({
            show,
            seasonNumber: matched.seasonNumber,
            episode: matched.episode,
        });
    }

    private recordFailedShow(show: { name?: string; imdbId?: string; tmdbId?: number; wikidataId?: string }): void {
        if (show.tmdbId !== undefined) {
            this.failedShows.add(`tmdb:${show.tmdbId}`);
        }

        if (show.imdbId) {
            this.failedShows.add(`imdb:${show.imdbId}`);
        }

        if (show.wikidataId) {
            this.failedShows.add(`wikidata:${show.wikidataId}`);
        }

        if (show.name) {
            this.failedShows.add(`name:${stringToSlug(show.name)}`);
        }
    }

    private isFromFailedShow(media: ExternalEpisode): boolean {
        return (
            (media.showTmdbId !== undefined && this.failedShows.has(`tmdb:${media.showTmdbId}`)) ||
            (!!media.showImdbId && this.failedShows.has(`imdb:${media.showImdbId}`)) ||
            (!!media.showWikidataId && this.failedShows.has(`wikidata:${media.showWikidataId}`)) ||
            (!!media.showName && this.failedShows.has(`name:${stringToSlug(media.showName)}`))
        );
    }

    private findShowForEpisode(media: ExternalEpisode, existingShows: Show[]): Show | undefined {
        if (media.showTmdbId !== undefined) {
            const byTmdb = existingShows.find((show) => show.tmdbId === media.showTmdbId);

            if (byTmdb) {
                return byTmdb;
            }
        }

        if (media.showImdbId) {
            const byImdb = existingShows.find((show) => show.imdbId === media.showImdbId);

            if (byImdb) {
                return byImdb;
            }
        }

        if (media.showWikidataId) {
            const byWikidata = existingShows.find((show) => show.wikidataId === media.showWikidataId);

            if (byWikidata) {
                return byWikidata;
            }
        }

        if (media.showName) {
            const showSlug = stringToSlug(media.showName);

            return existingShows.find((show) => stringToSlug(show.name) === showSlug);
        }

        return undefined;
    }

    private findMatchingEpisode(
        show: Show,
        media: ExternalEpisode,
    ): { seasonNumber: number; episode: Episode } | undefined {
        const seasons =
            media.seasonNumber !== undefined
                ? (show.seasons ?? []).filter((season) => season.number === media.seasonNumber)
                : (show.seasons ?? []);

        if (media.seasonNumber !== undefined && media.episodeNumber !== undefined) {
            const match = this.findEpisodeInSeasons(seasons, (episode) => episode.number === media.episodeNumber);

            if (match) {
                return match;
            }
        }

        const episodeSlug = media.episodeName ? stringToSlug(media.episodeName) : null;

        if (!episodeSlug) {
            return undefined;
        }

        return this.findEpisodeInSeasons(seasons, (episode) => stringToSlug(episode.name) === episodeSlug);
    }

    private findEpisodeInSeasons(
        seasons: Season[],
        predicate: (episode: Episode) => boolean,
    ): { seasonNumber: number; episode: Episode } | undefined {
        for (const season of seasons) {
            const episode = (season.episodes ?? []).find(predicate);

            if (episode) {
                return { seasonNumber: season.number, episode };
            }
        }

        return undefined;
    }

    private validateResolvedStatus(type: 'movie' | 'show', status: string | undefined): string | null {
        if (!status) {
            return null;
        }

        const validStatuses: readonly string[] =
            type === 'movie' ? MOVIE_WATCHING_STATUS_VALUES : SHOW_WATCHING_STATUS_VALUES;

        if (validStatuses.includes(status)) {
            return null;
        }

        return translate('import.result.invalidStatusForType', {
            status,
            type,
            valid: validStatuses.join(', '),
        });
    }

    private trackExistingMedia(media: Media): void {
        for (const key of this.getMediaKeys(getMediaType(media), media)) {
            if (this.existingMedia.has(key)) {
                continue;
            }

            this.existingMedia.set(key, media);
        }
    }

    private findExistingMedia(
        resolved: ResolvedExternalMedia,
        media: { imdbId?: string; wikidataId?: string },
    ): Media | undefined {
        const { imdbId, wikidataId } = media;

        return this.getMediaKeys(resolved.type, { tmdbId: resolved.tmdb.id, imdbId, wikidataId })
            .map((key) => this.existingMedia.get(key))
            .find((existing) => !!existing);
    }

    private getMediaKeys(
        type: MediaType,
        { tmdbId, imdbId, wikidataId }: Partial<Pick<Media, 'tmdbId' | 'imdbId' | 'wikidataId'>>,
    ): string[] {
        return arrayFilter([
            tmdbId && `${type}:tmdb:${tmdbId}`,
            imdbId && `${type}:imdb:${imdbId}`,
            wikidataId && `${type}:wikidata:${wikidataId}`,
        ]);
    }
}
