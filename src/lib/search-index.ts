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

export type CollectionMediaEntry<TStatus extends string> = [tmdbId: number, entry: CompactCollectionEntry<TStatus>];

export function getCollectionMediaEntry<TMedia extends Movie | Show>(
    media: TMedia,
): CollectionMediaEntry<TMedia['watchingStatus']> | null {
    if (media.tmdbId === null) {
        return null;
    }

    const remoteUrl = remoteMediaUrl(media.url);

    return [
        media.tmdbId,
        remoteUrl ? [media.watchingStatus, media.slug, remoteUrl] : [media.watchingStatus, media.slug],
    ];
}

export function indexCollectionMedia<TStatus extends string>(
    entries: (CollectionMediaEntry<TStatus> | null)[],
): Record<number, CompactCollectionEntry<TStatus>> {
    return Object.fromEntries(entries.filter((entry) => entry !== null));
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
