import { Browser, Cache } from '@aerogel/core';
import { trackModels } from '@aerogel/reactivity';
import type { ModelWithUrl } from 'soukai-bis';
import { vi } from 'vite-plus/test';
import type { MockInstance } from 'vite-plus/test';

import { tmdbShowUrl } from '@/lib/tmdb';
import Show from '@/models/Show';
import type { ShowWatchingStatus } from '@/models/ShowWatching';
import EpisodesSync from '@/services/EpisodesSync';
import TMDB from '@/services/TMDB';
import type { TMDBService } from '@/services/TMDB';

function tmdbEpisodes(seasonNumber: number, count: number, airDate: Date = new Date('2020-01-01')) {
    return Array.from({ length: count }, (_, index) => ({
        id: seasonNumber * 1000 + index,
        name: `Episode ${index + 1}`,
        episode_number: index + 1,
        season_number: seasonNumber,
        air_date: airDate.toISOString().slice(0, 10),
        runtime: null,
    }));
}

export type Seasons = Record<number, number>;

export interface ShowOptions {
    status?: ShowWatchingStatus;
    watched?: boolean;
    endDate?: Date;
    airDates?: Date[];
}

export async function resetEpisodesSync(): Promise<void> {
    await Cache.clear();

    Browser.setState({ online: true });
    EpisodesSync.setState({ progress: null, runOnStartup: true });
    trackModels(Show, { depth: Show.sync.depth });
}

export function mockTMDBShowUpdates(
    seasons: Seasons,
    options: { status?: string; airDate?: Date } = {},
): MockInstance<TMDBService['getShowUpdates']> {
    return vi.spyOn(TMDB.requireInstance(), 'getShowUpdates').mockImplementation(async (_, numbers) => ({
        details: {
            status: options.status ?? 'Returning Series',
            last_air_date: '2020-01-01',
            number_of_seasons: Object.keys(seasons).length,
            number_of_episodes: Object.values(seasons).reduce((total, count) => total + count, 0),
            seasons: Object.entries(seasons).map(([number, count]) => ({
                id: Number(number),
                name: `Season ${number}`,
                season_number: Number(number),
                episode_count: count,
                air_date: null,
            })),
        },
        seasons: numbers
            .filter((number) => number in seasons)
            .map((number) => ({
                season_number: number,
                episodes: tmdbEpisodes(number, seasons[number] ?? 0, options.airDate),
            })),
    }));
}

export async function createShow(
    tmdbId: number,
    seasons: Seasons,
    options: ShowOptions = {},
): Promise<ModelWithUrl<Show>> {
    const total = Object.values(seasons).reduce((sum, count) => sum + count, 0);
    const show = new Show({
        name: `Show ${tmdbId}`,
        externalUrls: [tmdbShowUrl(tmdbId)],
        endDate: options.endDate,
        _numberOfSeasons: Object.keys(seasons).length,
        _numberOfEpisodes: total,
    });

    show.mintUrl();
    show.setWatchingStatus(options.status ?? 'watching');
    await show.save();

    for (const [number, count] of Object.entries(seasons)) {
        const season = await show.relatedSeasons.create({ number: Number(number) });

        for (const { name, episode_number, air_date } of tmdbEpisodes(Number(number), count)) {
            const episode = await season.relatedEpisodes.create({
                name,
                number: episode_number,
                publishedAt: options.airDates?.[episode_number - 1] ?? new Date(air_date),
            });

            (options.watched ?? true) && (await episode.watch());
        }
    }

    await show.save();

    return Show.findOrFail(show.requireUrl());
}
