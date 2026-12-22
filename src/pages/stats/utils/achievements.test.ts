import { describe, expect, it, vi } from 'vite-plus/test';

import { getStatsSnapshot } from '@/lib/snapshot';
import type Movie from '@/models/Movie';
import { makeMovie, makeShow } from '@/testing/helpers';

import { getAchievementsProgress } from './achievements';

vi.mock('@aerogel/core', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    translate: (key: string, parameters: Record<string, unknown> = {}) =>
        key === 'stats.achievements.moreTitles' ? `${parameters.count} more` : Object.values(parameters).join(' '),
}));

describe('achievements', () => {
    const COUNTRY_CODES = [
        'AR',
        'AT',
        'AU',
        'BE',
        'BR',
        'CA',
        'CH',
        'CL',
        'CN',
        'CO',
        'CZ',
        'DE',
        'DK',
        'EG',
        'ES',
        'FI',
        'FR',
        'GB',
        'GR',
        'IE',
        'IN',
        'IT',
        'JP',
        'KR',
        'MX',
        'NL',
        'NO',
        'PL',
        'SE',
        'US',
    ];
    const EMPTY_COLLECTION = getStatsSnapshot([], []);

    it('locks every achievement without stats', () => {
        expect(getAchievementsProgress(EMPTY_COLLECTION).some(({ unlocked }) => unlocked)).toBe(false);
    });

    it('unlocks achievements and caps progress', () => {
        const progress = getAchievementsProgress(
            getStatsSnapshot(
                [
                    ...Array.from({ length: 30 }, (_, index) =>
                        makeMovie({ countryCodes: [COUNTRY_CODES[index] as string] }),
                    ),
                    makeMovie({ runtimeMinutes: 200 }),
                ],
                [],
            ),
        );
        const globetrotter = progress.find(({ achievement }) => achievement.id === 'globetrotter');
        const attentionSpan = progress.find(({ achievement }) => achievement.id === 'attentionSpan');

        expect(globetrotter).toMatchObject({ unlocked: true, value: 25 });
        expect(attentionSpan).toMatchObject({ unlocked: true, value: 1 });
        expect(progress.filter(({ unlocked }) => unlocked)).toHaveLength(2);
    });

    it('hides secret achievements until unlocked', () => {
        const isRevealed = (movies: Movie[]) =>
            getAchievementsProgress(getStatsSnapshot(movies, [])).find(
                ({ achievement }) => achievement.id === 'attentionSpan',
            )?.revealed;

        expect(isRevealed([])).toBe(false);
        expect(isRevealed([makeMovie({ runtimeMinutes: 200 })])).toBe(true);
        expect(
            getAchievementsProgress(EMPTY_COLLECTION)
                .filter(({ achievement }) => !achievement.secret)
                .every(({ revealed }) => revealed),
        ).toBe(true);
    });

    it('unlocks committed fan only after watching more than 10 seasons of a show', () => {
        const isUnlocked = (seasons: number) =>
            getAchievementsProgress(getStatsSnapshot([], [makeShow({ seasonsWatched: seasons })])).find(
                ({ achievement }) => achievement.id === 'committedFan',
            )?.unlocked;

        expect(isUnlocked(10)).toBe(false);
        expect(isUnlocked(11)).toBe(true);
    });

    it('numbers secret achievements', () => {
        const progress = getAchievementsProgress(EMPTY_COLLECTION);

        expect(progress.filter(({ secretNumber }) => secretNumber).map(({ secretNumber }) => secretNumber)).toEqual([
            1, 2, 3, 4, 5, 6,
        ]);
        expect(
            progress
                .filter(({ achievement }) => !achievement.secret)
                .every(({ secretNumber }) => secretNumber === null),
        ).toBe(true);
    });

    it('unlocks premiere when a movie is watched on or before its release day', () => {
        const releaseDate = new Date('2024-03-01');

        expect(getProgress('premiere', [makeMovie({ releaseDate, watchedAt: new Date(2024, 1, 20) })])?.unlocked).toBe(
            true,
        );
        expect(
            getProgress('premiere', [makeMovie({ releaseDate, watchedAt: new Date(2024, 2, 1, 23, 30) })])?.unlocked,
        ).toBe(true);
        expect(getProgress('premiere', [makeMovie({ releaseDate, watchedAt: new Date(2024, 2, 2) })])?.unlocked).toBe(
            false,
        );
    });

    it('unlocks marathon after watching 3 movies from the same director on the same day', () => {
        const director = { name: 'Peter Jackson', tmdbId: 108 };
        const other = { name: 'Someone Else', tmdbId: 1 };
        const movies = [
            makeMovie({ title: 'Fellowship', makers: [director], watchedAt: new Date(2024, 0, 1, 10) }),
            makeMovie({ title: 'Two Towers', makers: [director], watchedAt: new Date(2024, 0, 1, 15) }),
            makeMovie({ title: 'Other', makers: [other], watchedAt: new Date(2024, 0, 1) }),
        ];

        expect(
            getProgress('marathon', [
                ...movies,
                makeMovie({ title: 'Return', makers: [director], watchedAt: new Date(2024, 0, 2) }),
            ])?.unlocked,
        ).toBe(false);
        expect(
            getProgress('marathon', [
                ...movies,
                makeMovie({ title: 'Return', makers: [director], watchedAt: new Date(2024, 0, 1, 21) }),
            ])?.unlocked,
        ).toBe(true);
    });

    it('counts horror movies watched in October of any year', () => {
        const horrorMovies = (count: number, year: number, month = 9) =>
            Array.from({ length: count }, (_, index) =>
                makeMovie({ genres: ['Horror'], watchedAt: new Date(year, month, index + 1) }),
            );

        expect(
            getProgress('spookySeason', [
                ...horrorMovies(16, 2024),
                ...horrorMovies(8, 2023),
                ...horrorMovies(1, 2024, 10),
                makeMovie({ watchedAt: new Date(2024, 9, 20) }),
            ]),
        ).toMatchObject({ unlocked: false, value: 24 });
        expect(getProgress('spookySeason', [...horrorMovies(15, 2024), ...horrorMovies(10, 2023)])?.unlocked).toBe(
            true,
        );
        expect(getProgress('spookySeason', horrorMovies(25, 2024))?.unlocked).toBe(true);
    });

    it('caps the movie titles listed in details', () => {
        const director = { name: 'Peter Jackson', tmdbId: 108 };
        const marathonMovies = Array.from({ length: 5 }, (_, index) =>
            makeMovie({
                title: `Film ${index + 1}`,
                makers: [director],
                watchedAt: new Date(2024, 0, 1, 10 + index),
            }),
        );
        const horrorMovies = Array.from({ length: 27 }, (_, index) =>
            makeMovie({ title: `Horror ${index + 1}`, genres: ['Horror'], watchedAt: new Date(2024, 9, index + 1) }),
        );

        expect(getProgress('marathon', marathonMovies)?.details).toBe('Film 1, Film 2, Film 3, Film 4, and Film 5');
        expect(getProgress('spookySeason', horrorMovies)?.details).toBe(
            'Horror 1, Horror 2, Horror 3, Horror 4, Horror 5, and 22 more',
        );
    });

    it('counts christmas movies watched in December of any year', () => {
        const christmasMovies = (count: number, year: number, month = 11) =>
            Array.from({ length: count }, (_, index) =>
                makeMovie({ genres: ['Christmas'], watchedAt: new Date(year, month, index + 1) }),
            );

        expect(
            getProgress('jingleBells', [
                ...christmasMovies(16, 2024),
                ...christmasMovies(8, 2023),
                ...christmasMovies(1, 2024, 10),
                makeMovie({ genres: ['Animation'], watchedAt: new Date(2024, 11, 20) }),
            ]),
        ).toMatchObject({ unlocked: false, value: 24 });
        expect(getProgress('jingleBells', [...christmasMovies(15, 2024), ...christmasMovies(10, 2023)])?.unlocked).toBe(
            true,
        );
        expect(getProgress('jingleBells', christmasMovies(25, 2024))?.unlocked).toBe(true);
    });

    it('ignores watching dates from days with implausibly many movies', () => {
        // Arrange
        const director = { name: 'Peter Jackson', tmdbId: 108 };
        const importedAt = new Date(2024, 9, 31);
        const importedMovies = [
            makeMovie({ makers: [director], genres: ['Horror'], watchedAt: importedAt }),
            makeMovie({ makers: [director], genres: ['Horror'], watchedAt: importedAt }),
            makeMovie({ makers: [director], genres: ['Horror'], watchedAt: importedAt }),
            makeMovie({ genres: ['Horror'], releaseDate: new Date('2024-12-01'), watchedAt: importedAt }),
            ...Array.from({ length: 6 }, () => makeMovie({ genres: ['Horror'], watchedAt: importedAt })),
        ];
        const longDay = Array.from({ length: 10 }, () =>
            makeMovie({ genres: ['Christmas'], runtimeMinutes: 150, watchedAt: new Date(2024, 11, 24) }),
        );

        // Assert - Plausible day
        expect(getProgress('marathon', importedMovies)?.unlocked).toBe(true);
        expect(getProgress('premiere', importedMovies)?.unlocked).toBe(true);
        expect(getProgress('spookySeason', importedMovies)).toMatchObject({ unlocked: false, value: 10 });

        // Arrange - Implausible day
        importedMovies.push(makeMovie({ watchedAt: importedAt }));

        // Assert - Implausible day
        expect(getProgress('marathon', importedMovies)?.unlocked).toBe(false);
        expect(getProgress('premiere', importedMovies)?.unlocked).toBe(false);
        expect(getProgress('spookySeason', importedMovies)).toMatchObject({ unlocked: false, value: 0 });
        expect(getProgress('jingleBells', longDay)).toMatchObject({ unlocked: false, value: 0 });
    });

    function getProgress(achievementId: string, movies: Movie[]) {
        return getAchievementsProgress(getStatsSnapshot(movies, [])).find(
            ({ achievement }) => achievement.id === achievementId,
        );
    }
});
