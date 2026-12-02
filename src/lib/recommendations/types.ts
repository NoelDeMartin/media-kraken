import type { SolidUserProfile } from '@noeldemartin/solid-utils';
import type { ModelWithUrl } from 'soukai-bis';

import type { StatsSnapshot } from '@/lib/snapshot';
import type List from '@/models/List';
import type Movie from '@/models/Movie';
import type Show from '@/models/Show';
import type { TMDBMovie, TMDBShow } from '@/services/TMDB';

import type RecommendationSource from './RecommendationSource';

export interface FollowingListEntry {
    owner: SolidUserProfile;
    list: ModelWithUrl<List>;
}

export type RecommendationMediaType = 'movie' | 'show';

export interface RecommendationBadge {
    source: RecommendationSource;
    reason: string;
}

export interface Recommendation {
    id: string;
    mediaType: RecommendationMediaType;
    tmdbId: number | null;
    title: string;
    posterUrl?: string;
    releaseYear: number | null;
    badges: RecommendationBadge[];
    pendingMedia?: Movie | Show;
    tmdbMedia?: TMDBMovie | TMDBShow;
    listMedia?: Movie | Show;
}

export interface RecommendationContext {
    mediaType: RecommendationMediaType;
    movies: Movie[];
    shows: Show[];
    snapshot: StatsSnapshot;
    followingLists: FollowingListEntry[];
    dismissedIds: Set<string>;
    excludedIds: Set<string>;
    pendingById: Map<string, Movie | Show>;
    random: () => number;
}

export interface GenerateRecommendationsOptions {
    mediaType: RecommendationMediaType;
    movies: Movie[];
    shows: Show[];
    followingLists?: FollowingListEntry[];
    dismissedIds?: Iterable<string>;
    snapshot: StatsSnapshot;
    random?: () => number;
}
