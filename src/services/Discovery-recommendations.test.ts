import { Cache, Events } from '@aerogel/core';
import { SolidFake } from '@aerogel/plugin-solid';
import { DAY_MILLISECONDS, isInstanceOf } from '@noeldemartin/utils';
import type { ModelWithUrl } from 'soukai-bis';
import { describe, expect, it, vi } from 'vite-plus/test';

import type { FollowingListEntry } from '@/lib/recommendations';
import {
    canonicalMovieId,
    canonicalShowId,
    createRecommendationContext,
    type GenerateRecommendationsOptions,
    type Recommendation,
} from '@/lib/recommendations';
import { getStatsSnapshot } from '@/lib/snapshot';
import { tmdbGenreUrl, tmdbMovieUrl, tmdbShowUrl } from '@/lib/tmdb';
import List from '@/models/List';
import ListItem from '@/models/ListItem';
import Movie from '@/models/Movie';
import Show from '@/models/Show';
import ShowWatching, { SHOW_WATCHING_STATUSES } from '@/models/ShowWatching';
import WatchAction, { MOVIE_WATCHING_STATUSES } from '@/models/WatchAction';
import Discovery from '@/services/Discovery';
import TMDB, { type TMDBMovieResult, type TMDBShowResult } from '@/services/TMDB';

describe('Discover Recommendations', () => {
    it('enforces eligibility thresholds for watch-history buckets', () => {
        // Arrange - Low history
        const fewMovies = Array.from({ length: 4 }, (_, index) =>
            makeMovie(index + 1, {
                status: 'watched',
                genreIds: [878],
                directors: [{ id: 525, name: 'Christopher Nolan' }],
            }),
        );
        const lowHistoryContext = createTestContext({
            mediaType: 'movie',
            movies: fewMovies,
            shows: [],
        });

        // Assert - Low history
        expect(getSource('genre').isEligible(lowHistoryContext)).toBe(false);
        expect(getSource('people').isEligible(lowHistoryContext)).toBe(false);
        expect(getSource('bestRated').isEligible(lowHistoryContext)).toBe(false);
        expect(getSource('followingLists').isEligible(lowHistoryContext)).toBe(false);
        expect(getSource('trending').isEligible(lowHistoryContext)).toBe(true);
        expect(getSource('topRated').isEligible(lowHistoryContext)).toBe(true);

        // Arrange - Rich history
        const richMovies = Array.from({ length: 10 }, (_, index) =>
            makeMovie(index + 1, {
                status: 'watched',
                rating: index === 0 ? 8 : null,
                genreIds: index < 3 ? [878] : [],
                directors: index < 3 ? [{ id: 525, name: 'Christopher Nolan' }] : [],
            }),
        );
        const richContext = createTestContext({
            mediaType: 'movie',
            movies: richMovies,
            shows: [],
        });

        // Assert - Rich history
        expect(getSource('genre').isEligible(richContext)).toBe(true);
        expect(getSource('people').isEligible(richContext)).toBe(true);
        expect(getSource('bestRated').isEligible(richContext)).toBe(true);
    });

    it('excludes watched and dropped movies, excludes dismissed items, and keeps pending movies with pendingMedia', async () => {
        // Arrange
        const watched = makeMovie(1, { status: 'watched' });
        const dropped = makeMovie(2, { status: 'dropped' });
        const pending = makeMovie(3, { status: 'pending', title: 'Pending Movie' });

        vi.spyOn(TMDB.requireInstance(), 'getTrendingMovies').mockResolvedValue([
            makeTMDBMovie(1),
            makeTMDBMovie(2),
            makeTMDBMovie(3, { title: 'Pending Movie' }),
            makeTMDBMovie(4),
            makeTMDBMovie(5),
        ]);
        vi.spyOn(TMDB.requireInstance(), 'getTopRatedMovies').mockResolvedValue([makeTMDBMovie(5), makeTMDBMovie(6)]);

        // Act
        const recommendations = await generateTestRecommendations({
            mediaType: 'movie',
            movies: [watched, dropped, pending],
            shows: [],
            dismissedIds: [canonicalMovieId(4)],
            random: () => 0,
        });

        // Assert
        const ids = recommendations.map((item) => item.id);

        expect(ids).not.toContain(canonicalMovieId(1));
        expect(ids).not.toContain(canonicalMovieId(2));
        expect(ids).not.toContain(canonicalMovieId(4));
        expect(ids).toContain(canonicalMovieId(3));
        expect(ids).toContain(canonicalMovieId(5));
        expect(ids).toContain(canonicalMovieId(6));

        const pendingRec = recommendations.find((item) => item.id === canonicalMovieId(3))!;

        expect(pendingRec.pendingMedia).toBe(pending);
    });

    it('excludes watching, completed, and dropped shows while retaining pending shows', async () => {
        // Arrange
        const watching = makeShow(10, { status: 'watching' });
        const completed = makeShow(11, { status: 'completed' });
        const dropped = makeShow(12, { status: 'dropped' });
        const pending = makeShow(13, { status: 'pending', name: 'Pending Show' });

        vi.spyOn(TMDB.requireInstance(), 'getTrendingShows').mockResolvedValue([
            makeTMDBShow(10),
            makeTMDBShow(11),
            makeTMDBShow(12),
            makeTMDBShow(13, { name: 'Pending Show' }),
            makeTMDBShow(14),
        ]);
        vi.spyOn(TMDB.requireInstance(), 'getTopRatedShows').mockResolvedValue([]);

        // Act
        const recommendations = await generateTestRecommendations({
            mediaType: 'show',
            movies: [],
            shows: [watching, completed, dropped, pending],
            random: () => 0,
        });

        // Assert
        expect(recommendations.map((item) => item.id).sort()).toEqual([canonicalShowId(13), canonicalShowId(14)]);
        expect(recommendations.find((item) => item.id === canonicalShowId(13))?.pendingMedia).toBe(pending);
    });

    it('merges badges when the same title is selected by multiple buckets', () => {
        // Arrange
        const sharedA: Recommendation = {
            id: canonicalMovieId(100),
            mediaType: 'movie',
            tmdbId: 100,
            title: 'Shared Movie',
            releaseYear: 2024,
            badges: [{ source: getSource('trending'), reason: 'Trending' }],
        };
        const sharedB: Recommendation = {
            ...sharedA,
            badges: [{ source: getSource('topRated'), reason: 'Top Rated' }],
        };
        const onlyA: Recommendation = {
            id: canonicalMovieId(101),
            mediaType: 'movie',
            tmdbId: 101,
            title: 'Only Trending',
            releaseYear: 2024,
            badges: [{ source: getSource('trending'), reason: 'Trending' }],
        };
        const onlyB: Recommendation = {
            id: canonicalMovieId(102),
            mediaType: 'movie',
            tmdbId: 102,
            title: 'Only Top Rated',
            releaseYear: 2024,
            badges: [{ source: getSource('topRated'), reason: 'Top Rated' }],
        };

        // Act
        const merged = Discovery.mergeRecommendations([
            [sharedA, onlyA],
            [onlyB, sharedB],
        ]);

        // Assert
        expect(merged.map((item) => item.id)).toEqual([
            canonicalMovieId(100),
            canonicalMovieId(101),
            canonicalMovieId(102),
        ]);
        expect(merged[0]?.badges).toEqual([
            { source: getSource('trending'), reason: 'Trending' },
            { source: getSource('topRated'), reason: 'Top Rated' },
        ]);
    });

    it('computes followed-list recommendations locally without TMDB calls and counts distinct lists', async () => {
        // Arrange
        const movieA1 = makeMovie(200, { title: 'Dune' });
        const movieA2 = makeMovie(200, { title: 'Dune' });
        const movieB = makeMovie(201, { title: 'Arrival' });
        const watchedMovie = makeMovie(202, { status: 'watched', title: 'Already Watched' });
        const list1 = makeFollowingList('https://bob.example/lists/1#it', [movieA1, movieB, watchedMovie]);
        const list2 = makeFollowingList('https://charlie.example/lists/2#it', [movieA2]);

        const context = createTestContext({
            mediaType: 'movie',
            movies: [watchedMovie],
            shows: [],
            followingLists: [list1, list2],
        });
        const bucket = getSource('followingLists');

        // Act
        const eligible = bucket.isEligible(context);
        const recommendations = await bucket.fetchRecommendations(context);

        // Assert
        expect(eligible).toBe(true);
        expect(recommendations.map((item) => item.id)).toEqual([canonicalMovieId(200), canonicalMovieId(201)]);
        expect(recommendations[0]?.badges[0]?.source).toBe(getSource('followingLists'));
        expect(recommendations[0]?.badges[0]?.reason).toBeTruthy();
        expect(recommendations[1]?.badges[0]?.reason).toBeTruthy();
    });

    it('filters people bucket credits for directors and excludes talk/news/self actor credits', async () => {
        // Arrange
        const movies = Array.from({ length: 10 }, (_, index) =>
            makeMovie(index + 1, {
                status: 'watched',
                directors: index < 3 ? [{ id: 525, name: 'Christopher Nolan' }] : [],
                cast: index < 3 ? [{ id: 9273, name: 'Amy Adams' }] : [],
            }),
        );

        vi.spyOn(TMDB.requireInstance(), 'getPersonMovieCredits').mockImplementation(async (personId) => {
            if (personId === 525) {
                return {
                    cast: [],
                    crew: [
                        { ...makeTMDBMovie(301, { title: 'Directed Film' }), job: 'Director', department: 'Directing' },
                        {
                            ...makeTMDBMovie(302, { title: 'Produced Film' }),
                            job: 'Producer',
                            department: 'Production',
                        },
                        {
                            ...makeTMDBMovie(303, { title: 'Low Votes Film', vote_count: 10 }),
                            job: 'Director',
                            department: 'Directing',
                        },
                    ],
                };
            }

            return {
                cast: [
                    { ...makeTMDBMovie(401, { title: 'Good Acting Role' }), character: 'Louise Banks' },
                    { ...makeTMDBMovie(402, { title: 'Documentary Self' }), character: 'Self' },
                    {
                        ...makeTMDBMovie(403, { title: 'Talk Show', genre_ids: [10767] }),
                        character: 'Guest',
                    },
                ],
                crew: [],
            };
        });

        const context = createTestContext({
            mediaType: 'movie',
            movies,
            shows: [],
        });

        // Act
        const recommendations = await getSource('people').fetchRecommendations(context);

        // Assert
        expect(recommendations.map((item) => item.id)).toEqual([canonicalMovieId(301), canonicalMovieId(401)]);
    });

    it('reactively reconciles recommendations when collection or dismissed state changes', () => {
        // Arrange
        const initial: Recommendation[] = [
            {
                id: canonicalMovieId(500),
                mediaType: 'movie',
                tmdbId: 500,
                title: 'Now Watched',
                releaseYear: 2024,
                badges: [{ source: getSource('trending'), reason: 'Trending' }],
            },
            {
                id: canonicalMovieId(501),
                mediaType: 'movie',
                tmdbId: 501,
                title: 'Now Pending',
                releaseYear: 2024,
                badges: [{ source: getSource('trending'), reason: 'Trending' }],
            },
            {
                id: canonicalMovieId(502),
                mediaType: 'movie',
                tmdbId: 502,
                title: 'Now Dismissed',
                releaseYear: 2024,
                badges: [{ source: getSource('trending'), reason: 'Trending' }],
            },
        ];

        const watched = makeMovie(500, { status: 'watched' });
        const pending = makeMovie(501, { status: 'pending' });

        // Act
        const reconciled = Discovery.reconcileRecommendations(initial, [watched, pending], [], 'movie', [
            canonicalMovieId(502),
        ]);

        // Assert
        expect(reconciled).toHaveLength(1);
        expect(reconciled[0]?.id).toBe(canonicalMovieId(501));
        expect(reconciled[0]?.pendingMedia).toBe(pending);
    });

    it('remaps Science Fiction to Sci-Fi & Fantasy in the genre bucket for shows', async () => {
        // Arrange
        const shows = Array.from({ length: 5 }, (_, index) =>
            makeShow(index + 1, {
                status: 'completed',
                genreIds: index < 3 ? [878] : [],
            }),
        );
        const discoverShowsSpy = vi
            .spyOn(TMDB.requireInstance(), 'discoverShows')
            .mockResolvedValue([makeTMDBShow(601, { name: 'Sci-Fi Show' })]);

        const context = createTestContext({
            mediaType: 'show',
            movies: [],
            shows,
        });

        // Act
        const recommendations = await getSource('genre').fetchRecommendations(context);

        // Assert
        expect(discoverShowsSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                with_genres: '10765',
            }),
        );
        expect(recommendations.map((item) => item.id)).toEqual([canonicalShowId(601)]);
    });

    it('prefers >= 8 rated seeds in bestRated and falls back to >= 7 when none exist', async () => {
        // Arrange - Preferred rating
        const ratedEight = makeMovie(701, { status: 'watched', rating: 8 });
        const ratedSeven = makeMovie(702, { status: 'watched', rating: 7 });
        const getRecsSpy = vi
            .spyOn(TMDB.requireInstance(), 'getMovieRecommendations')
            .mockResolvedValue([makeTMDBMovie(710)]);

        const preferredContext = createTestContext({
            mediaType: 'movie',
            movies: [ratedEight, ratedSeven],
            shows: [],
            random: () => 0,
        });

        // Act - Preferred rating
        await getSource('bestRated').fetchRecommendations(preferredContext);

        // Assert - Preferred rating
        expect(getRecsSpy).toHaveBeenCalledTimes(1);
        expect(getRecsSpy).toHaveBeenCalledWith(701);

        // Arrange - Fallback rating
        getRecsSpy.mockClear();

        const fallbackContext = createTestContext({
            mediaType: 'movie',
            movies: [ratedSeven],
            shows: [],
            random: () => 0,
        });

        // Act - Fallback rating
        await getSource('bestRated').fetchRecommendations(fallbackContext);

        // Assert - Fallback rating
        expect(getRecsSpy).toHaveBeenCalledTimes(1);
        expect(getRecsSpy).toHaveBeenCalledWith(702);
    });

    it('filters show people bucket by Creator/Executive Producer jobs and show vote count floor', async () => {
        // Arrange
        const shows = Array.from({ length: 5 }, (_, index) =>
            makeShow(index + 1, {
                status: 'completed',
                creators: index < 2 ? [{ id: 801, name: 'Vince Gilligan' }] : [],
            }),
        );

        vi.spyOn(TMDB.requireInstance(), 'getPersonShowCredits').mockResolvedValue({
            cast: [],
            crew: [
                { ...makeTMDBShow(810, { vote_count: 100 }), job: 'Creator', department: 'Production' },
                { ...makeTMDBShow(811, { vote_count: 50 }), job: 'Executive Producer', department: 'Production' },
                { ...makeTMDBShow(812, { vote_count: 100 }), job: 'Writer', department: 'Writing' },
                { ...makeTMDBShow(813, { vote_count: 10 }), job: 'Creator', department: 'Production' },
            ],
        });

        const context = createTestContext({
            mediaType: 'show',
            movies: [],
            shows,
        });

        // Act
        const recommendations = await getSource('people').fetchRecommendations(context);

        // Assert
        expect(recommendations.map((item) => item.id)).toEqual([canonicalShowId(810), canonicalShowId(811)]);
    });

    it('isolates single bucket failures and throws when all eligible buckets fail', async () => {
        // Arrange - Partial failure
        vi.spyOn(TMDB.requireInstance(), 'getTrendingMovies').mockRejectedValue(new Error('TMDB trending failed'));
        vi.spyOn(TMDB.requireInstance(), 'getTopRatedMovies').mockResolvedValue([makeTMDBMovie(901)]);

        // Act - Partial failure
        const partial = await generateTestRecommendations({
            mediaType: 'movie',
            movies: [],
            shows: [],
            random: () => 0,
        });

        // Assert - Partial failure
        expect(partial.map((item) => item.id)).toEqual([canonicalMovieId(901)]);

        // Arrange - Complete failure
        await Cache.clear();
        vi.spyOn(TMDB.requireInstance(), 'getTopRatedMovies').mockRejectedValue(new Error('TMDB top rated failed'));

        // Act & Assert - Complete failure
        await expect(
            generateTestRecommendations({
                mediaType: 'movie',
                movies: [],
                shows: [],
                random: () => 0,
            }),
        ).rejects.toThrow('TMDB trending failed');
    });

    it('filters out mismatched media types in reconcileRecommendations', () => {
        // Arrange
        const movieRec: Recommendation = {
            id: canonicalMovieId(950),
            mediaType: 'movie',
            tmdbId: 950,
            title: 'A Movie',
            releaseYear: 2024,
            badges: [{ source: getSource('trending'), reason: 'Trending' }],
        };
        const showRec: Recommendation = {
            id: canonicalShowId(951),
            mediaType: 'show',
            tmdbId: 951,
            title: 'A Show',
            releaseYear: 2024,
            badges: [{ source: getSource('trending'), reason: 'Trending' }],
        };

        // Act
        const reconciled = Discovery.reconcileRecommendations([movieRec, showRec], [], [], 'show', []);

        // Assert
        expect(reconciled.map((item) => item.id)).toEqual([canonicalShowId(951)]);
    });

    it('interleaves multi-query bucket results so all queried genres are represented before sampling', async () => {
        // Arrange
        const movies = Array.from({ length: 10 }, (_, index) =>
            makeMovie(index + 1, {
                status: 'watched',
                genreIds: index < 4 ? [878, 27] : [],
            }),
        );

        vi.spyOn(TMDB.requireInstance(), 'discoverMovies').mockImplementation(async (params) => {
            if (params?.with_genres === '878') {
                return Array.from({ length: 20 }, (_, i) => makeTMDBMovie(1000 + i));
            }

            return Array.from({ length: 20 }, (_, i) => makeTMDBMovie(2000 + i));
        });

        const context = createTestContext({
            mediaType: 'movie',
            movies,
            shows: [],
        });

        // Act
        const recommendations = await getSource('genre').fetchRecommendations(context);

        // Assert
        const topSlice = recommendations.slice(0, 15).map((item) => item.tmdbId!);

        expect(topSlice.some((id) => id >= 1000 && id < 2000)).toBe(true);
        expect(topSlice.some((id) => id >= 2000)).toBe(true);
    });

    it('filters watched and duplicate credits before capping per-person credits in the people bucket', async () => {
        // Arrange
        const movies = Array.from({ length: 10 }, (_, index) =>
            makeMovie(index + 1, {
                status: 'watched',
                directors: [{ id: 525, name: 'Christopher Nolan' }],
            }),
        );

        vi.spyOn(TMDB.requireInstance(), 'getPersonMovieCredits').mockResolvedValue({
            cast: [],
            crew: [
                ...Array.from({ length: 10 }, (_, i) => ({
                    ...makeTMDBMovie(i + 1, { popularity: 200 - i }),
                    job: 'Director',
                    department: 'Directing',
                })),
                {
                    ...makeTMDBMovie(999, { title: 'Unwatched Film', popularity: 50 }),
                    job: 'Director',
                    department: 'Directing',
                },
            ],
        });

        const context = createTestContext({
            mediaType: 'movie',
            movies,
            shows: [],
        });

        // Act
        const recommendations = await getSource('people').fetchRecommendations(context);

        // Assert
        expect(recommendations.map((item) => item.id)).toEqual([canonicalMovieId(999)]);
    });

    it('caches and hydrates slim recommendations across calls including sources and pending routes', async () => {
        // Arrange
        const pendingMovie = await Movie.create({
            title: 'Pending Film',
            externalUrls: [tmdbMovieUrl(10)],
        });
        const listMovie = await Movie.create({
            title: 'Followed List Film',
            externalUrls: [tmdbMovieUrl(20)],
        });
        const list = (await List.create({ name: 'Favorites' })) as ModelWithUrl<List>;
        const listItem = await list.relatedItems.create({ position: 1, mediaUrl: listMovie.url });

        listItem.relatedMovie.attach(listMovie);
        await list.save();

        const followingList: FollowingListEntry = { owner: SolidFake.fakeProfile('Bob'), list };
        const trendingSpy = vi
            .spyOn(TMDB.requireInstance(), 'getTrendingMovies')
            .mockResolvedValue([makeTMDBMovie(10, { title: 'Pending Film', overview: 'A pending film.' })]);
        const topRatedSpy = vi.spyOn(TMDB.requireInstance(), 'getTopRatedMovies').mockResolvedValue([]);

        // Act - First call computes and caches
        const initial = await generateTestRecommendations({
            mediaType: 'movie',
            movies: [pendingMovie],
            shows: [],
            followingLists: [followingList],
            random: () => 0,
        });

        // Act - Second call hits cache (including when snapshot is not yet ready)
        const fromCacheWhileLoading = await Discovery.generateRecommendations({
            mediaType: 'movie',
            movies: [],
            shows: [],
            snapshot: null,
        });
        const fromCache = await generateTestRecommendations({
            mediaType: 'movie',
            movies: [pendingMovie],
            shows: [],
            followingLists: [followingList],
            random: () => 0,
        });

        // Assert
        expect(trendingSpy).toHaveBeenCalledTimes(1);
        expect(topRatedSpy).toHaveBeenCalledTimes(1);
        expect(initial).toHaveLength(2);
        expect(fromCacheWhileLoading.map((item) => item.id)).toEqual(initial.map((item) => item.id));
        expect(fromCache.map((item) => item.id)).toEqual(initial.map((item) => item.id));

        const cachedPending = fromCache.find((item) => item.id === canonicalMovieId(10));
        const cachedList = fromCache.find((item) => item.id === canonicalMovieId(20));

        expect(cachedPending?.badges.map((badge) => badge.source)).toEqual([getSource('trending')]);
        expect(cachedPending?.overview).toBe('A pending film.');
        expect(cachedPending?.pendingMedia).toBe(pendingMovie);
        expect(cachedPending?.pendingRoute).toBeUndefined();

        expect(cachedList?.badges.map((badge) => badge.source)).toEqual([getSource('followingLists')]);
        expect(cachedList?.identityKeys).toContain(listMovie.url);
        expect(cachedList?.pendingMedia).toBeUndefined();

        const loadingPending = fromCacheWhileLoading.find((item) => item.id === canonicalMovieId(10));

        expect(loadingPending?.pendingMedia).toBeUndefined();
        expect(loadingPending?.pendingRoute).toEqual(pendingMovie.route);

        const serializedKeys = (await Cache.get<Record<string, unknown>[]>('discover:recommendations:movie'))?.flatMap(
            (recommendation) => Object.keys(recommendation),
        );

        expect(serializedKeys).not.toContain('pendingMedia');
        expect(serializedKeys).not.toContain('listMedia');
        expect(serializedKeys).not.toContain('tmdbMedia');
    });

    it('reconciles cached following lists recommendations using identity keys', async () => {
        // Arrange
        const listMovie = await Movie.create({ title: 'Followed List Film' });
        const list = (await List.create({ name: 'Favorites' })) as ModelWithUrl<List>;
        const listItem = await list.relatedItems.create({ position: 1, mediaUrl: listMovie.url });

        listItem.relatedMovie.attach(listMovie);
        await list.save();

        vi.spyOn(TMDB.requireInstance(), 'getTrendingMovies').mockResolvedValue([]);
        vi.spyOn(TMDB.requireInstance(), 'getTopRatedMovies').mockResolvedValue([]);

        await generateTestRecommendations({
            mediaType: 'movie',
            movies: [],
            shows: [],
            followingLists: [{ owner: SolidFake.fakeProfile('Bob'), list }],
            random: () => 0,
        });

        const cached = await Discovery.generateRecommendations({
            mediaType: 'movie',
            movies: [],
            shows: [],
            snapshot: null,
        });

        // Act - Pending
        const whenPending = Discovery.reconcileRecommendations(cached, [listMovie], [], 'movie', []);

        // Assert - Pending
        expect(cached).toHaveLength(1);
        expect(whenPending[0]?.pendingMedia).toBe(listMovie);

        // Arrange - Watched
        listMovie.setWatchingStatus('watched');

        // Act - Watched
        const whenWatched = Discovery.reconcileRecommendations(cached, [listMovie], [], 'movie', []);

        // Assert - Watched
        expect(whenWatched).toHaveLength(0);
    });

    it('returns empty array when snapshot is null and cache is empty', async () => {
        // Arrange
        const trendingSpy = vi.spyOn(TMDB.requireInstance(), 'getTrendingMovies').mockResolvedValue([makeTMDBMovie(1)]);
        const topRatedSpy = vi.spyOn(TMDB.requireInstance(), 'getTopRatedMovies').mockResolvedValue([]);

        // Act
        const result = await Discovery.generateRecommendations({
            mediaType: 'movie',
            movies: [],
            shows: [],
            snapshot: null,
        });

        // Assert
        expect(result).toEqual([]);
        expect(trendingSpy).not.toHaveBeenCalled();
        expect(topRatedSpy).not.toHaveBeenCalled();
    });

    it('serves stale cached recommendations while revalidating in the background', async () => {
        // Arrange
        const trendingSpy = vi
            .spyOn(TMDB.requireInstance(), 'getTrendingMovies')
            .mockResolvedValueOnce([makeTMDBMovie(1, { title: 'Initial Movie' })])
            .mockResolvedValueOnce([makeTMDBMovie(2, { title: 'Refreshed Movie' })]);

        vi.spyOn(TMDB.requireInstance(), 'getTopRatedMovies').mockResolvedValue([]);

        // Act - Populate cache
        const initial = await generateTestRecommendations({
            mediaType: 'movie',
            movies: [],
            shows: [],
            random: () => 0,
        });

        // Assert - Populate cache
        expect(initial.map((item) => item.id)).toEqual([canonicalMovieId(1)]);

        // Act - Stale while revalidate
        vi.spyOn(Date, 'now').mockReturnValue(Date.now() + DAY_MILLISECONDS + 1000);

        const staleResult = await generateTestRecommendations({
            mediaType: 'movie',
            movies: [],
            shows: [],
            random: () => 0,
        });

        // Assert - Stale while revalidate
        expect(staleResult.map((item) => item.id)).toEqual([canonicalMovieId(1)]);

        await vi.waitFor(async () => {
            const refreshed = await Discovery.generateRecommendations({
                mediaType: 'movie',
                movies: [],
                shows: [],
                snapshot: null,
            });

            expect(refreshed.map((item) => item.id)).toEqual([canonicalMovieId(2)]);
        });

        expect(trendingSpy).toHaveBeenCalledTimes(2);
    });

    it('recovers from corrupted cache entries without recursing', async () => {
        // Arrange
        const trendingSpy = vi
            .spyOn(TMDB.requireInstance(), 'getTrendingMovies')
            .mockResolvedValue([makeTMDBMovie(3, { title: 'Recovered Movie' })]);

        vi.spyOn(TMDB.requireInstance(), 'getTopRatedMovies').mockResolvedValue([]);
        await Cache.set('discover:recommendations:movie', { invalid: true });

        // Act
        const recovered = await generateTestRecommendations({
            mediaType: 'movie',
            movies: [],
            shows: [],
            random: () => 0,
        });

        // Assert
        expect(recovered.map((item) => item.id)).toEqual([canonicalMovieId(3)]);
        expect(trendingSpy).toHaveBeenCalledTimes(1);
    });

    it('does not cache empty recommendation results', async () => {
        // Arrange
        const trendingSpy = vi
            .spyOn(TMDB.requireInstance(), 'getTrendingMovies')
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([makeTMDBMovie(1, { title: 'Recovered After Empty' })]);

        vi.spyOn(TMDB.requireInstance(), 'getTopRatedMovies').mockResolvedValue([]);

        // Act - First call returns empty
        const empty = await generateTestRecommendations({
            mediaType: 'movie',
            movies: [],
            shows: [],
            random: () => 0,
        });

        // Assert - First call
        expect(empty).toEqual([]);
        expect(await Cache.getEntry('discover:recommendations:movie')).toBeUndefined();

        // Act - Second call recomputes instead of serving cached empty array
        const populated = await generateTestRecommendations({
            mediaType: 'movie',
            movies: [],
            shows: [],
            random: () => 0,
        });

        // Assert - Second call
        expect(populated.map((item) => item.id)).toEqual([canonicalMovieId(1)]);
        expect(trendingSpy).toHaveBeenCalledTimes(2);
    });

    it('clears cached recommendations on logout and follow changes', async () => {
        // Arrange
        await Discovery.launch();

        const bob = SolidFake.fakeProfile('Bob');

        vi.spyOn(TMDB.requireInstance(), 'getTrendingMovies').mockResolvedValue([makeTMDBMovie(1)]);
        vi.spyOn(TMDB.requireInstance(), 'getTopRatedMovies').mockResolvedValue([]);
        vi.spyOn(TMDB.requireInstance(), 'getTrendingShows').mockResolvedValue([makeTMDBShow(2)]);
        vi.spyOn(TMDB.requireInstance(), 'getTopRatedShows').mockResolvedValue([]);

        await generateTestRecommendations({ mediaType: 'movie', movies: [], shows: [], random: () => 0 });
        await generateTestRecommendations({ mediaType: 'show', movies: [], shows: [], random: () => 0 });

        expect(await Cache.getEntry('discover:recommendations:movie')).toBeDefined();
        expect(await Cache.getEntry('discover:recommendations:show')).toBeDefined();

        // Act - Logout clears both caches
        await Events.emit('auth:logout');

        // Assert - Logout
        expect(await Cache.getEntry('discover:recommendations:movie')).toBeUndefined();
        expect(await Cache.getEntry('discover:recommendations:show')).toBeUndefined();

        // Act - Follow invalidates recommendations cache
        await generateTestRecommendations({ mediaType: 'movie', movies: [], shows: [], random: () => 0 });
        expect(await Cache.getEntry('discover:recommendations:movie')).toBeDefined();

        await Discovery.follow(bob.webId);

        // Assert - Follow
        expect(await Cache.getEntry('discover:recommendations:movie')).toBeUndefined();

        // Act - Unfollow invalidates recommendations cache
        await generateTestRecommendations({ mediaType: 'movie', movies: [], shows: [], random: () => 0 });
        expect(await Cache.getEntry('discover:recommendations:movie')).toBeDefined();

        await Discovery.unfollow(bob.webId);

        // Assert - Unfollow
        expect(await Cache.getEntry('discover:recommendations:movie')).toBeUndefined();
    });

    type TestRecommendationOptions = Omit<GenerateRecommendationsOptions, 'snapshot'> & {
        snapshot?: GenerateRecommendationsOptions['snapshot'];
    };

    function makeMovie(
        id: number,
        options: {
            title?: string;
            status?: 'watched' | 'pending' | 'dropped';
            rating?: number | null;
            genreIds?: number[];
            directors?: { id: number; name: string }[];
            cast?: { id: number; name: string }[];
        } = {},
    ): Movie {
        const url = `https://pod.example/movies/${id}#it`;
        const movie = new Movie({
            url,
            title: options.title ?? `Movie ${id}`,
            externalUrls: [tmdbMovieUrl(id)],
            genreUrls: (options.genreIds ?? []).map((genreId) => tmdbGenreUrl(genreId)),
        });

        if (options.status && options.status !== 'pending') {
            movie.relatedWatchActions.attach(
                new WatchAction({
                    object: url,
                    statusUrl: MOVIE_WATCHING_STATUSES[options.status],
                    endTime: new Date(),
                }),
            );
        }

        if (options.rating !== undefined && options.rating !== null) {
            movie.setRating(options.rating);
        }

        movie.getComputedAttribute('credits').setValue({
            directors: (options.directors ?? []).map((person) => ({ tmdbId: person.id, name: person.name })),
            cast: (options.cast ?? []).map((person) => ({ tmdbId: person.id, name: person.name })),
        });

        return movie;
    }

    function makeShow(
        id: number,
        options: {
            name?: string;
            status?: 'watching' | 'completed' | 'pending' | 'dropped';
            rating?: number | null;
            genreIds?: number[];
            creators?: { id: number; name: string }[];
            cast?: { id: number; name: string }[];
        } = {},
    ): Show {
        const url = `https://pod.example/shows/${id}#it`;
        const show = new Show({
            url,
            name: options.name ?? `Show ${id}`,
            externalUrls: [tmdbShowUrl(id)],
            genreUrls: (options.genreIds ?? []).map((genreId) => tmdbGenreUrl(genreId)),
        });

        if (options.status && options.status !== 'pending') {
            show.relatedWatching.attach(
                new ShowWatching({ showUrl: url, statusUrl: SHOW_WATCHING_STATUSES[options.status] }),
            );
        }

        if (options.rating !== undefined && options.rating !== null) {
            show.setRating(options.rating);
        }

        show.getComputedAttribute('credits').setValue({
            creators: (options.creators ?? []).map((person) => ({ tmdbId: person.id, name: person.name })),
            cast: (options.cast ?? []).map((person) => ({ tmdbId: person.id, name: person.name })),
        });
        show.getComputedAttribute('watchProgress').setValue({
            releasedPendingCount: 0,
            nextReleasedEpisode: null,
            unreleasedEpisodes: [],
            watchedEpisodes: 0,
            watchedSeasons: 0,
            lastWatchedAt: null,
        });

        return show;
    }

    function makeTMDBMovie(id: number, overrides: Partial<TMDBMovieResult> = {}): TMDBMovieResult {
        return {
            id,
            title: `TMDB Movie ${id}`,
            overview: undefined,
            poster_path: `/poster-${id}.jpg`,
            release_date: '2024-05-01',
            popularity: 100,
            vote_average: 8.1,
            vote_count: 500,
            genre_ids: [878],
            ...overrides,
        };
    }

    function makeTMDBShow(id: number, overrides: Partial<TMDBShowResult> = {}): TMDBShowResult {
        return {
            id,
            name: `TMDB Show ${id}`,
            overview: undefined,
            poster_path: `/show-${id}.jpg`,
            backdrop_path: null,
            first_air_date: '2024-03-01',
            popularity: 80,
            vote_average: 8.4,
            vote_count: 300,
            genre_ids: [10765],
            ...overrides,
        };
    }

    function makeFollowingList(url: string, mediaItems: (Movie | Show)[]): FollowingListEntry {
        const owner = SolidFake.fakeProfile('Bob');
        const list = new List({ url, name: `List ${url}` }) as ModelWithUrl<List>;

        mediaItems.forEach((media, index) => {
            const item = new ListItem({
                url: `${url}-item-${index + 1}`,
                position: index + 1,
                mediaUrl: media.url!,
            });

            if (isInstanceOf(media, Movie)) {
                item.relatedMovie.attach(media);
            } else {
                item.relatedShow.attach(media);
            }

            list.relatedItems.attach(item);
        });

        return { owner, list };
    }

    function getSource(name: string) {
        return Discovery.recommendationSources.find((source) => source.name === name)!;
    }

    function createTestContext(options: TestRecommendationOptions) {
        return createRecommendationContext({
            ...options,
            snapshot: options.snapshot ?? getStatsSnapshot(options.movies, options.shows),
        });
    }

    function generateTestRecommendations(options: TestRecommendationOptions) {
        return Discovery.generateRecommendations({
            ...options,
            snapshot: options.snapshot ?? getStatsSnapshot(options.movies, options.shows),
        });
    }
});
