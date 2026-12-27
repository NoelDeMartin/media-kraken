import { setReactivityConfig } from '@aerogel/reactivity';
import { DAY_MILLISECONDS } from '@noeldemartin/utils';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { NOW } from '@/lib/time';
import Show from '@/models/Show';

import { useWatchingShows } from './useWatchingShows';

type EpisodeDays = { published: number; watched?: number };

describe('useWatchingShows', () => {
    beforeEach(() => {
        setReactivityConfig({
            modelsCache: {
                get: async () => undefined,
                set: async () => undefined,
                onDeleted: () => () => undefined,
                onCleared: () => () => undefined,
            },
        });
    });

    it('sorts upcoming episodes first, then by latest activity', async () => {
        // Arrange
        await createShow('Abandoned', { episodes: [{ published: -900, watched: -700 }, { published: -890 }] });
        await createShow('Behind on weekly show', {
            episodes: [{ published: -40, watched: -14 }, { published: -30 }, { published: -0.1 }, { published: 1 }],
        });
        await createShow('Started watching', { startedWatching: -4, episodes: [{ published: -900 }] });
        await createShow('Just added', { created: -3, episodes: [{ published: -900 }] });
        await createShow('Binging', { episodes: [{ published: -900, watched: -1 }, { published: -890 }] });
        await createShow('New episode', { episodes: [{ published: -8, watched: -7 }, { published: -0.5 }] });
        await createShow('Upcoming in 2 days', { episodes: [{ published: -5, watched: -1 }, { published: 2 }] });
        await createShow('Upcoming in 1 day', {
            episodes: [{ published: -6, watched: -6 }, { published: 1 }, { published: 8 }],
        });
        await createShow('Upcoming in 8 days', { episodes: [{ published: -6, watched: -1 }, { published: 8 }] });

        // Act
        const names = await getWatchingShowNames();

        // Assert
        expect(names).toEqual([
            'Upcoming in 1 day',
            'Upcoming in 2 days',
            'New episode',
            'Binging',
            'Just added',
            'Started watching',
            'Behind on weekly show',
            'Abandoned',
        ]);
    });

    it('ignores the import date of shows with watched episodes', async () => {
        // Arrange
        const created = -1;

        await createShow('Watched long ago', {
            created,
            episodes: [{ published: -900, watched: -500 }, { published: -890 }],
        });
        await createShow('Resumed', {
            created,
            startedWatching: -0.5,
            episodes: [{ published: -900, watched: -800 }, { published: -890 }],
        });
        await createShow('Watched recently', {
            created,
            episodes: [{ published: -900, watched: -10 }, { published: -890 }],
        });
        await createShow('Unwatched', { created, episodes: [{ published: -900 }] });

        // Act
        const names = await getWatchingShowNames();

        // Assert
        expect(names).toEqual(['Resumed', 'Unwatched', 'Watched recently', 'Watched long ago']);
    });

    function daysFromNow(days: number): Date {
        return new Date(NOW + days * DAY_MILLISECONDS);
    }

    async function createShow(
        name: string,
        options: { created?: number; startedWatching?: number; episodes: EpisodeDays[] },
    ): Promise<void> {
        const show = new Show({ name });

        show.mintUrl();
        show.setWatchingStatus(options.startedWatching ? 'dropped' : 'watching');

        await show.save({ date: daysFromNow(options.created ?? -1000) });

        if (options.startedWatching) {
            show.setWatchingStatus('watching');

            await show.save({ date: daysFromNow(options.startedWatching) });
        }

        const season = await show.relatedSeasons.create({ number: 1 });

        for (const [index, { published, watched }] of options.episodes.entries()) {
            const episode = await season.relatedEpisodes.create({
                name: `Episode ${index + 1}`,
                number: index + 1,
                publishedAt: daysFromNow(published),
            });

            if (watched) {
                await episode.watch(daysFromNow(watched));
            }
        }

        await show.watchProgress.updateValue({ refresh: true, loadRelations: true });
    }

    async function getWatchingShowNames(): Promise<string[]> {
        const { models: shows, loaded } = useWatchingShows();

        await vi.waitFor(() => expect(loaded.value).toBe(true));

        return shows.value.map((show) => show.name);
    }
});
