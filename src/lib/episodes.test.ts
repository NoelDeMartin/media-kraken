import { DAY_MILLISECONDS } from '@noeldemartin/utils';
import { describe, expect, it } from 'vite-plus/test';

import { getEpisodesQueue } from '@/lib/episodes';
import { NOW } from '@/lib/time';
import type { PendingEpisode, WatchProgress } from '@/models/Show';

describe('Episodes', () => {
    it('counts episodes released after caching the progress', () => {
        const queue = getEpisodesQueue(progressWithUnreleasedEpisodes([episode(-0.1)]));

        expect(queue.releasedCount).toBe(1);
        expect(queue.nextEpisode).not.toBeNull();
    });

    it('only includes upcoming episodes within 3 days', () => {
        expect(getEpisodesQueue(progressWithUnreleasedEpisodes([episode(2.9)])).nextEpisode).not.toBeNull();
        expect(getEpisodesQueue(progressWithUnreleasedEpisodes([episode(3.1)])).nextEpisode).toBeNull();
    });

    it('gets the first episode when several are published on the same day', () => {
        const queue = getEpisodesQueue(progressWithUnreleasedEpisodes([episode(1, 3), episode(1, 1), episode(1, 2)]));

        expect(queue.nextEpisode?.episodeNumber).toBe(1);
    });

    function episode(publishedInDays: number, episodeNumber: number = 1): PendingEpisode {
        return {
            url: `solid://shows/show/season-1/episode-${episodeNumber}#it`,
            seasonNumber: 1,
            episodeNumber,
            name: `Episode ${episodeNumber}`,
            publishedAt: new Date(NOW + publishedInDays * DAY_MILLISECONDS),
        };
    }

    function progressWithUnreleasedEpisodes(unreleasedEpisodes: PendingEpisode[]): WatchProgress {
        return {
            releasedPendingCount: 0,
            nextReleasedEpisode: null,
            unreleasedEpisodes,
            watchedEpisodes: 0,
            watchedSeasons: 0,
            lastWatchedAt: null,
        };
    }
});
