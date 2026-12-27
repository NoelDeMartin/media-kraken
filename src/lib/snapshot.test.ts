import { describe, expect, it } from 'vite-plus/test';

import { makeMovie, makeShow } from '@/testing/helpers';

import { getStatsSnapshot } from './snapshot';

describe('Stats snapshot', () => {
    it('stores aggregates instead of media snapshots', () => {
        // Act
        const snapshot = getStatsSnapshot(
            [makeMovie({ runtimeMinutes: 90 }), makeMovie({ runtimeMinutes: 120 }), makeMovie({ status: 'pending' })],
            [
                makeShow({ status: 'watching', episodesWatched: 3 }),
                makeShow({ status: 'completed', episodesWatched: 10 }),
            ],
        );

        // Assert
        expect(snapshot.counts).toEqual({
            movies: { watched: 2, dropped: 0, pending: 1 },
            shows: { watching: 1, pending: 0, dropped: 0, completed: 1 },
        });
        expect(snapshot.episodesWatched).toBe(13);
        expect(snapshot.moviesWatchTimeMinutes).toBe(210);
        expect(snapshot.achievements.watchedMovies).toBe(2);
        expect(snapshot).not.toHaveProperty('movies');
        expect(snapshot).not.toHaveProperty('shows');
    });

    it('detects anime preference', () => {
        // Act
        const anime = getStatsSnapshot(
            [makeMovie({ genres: ['Animation', 'Anime'] })],
            [makeShow({ episodesWatched: 1, genres: ['Animation', 'Anime'] })],
        );
        const animation = getStatsSnapshot([makeMovie({ genres: ['Animation'] })], []);

        // Assert
        expect(anime.prefersAnime).toBe(true);
        expect(animation.prefersAnime).toBe(false);
    });

    it('caps people while keeping the top people with TMDB ids', () => {
        // Arrange
        const anonymous = Array.from({ length: 12 }, (_, index) => ({ name: `Anonymous ${index}`, tmdbId: null }));
        const identified = Array.from({ length: 3 }, (_, index) => ({
            name: `Identified ${index}`,
            tmdbId: index + 1,
        }));
        const movies = [
            ...anonymous.flatMap((person) => Array.from({ length: 3 }, () => makeMovie({ makers: [person] }))),
            ...identified.map((person) => makeMovie({ makers: [person] })),
        ];

        // Act
        const { makers } = getStatsSnapshot(movies, []).mediaStats.movies;

        // Assert
        expect(makers).toHaveLength(12);
        expect(makers.slice(0, 10).every((entry) => entry.key.tmdbId === null)).toBe(true);
        expect(makers.slice(10).map((entry) => entry.key.name)).toEqual(['Identified 0', 'Identified 1']);
    });

    it('computes achievements before capping entries', () => {
        // Arrange
        const countryCodes = ['AR', 'AT', 'AU', 'BE', 'BR', 'CA', 'CH', 'CL', 'CN', 'CO', 'CZ', 'DE', 'DK', 'ES', 'FR'];

        // Act
        const snapshot = getStatsSnapshot(
            countryCodes.map((countryCode) => makeMovie({ countryCodes: [countryCode] })),
            [],
        );

        // Assert
        expect(snapshot.mediaStats.all.countries).toHaveLength(10);
        expect(snapshot.achievements.countries).toBe(15);
    });

    it('ignores titles without language in language stats', () => {
        // Act
        const snapshot = getStatsSnapshot([makeMovie({ languages: ['xx'] }), makeMovie({ languages: ['en'] })], []);

        // Assert
        expect(snapshot.mediaStats.all.languages).toEqual([{ key: 'en', count: 1 }]);
        expect(snapshot.achievements.languages).toBe(1);
    });
});
