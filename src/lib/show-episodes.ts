import { parseDate } from '@noeldemartin/utils';
import type { GetModelInput } from 'soukai-bis';

import type Episode from '@/models/Episode';
import Season from '@/models/Season';
import type Show from '@/models/Show';
import type { TMDBEpisode, TMDBSeasonEpisodes, TMDBShowDetails } from '@/services/TMDB';

const FINISHED_TMDB_STATUSES = ['Ended', 'Canceled'];

function attachSeason(show: Show, attributes: GetModelInput<typeof Season>): Season {
    const season = new Season(attributes);

    season.mintUrl({
        documentUrl: show.requireDocumentUrl(),
        documentExists: true,
        resourceHash: `season-${season.number}`,
    });

    return show.relatedSeasons.attach(season);
}

function getEpisodeAttributes(episode: TMDBEpisode): GetModelInput<typeof Episode> {
    return {
        name: episode.name,
        number: episode.episode_number,
        publishedAt: episode.air_date ? new Date(episode.air_date) : undefined,
    };
}

export interface ShowState {
    ended: boolean;
    episodesCount: number;
    pendingCount: number;
}

export function attachEpisodeWithSeasonUrl(season: Season, tmdbEpisode: TMDBEpisode): Episode {
    const episode = season.relatedEpisodes.attach(getEpisodeAttributes(tmdbEpisode));

    episode.mintUrl();

    return episode;
}

export function getSeasonAttributes(season: Pick<TMDBSeasonEpisodes, 'season_number'>): GetModelInput<typeof Season> {
    return {
        number: season.season_number,
    };
}

export function getShowEndDate(details: Pick<TMDBShowDetails, 'status' | 'last_air_date'>): Date | undefined {
    if (!details.status || !FINISHED_TMDB_STATUSES.includes(details.status)) {
        return undefined;
    }

    return parseDate(details.last_air_date) ?? undefined;
}

export function getShowState(show: Show): ShowState {
    return {
        ended: !!show.endDate,
        episodesCount: show.regularEpisodes.length,
        pendingCount: show.regularEpisodes.filter((episode) => episode.publishedAt && !episode.watched).length,
    };
}

export function hasWatchedAllEpisodes(show: Show): boolean {
    return show.regularEpisodes.length > 0 && show.regularEpisodes.every((episode) => !!episode.watched);
}

export async function restoreRelationsUnloadedWhileFetching(show: Show): Promise<void> {
    await show.loadAllRelationsIfUnloaded();
}

export async function saveShowSeasons(show: Show, seasons: TMDBSeasonEpisodes[]): Promise<void> {
    for (const tmdbSeason of seasons) {
        const seasonAttributes = getSeasonAttributes(tmdbSeason);
        const season =
            show.seasons?.find((season) => season.number === tmdbSeason.season_number) ??
            attachSeason(show, seasonAttributes);

        season.setAttributes(seasonAttributes);

        for (const tmdbEpisode of tmdbSeason.episodes) {
            const episode = season.episodes?.find((episode) => episode.number === tmdbEpisode.episode_number);

            if (episode) {
                episode.setAttributes(getEpisodeAttributes(tmdbEpisode));
            } else {
                attachEpisodeWithSeasonUrl(season, tmdbEpisode);
            }
        }

        await Promise.all(season.relatedEpisodes.getLoadedModels().map((episode) => episode.save()));
        await season.save();
    }

    await show.save();
}

export async function updateStatusAfterChanges(show: Show, previous: ShowState): Promise<void> {
    const current = getShowState(show);
    const hadEpisodes = previous.episodesCount > 0;
    const hasNewPendingEpisodes = hadEpisodes && current.pendingCount > previous.pendingCount;
    const hasJustEnded = current.ended && !previous.ended;

    if (show.watchingStatus === 'completed' && hasNewPendingEpisodes) {
        await show.updateWatchingStatus('watching');

        return;
    }

    if (show.watchingStatus === 'watching' && hasJustEnded && hasWatchedAllEpisodes(show)) {
        await show.updateWatchingStatus('completed');
    }
}
