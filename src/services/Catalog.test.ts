import type { ModelWithUrl } from 'soukai-bis';
import { describe, expect, it, vi } from 'vite-plus/test';

import { tmdbMovieUrl, tmdbPersonUrl, tmdbShowUrl } from '@/lib/tmdb';
import Movie from '@/models/Movie';
import PerformanceRole from '@/models/PerformanceRole';
import Person from '@/models/Person';
import Show from '@/models/Show';

import Catalog from './Catalog';
import { createShow } from './testing/helpers';
import TMDB from './TMDB';
import type { TMDBMovieWithStaff, TMDBPerson, TMDBSeasonDetails, TMDBShowWithStaff } from './TMDB';

describe('Catalog service', () => {
    const ripley: TMDBPerson = { id: 10205, name: 'Sigourney Weaver' };

    function tmdbMovie(staff: { cast?: TMDBPerson[]; directors?: TMDBPerson[] }): TMDBMovieWithStaff {
        return {
            id: 348,
            title: 'Alien',
            overview: '',
            poster_path: null,
            release_date: '1979-05-25',
            runtime: 117,
            genres: [],
            keywords: [],
            origin_country: [],
            production_countries: [],
            spoken_languages: [],
            cast: staff.cast?.map((person) => ({ ...person, characters: [] })) ?? [],
            directors: staff.directors ?? [],
        } as unknown as TMDBMovieWithStaff;
    }

    function tmdbShow(staff: { cast?: TMDBPerson[]; creators?: TMDBPerson[] }): TMDBShowWithStaff {
        return {
            id: 1396,
            name: 'Breaking Bad',
            overview: '',
            poster_path: null,
            backdrop_path: null,
            first_air_date: '2008-01-20',
            genres: [],
            keywords: [],
            origin_country: [],
            production_countries: [],
            spoken_languages: [],
            seasons: [],
            cast: staff.cast?.map((person) => ({ ...person, characters: [] })) ?? [],
            creators: staff.creators ?? [],
        } as unknown as TMDBShowWithStaff;
    }

    function mockTMDBShow(
        details: TMDBShowWithStaff,
        seasons: { season: TMDBShowWithStaff['seasons'][number]; details: TMDBSeasonDetails }[] = [],
    ): void {
        vi.spyOn(TMDB.requireInstance(), 'getShow').mockResolvedValue({
            details,
            externalIds: { imdb_id: null },
            seasons,
        });
    }

    async function createShowWithSharedPerson(): Promise<{ show: ModelWithUrl<Show>; person: Person }> {
        const show = new Show({ name: 'Breaking Bad', externalUrls: [tmdbShowUrl(1396)] });

        show.mintUrl();

        const person = show.relatedCreators.attach(Person.fromTMDB(ripley), { mintUrl: true });
        const role = show.relatedCast.attach(new PerformanceRole({ actorUrl: person.requireUrl() }), {
            mintUrl: true,
        });

        role.relatedActor.attach(person);

        await show.save();

        const freshShow = await Show.findOrFail(show.requireUrl());

        await freshShow.loadRelation('cast');
        await freshShow.loadRelation('creators');

        return { show: freshShow, person };
    }

    async function createMovieWithSharedPerson(): Promise<{ movie: ModelWithUrl<Movie>; person: Person }> {
        const movie = new Movie({ title: 'Alien', externalUrls: [tmdbMovieUrl(348)] });

        movie.mintUrl();

        const person = movie.relatedDirectors.attach(Person.fromTMDB(ripley), { mintUrl: true });
        const role = movie.relatedCast.attach(new PerformanceRole({ actorUrl: person.requireUrl() }), {
            mintUrl: true,
        });

        role.relatedActor.attach(person);

        await movie.save();

        const freshMovie = await Movie.findOrFail(movie.requireUrl());

        await freshMovie.loadRelation('cast');
        await freshMovie.loadRelation('directors');

        return { movie: freshMovie, person };
    }

    it('Keeps stale actors that are still directors', async () => {
        const { movie, person } = await createMovieWithSharedPerson();

        vi.spyOn(TMDB.requireInstance(), 'getMovie').mockResolvedValue(tmdbMovie({ directors: [ripley] }));

        await Catalog.sync(movie);

        const freshMovie = await Movie.findOrFail(movie.url);

        await freshMovie.loadRelation('cast');
        await freshMovie.loadRelation('directors');

        expect(freshMovie.cast).toHaveLength(0);
        expect(freshMovie.directors?.map((director) => director.url)).toEqual([person.url]);
    });

    it('Keeps stale directors that are still actors', async () => {
        const { movie, person } = await createMovieWithSharedPerson();

        vi.spyOn(TMDB.requireInstance(), 'getMovie').mockResolvedValue(tmdbMovie({ cast: [ripley] }));

        await Catalog.sync(movie);

        const freshMovie = await Movie.findOrFail(movie.url);

        await freshMovie.loadRelation('cast');
        await freshMovie.loadRelation('directors');

        expect(freshMovie.directors).toHaveLength(0);
        expect(freshMovie.cast?.map((role) => role.actor?.url)).toEqual([person.url]);
        expect(freshMovie.cast?.[0]?.actor?.externalUrls).toEqual([tmdbPersonUrl(ripley.id)]);
    });

    it('Deletes stale persons', async () => {
        const { movie, person } = await createMovieWithSharedPerson();

        vi.spyOn(TMDB.requireInstance(), 'getMovie').mockResolvedValue(tmdbMovie({}));

        await Catalog.sync(movie);

        const freshMovie = await Movie.findOrFail(movie.url);

        await freshMovie.loadRelation('cast');
        await freshMovie.loadRelation('directors');

        expect(freshMovie.cast).toHaveLength(0);
        expect(freshMovie.directors).toHaveLength(0);
        expect(await Person.find(person.requireUrl())).toBeNull();
    });

    it('Keeps stale show actors that are still creators', async () => {
        const { show, person } = await createShowWithSharedPerson();

        mockTMDBShow(tmdbShow({ creators: [ripley] }));

        await Catalog.sync(show);

        const freshShow = await Show.findOrFail(show.url);

        await freshShow.loadRelation('cast');
        await freshShow.loadRelation('creators');

        expect(freshShow.cast).toHaveLength(0);
        expect(freshShow.creators?.map((creator) => creator.url)).toEqual([person.url]);
    });

    it('Keeps stale show creators that are still actors', async () => {
        const { show, person } = await createShowWithSharedPerson();

        mockTMDBShow(tmdbShow({ cast: [ripley] }));

        await Catalog.sync(show);

        const freshShow = await Show.findOrFail(show.url);

        await freshShow.loadRelation('cast');
        await freshShow.loadRelation('creators');

        expect(freshShow.creators).toHaveLength(0);
        expect(freshShow.cast?.map((role) => role.actor?.url)).toEqual([person.url]);
    });

    it('Syncs movie external urls', async () => {
        const { movie } = await createMovieWithSharedPerson();

        vi.spyOn(TMDB.requireInstance(), 'getMovie').mockResolvedValue({
            ...tmdbMovie({}),
            imdb_id: 'tt0078748',
            external_ids: { wikidata_id: 'Q103569' },
        });

        await Catalog.sync(movie);

        const freshMovie = await Movie.findOrFail(movie.url);

        expect(freshMovie.externalUrls).toEqual([
            tmdbMovieUrl(348),
            'https://www.imdb.com/title/tt0078748/',
            'http://www.wikidata.org/entity/Q103569',
        ]);
        expect(freshMovie.wikidataId).toBe('Q103569');
    });

    it('Syncs show external urls', async () => {
        const { show } = await createShowWithSharedPerson();

        vi.spyOn(TMDB.requireInstance(), 'getShow').mockResolvedValue({
            details: tmdbShow({}),
            externalIds: { imdb_id: 'tt0903747', wikidata_id: 'Q1079' },
            seasons: [],
        });

        await Catalog.sync(show);

        const freshShow = await Show.findOrFail(show.url);

        expect(freshShow.externalUrls).toEqual([
            tmdbShowUrl(1396),
            'https://www.imdb.com/title/tt0903747/',
            'http://www.wikidata.org/entity/Q1079',
        ]);
        expect(freshShow.wikidataId).toBe('Q1079');
    });

    it('Syncs shows with relations unloaded while fetching', async () => {
        // Arrange
        const show = await createShow(1396, { 1: 1 });
        const season = { id: 1, season_number: 1, name: 'Season 1' } as TMDBShowWithStaff['seasons'][number];
        const episodes = [1, 2].map((number) => ({
            id: number,
            episode_number: number,
            name: `Episode ${number}`,
            air_date: '2008-01-20',
        }));
        const seasons = [{ season, details: { ...season, episodes } as unknown as TMDBSeasonDetails }];

        vi.spyOn(TMDB.requireInstance(), 'getShow').mockImplementation(async () => {
            show.relatedSeasons.unload();

            return { details: tmdbShow({}), externalIds: { imdb_id: null }, seasons };
        });

        // Act
        await Catalog.sync(show);

        // Assert
        const freshShow = await Show.findOrFail(show.url);

        await freshShow.loadAllRelationsIfUnloaded();

        expect(freshShow.seasons).toHaveLength(1);
        expect(freshShow.regularEpisodes).toHaveLength(2);
        expect(new Set(freshShow.regularEpisodes.map((episode) => episode.number))).toEqual(new Set([1, 2]));
    });

    it('Marks all episodes as watched when importing a completed show', async () => {
        const season1 = {
            id: 1,
            season_number: 1,
            name: 'Season 1',
            episode_count: 2,
        } as unknown as TMDBShowWithStaff['seasons'][number];

        mockTMDBShow(tmdbShow({}), [
            {
                season: season1,
                details: {
                    ...season1,
                    episodes: [
                        { id: 101, episode_number: 1, name: 'Pilot', air_date: '2008-01-20' },
                        { id: 102, episode_number: 2, name: "Cat's in the Bag...", air_date: '2008-01-27' },
                    ],
                } as unknown as TMDBSeasonDetails,
            },
        ]);

        const show = await Catalog.importShowFromTMDB(1396, { watchingStatus: 'completed' });
        const freshShow = await Show.findOrFail(show.url);

        await freshShow.loadAllRelationsIfUnloaded();

        const episodes = freshShow.seasons?.flatMap((season) => season.episodes ?? []) ?? [];

        expect(episodes.map((episode) => episode.getDocumentUrl())).toEqual([
            `${show.getContainerUrl()}season-1/episode-1`,
            `${show.getContainerUrl()}season-1/episode-2`,
        ]);
        expect(episodes.every((episode) => !!episode.watched)).toBe(true);
        expect(freshShow.watchProgress.value?.watchedEpisodes).toBe(2);
    });

    it('Does not mark episodes as watched when importing a watching show', async () => {
        const season1 = {
            id: 1,
            season_number: 1,
            name: 'Season 1',
            episode_count: 2,
        } as unknown as TMDBShowWithStaff['seasons'][number];

        mockTMDBShow(tmdbShow({}), [
            {
                season: season1,
                details: {
                    ...season1,
                    episodes: [
                        { id: 101, episode_number: 1, name: 'Pilot', air_date: '2008-01-20' },
                        { id: 102, episode_number: 2, name: "Cat's in the Bag...", air_date: '2008-01-27' },
                    ],
                } as unknown as TMDBSeasonDetails,
            },
        ]);

        const show = await Catalog.importShowFromTMDB(1396, { watchingStatus: 'watching' });
        const freshShow = await Show.findOrFail(show.url);

        await freshShow.loadAllRelationsIfUnloaded();

        const episodes = freshShow.seasons?.flatMap((season) => season.episodes ?? []) ?? [];

        expect(episodes).toHaveLength(2);
        expect(episodes.every((episode) => !episode.watched)).toBe(true);
        expect(freshShow.watchProgress.value?.watchedEpisodes).toBe(0);
    });
});
