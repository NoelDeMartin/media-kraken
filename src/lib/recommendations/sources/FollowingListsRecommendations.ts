import { translate } from '@aerogel/core';
import { isInstanceOf } from '@noeldemartin/utils';
import IconUsers from '~icons/ph/users-three-fill';

import { mediaDisplayName } from '@/lib/media';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

import { findPendingMedia, getMediaCanonicalId, getMediaIdentityKeys } from '../helpers';
import RecommendationSource from '../RecommendationSource';
import type { Recommendation, RecommendationContext } from '../types';

export default class FollowingListsRecommendations extends RecommendationSource {
    public readonly name = 'followingLists';
    public readonly icon = IconUsers;
    public readonly badgeClass = 'text-emerald-200';

    public isEligible(context: RecommendationContext): boolean {
        return !this.iterEligibleItems(context).next().done;
    }

    public async fetchRecommendations(context: RecommendationContext): Promise<Recommendation[]> {
        const grouped = new Map<string, { media: Movie | Show; listUrls: Set<string> }>();

        for (const { listUrl, media } of this.iterEligibleItems(context)) {
            const id = getMediaCanonicalId(media);
            const existing = grouped.get(id);

            if (existing) {
                existing.listUrls.add(listUrl);
            } else {
                grouped.set(id, { media, listUrls: new Set([listUrl]) });
            }
        }

        return Array.from(grouped.entries())
            .sort(([, a], [, b]) => b.listUrls.size - a.listUrls.size)
            .map(([id, { media, listUrls }]) => {
                const identityKeys = getMediaIdentityKeys(media);

                return {
                    id,
                    mediaType: context.mediaType,
                    tmdbId: media.tmdbId,
                    title: mediaDisplayName(media),
                    posterUrl: media.posterUrl,
                    releaseYear: media.releaseYear,
                    badges: [
                        {
                            source: this,
                            reason: translate('discover.recommendations.reasons.followingLists', {
                                count: listUrls.size,
                            }),
                        },
                    ],
                    overview: media.description || undefined,
                    identityKeys,
                    pendingMedia: findPendingMedia(identityKeys, context.pendingById),
                };
            });
    }

    private *iterEligibleItems(context: RecommendationContext): Generator<{ listUrl: string; media: Movie | Show }> {
        for (const { list } of context.followingLists) {
            for (const item of list.sortedItems) {
                const media = item.media;

                if (!media) {
                    continue;
                }

                const matchesType =
                    context.mediaType === 'movie' ? isInstanceOf(media, Movie) : isInstanceOf(media, Show);

                if (!matchesType) {
                    continue;
                }

                const keys = getMediaIdentityKeys(media);

                if (keys.some((key) => context.excludedIds.has(key) || context.dismissedIds.has(key))) {
                    continue;
                }

                yield { listUrl: list.url, media };
            }
        }
    }
}
