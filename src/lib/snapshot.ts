import { isTruthy, required } from '@noeldemartin/utils';

import { genreKey, type GenreKey, type KnownGenreName } from '@/lib/genres';
import { personFilterKey } from '@/lib/media';
import type Movie from '@/models/Movie';
import type { PersonCredit } from '@/models/Person';
import type Show from '@/models/Show';
import type { ShowWatchingStatus } from '@/models/ShowWatching';
import type { MovieWatchingStatus } from '@/models/WatchAction';

import { getAchievementsStats, type AchievementsStats } from './achievements';
import { countEntries } from './count';
import { TMDB_NO_LANGUAGE } from './tmdb';

const SUPERFLUOUS_GENRES: KnownGenreName[] = [
    'Action & Adventure',
    'TV Movie',
    'Action',
    'Adventure',
    'Comedy',
    'Drama',
    'Music',
    'Thriller',
];

const SUPERFLUOUS_GENRE_KEYS = new Set(SUPERFLUOUS_GENRES.map(genreKey));

function sortedEntries<T>(items: T[]): MediaStatsEntry<T>[] {
    return Array.from(countEntries(items).entries())
        .map(([key, count]) => ({ key, count }))
        .sort((a, b) => b.count - a.count);
}

export function getMovieSnapshot(movie: Movie): MovieSnapshot {
    return {
        title: movie.title,
        genreKeys: movie.genreKeys,
        countryCodes: movie.countryCodes,
        languages: movie.languages,
        releaseYear: movie.releaseYear,
        releaseDate: movie.releaseDate ?? null,
        makers: movie.credits.value?.directors ?? [],
        cast: movie.credits.value?.cast ?? [],
        watchingStatus: movie.watchingStatus,
        watchedAt: movie.watchedAt,
        watchCount: movie.watchCount,
        runtimeMinutes: movie.runtimeMinutes ?? 0,
    };
}

export function getShowSnapshot(show: Show): ShowSnapshot {
    const watchProgress = show.watchProgress.value;

    return {
        name: show.name,
        genreKeys: show.genreKeys,
        countryCodes: show.countryCodes,
        languages: show.languages,
        releaseYear: show.releaseYear,
        makers: show.credits.value?.creators ?? [],
        cast: show.credits.value?.cast ?? [],
        watchingStatus: show.watchingStatus,
        episodesWatched: watchProgress?.watchedEpisodes ?? 0,
        seasonsWatched: watchProgress?.watchedSeasons ?? 0,
    };
}

function sortedPeople(people: PersonCredit[]): MediaStatsEntry<PersonCredit>[] {
    const credits = new Map<string, PersonCredit>();
    const keys = people
        .map((person) => {
            const key = personFilterKey(person);

            if (key) {
                credits.set(key, person);
            }

            return key;
        })
        .filter(isTruthy);

    return sortedEntries(keys).map(({ key, count }) => ({ key: required(credits.get(key)), count }));
}

function topEntries<T>(entries: MediaStatsEntry<T>[]): MediaStatsEntry<T>[] {
    return entries.slice(0, TOP_ENTRIES_LIMIT);
}

function topPeople(entries: MediaStatsEntry<PersonCredit>[]): MediaStatsEntry<PersonCredit>[] {
    const topIdentifiedPeople = entries
        .filter((entry) => entry.key.tmdbId !== null)
        .slice(0, TOP_IDENTIFIED_PEOPLE_LIMIT);

    return entries.filter((entry, index) => index < TOP_ENTRIES_LIMIT || topIdentifiedPeople.includes(entry));
}

function compactMediaStats(stats: MediaStats): MediaStats {
    return {
        titles: stats.titles,
        genres: stats.genres,
        countries: topEntries(stats.countries),
        languages: topEntries(stats.languages),
        makers: topPeople(stats.makers),
        cast: topPeople(stats.cast),
        decades: topEntries(stats.decades),
    };
}

function getMediaStats(titles: MediaSnapshot[]): MediaStats {
    return {
        titles: titles.length,
        genres: sortedEntries(
            titles.flatMap((title) => title.genreKeys).filter((key) => !SUPERFLUOUS_GENRE_KEYS.has(key)),
        ),
        countries: sortedEntries(titles.flatMap((title) => title.countryCodes)),
        languages: sortedEntries(
            titles.flatMap((title) => title.languages).filter((language) => language !== TMDB_NO_LANGUAGE),
        ),
        makers: sortedPeople(titles.flatMap((title) => title.makers)),
        cast: sortedPeople(titles.flatMap((title) => title.cast)),
        decades: sortedEntries(
            titles.map((title) => title.releaseYear && Math.floor(title.releaseYear / 10) * 10).filter(isTruthy),
        ),
    };
}

function getPrefersAnime(titles: MediaSnapshot[]): boolean {
    const anime = genreKey('Anime');
    const animation = genreKey('Animation');
    const animeCount = titles.filter((title) => title.genreKeys.includes(anime)).length;
    const plainAnimationCount = titles.filter(
        (title) => title.genreKeys.includes(animation) && !title.genreKeys.includes(anime),
    ).length;

    return animeCount > plainAnimationCount;
}

export const TOP_ENTRIES_LIMIT = 10;

export const TOP_IDENTIFIED_PEOPLE_LIMIT = 2;

export const MediaTypes = ['all', 'movies', 'shows'] as const;

export type MediaType = (typeof MediaTypes)[number];

export interface StatsSnapshot {
    counts: {
        movies: {
            [status in MovieWatchingStatus]: number;
        };
        shows: {
            [status in ShowWatchingStatus]: number;
        };
    };
    episodesWatched: number;
    moviesWatchTimeMinutes: number;
    prefersAnime: boolean;
    achievements: AchievementsStats;
    mediaStats: {
        [type in MediaType]: MediaStats;
    };
}

export interface MediaStats {
    titles: number;
    genres: MediaStatsEntry<GenreKey>[];
    countries: MediaStatsEntry<string>[];
    languages: MediaStatsEntry<string>[];
    makers: MediaStatsEntry<PersonCredit>[];
    cast: MediaStatsEntry<PersonCredit>[];
    decades: MediaStatsEntry<number>[];
}

export interface MediaStatsEntry<T> {
    key: T;
    count: number;
}

export interface ChartEntry {
    key: string;
    label: string;
    value: number;
}

export interface MediaSnapshot {
    genreKeys: GenreKey[];
    countryCodes: string[];
    languages: string[];
    releaseYear: number | null;
    makers: PersonCredit[];
    cast: PersonCredit[];
}

export interface MovieSnapshot extends MediaSnapshot {
    title: string;
    releaseDate: Date | null;
    watchingStatus: MovieWatchingStatus;
    watchedAt: Date | null;
    watchCount: number;
    runtimeMinutes: number;
}

export interface ShowSnapshot extends MediaSnapshot {
    name: string;
    watchingStatus: ShowWatchingStatus;
    episodesWatched: number;
    seasonsWatched: number;
}

export function getStartedShowsCount(snapshot: Pick<StatsSnapshot, 'counts'>): number {
    const { watching, completed, dropped } = snapshot.counts.shows;

    return watching + completed + dropped;
}

export function getShowsCount(snapshot: Pick<StatsSnapshot, 'counts'>): number {
    return getStartedShowsCount(snapshot) + snapshot.counts.shows.pending;
}

export function getStatsSnapshot(movies: Movie[], shows: Show[]): StatsSnapshot {
    return summarizeSnapshots(movies.map(getMovieSnapshot), shows.map(getShowSnapshot));
}

export function summarizeSnapshots(movies: MovieSnapshot[], shows: ShowSnapshot[]): StatsSnapshot {
    const movieSnapshots: Record<MovieWatchingStatus, MovieSnapshot[]> = {
        watched: [],
        dropped: [],
        pending: [],
    };
    const showSnapshots: Record<ShowWatchingStatus, ShowSnapshot[]> = {
        watching: [],
        pending: [],
        dropped: [],
        completed: [],
    };

    for (const movie of movies) {
        movieSnapshots[movie.watchingStatus].push(movie);
    }

    for (const show of shows) {
        showSnapshots[show.watchingStatus].push(show);
    }

    const watchedMovies = movieSnapshots.watched;
    const allShows = Object.values(showSnapshots).flat();
    const startedShows = [...showSnapshots.watching, ...showSnapshots.completed, ...showSnapshots.dropped];
    const watchedTitles = [...watchedMovies, ...startedShows];
    const allStats = getMediaStats(watchedTitles);

    return {
        counts: {
            movies: {
                watched: movieSnapshots.watched.length,
                dropped: movieSnapshots.dropped.length,
                pending: movieSnapshots.pending.length,
            },
            shows: {
                watching: showSnapshots.watching.length,
                pending: showSnapshots.pending.length,
                dropped: showSnapshots.dropped.length,
                completed: showSnapshots.completed.length,
            },
        },
        episodesWatched: allShows.reduce((total, show) => total + show.episodesWatched, 0),
        moviesWatchTimeMinutes: watchedMovies.reduce(
            (total, movie) => total + movie.runtimeMinutes * movie.watchCount,
            0,
        ),
        prefersAnime: getPrefersAnime(watchedTitles),
        achievements: getAchievementsStats(watchedMovies, allShows, allStats),
        mediaStats: {
            all: compactMediaStats(allStats),
            movies: compactMediaStats(getMediaStats(watchedMovies)),
            shows: compactMediaStats(getMediaStats(startedShows)),
        },
    };
}
