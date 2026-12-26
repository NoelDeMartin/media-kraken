import { DAY_MILLISECONDS } from '@noeldemartin/utils';
import { requireEngine } from 'soukai-bis';
import { describe, expect, it, vi } from 'vite-plus/test';

import PerformanceRole from '@/models/PerformanceRole';
import Person from '@/models/Person';

import Episode from './Episode';
import EpisodeWatched from './EpisodeWatched';
import Season from './Season';
import Show from './Show';

describe('Show model', () => {
    function show(externalUrls: string[]): Show {
        return new Show({ name: 'Test Show', externalUrls });
    }

    it('Parses TMDB urls', () => {
        expect(show(['https://www.themoviedb.org/tv/1396']).tmdbId).toBe(1396);
        expect(show(['https://www.themoviedb.org/tv/1396/']).tmdbId).toBe(1396);
        expect(show(['https://www.themoviedb.org/tv/1396-breaking-bad']).tmdbId).toBe(1396);
        expect(show(['https://www.themoviedb.org/movie/550-fight-club']).tmdbId).toBeNull();
        expect(show(['https://www.imdb.com/title/tt0903747/']).tmdbId).toBeNull();
        expect(show(['https://www.themoviedb.org/movie/550']).tmdbId).toBeNull();
        expect(show([]).tmdbId).toBeNull();
    });

    it('Parses IMDb urls', () => {
        expect(show(['https://www.imdb.com/title/tt0903747']).imdbId).toBe('tt0903747');
        expect(show(['https://www.imdb.com/title/tt0903747/']).imdbId).toBe('tt0903747');
        expect(show(['https://www.imdb.com/title/tt0903747?ref_=nv_sr_srsg_0']).imdbId).toBe('tt0903747');
        expect(show(['https://www.imdb.com/title/tt0903747#episodes']).imdbId).toBe('tt0903747');
        expect(show([]).imdbId).toBeNull();
    });

    it('Parses Wikidata urls', () => {
        expect(show(['http://www.wikidata.org/entity/Q1079']).wikidataId).toBe('Q1079');
        expect(show(['https://www.wikidata.org/wiki/Q1079']).wikidataId).toBe('Q1079');
        expect(show(['https://www.wikidata.org/wiki/Q1079#P345']).wikidataId).toBe('Q1079');
        expect(show(['https://www.wikidata.org/wiki/Property:P345']).wikidataId).toBeNull();
        expect(show(['https://www.imdb.com/title/tt0137523/']).wikidataId).toBeNull();
        expect(show([]).wikidataId).toBeNull();
    });

    it('Parses both TMDB and IMDb urls', () => {
        const instance = show(['https://www.themoviedb.org/tv/1396', 'https://www.imdb.com/title/tt0903747/']);

        expect(instance.tmdbId).toBe(1396);
        expect(instance.imdbId).toBe('tt0903747');
    });

    it('Parses genre keys from genre urls', () => {
        const instance = new Show({
            name: 'Test Show',
            genreUrls: [
                'https://www.themoviedb.org/genre/18',
                'https://www.themoviedb.org/genre/80',
                'http://www.wikidata.org/entity/Q1107',
            ],
        });

        expect(instance.genreKeys).toEqual(['tmdb:18', 'tmdb:80', 'wikidata:Q1107']);
    });

    it('Parses country codes from country urls', () => {
        const instance = new Show({
            name: 'Test Show',
            countryUrls: ['http://www.wikidata.org/entity/Q30', 'http://www.wikidata.org/entity/Q145'],
        });

        expect(instance.countryCodes).toEqual(['US', 'GB']);
    });

    it('Computes credits from cast and creators', async () => {
        const instance = new Show({ url: 'local://shows/test-show/index#it', name: 'Test Show' });
        const bryan = Person.fromTMDB({ id: 17419, name: 'Bryan Cranston', profile_path: null });
        const role = instance.relatedCast.attach(new PerformanceRole({ actorUrl: bryan.mintUrl() }));

        role.relatedActor.attach(bryan);
        instance.relatedCreators.attach(new Person({ name: 'Vince Gilligan' }));

        expect(await instance.credits.updateValue({ useCache: false, loadRelations: false })).toEqual({
            creators: [{ tmdbId: null, name: 'Vince Gilligan' }],
            cast: [{ tmdbId: 17419, name: 'Bryan Cranston' }],
        });
    });

    it('Derives season and episode counts from seasons', () => {
        const instance = new Show({ name: 'Test Show', _numberOfSeasons: 5, _numberOfEpisodes: 50 });

        instance.relatedSeasons.attach(new Season({ number: 0, episodeUrls: ['https://example.com/specials/1'] }));
        instance.relatedSeasons.attach(
            new Season({ number: 1, episodeUrls: ['https://example.com/s1/1', 'https://example.com/s1/2'] }),
        );
        instance.relatedSeasons.attach(new Season({ number: 2, episodeUrls: ['https://example.com/s2/1'] }));

        expect(instance.numberOfSeasons).toBe(2);
        expect(instance.numberOfEpisodes).toBe(3);
    });

    it('Falls back to stored season and episode counts', () => {
        const instance = new Show({ name: 'Test Show', _numberOfSeasons: 5, _numberOfEpisodes: 50 });

        expect(instance.numberOfSeasons).toBe(5);
        expect(instance.numberOfEpisodes).toBe(50);

        instance.relatedSeasons.related = [];

        expect(instance.numberOfSeasons).toBe(5);
        expect(instance.numberOfEpisodes).toBe(50);
    });

    it('Returns null counts without seasons or stored counts', () => {
        const instance = new Show({ name: 'Test Show' });

        expect(instance.numberOfSeasons).toBeNull();
        expect(instance.numberOfEpisodes).toBeNull();
    });

    it('Deletes seasons and episodes', async () => {
        const engine = requireEngine();
        const show = await Show.create({ name: 'Breaking Bad' });
        const season = await show.relatedSeasons.create({ number: 1 });
        const firstEpisode = await season.relatedEpisodes.create({ name: 'Pilot', number: 1 });
        const secondEpisode = await season.relatedEpisodes.create({ name: "Cat's in the Bag...", number: 2 });

        await firstEpisode.watch();

        const documentUrls = [
            firstEpisode.requireDocumentUrl(),
            secondEpisode.requireDocumentUrl(),
            show.requireDocumentUrl(),
        ];
        const updateDocumentSpy = vi.spyOn(engine, 'updateDocument');
        const deleteDocumentSpy = vi.spyOn(engine, 'deleteDocument');

        await (await Show.findOrFail(show.requireUrl())).delete();

        const documentsTypes = await Promise.all(
            documentUrls.map(async (documentUrl) => {
                const document = await engine.readDocument(documentUrl);

                return document.statements(undefined, 'rdf:type').map((statement) => statement.object.value);
            }),
        );

        expect(new Set(documentUrls).size).toBe(3);
        expect(deleteDocumentSpy).not.toHaveBeenCalled();
        expect(updateDocumentSpy).toHaveBeenCalledTimes(3);
        expect(updateDocumentSpy.mock.calls.map(([url]) => url).slice(0, 2)).toEqual(
            expect.arrayContaining(documentUrls.slice(0, 2)),
        );
        expect(updateDocumentSpy.mock.calls[2]?.[0]).toEqual(show.requireDocumentUrl());
        expect(documentsTypes.map((types) => types.length)).toEqual([1, 1, 2]);
        expect(new Set(documentsTypes.flat())).toEqual(new Set(['https://vocab.noeldemartin.com/crdt/Tombstone']));
    });

    it('Computes watchProgress from seasons and episodes', async () => {
        const instance = new Show({ url: 'local://shows/test-show/index#it', name: 'Test Show' });
        const season1 = instance.relatedSeasons.attach(new Season({ number: 1 }));
        const season2 = instance.relatedSeasons.attach(new Season({ number: 2 }));
        const publishedAt = new Date('2024-01-01T00:00:00Z');
        const s1e1 = season1.relatedEpisodes.attach(
            new Episode({ url: 'local://shows/test-show/season-1/episode-1#it', name: 'S1E1', number: 1, publishedAt }),
        );
        const s1e2 = season1.relatedEpisodes.attach(
            new Episode({ url: 'local://shows/test-show/season-1/episode-2#it', name: 'S1E2', number: 2, publishedAt }),
        );
        const s2e1 = season2.relatedEpisodes.attach(
            new Episode({ url: 'local://shows/test-show/season-2/episode-1#it', name: 'S2E1', number: 1, publishedAt }),
        );

        const futurePublishedAt = new Date(Date.now() + 3 * DAY_MILLISECONDS);
        const s2e2 = season2.relatedEpisodes.attach(
            new Episode({
                url: 'local://shows/test-show/season-2/episode-2#it',
                name: 'S2E2',
                number: 2,
                publishedAt: futurePublishedAt,
            }),
        );

        s1e1.relatedWatched.related = null;
        s1e2.relatedWatched.related = null;
        s2e1.relatedWatched.related = null;
        s2e2.relatedWatched.related = null;

        expect(await instance.watchProgress.updateValue({ useCache: false, loadRelations: false })).toEqual({
            releasedPendingCount: 3,
            nextReleasedEpisode: {
                url: 'local://shows/test-show/season-1/episode-1#it',
                seasonNumber: 1,
                episodeNumber: 1,
                name: 'S1E1',
                publishedAt,
            },
            unreleasedEpisodes: [
                {
                    url: 'local://shows/test-show/season-2/episode-2#it',
                    seasonNumber: 2,
                    episodeNumber: 2,
                    name: 'S2E2',
                    publishedAt: futurePublishedAt,
                },
            ],
            watchedEpisodes: 0,
            watchedSeasons: 0,
            lastWatchedAt: null,
            lastReleasedAt: publishedAt,
        });

        s1e1.relatedWatched.attach(new EpisodeWatched({ episodeUrl: 'local://shows/test-show/season-1/episode-1#it' }));
        expect(await instance.watchProgress.updateValue({ useCache: false, loadRelations: false })).toEqual(
            expect.objectContaining({
                releasedPendingCount: 2,
                nextReleasedEpisode: expect.objectContaining({ name: 'S1E2' }),
                watchedEpisodes: 1,
                watchedSeasons: 0,
                lastWatchedAt: null,
            }),
        );

        const earlier = new Date('2025-01-01T12:00:00Z');
        const latest = new Date('2025-02-15T20:00:00Z');

        s1e2.relatedWatched.attach(
            new EpisodeWatched({ episodeUrl: 'local://shows/test-show/season-1/episode-2#it', date: earlier }),
        );
        s2e1.relatedWatched.attach(
            new EpisodeWatched({ episodeUrl: 'local://shows/test-show/season-2/episode-1#it', date: latest }),
        );

        expect(await instance.watchProgress.updateValue({ useCache: false, loadRelations: false })).toEqual({
            releasedPendingCount: 0,
            nextReleasedEpisode: null,
            unreleasedEpisodes: [
                {
                    url: 'local://shows/test-show/season-2/episode-2#it',
                    seasonNumber: 2,
                    episodeNumber: 2,
                    name: 'S2E2',
                    publishedAt: futurePublishedAt,
                },
            ],
            watchedEpisodes: 3,
            watchedSeasons: 1,
            lastWatchedAt: latest,
            lastReleasedAt: publishedAt,
        });
    });
});
