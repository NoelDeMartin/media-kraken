import { arraySorted, DAY_MILLISECONDS } from '@noeldemartin/utils';

import { NOW } from '@/lib/time';
import type { PendingEpisode, WatchProgress } from '@/models/Show';

const UPCOMING_THRESHOLD = NOW + 3 * DAY_MILLISECONDS;

export type EpisodesQueue = {
    releasedCount: number;
    nextEpisode: PendingEpisode | null;
};

export function getEpisodesQueue(progress: WatchProgress): EpisodesQueue {
    const upcomingEpisodes = arraySorted(
        progress.unreleasedEpisodes.filter(({ publishedAt }) => publishedAt.getTime() < UPCOMING_THRESHOLD),
        (a, b) => (isEarlierEpisode(a, b) ? -1 : 1),
    );
    const releasedSinceCachedCount = upcomingEpisodes.filter(({ publishedAt }) => publishedAt.getTime() < NOW).length;

    return {
        releasedCount: progress.releasedPendingCount + releasedSinceCachedCount,
        nextEpisode: progress.nextReleasedEpisode ?? upcomingEpisodes[0] ?? null,
    };
}

export function isEarlierEpisode(a: PendingEpisode, b: PendingEpisode): boolean {
    const timeDiff = a.publishedAt.getTime() - b.publishedAt.getTime();

    if (timeDiff !== 0) {
        return timeDiff < 0;
    }

    if (a.seasonNumber !== b.seasonNumber) {
        return a.seasonNumber < b.seasonNumber;
    }

    return a.episodeNumber < b.episodeNumber;
}

export function hasNextEpisode(progress: WatchProgress): boolean {
    return !!getEpisodesQueue(progress).nextEpisode;
}
