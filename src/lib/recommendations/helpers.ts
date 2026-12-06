import { Cache } from '@aerogel/core';
import { DAY_MILLISECONDS, arrayUnique, isInstanceOf } from '@noeldemartin/utils';

import { normalizeExternalUrl } from '@/lib/domains';
import { mediaDisplayName } from '@/lib/media';
import { tmdbPosterUrl } from '@/lib/tmdb';
import Movie from '@/models/Movie';
import type Show from '@/models/Show';
import type { TMDBMovieResult, TMDBShowResult } from '@/services/TMDB';

import type {
    GenerateRecommendationsOptions,
    Recommendation,
    RecommendationBadge,
    RecommendationContext,
    RecommendationMediaType,
} from './types';

const MIN_MOVIES_FOR_HISTORY = 10;
const MIN_SHOWS_FOR_HISTORY = 5;

function isExcludedMovie(movie: Movie): boolean {
    return movie.watchingStatus === 'watched' || movie.watchingStatus === 'dropped';
}

function isExcludedShow(show: Show): boolean {
    return (
        show.watchingStatus === 'watching' || show.watchingStatus === 'completed' || show.watchingStatus === 'dropped'
    );
}

export function canonicalMovieId(tmdbId: number): string {
    return `tmdb:movie:${tmdbId}`;
}

export function canonicalShowId(tmdbId: number): string {
    return `tmdb:tv:${tmdbId}`;
}

export function getMediaCanonicalId(media: Movie | Show): string {
    if (media.tmdbId !== null) {
        return isInstanceOf(media, Movie) ? canonicalMovieId(media.tmdbId) : canonicalShowId(media.tmdbId);
    }

    return (
        media.externalUrls.map(normalizeExternalUrl)[0] ??
        media.url ??
        `${isInstanceOf(media, Movie) ? 'movie' : 'show'}:${mediaDisplayName(media)}`
    );
}

export function getMediaIdentityKeys(media: Movie | Show): string[] {
    const keys = [getMediaCanonicalId(media), ...media.externalUrls.map(normalizeExternalUrl)];

    if (media.url) {
        keys.push(media.url);
    }

    return keys;
}

export function parseReleaseYear(date?: string | null): number | null {
    if (!date) {
        return null;
    }

    const year = Number(date.slice(0, 4));

    return Number.isNaN(year) || year === 0 ? null : year;
}

export function buildCollectionLookup(
    movies: Movie[],
    shows: Show[],
    mediaType: RecommendationMediaType,
): {
    excludedIds: Set<string>;
    pendingById: Map<string, Movie | Show>;
} {
    const excludedIds = new Set<string>();
    const pendingById = new Map<string, Movie | Show>();
    const items = mediaType === 'movie' ? movies : shows;

    for (const item of items) {
        const keys = getMediaIdentityKeys(item);
        const excluded = isInstanceOf(item, Movie) ? isExcludedMovie(item) : isExcludedShow(item);

        if (excluded) {
            keys.forEach((key) => excludedIds.add(key));
        } else if (item.watchingStatus === 'pending') {
            keys.forEach((key) => pendingById.set(key, item));
        }
    }

    return { excludedIds, pendingById };
}

export function createRecommendationContext(options: GenerateRecommendationsOptions): RecommendationContext {
    const {
        mediaType,
        movies,
        shows,
        followingLists = [],
        dismissedIds = [],
        snapshot,
        random = Math.random,
    } = options;
    const { excludedIds, pendingById } = buildCollectionLookup(movies, shows, mediaType);

    return {
        mediaType,
        movies,
        shows,
        snapshot,
        followingLists,
        dismissedIds: new Set(dismissedIds),
        excludedIds,
        pendingById,
        random,
    };
}

export function shuffle<T>(items: T[], random: () => number): T[] {
    const copy = items.slice();

    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        const current = copy[i]!;

        copy[i] = copy[j]!;
        copy[j] = current;
    }

    return copy;
}

export function sampleItems<T>(items: T[], count: number, random: () => number): T[] {
    if (items.length <= count) {
        return shuffle(items, random);
    }

    return shuffle(items, random).slice(0, count);
}

export async function resolveAllSettled<T>(promises: Promise<T>[]): Promise<T[]> {
    if (promises.length === 0) {
        return [];
    }

    const settled = await Promise.allSettled(promises);
    const fulfilled: T[] = [];
    let firstError: unknown;
    let hasFailed = false;

    for (const result of settled) {
        if (result.status === 'fulfilled') {
            fulfilled.push(result.value);
        } else if (!hasFailed) {
            firstError = result.reason;
            hasFailed = true;
        }
    }

    if (fulfilled.length === 0 && hasFailed) {
        throw firstError;
    }

    return fulfilled;
}

export async function resolveSettledLists<T>(promises: Promise<T[]>[]): Promise<T[]> {
    const fulfilledLists = await resolveAllSettled(promises);
    const interleaved: T[] = [];
    const maxLength = Math.max(0, ...fulfilledLists.map((list) => list.length));

    for (let index = 0; index < maxLength; index++) {
        for (const list of fulfilledLists) {
            if (index < list.length) {
                interleaved.push(list[index]!);
            }
        }
    }

    return interleaved;
}

export function findPendingMedia(
    media: Movie | Show,
    pendingById: Map<string, Movie | Show>,
): Movie | Show | undefined {
    for (const key of getMediaIdentityKeys(media)) {
        const found = pendingById.get(key);

        if (found !== undefined) {
            return found;
        }
    }

    return undefined;
}

export function fromTMDBMovie(
    movie: TMDBMovieResult,
    badge: RecommendationBadge,
    context: RecommendationContext,
): Recommendation {
    const id = canonicalMovieId(movie.id);

    return {
        id,
        mediaType: 'movie',
        tmdbId: movie.id,
        title: movie.title,
        posterUrl: tmdbPosterUrl(movie.poster_path, 'large'),
        releaseYear: parseReleaseYear(movie.release_date),
        badges: [badge],
        pendingMedia: context.pendingById.get(id),
        tmdbMedia: movie,
    };
}

export function fromTMDBShow(
    show: TMDBShowResult,
    badge: RecommendationBadge,
    context: RecommendationContext,
): Recommendation {
    const id = canonicalShowId(show.id);

    return {
        id,
        mediaType: 'show',
        tmdbId: show.id,
        title: show.name,
        posterUrl: tmdbPosterUrl(show.poster_path, 'large'),
        releaseYear: parseReleaseYear(show.first_air_date),
        badges: [badge],
        pendingMedia: context.pendingById.get(id),
        tmdbMedia: show,
    };
}

export function isEligibleRecommendation(
    recommendation: Recommendation,
    context: Pick<RecommendationContext, 'dismissedIds' | 'excludedIds'>,
): boolean {
    if (context.dismissedIds.has(recommendation.id) || context.excludedIds.has(recommendation.id)) {
        return false;
    }

    if (
        recommendation.listMedia &&
        getMediaIdentityKeys(recommendation.listMedia).some(
            (key) => context.dismissedIds.has(key) || context.excludedIds.has(key),
        )
    ) {
        return false;
    }

    return true;
}

export function deduplicateById(items: Recommendation[]): Recommendation[] {
    return arrayUnique(items, (item) => item.id);
}

export function hasEnoughHistory(context: RecommendationContext): boolean {
    return context.mediaType === 'movie'
        ? context.snapshot.mediaStats.movies.titles >= MIN_MOVIES_FOR_HISTORY
        : context.snapshot.mediaStats.shows.titles >= MIN_SHOWS_FOR_HISTORY;
}

export function cachedTMDB<T>(key: string, refresh: () => Promise<T>): Promise<T> {
    return Cache.get(key, { maxAge: DAY_MILLISECONDS, refresh });
}
