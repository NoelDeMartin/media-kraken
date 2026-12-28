import { Cache, Events } from '@aerogel/core';
import { Solid } from '@aerogel/plugin-solid';
import { fetchSolidDocument } from '@noeldemartin/solid-utils';
import type { SolidDocument, SolidUserProfile } from '@noeldemartin/solid-utils';
import { DAY_MILLISECONDS, arrayFilter, arrayUnique, facade, silenced } from '@noeldemartin/utils';
import type { Nullable, Override } from '@noeldemartin/utils';
import { TypeIndex, remote } from 'soukai-bis';
import type { ModelWithUrl } from 'soukai-bis';

import { atproto } from '@/lib/atproto';
import { getMediaRDFClasses } from '@/lib/media';
import { fetchPublicListUrls } from '@/lib/public-lists';
import {
    hydrateRecommendations,
    serializeRecommendation,
    type SerializedRecommendation,
} from '@/lib/recommendations/cache';
import {
    buildCollectionLookup,
    createRecommendationContext,
    deduplicateById,
    findPendingMedia,
    isEligibleRecommendation,
    resolveAllSettled,
    shuffle,
} from '@/lib/recommendations/helpers';
import type RecommendationSource from '@/lib/recommendations/RecommendationSource';
import BestRatedRecommendations from '@/lib/recommendations/sources/BestRatedRecommendations';
import FollowingListsRecommendations from '@/lib/recommendations/sources/FollowingListsRecommendations';
import GenreRecommendations from '@/lib/recommendations/sources/GenreRecommendations';
import PeopleRecommendations from '@/lib/recommendations/sources/PeopleRecommendations';
import TopRatedRecommendations from '@/lib/recommendations/sources/TopRatedRecommendations';
import TrendingRecommendations from '@/lib/recommendations/sources/TrendingRecommendations';
import type {
    GenerateRecommendationsOptions,
    Recommendation,
    RecommendationMediaType,
} from '@/lib/recommendations/types';
import type { StatsSnapshot } from '@/lib/snapshot';
import FollowAction from '@/models/FollowAction';
import List from '@/models/List';
import type Movie from '@/models/Movie';
import type Show from '@/models/Show';

import Service from './Discovery.state';

export class DiscoveryService extends Service {
    public readonly recommendationSources: readonly RecommendationSource[] = [
        new GenreRecommendations(),
        new PeopleRecommendations(),
        new BestRatedRecommendations(),
        new FollowingListsRecommendations(),
        new TrendingRecommendations(),
        new TopRatedRecommendations(),
    ];

    public isMediaFollow(action: FollowAction): boolean {
        const mediaClasses = getMediaRDFClasses();

        return action.about.some((aboutUrl) => mediaClasses.includes(aboutUrl));
    }

    public async follow(webId: string): Promise<FollowAction> {
        if (webId === Solid.user?.webId) {
            throw new Error('You cannot follow yourself.');
        }

        const existing = (await this.fetchMediaFollows()).find((action) => action.followee === webId);

        if (existing) {
            return existing;
        }

        const action = await FollowAction.create({ followee: webId, about: getMediaRDFClasses() });

        await this.clearRecommendationsCache();

        return action;
    }

    public async unfollow(webId: string): Promise<void> {
        const actions = (await this.fetchMediaFollows()).filter((action) => action.followee === webId);

        await Promise.all(actions.map((action) => action.delete()));

        if (actions.length > 0) {
            await this.clearRecommendationsCache();
        }
    }

    public async fetchFollowees(webIds?: string[]): Promise<SolidUserProfile[]> {
        const followeeUrls = webIds
            ? arrayUnique(webIds)
            : arrayUnique((await this.fetchMediaFollows()).map((action) => action.followee));

        return this.fetchShallowProfiles(followeeUrls);
    }

    public async fetchFollowSuggestions(): Promise<SolidUserProfile[]> {
        await this.ensureKnowsLoaded();

        const actions = await this.fetchMediaFollows();
        const excluded = new Set([
            ...(Solid.user?.webId ? [Solid.user.webId] : []),
            ...actions.map((action) => action.followee),
        ]);
        const followSuggestionUrls = (Solid.user?.knows ?? []).filter((webId) => !excluded.has(webId));

        return this.fetchShallowProfiles(followSuggestionUrls);
    }

    public dismissRecommendation(id: string): void {
        if (this.dismissedRecommendations.includes(id)) {
            return;
        }

        this.dismissedRecommendations = [...this.dismissedRecommendations, id];
    }

    public async fetchPublicLists(user: SolidUserProfile): Promise<ModelWithUrl<List>[]> {
        const listUrls = atproto
            ? await fetchPublicListUrls(user.webId)
            : await Promise.all(user.publicTypeIndexUrls.map((url) => this.findPublicListUrls(url)));
        const lists = await Promise.all(arrayUnique(listUrls.flat()).map((url) => this.fetchReadableList(url)));

        return arrayFilter(lists);
    }

    public mergeRecommendations(sourceResults: Recommendation[][]): Recommendation[] {
        const mergedById = new Map<string, Recommendation>();

        for (const sourceItems of sourceResults) {
            for (const item of sourceItems) {
                const existing = mergedById.get(item.id);

                if (!existing) {
                    mergedById.set(item.id, {
                        ...item,
                        badges: item.badges.slice(),
                    });
                    continue;
                }

                for (const badge of item.badges) {
                    if (!existing.badges.some((current) => current.source === badge.source)) {
                        existing.badges.push(badge);
                    }
                }

                existing.posterUrl ||= item.posterUrl;
                existing.overview ??= item.overview;
                existing.identityKeys ??= item.identityKeys;
                existing.pendingMedia ??= item.pendingMedia;
                existing.pendingRoute ??= item.pendingRoute;
            }
        }

        return Array.from(mergedById.values());
    }

    public reconcileRecommendations(
        recommendations: Recommendation[],
        movies: Movie[],
        shows: Show[],
        mediaType: RecommendationMediaType,
        dismissedIds: Iterable<string> = this.dismissedRecommendations,
    ): Recommendation[] {
        const dismissed = new Set(dismissedIds);
        const { excludedIds, pendingById } = buildCollectionLookup(movies, shows, mediaType);
        const result: Recommendation[] = [];

        for (const recommendation of recommendations) {
            if (
                recommendation.mediaType !== mediaType ||
                !isEligibleRecommendation(recommendation, { dismissedIds: dismissed, excludedIds })
            ) {
                continue;
            }

            const pendingMedia =
                pendingById.get(recommendation.id) ??
                (recommendation.identityKeys ? findPendingMedia(recommendation.identityKeys, pendingById) : undefined);

            result.push(
                pendingMedia === recommendation.pendingMedia && !recommendation.pendingRoute
                    ? recommendation
                    : { ...recommendation, pendingMedia, pendingRoute: undefined },
            );
        }

        return result;
    }

    public async generateRecommendations(
        options: Override<GenerateRecommendationsOptions, { snapshot: Nullable<StatsSnapshot> }>,
    ): Promise<Recommendation[]> {
        const { snapshot } = options;
        const key = this.getRecommendationsCacheKey(options.mediaType);
        const refresh = snapshot
            ? async () => {
                  const recommendations = await this.computeRecommendations({ ...options, snapshot });

                  return recommendations.map(serializeRecommendation);
              }
            : undefined;
        const cached = await Cache.get<SerializedRecommendation[]>(key, {
            maxAge: DAY_MILLISECONDS,
            staleWhileRevalidate: true,
            refresh,
        });

        if (!cached || cached.length === 0) {
            if (cached) {
                await silenced(Cache.delete(key));
            }

            return [];
        }

        try {
            const recommendations = hydrateRecommendations(cached, this.recommendationSources);

            return snapshot
                ? this.reconcileRecommendations(
                      recommendations,
                      options.movies,
                      options.shows,
                      options.mediaType,
                      options.dismissedIds,
                  )
                : recommendations;
        } catch {
            await silenced(Cache.delete(key));

            if (!snapshot) {
                return [];
            }

            const recommendations = await this.computeRecommendations({ ...options, snapshot });

            if (recommendations.length > 0) {
                await silenced(
                    Cache.set(key, recommendations.map(serializeRecommendation), { maxAge: DAY_MILLISECONDS }),
                );
            }

            return recommendations;
        }
    }

    protected override async boot(): Promise<void> {
        await super.boot();

        Events.on('auth:logout', () => {
            this.setState({ dismissedRecommendations: [] });

            return this.clearRecommendationsCache();
        });
    }

    private async clearRecommendationsCache(): Promise<void> {
        await Promise.all([
            silenced(Cache.delete(this.getRecommendationsCacheKey('movie'))),
            silenced(Cache.delete(this.getRecommendationsCacheKey('show'))),
        ]);
    }

    private getRecommendationsCacheKey(mediaType: RecommendationMediaType): string {
        return `discover:recommendations:${mediaType}`;
    }

    private async computeRecommendations(options: GenerateRecommendationsOptions): Promise<Recommendation[]> {
        const context = createRecommendationContext(options);
        const eligibleSources = this.recommendationSources.filter((source) => source.isEligible(context));

        const sourceResults = await resolveAllSettled(
            eligibleSources.map(async (source) => {
                const recommendations = await source.fetchRecommendations(context);

                return deduplicateById(
                    recommendations.filter((recommendation) => isEligibleRecommendation(recommendation, context)),
                );
            }),
        );

        return shuffle(this.mergeRecommendations(sourceResults), context.random);
    }

    private isMediaList(document: SolidDocument, listUrl: string): boolean {
        const mediaClasses = getMediaRDFClasses();

        return document
            .statements(listUrl, 'schema:about')
            .some((statement) => mediaClasses.includes(statement.object.value));
    }

    private async ensureKnowsLoaded(): Promise<void> {
        if (atproto || !Solid.isLoggedIn() || Solid.user.knows) {
            return;
        }

        await Solid.refreshUserProfile();
    }

    private async fetchMediaFollows(): Promise<FollowAction[]> {
        const actions = await FollowAction.all();

        return actions.filter((action) => this.isMediaFollow(action));
    }

    private async fetchShallowProfiles(webIds: string[]): Promise<SolidUserProfile[]> {
        const profiles = await Promise.all(webIds.map((webId) => this.fetchShallowProfile(webId)));

        return arrayFilter(profiles);
    }

    private async fetchShallowProfile(webId: string): Promise<SolidUserProfile | null> {
        return Solid.getUserProfile(webId, { shallow: true }).catch(() => null);
    }

    private async findPublicListUrls(typeIndexUrl: string): Promise<string[]> {
        const document = await fetchSolidDocument(typeIndexUrl, { fetch: Solid.fetch });
        const typeIndex = await TypeIndex.fromDocument(document).find(typeIndexUrl);

        return (typeIndex?.registrations ?? [])
            .flatMap((registration) =>
                registration.registersInstance() && registration.registers(List) ? [registration.instance] : [],
            )
            .filter((listUrl) => this.isMediaList(document, listUrl));
    }

    private async fetchReadableList(listUrl: string): Promise<ModelWithUrl<List> | null> {
        return remote(List)
            .find(listUrl)
            .catch(() => null);
    }
}

export default facade(DiscoveryService);
