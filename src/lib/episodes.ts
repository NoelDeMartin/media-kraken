import { DAY_MILLISECONDS } from '@noeldemartin/utils';

import { NOW } from '@/lib/time';
import type { PendingEpisode, WatchProgress } from '@/models/Show';

const UPCOMING_THRESHOLD = NOW + 7 * DAY_MILLISECONDS;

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

export function hasUpcomingEpisodes(progress: WatchProgress): boolean {
    return (
        progress.releasedPendingCount > 0 ||
        progress.unreleasedEpisodes.some(({ publishedAt }) => publishedAt.getTime() < UPCOMING_THRESHOLD)
    );
}
