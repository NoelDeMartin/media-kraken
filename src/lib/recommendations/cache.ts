import { hydrateModel, serializeModel } from 'soukai-bis';
import type { SerializedModel } from 'soukai-bis';
import { toRaw } from 'vue';

import type Movie from '@/models/Movie';
import type Show from '@/models/Show';
import type { TMDBMovie, TMDBShow } from '@/services/TMDB';

import type RecommendationSource from './RecommendationSource';
import type { Recommendation, RecommendationBadge, RecommendationMediaType } from './types';

function serializeCleanModel(model?: Movie | Show): SerializedModel | undefined {
    if (!model) {
        return undefined;
    }

    const raw = toRaw(model);

    if (raw.isDirty(undefined, true)) {
        return undefined;
    }

    try {
        return serializeModel(raw);
    } catch {
        return undefined;
    }
}

async function hydrateRecommendation(
    serialized: SerializedRecommendation,
    sourcesByName: ReadonlyMap<string, RecommendationSource>,
): Promise<Recommendation> {
    const badges: RecommendationBadge[] = [];

    for (const badge of serialized.badges) {
        const source = sourcesByName.get(badge.source);

        if (source) {
            badges.push({ source, reason: badge.reason });
        }
    }

    const [pendingMedia, listMedia] = await Promise.all([
        serialized.pendingMedia ? (hydrateModel(serialized.pendingMedia) as Promise<Movie | Show>) : undefined,
        serialized.listMedia ? (hydrateModel(serialized.listMedia) as Promise<Movie | Show>) : undefined,
    ]);

    return {
        id: serialized.id,
        mediaType: serialized.mediaType,
        tmdbId: serialized.tmdbId,
        title: serialized.title,
        posterUrl: serialized.posterUrl,
        releaseYear: serialized.releaseYear,
        badges,
        pendingMedia,
        tmdbMedia: serialized.tmdbMedia,
        listMedia,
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
    pendingMedia?: SerializedModel;
    tmdbMedia?: TMDBMovie | TMDBShow;
    listMedia?: SerializedModel;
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
        pendingMedia: serializeCleanModel(recommendation.pendingMedia),
        tmdbMedia: recommendation.tmdbMedia ? toRaw(recommendation.tmdbMedia) : undefined,
        listMedia: serializeCleanModel(recommendation.listMedia),
    };
}

export async function hydrateRecommendations(
    serialized: SerializedRecommendation[],
    sources: readonly RecommendationSource[],
): Promise<Recommendation[]> {
    const sourcesByName = new Map(sources.map((source) => [source.name, source]));

    return Promise.all(serialized.map((recommendation) => hydrateRecommendation(recommendation, sourcesByName)));
}
