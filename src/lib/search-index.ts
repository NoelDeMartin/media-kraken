import type { CollectionSearchEntry } from '@/lib/composables/useMediaSearch';
import { movieRoute, remoteMediaUrl, showRoute } from '@/lib/routes';
import type Movie from '@/models/Movie';
import type Show from '@/models/Show';
import type { ShowWatchingStatus } from '@/models/ShowWatching';
import type { MovieWatchingStatus } from '@/models/WatchAction';

export type CompactCollectionEntry<TStatus extends string> = [status: TStatus, slug: string, remoteUrl?: string];

export interface CollectionSearchIndex {
    movies: Record<number, CompactCollectionEntry<MovieWatchingStatus>>;
    shows: Record<number, CompactCollectionEntry<ShowWatchingStatus>>;
}

export function indexCollectionMedia<TMedia extends Movie | Show>(
    items: TMedia[],
): Record<number, CompactCollectionEntry<TMedia['watchingStatus']>> {
    const entries: Record<number, CompactCollectionEntry<TMedia['watchingStatus']>> = {};

    for (const item of items) {
        if (item.tmdbId === null) {
            continue;
        }

        const remoteUrl = remoteMediaUrl(item.url);

        entries[item.tmdbId] = remoteUrl
            ? [item.watchingStatus, item.slug, remoteUrl]
            : [item.watchingStatus, item.slug];
    }

    return entries;
}

export function findCollectionSearchEntry(
    index: CollectionSearchIndex,
    mediaType: 'movie' | 'show',
    tmdbId: number,
): CollectionSearchEntry | undefined {
    const entry = mediaType === 'movie' ? index.movies[tmdbId] : index.shows[tmdbId];

    if (!entry) {
        return undefined;
    }

    const [status, slug, remoteUrl] = entry;

    return {
        status,
        route: mediaType === 'movie' ? movieRoute(slug, remoteUrl) : showRoute(slug, remoteUrl),
    };
}
