import { arrayGroupBy, arraySorted, isTruthy } from '@noeldemartin/utils';

import { genreKey, type GenreKey } from '@/lib/genres';
import { personFilterKey } from '@/lib/media';
import type { MediaStats, MovieSnapshot, ShowSnapshot } from '@/lib/snapshot';

const MAX_MOVIES_WATCHED_IN_A_DAY = 10;
const MAX_MINUTES_WATCHED_IN_A_DAY = 24 * 60;

function releaseDayKey(date: Date): string {
    return date.toISOString().slice(0, 10);
}

function watchedDayKey(date: Date): string {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

function arrayMax<T>(items: T[], selector: (item: T) => number): T | null {
    const firstItem = items[0];

    if (!firstItem) {
        return null;
    }

    return items.reduce((max, item) => (selector(item) > selector(max) ? item : max), firstItem);
}

function detailsTitles(movies: MovieSnapshot[]): string[] {
    return movies.slice(0, MAX_DETAILS_TITLES).map((movie) => movie.title);
}

function getPlausiblyDatedMovies(movies: MovieSnapshot[]): MovieSnapshot[] {
    const days = arrayGroupBy(
        movies.filter((movie): movie is MovieSnapshot & { watchedAt: Date } => !!movie.watchedAt),
        (movie) => watchedDayKey(movie.watchedAt),
    );

    return Object.values(days)
        .filter(isTruthy)
        .filter(
            (dayMovies) =>
                dayMovies.length <= MAX_MOVIES_WATCHED_IN_A_DAY &&
                dayMovies.reduce((minutes, movie) => minutes + movie.runtimeMinutes, 0) <= MAX_MINUTES_WATCHED_IN_A_DAY,
        )
        .flat();
}

function getFirstPremieredMovie(movies: MovieSnapshot[]): MovieSnapshot | null {
    const premiered = movies.filter(
        (movie) =>
            movie.watchedAt && movie.releaseDate && watchedDayKey(movie.watchedAt) <= releaseDayKey(movie.releaseDate),
    );

    return arraySorted(premiered, 'watchedAt', 'asc')[0] ?? null;
}

function getBiggestMakerMarathon(movies: MovieSnapshot[]): MovieSnapshot[] {
    const marathons = new Map<string, MovieSnapshot[]>();

    for (const movie of movies) {
        const watchedAt = movie.watchedAt;

        if (!watchedAt) {
            continue;
        }

        for (const maker of movie.makers.map(personFilterKey).filter(isTruthy)) {
            const key = `${watchedDayKey(watchedAt)}|${maker}`;

            marathons.set(key, [...(marathons.get(key) ?? []), movie]);
        }
    }

    return Array.from(marathons.values()).reduce<MovieSnapshot[]>(
        (biggest, marathon) => (marathon.length > biggest.length ? marathon : biggest),
        [],
    );
}

function getGenreMoviesInMonth(movies: MovieSnapshot[], genre: GenreKey, month: number): MovieSnapshot[] {
    return arraySorted(
        movies.filter((movie) => movie.watchedAt?.getMonth() === month && movie.genreKeys.includes(genre)),
        'watchedAt',
        'asc',
    );
}

export const MAX_DETAILS_TITLES = 5;

export interface AchievementsStats {
    watchedMovies: number;
    watchedEpisodes: number;
    countries: number;
    languages: number;
    genres: number;
    decades: number;
    longestMovieMinutes: number;
    longestMovieTitle: string | null;
    mostSeasonsWatched: number;
    mostSeasonsWatchedShowName: string | null;
    mostSameDirectorMoviesInADay: number;
    marathonMovieTitles: string[];
    premieredMovieTitle: string | null;
    spookySeasonCount: number;
    spookySeasonMovieTitles: string[];
    jingleBellsCount: number;
    jingleBellsMovieTitles: string[];
}

export function getAchievementsStats(
    watchedMovies: MovieSnapshot[],
    shows: ShowSnapshot[],
    all: MediaStats,
): AchievementsStats {
    const datedMovies = getPlausiblyDatedMovies(watchedMovies);
    const longestMovie = arrayMax(watchedMovies, (movie) => movie.runtimeMinutes);
    const mostWatchedShow = arrayMax(shows, (show) => show.seasonsWatched);
    const marathon = arraySorted(getBiggestMakerMarathon(datedMovies), 'watchedAt', 'asc');
    const spookySeason = getGenreMoviesInMonth(datedMovies, genreKey('Horror'), 9);
    const jingleBells = getGenreMoviesInMonth(datedMovies, genreKey('Christmas'), 11);

    return {
        watchedMovies: watchedMovies.length,
        watchedEpisodes: shows.reduce((total, show) => total + show.episodesWatched, 0),
        countries: all.countries.length,
        languages: all.languages.length,
        genres: all.genres.length,
        decades: all.decades.length,
        longestMovieMinutes: longestMovie?.runtimeMinutes ?? 0,
        longestMovieTitle: longestMovie?.title ?? null,
        mostSeasonsWatched: mostWatchedShow?.seasonsWatched ?? 0,
        mostSeasonsWatchedShowName: mostWatchedShow?.name ?? null,
        mostSameDirectorMoviesInADay: marathon.length,
        marathonMovieTitles: detailsTitles(marathon),
        premieredMovieTitle: getFirstPremieredMovie(datedMovies)?.title ?? null,
        spookySeasonCount: spookySeason.length,
        spookySeasonMovieTitles: detailsTitles(spookySeason),
        jingleBellsCount: jingleBells.length,
        jingleBellsMovieTitles: detailsTitles(jingleBells),
    };
}
