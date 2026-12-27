import { countryUrlFromCode } from '@/lib/countries';
import { minutesToISODuration } from '@/lib/durations';
import { genreUrl, type KnownGenreName } from '@/lib/genres';
import Movie from '@/models/Movie';
import type { PersonCredit } from '@/models/Person';
import Show from '@/models/Show';
import ShowWatching, { SHOW_WATCHING_STATUSES, type ShowWatchingStatus } from '@/models/ShowWatching';
import WatchAction, { MOVIE_WATCHING_STATUSES } from '@/models/WatchAction';

export function makeMovie(
    attributes: {
        title?: string;
        status?: 'watched' | 'pending';
        genres?: KnownGenreName[];
        countryCodes?: string[];
        languages?: string[];
        releaseDate?: Date;
        watchedAt?: Date;
        runtimeMinutes?: number;
        makers?: PersonCredit[];
    } = {},
): Movie {
    const movie = new Movie({
        title: attributes.title ?? 'Movie',
        releaseDate: attributes.releaseDate,
        genreUrls: attributes.genres?.map(genreUrl),
        countryUrls: attributes.countryCodes?.map(countryUrlFromCode).filter((url) => url !== null),
        languages: attributes.languages,
        duration: attributes.runtimeMinutes ? minutesToISODuration(attributes.runtimeMinutes) : undefined,
    });
    const url = movie.mintUrl();

    if (attributes.status !== 'pending') {
        movie.relatedWatchActions.attach(
            new WatchAction({ object: url, statusUrl: MOVIE_WATCHING_STATUSES.watched, endTime: attributes.watchedAt }),
        );
    }

    movie.getComputedAttribute('credits').setValue({ directors: attributes.makers ?? [], cast: [] });

    return movie;
}

export function makeShow(
    attributes: {
        status?: ShowWatchingStatus;
        genres?: KnownGenreName[];
        episodesWatched?: number;
        seasonsWatched?: number;
    } = {},
): Show {
    const show = new Show({ name: 'Show', genreUrls: attributes.genres?.map(genreUrl) });
    const url = show.mintUrl();

    show.relatedWatching.attach(
        new ShowWatching({ showUrl: url, statusUrl: SHOW_WATCHING_STATUSES[attributes.status ?? 'watching'] }),
    );
    show.getComputedAttribute('credits').setValue({ creators: [], cast: [] });
    show.getComputedAttribute('watchProgress').setValue({
        releasedPendingCount: 0,
        nextReleasedEpisode: null,
        unreleasedEpisodes: [],
        watchedEpisodes: attributes.episodesWatched ?? 0,
        watchedSeasons: attributes.seasonsWatched ?? 0,
        lastWatchedAt: null,
    });

    return show;
}
