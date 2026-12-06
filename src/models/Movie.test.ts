import { requireEngine } from 'soukai-bis';
import { describe, expect, it, vi } from 'vite-plus/test';

import PerformanceRole from '@/models/PerformanceRole';
import Person from '@/models/Person';

import Movie from './Movie';
import { MOVIE_WATCHING_STATUSES } from './WatchAction';

describe('Movie model', () => {
    function movie(externalUrls: string[]): Movie {
        return new Movie({ title: 'Test Movie', externalUrls });
    }

    it('Parses TMDB urls', () => {
        expect(movie(['https://www.themoviedb.org/movie/550']).tmdbId).toBe(550);
        expect(movie(['https://www.themoviedb.org/movie/550/']).tmdbId).toBe(550);
        expect(movie(['https://www.themoviedb.org/movie/550-fight-club']).tmdbId).toBe(550);
        expect(movie(['https://www.themoviedb.org/tv/1396-breaking-bad']).tmdbId).toBeNull();
        expect(movie(['https://www.imdb.com/title/tt0137523/']).tmdbId).toBeNull();
        expect(movie(['https://www.themoviedb.org/tv/1396']).tmdbId).toBeNull();
        expect(movie([]).tmdbId).toBeNull();
    });

    it('Parses IMDb urls', () => {
        expect(movie(['https://www.imdb.com/title/tt0137523']).imdbId).toBe('tt0137523');
        expect(movie(['https://www.imdb.com/title/tt0137523/']).imdbId).toBe('tt0137523');
        expect(movie(['https://www.imdb.com/title/tt0137523?ref_=nv_sr_srsg_0']).imdbId).toBe('tt0137523');
        expect(movie(['https://www.imdb.com/title/tt0137523#main']).imdbId).toBe('tt0137523');
        expect(movie(['https://www.themoviedb.org/movie/550']).imdbId).toBeNull();
        expect(movie([]).imdbId).toBeNull();
    });

    it('Parses Wikidata urls', () => {
        expect(movie(['http://www.wikidata.org/entity/Q190050']).wikidataId).toBe('Q190050');
        expect(movie(['https://www.wikidata.org/wiki/Q190050']).wikidataId).toBe('Q190050');
        expect(movie(['https://www.wikidata.org/wiki/Q190050#P345']).wikidataId).toBe('Q190050');
        expect(movie(['https://www.wikidata.org/wiki/Property:P345']).wikidataId).toBeNull();
        expect(movie(['https://www.imdb.com/title/tt0137523/']).wikidataId).toBeNull();
        expect(movie([]).wikidataId).toBeNull();
    });

    it('Parses both TMDB and IMDb urls', () => {
        const instance = movie(['https://www.themoviedb.org/movie/550', 'https://www.imdb.com/title/tt0137523/']);

        expect(instance.tmdbId).toBe(550);
        expect(instance.imdbId).toBe('tt0137523');
    });

    it('Parses genre keys from genre urls', () => {
        const instance = new Movie({
            title: 'Test Movie',
            genreUrls: [
                'https://www.themoviedb.org/genre/28',
                'https://www.themoviedb.org/genre/878',
                'http://www.wikidata.org/entity/Q842256',
            ],
        });

        expect(instance.genreKeys).toEqual(['tmdb:28', 'tmdb:878', 'wikidata:Q842256']);
    });

    it('Parses runtime minutes from duration', () => {
        const withDuration = new Movie({ title: 'Test Movie', duration: 'PT136M' });
        const withoutDuration = new Movie({ title: 'Test Movie' });

        expect(withDuration.runtimeMinutes).toBe(136);
        expect(withoutDuration.runtimeMinutes).toBeNull();
    });

    it('Parses country codes from country urls', () => {
        const instance = new Movie({
            title: 'Test Movie',
            countryUrls: ['http://www.wikidata.org/entity/Q30', 'http://www.wikidata.org/entity/Q145'],
        });

        expect(instance.countryCodes).toEqual(['US', 'GB']);
    });

    it('Computes credits from cast and directors', async () => {
        const instance = new Movie({ url: 'local://movies/test-movie#it', title: 'Test Movie' });
        const keanu = Person.fromTMDB({ id: 6384, name: 'Keanu Reeves', profile_path: null });
        const role = instance.relatedCast.attach(new PerformanceRole({ actorUrl: keanu.mintUrl() }));

        role.relatedActor.attach(keanu);
        instance.relatedDirectors.attach(new Person({ name: 'Lana Wachowski' }));

        expect(await instance.credits.updateValue({ useCache: false, loadRelations: false })).toEqual({
            directors: [{ tmdbId: null, name: 'Lana Wachowski' }],
            cast: [{ tmdbId: 6384, name: 'Keanu Reeves' }],
        });
    });

    it('Changes watching status', () => {
        const watchedAt = new Date('2024-01-01');
        const droppedAt = new Date('2024-02-01');
        const instance = new Movie({ url: 'local://movies/test-movie#it', title: 'Test Movie' });

        instance.setWatchingStatus('watched', watchedAt);

        expect(instance.watchingStatus).toBe('watched');
        expect(instance.watchedAt).toEqual(watchedAt);
        expect(instance.droppedAt).toBeNull();

        instance.setWatchingStatus('dropped', droppedAt);

        expect(instance.watchingStatus).toBe('dropped');
        expect(instance.watchedAt).toBeNull();
        expect(instance.droppedAt).toEqual(droppedAt);

        instance.setWatchingStatus('pending');

        expect(instance.watchingStatus).toBe('pending');
        expect(instance.watchedAt).toBeNull();
        expect(instance.droppedAt).toBeNull();
        expect(instance.watchActions).toHaveLength(1);
        expect(instance.watchActions?.[0]?.statusUrl).toBe('https://schema.org/PotentialActionStatus');
        expect(instance.watchActions?.[0]?.endTime).toBeUndefined();
    });

    it('Treats watch actions without status as watched', () => {
        const watchedAt = new Date('2024-01-01');
        const instance = new Movie({ url: 'local://movies/test-movie#it', title: 'Test Movie' });

        instance.relatedWatchActions.attach({ endTime: new Date('2024-03-01') });
        instance.relatedWatchActions.attach({ endTime: watchedAt });

        expect(instance.watchingStatus).toBe('watched');
        expect(instance.watchedAt).toEqual(watchedAt);

        instance.setWatchingStatus('dropped');

        expect(instance.watchingStatus).toBe('dropped');
        expect(instance.watchActions).toHaveLength(1);
    });

    it('Adds rewatches', () => {
        const laterWatch = new Date('2024-03-01');
        const earlierWatch = new Date('2024-01-01');
        const instance = new Movie({ url: 'local://movies/test-movie#it', title: 'Test Movie' });

        instance.setWatchingStatus('dropped');
        instance.addWatch(laterWatch);

        expect(instance.watchActions).toHaveLength(1);
        expect(instance.watchCount).toBe(1);

        instance.addWatch(earlierWatch);
        instance.setWatchingStatus('watched');

        expect(instance.watchingStatus).toBe('watched');
        expect(instance.watchActions).toHaveLength(2);
        expect(instance.watchCount).toBe(2);
        expect(instance.watchedAt).toEqual(earlierWatch);
        expect(instance.watches.map((watch) => watch.endTime)).toEqual([earlierWatch, laterWatch]);
    });

    it('Discards rewatches when changing watching status', () => {
        const droppedAt = new Date('2024-04-01');
        const instance = new Movie({ url: 'local://movies/test-movie#it', title: 'Test Movie' });

        instance.addWatch(new Date('2024-01-01'));
        instance.addWatch(new Date('2024-02-01'));
        instance.setWatchingStatus('dropped', droppedAt);

        expect(instance.watchingStatus).toBe('dropped');
        expect(instance.watchCount).toBe(0);
        expect(instance.watchActions).toHaveLength(1);
        expect(instance.droppedAt).toEqual(droppedAt);
    });

    it('Infers watched date from the first dated watch', () => {
        const watchedAt = new Date('2024-01-01');
        const instance = new Movie({ url: 'local://movies/test-movie#it', title: 'Test Movie' });

        instance.addWatch(watchedAt);
        instance.relatedWatchActions.attach({ statusUrl: MOVIE_WATCHING_STATUSES.watched });

        expect(instance.watchCount).toBe(2);
        expect(instance.watchedAt).toEqual(watchedAt);
    });

    it('Deletes relations in a single write', async () => {
        const engine = requireEngine();
        const movie = new Movie({ title: 'Alien' });

        movie.mintUrl();

        const director = movie.relatedDirectors.attach(new Person({ name: 'Ridley Scott' }), { mintUrl: true });
        const role = movie.relatedCast.attach(new PerformanceRole({ actorUrl: director.requireUrl() }), {
            mintUrl: true,
        });

        role.relatedActor.attach(director);
        movie.setWatchingStatus('watched');
        movie.setRating(8);
        movie.setNotes('Classic');

        await movie.save();

        const updateDocumentSpy = vi.spyOn(engine, 'updateDocument');

        await (await Movie.findOrFail(movie.requireUrl())).delete();

        const document = await engine.readDocument(movie.requireDocumentUrl());
        const types = document.statements(undefined, 'rdf:type').map((statement) => statement.object.value);

        expect(updateDocumentSpy).toHaveBeenCalledTimes(1);
        expect(types).toHaveLength(7);
        expect(new Set(types)).toEqual(new Set(['https://vocab.noeldemartin.com/crdt/Tombstone']));
    });

    it('Removes ratings', async () => {
        const engine = requireEngine();
        const movie = new Movie({ title: 'Alien' });

        movie.mintUrl();
        movie.setRating(8);

        await movie.save();

        const freshMovie = await Movie.findOrFail(movie.requireUrl());

        freshMovie.setRating(null);

        await freshMovie.save();

        const document = await engine.readDocument(movie.requireDocumentUrl());
        const types = document.statements(undefined, 'rdf:type').map((statement) => statement.object.value);

        expect(freshMovie.rating).toBeNull();
        expect(types).not.toContain('https://schema.org/Review');
        expect(types).not.toContain('https://schema.org/Rating');
        expect(types.filter((type) => type === 'https://vocab.noeldemartin.com/crdt/Tombstone')).toHaveLength(2);
    });
});
