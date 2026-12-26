import { getTrackedModels, loadTrackedModels } from '@aerogel/reactivity';
import { describe, expect, it, vi } from 'vite-plus/test';

import { tmdbShowUrl } from '@/lib/tmdb';
import Movie from '@/models/Movie';
import Show from '@/models/Show';
import TMDB from '@/services/TMDB';
import type { TMDBMovieWithStaff, TMDBSeasonDetails, TMDBShowWithStaff } from '@/services/TMDB';

import ImportMedia from './ImportMedia';

describe('ImportMedia job', () => {
    it('imports shows from IMDb URLs', async () => {
        // Arrange
        vi.spyOn(TMDB.requireInstance(), 'findByImdbId').mockResolvedValue({
            movie: null,
            show: {
                id: 1396,
                name: 'Breaking Bad',
                first_air_date: '2008-01-20',
                poster_path: null,
                backdrop_path: null,
            },
        });
        vi.spyOn(TMDB.requireInstance(), 'getShow').mockResolvedValue({
            ...tmdbShow(),
            seasons: [],
        });

        const job = new ImportMedia([{ imdbId: 'tt0903747', raw: 'https://www.imdb.com/title/tt0903747/' }]);

        // Act
        const result = await job.process();

        // Assert
        expect(result.failed).toHaveLength(0);
        expect(result.added).toHaveLength(1);
        expect(result.added[0]).toBeInstanceOf(Show);

        const show = result.added[0] as Show;
        expect(show.name).toBe('Breaking Bad');
        expect(show.watchingStatus).toBe('pending');
    });

    it('imports shows by name and marks watched episodes from episode items', async () => {
        // Arrange
        const watchedAt = new Date('2024-03-16T00:00:00.000Z');

        vi.spyOn(TMDB.requireInstance(), 'search').mockResolvedValue([
            {
                id: 1396,
                media_type: 'tv',
                name: 'Breaking Bad',
                first_air_date: '2008-01-20',
                poster_path: null,
                backdrop_path: null,
            },
        ]);
        vi.spyOn(TMDB.requireInstance(), 'getShow').mockResolvedValue(tmdbShow());

        const job = new ImportMedia([
            {
                name: 'Breaking Bad',
                type: 'show',
                watchingStatus: 'watching',
                raw: {},
            },
            {
                type: 'episode',
                showName: 'Breaking Bad',
                seasonNumber: 1,
                episodeName: 'Pilot',
                watchedAt,
                raw: {},
            },
        ]);

        // Act
        const result = await job.process();

        // Assert
        expect(result.failed).toHaveLength(0);
        expect(result.added).toHaveLength(1);
        expect(result.episodesWatched).toHaveLength(1);

        const show = result.added[0] as Show;
        expect(show).toBeInstanceOf(Show);
        expect(show.watchingStatus).toBe('watching');
        expect(show.watchProgress.value).toEqual(expect.objectContaining({ watchedEpisodes: 1, watchedSeasons: 0 }));
    });

    it('fails when an imported episode is missing from TMDB or its show is not in the collection', async () => {
        // Arrange
        vi.spyOn(TMDB.requireInstance(), 'search').mockResolvedValue([
            {
                id: 1396,
                media_type: 'tv',
                name: 'Breaking Bad',
                first_air_date: '2008-01-20',
                poster_path: null,
                backdrop_path: null,
            },
        ]);
        vi.spyOn(TMDB.requireInstance(), 'getShow').mockResolvedValue(tmdbShow());

        const job = new ImportMedia([
            {
                type: 'episode',
                showName: 'Unknown Show',
                seasonNumber: 1,
                episodeNumber: 1,
                watchedAt: new Date('2024-01-20'),
                raw: {},
            },
            {
                name: 'Breaking Bad',
                type: 'show',
                watchingStatus: 'watching',
                raw: {},
            },
            {
                type: 'episode',
                showName: 'Breaking Bad',
                seasonNumber: 1,
                episodeNumber: 99,
                watchedAt: new Date('2024-01-20'),
                raw: {},
            },
        ]);

        // Act
        const result = await job.process();

        // Assert
        expect(result.added).toHaveLength(1);
        expect(result.episodesWatched).toHaveLength(0);
        expect(result.failed).toHaveLength(2);
    });

    it('marks untyped items with incompatible status as invalid after resolving type', async () => {
        // Arrange
        vi.spyOn(TMDB.requireInstance(), 'findByImdbId').mockImplementation(async (imdbId) => {
            if (imdbId === 'tt0073195') {
                return {
                    movie: { id: 578, title: 'Jaws', release_date: '1975-06-20', poster_path: null },
                    show: null,
                };
            }

            return {
                movie: null,
                show: {
                    id: 1396,
                    name: 'Breaking Bad',
                    first_air_date: '2008-01-20',
                    poster_path: null,
                    backdrop_path: null,
                },
            };
        });

        const job = new ImportMedia([
            { imdbId: 'tt0073195', watchingStatus: 'watching', raw: {} },
            { imdbId: 'tt0903747', watchingStatus: 'watched', raw: {} },
        ]);

        // Act
        const result = await job.process();

        // Assert
        expect(result.added).toHaveLength(0);
        expect(result.invalid).toHaveLength(2);
    });

    it('ignores shows already in collection and imports missing ratings', async () => {
        // Arrange
        const existingShow = new Show({
            name: 'Breaking Bad',
            startDate: new Date('2008-01-20'),
            externalUrls: [tmdbShowUrl(1396)],
        });

        existingShow.mintUrl();
        await existingShow.save();

        vi.spyOn(TMDB.requireInstance(), 'findByImdbId').mockResolvedValue({
            movie: null,
            show: {
                id: 1396,
                name: 'Breaking Bad',
                first_air_date: '2008-01-20',
                poster_path: null,
                backdrop_path: null,
            },
        });
        const getShowSpy = vi.spyOn(TMDB.requireInstance(), 'getShow');

        const job = new ImportMedia([{ imdbId: 'tt0903747', rating: 10, raw: {} }]);

        // Act
        const result = await job.process();

        // Assert
        expect(getShowSpy).not.toHaveBeenCalled();
        expect(result.added).toHaveLength(0);
        expect(result.ignored).toHaveLength(1);

        const reloaded = await Show.findOrFail(existingShow.requireUrl());
        await reloaded.loadRelation('review');
        expect(reloaded.rating).toBe(10);
    });

    it('preserves existing show rating when already rated', async () => {
        // Arrange
        const existingShow = new Show({
            name: 'Breaking Bad',
            startDate: new Date('2008-01-20'),
            externalUrls: [tmdbShowUrl(1396)],
        });

        existingShow.mintUrl();
        existingShow.setRating(8);
        await existingShow.save();

        vi.spyOn(TMDB.requireInstance(), 'findByImdbId').mockResolvedValue({
            movie: null,
            show: {
                id: 1396,
                name: 'Breaking Bad',
                first_air_date: '2008-01-20',
                poster_path: null,
                backdrop_path: null,
            },
        });
        const getShowSpy = vi.spyOn(TMDB.requireInstance(), 'getShow');

        const job = new ImportMedia([{ imdbId: 'tt0903747', rating: 10, raw: {} }]);

        // Act
        const result = await job.process();

        // Assert
        expect(getShowSpy).not.toHaveBeenCalled();
        expect(result.added).toHaveLength(0);
        expect(result.ignored).toHaveLength(1);

        const reloaded = await Show.findOrFail(existingShow.requireUrl());
        await reloaded.loadRelation('review');
        expect(reloaded.rating).toBe(8);
    });

    it('preserves existing show rating when the review is not loaded', async () => {
        // Arrange
        const existingShow = new Show({
            name: 'Breaking Bad',
            startDate: new Date('2008-01-20'),
            externalUrls: [tmdbShowUrl(1396)],
        });

        existingShow.mintUrl();
        existingShow.setRating(8);
        await existingShow.save();
        await loadTrackedModels(Show);

        getTrackedModels(Show).forEach((show) => show.relatedReview.unload());

        vi.spyOn(TMDB.requireInstance(), 'findByImdbId').mockResolvedValue({
            movie: null,
            show: {
                id: 1396,
                name: 'Breaking Bad',
                first_air_date: '2008-01-20',
                poster_path: null,
                backdrop_path: null,
            },
        });
        const getShowSpy = vi.spyOn(TMDB.requireInstance(), 'getShow');

        const job = new ImportMedia([{ imdbId: 'tt0903747', rating: 10, raw: {} }]);

        // Act
        const result = await job.process();

        // Assert
        expect(getShowSpy).not.toHaveBeenCalled();
        expect(result.added).toHaveLength(0);
        expect(result.ignored).toHaveLength(1);

        const reloaded = await Show.findOrFail(existingShow.requireUrl());
        await reloaded.loadRelation('review');
        expect(reloaded.rating).toBe(8);
    });

    it('imports both movies and shows in a single batch', async () => {
        // Arrange
        vi.spyOn(TMDB.requireInstance(), 'findByImdbId').mockImplementation(async (imdbId) => {
            if (imdbId === 'tt0073195') {
                return {
                    movie: { id: 578, title: 'Jaws', release_date: '1975-06-20', poster_path: null },
                    show: null,
                };
            }

            return {
                movie: null,
                show: {
                    id: 1396,
                    name: 'Breaking Bad',
                    first_air_date: '2008-01-20',
                    poster_path: null,
                    backdrop_path: null,
                },
            };
        });
        vi.spyOn(TMDB.requireInstance(), 'getMovie').mockResolvedValue(tmdbMovie());
        vi.spyOn(TMDB.requireInstance(), 'getShow').mockResolvedValue(tmdbShow());

        const job = new ImportMedia([
            { imdbId: 'tt0073195', watchedAt: new Date('2024-01-01'), raw: {} },
            { imdbId: 'tt0903747', watchingStatus: 'completed', rating: 9, raw: {} },
        ]);

        // Act
        const result = await job.process();

        // Assert
        expect(result.added).toHaveLength(2);
        expect(result.added[0]).toBeInstanceOf(Movie);
        expect((result.added[0] as Movie).watchingStatus).toBe('watched');
        expect(result.added[1]).toBeInstanceOf(Show);
        expect((result.added[1] as Show).watchingStatus).toBe('completed');
        expect((result.added[1] as Show).rating).toBe(9);
    });

    it('imports movies, shows, and episodes using TMDB IDs', async () => {
        // Arrange
        vi.spyOn(TMDB.requireInstance(), 'getMovie').mockResolvedValue(tmdbMovie());
        vi.spyOn(TMDB.requireInstance(), 'getShow').mockResolvedValue(tmdbShow());

        const job = new ImportMedia([
            { type: 'movie', tmdbId: 578, watchingStatus: 'watched', raw: {} },
            { type: 'show', tmdbId: 1396, watchingStatus: 'watching', raw: {} },
            {
                type: 'episode',
                showTmdbId: 1396,
                seasonNumber: 1,
                episodeNumber: 1,
                watchedAt: new Date('2024-01-20'),
                raw: {},
            },
        ]);

        // Act
        const result = await job.process();

        // Assert
        expect(result.failed).toHaveLength(0);
        expect(result.added).toHaveLength(2);
        expect(result.episodesWatched).toHaveLength(1);
        expect((result.added[0] as Movie).title).toBe('Jaws');
        expect((result.added[1] as Show).name).toBe('Breaking Bad');
        expect((result.added[1] as Show).watchProgress.value).toEqual(
            expect.objectContaining({ watchedEpisodes: 1, watchedSeasons: 0 }),
        );
    });

    it('imports shows and episodes using Wikidata IDs', async () => {
        // Arrange
        vi.spyOn(TMDB.requireInstance(), 'findByWikidataId').mockResolvedValue({
            movie: null,
            show: {
                id: 1396,
                name: 'Breaking Bad',
                first_air_date: '2008-01-20',
                poster_path: null,
                backdrop_path: null,
            },
        });
        vi.spyOn(TMDB.requireInstance(), 'getShow').mockResolvedValue(tmdbShow());

        const job = new ImportMedia([
            { wikidataId: 'Q1079', watchingStatus: 'watching', raw: {} },
            {
                type: 'episode',
                showWikidataId: 'Q1079',
                seasonNumber: 1,
                episodeNumber: 1,
                watchedAt: new Date('2024-01-20'),
                raw: {},
            },
        ]);

        // Act
        const result = await job.process();

        // Assert
        expect(result.failed).toHaveLength(0);
        expect(result.added).toHaveLength(1);
        expect(result.episodesWatched).toHaveLength(1);

        const show = result.added[0] as Show;
        expect(show.name).toBe('Breaking Bad');
        expect(show.wikidataId).toBe('Q1079');
    });

    it('ignores media already in collection matched by Wikidata ID', async () => {
        // Arrange
        const existingShow = new Show({
            name: 'Breaking Bad',
            externalUrls: ['https://www.wikidata.org/wiki/Q1079'],
        });

        existingShow.mintUrl();
        await existingShow.save();

        vi.spyOn(TMDB.requireInstance(), 'findByWikidataId').mockResolvedValue({
            movie: null,
            show: {
                id: 1396,
                name: 'Breaking Bad',
                first_air_date: '2008-01-20',
                poster_path: null,
                backdrop_path: null,
            },
        });
        const getShowSpy = vi.spyOn(TMDB.requireInstance(), 'getShow');

        const job = new ImportMedia([{ wikidataId: 'Q1079', raw: {} }]);

        // Act
        const result = await job.process();

        // Assert
        expect(getShowSpy).not.toHaveBeenCalled();
        expect(result.added).toHaveLength(0);
        expect(result.ignored).toHaveLength(1);
    });

    it('falls back from TMDB ID to IMDb ID to name when resolving', async () => {
        // Arrange
        vi.spyOn(TMDB.requireInstance(), 'getMovie').mockImplementation(async (id) => {
            if (id === 999999) {
                throw new Error('TMDB API error: 404 Not Found');
            }

            return tmdbMovie();
        });
        vi.spyOn(TMDB.requireInstance(), 'findByImdbId').mockResolvedValue({ movie: null, show: null });
        vi.spyOn(TMDB.requireInstance(), 'search').mockResolvedValue([
            {
                id: 578,
                media_type: 'movie',
                title: 'Jaws',
                release_date: '1975-06-20',
                poster_path: null,
            },
        ]);

        const job = new ImportMedia([{ type: 'movie', tmdbId: 999999, imdbId: 'tt0000000', name: 'Jaws', raw: {} }]);

        // Act
        const result = await job.process();

        // Assert
        expect(result.failed).toHaveLength(0);
        expect(result.added).toHaveLength(1);
        expect((result.added[0] as Movie).title).toBe('Jaws');
    });

    it('ignores episodes whose parent show failed earlier in the same import', async () => {
        // Arrange
        vi.spyOn(TMDB.requireInstance(), 'search').mockResolvedValue([]);

        const job = new ImportMedia([
            { type: 'show', name: 'Missing Show', watchingStatus: 'watching', raw: {} },
            {
                type: 'episode',
                showName: 'Missing Show',
                seasonNumber: 1,
                episodeNumber: 1,
                watchedAt: new Date('2024-01-20'),
                raw: {},
            },
        ]);

        // Act
        const result = await job.process();

        // Assert
        expect(result.failed).toHaveLength(1);
        expect(result.ignored).toHaveLength(1);
    });

    function tmdbMovie(): TMDBMovieWithStaff {
        return {
            id: 578,
            title: 'Jaws',
            overview: '',
            poster_path: null,
            release_date: '1975-06-20',
            imdb_id: 'tt0073195',
            runtime: 124,
            genres: [],
            keywords: [],
            origin_country: [],
            production_countries: [],
            spoken_languages: [],
            cast: [],
            directors: [],
        } as unknown as TMDBMovieWithStaff;
    }

    function tmdbShow(): {
        details: TMDBShowWithStaff;
        externalIds: { imdb_id: string; wikidata_id: string };
        seasons: { season: TMDBShowWithStaff['seasons'][number]; details: TMDBSeasonDetails }[];
    } {
        const season = {
            id: 3572,
            name: 'Season 1',
            season_number: 1,
            episode_count: 2,
            air_date: '2008-01-20',
        };

        return {
            details: {
                id: 1396,
                name: 'Breaking Bad',
                overview: '',
                poster_path: null,
                backdrop_path: null,
                first_air_date: '2008-01-20',
                number_of_seasons: 1,
                number_of_episodes: 2,
                genres: [],
                keywords: [],
                origin_country: [],
                production_countries: [],
                spoken_languages: [],
                seasons: [season],
                cast: [],
                creators: [],
            } as unknown as TMDBShowWithStaff,
            externalIds: { imdb_id: 'tt0903747', wikidata_id: 'Q1079' },
            seasons: [
                {
                    season,
                    details: {
                        ...season,
                        episodes: [
                            {
                                id: 62085,
                                name: 'Pilot',
                                episode_number: 1,
                                season_number: 1,
                                air_date: '2008-01-20',
                                runtime: 58,
                            },
                            {
                                id: 62086,
                                name: "Cat's in the Bag...",
                                episode_number: 2,
                                season_number: 1,
                                air_date: '2008-01-27',
                                runtime: 48,
                            },
                        ],
                    },
                },
            ],
        };
    }
});
