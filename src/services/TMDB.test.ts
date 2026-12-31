import { setupEnv } from '@aerogel/core';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import env from '@/lib/env';
import TMDBUnavailableError from '@/lib/errors/TMDBUnavailableError';

import TMDB from './TMDB';

describe('TMDB service', () => {
    beforeEach(() => setupEnv({ ...env, value: { VITE_TMDB_API_KEY: 'stub' } }));

    it('searches by title and year', async () => {
        // Arrange
        stubResponses({
            'search/movie?query=sisters&primary_release_year=1973': [
                { id: 963912, title: 'Three Sisters', poster_path: null, popularity: 9 },
                { id: 22307, title: 'Sisters', poster_path: null, popularity: 3 },
            ],
            'search/tv?query=sisters&first_air_date_year=1973': [
                { id: 12163, name: 'The Snoop Sisters', poster_path: null, backdrop_path: null, popularity: 12 },
            ],
        });

        // Act
        const results = await TMDB.search('sisters 1973');
        const showResults = await TMDB.search('sisters (1973)', { types: 'tv' });

        // Assert
        expect(results.map(({ media_type, id }) => [media_type, id])).toEqual([
            ['movie', 22307],
            ['tv', 12163],
            ['movie', 963912],
        ]);
        expect(showResults.map(({ id }) => id)).toEqual([12163]);
    });

    it('finds titles ending with a year', async () => {
        // Arrange
        stubResponses({
            'search/multi?query=space 1999': [
                { id: 1, media_type: 'movie', title: 'The Space: 1999 Documentary', poster_path: null },
                { id: 134, media_type: 'tv', name: 'Space: 1999', poster_path: null, backdrop_path: null },
            ],
            'search/movie?query=space&primary_release_year=1999': [
                { id: 1, title: 'The Space: 1999 Documentary', poster_path: null, popularity: 1 },
                { id: 1542, title: 'Office Space', poster_path: null, popularity: 7 },
            ],
        });

        // Act
        const results = await TMDB.search('space 1999');

        // Assert
        expect(results.map(({ id }) => id)).toEqual([134, 1542, 1]);
    });

    it('lists results from the given year before other partial matches', async () => {
        // Arrange
        stubResponses({
            'search/multi?query=runner 1982': [
                { id: 1, media_type: 'movie', title: 'Runner 1982 Documentary', poster_path: null },
            ],
            'search/movie?query=runner&primary_release_year=1982': [
                { id: 78, title: 'Blade Runner', poster_path: null, popularity: 9 },
            ],
        });

        // Act
        const results = await TMDB.search('runner 1982');

        // Assert
        expect(results.map(({ id }) => id)).toEqual([78, 1]);
    });

    it('keeps the original order when there are no results for the year', async () => {
        // Arrange
        stubResponses({
            'search/multi?query=blade runner 2049': [
                { id: 1, media_type: 'movie', title: 'Designing the World of Blade Runner 2049', poster_path: null },
                { id: 335984, media_type: 'movie', title: 'Blade Runner 2049', poster_path: null },
            ],
        });

        // Act
        const results = await TMDB.search('blade runner 2049');

        // Assert
        expect(results.map(({ id }) => id)).toEqual([1, 335984]);
    });

    it('ignores whitespace around the query when looking for a year', async () => {
        // Arrange
        stubResponses({
            'search/movie?query=sisters&primary_release_year=1973': [
                { id: 22307, title: 'Sisters', poster_path: null, popularity: 3 },
            ],
        });

        // Act
        const results = await TMDB.search(' sisters 1973 ');

        // Assert
        expect(results.map(({ id }) => id)).toEqual([22307]);
    });

    it.each([
        ['search/multi?query=sisters 1973', [22307, 12163]],
        ['search/movie?query=sisters&primary_release_year=1973', [12163, 1]],
        ['search/tv?query=sisters&first_air_date_year=1973', [22307, 1]],
    ])('keeps successful results when %s fails', async (failedRequest, expectedIds) => {
        // Arrange
        stubResponses({
            'search/multi?query=sisters 1973': [
                { id: 1, media_type: 'movie', title: 'Sisters 1973 Documentary', poster_path: null },
            ],
            'search/movie?query=sisters&primary_release_year=1973': [
                { id: 22307, title: 'Sisters', poster_path: null, popularity: 3 },
            ],
            'search/tv?query=sisters&first_air_date_year=1973': [
                { id: 12163, name: 'The Snoop Sisters', poster_path: null, backdrop_path: null, popularity: 12 },
            ],
            [failedRequest]: new Response(null, { status: 500 }),
        });

        // Act
        const results = await TMDB.search('sisters 1973');

        // Assert
        expect(results.map(({ id }) => id)).toEqual(expectedIds);
    });

    it('fails when a lookup fails and the others are empty', async () => {
        // Arrange
        stubResponses({ 'search/multi?query=blade runner 2049': new Response(null, { status: 500 }) });

        // Act & Assert
        await expect(TMDB.search('blade runner 2049')).rejects.toBeInstanceOf(TMDBUnavailableError);
    });

    it('fails when all lookups fail', async () => {
        // Arrange
        vi.stubGlobal('fetch', async () => new Response(null, { status: 500 }));

        // Act & Assert
        await expect(TMDB.search('sisters 1973')).rejects.toBeInstanceOf(TMDBUnavailableError);
    });

    function stubResponses(responses: Record<string, unknown[] | Response>): void {
        vi.stubGlobal('fetch', async (href: string) => {
            const { pathname, searchParams } = new URL(href);
            const params = ['query', 'primary_release_year', 'first_air_date_year']
                .filter((name) => searchParams.has(name))
                .map((name) => `${name}=${searchParams.get(name)}`);
            const results = responses[`${pathname.replace('/3/', '')}?${params.join('&')}`] ?? [];

            if (results instanceof Response) {
                return results;
            }

            return Response.json({ page: 1, total_pages: 1, total_results: results.length, results });
        });
    }
});
