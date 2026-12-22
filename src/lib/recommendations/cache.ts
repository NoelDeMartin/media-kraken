import type { RouteLocationRaw } from 'vue-router';

import type RecommendationSource from './RecommendationSource';
import type { Recommendation, RecommendationBadge, RecommendationMediaType } from './types';

function hydrateRecommendation(
    serialized: SerializedRecommendation,
    sourcesByName: ReadonlyMap<string, RecommendationSource>,
): Recommendation {
    const badges: RecommendationBadge[] = [];

    for (const badge of serialized.badges) {
        const source = sourcesByName.get(badge.source);

        if (source) {
            badges.push({ source, reason: badge.reason });
        }
    }

    return {
        id: serialized.id,
        mediaType: serialized.mediaType,
        tmdbId: serialized.tmdbId,
        title: serialized.title,
        posterUrl: serialized.posterUrl,
        releaseYear: serialized.releaseYear,
        badges,
        overview: serialized.overview,
        identityKeys: serialized.identityKeys,
        pendingRoute: serialized.pendingRoute,
    };
}

export interface SerializedRecommendationBadge {
    source: string;
    reason: string;
}

export interface SerializedRecommendation {
    id: string;
    mediaType: RecommendationMediaType;
    tmdbId: number | null;
    title: string;
    posterUrl?: string;
    releaseYear: number | null;
    badges: SerializedRecommendationBadge[];
    overview?: string;
    identityKeys?: string[];
    pendingRoute?: RouteLocationRaw;
}

export function serializeRecommendation(recommendation: Recommendation): SerializedRecommendation {
    return {
        id: recommendation.id,
        mediaType: recommendation.mediaType,
        tmdbId: recommendation.tmdbId,
        title: recommendation.title,
        posterUrl: recommendation.posterUrl,
        releaseYear: recommendation.releaseYear,
        badges: recommendation.badges.map((badge) => ({
            source: badge.source.name,
            reason: badge.reason,
        })),
        overview: recommendation.overview,
        identityKeys: recommendation.identityKeys?.slice(),
        pendingRoute: recommendation.pendingMedia?.route ?? recommendation.pendingRoute,
    };
}

export function hydrateRecommendations(
    serialized: SerializedRecommendation[],
    sources: readonly RecommendationSource[],
): Recommendation[] {
    const sourcesByName = new Map(sources.map((source) => [source.name, source]));

    return serialized.map((recommendation) => hydrateRecommendation(recommendation, sourcesByName));
}
