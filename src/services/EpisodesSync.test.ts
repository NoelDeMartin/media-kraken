import { Browser, Cache, Events, UI } from '@aerogel/core';
import { Solid } from '@aerogel/plugin-solid';
import { getTrackedModels } from '@aerogel/reactivity';
import { DAY_MILLISECONDS, PromisedValue, after } from '@noeldemartin/utils';
import { requireEngine } from 'soukai-bis';
import type { ModelWithUrl } from 'soukai-bis';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import EpisodesSyncToast from '@/components/EpisodesSyncToast.vue';
import TMDBUnavailableError from '@/lib/errors/TMDBUnavailableError';
import Show from '@/models/Show';
import type { ShowWatchingStatus } from '@/models/ShowWatching';

import EpisodesSync from './EpisodesSync';
import { createShow, mockTMDBShowUpdates, resetEpisodesSync } from './testing/helpers';
import type { Seasons, ShowOptions } from './testing/helpers';
import TMDB from './TMDB';
import type { TMDBService } from './TMDB';

describe('EpisodesSync', () => {
    beforeEach(() => resetEpisodesSync());

    it('Pulls new episodes once', async () => {
        // Arrange
        const show = await createShow(1, { 1: 2, 2: 1 });
        const getShowUpdates = mockTMDBShowUpdates({ 1: 2, 2: 3, 3: 1, 4: 0 });

        // Act
        await EpisodesSync.sync();
        await EpisodesSync.sync();

        // Assert
        expect(getShowUpdates.mock.calls).toEqual([[1, [2, 3]]]);
        expect(await episodeCounts(show)).toEqual({ 1: 2, 2: 3, 3: 1 });

        const progress = await (await Show.findOrFail(show.url)).watchProgress.updateValue();

        expect(progress).toEqual(expect.objectContaining({ watchedEpisodes: 3, releasedPendingCount: 3 }));
    });

    it('Requests older seasons only when they are missing episodes', async () => {
        // Arrange
        const show = await createShow(1, { 1: 1, 2: 1 });
        const getShowUpdates = mockTMDBShowUpdates({ 1: 2, 2: 1, 3: 1, 4: 1 });

        // Act
        await EpisodesSync.sync();

        // Assert
        expect(getShowUpdates.mock.calls).toEqual([
            [1, [2, 3]],
            [1, [1, 4]],
        ]);
        expect(await episodeCounts(show)).toEqual({ 1: 2, 2: 1, 3: 1, 4: 1 });
    });

    it('Pulls new episodes when relations are unloaded while fetching', async () => {
        // Arrange
        const show = await createShow(1, { 1: 2 });
        const getShowUpdates = mockTMDBShowUpdates({ 1: 3 });
        const updates = await TMDB.getShowUpdates(1, [1, 2]);

        getShowUpdates.mockImplementation(async () => {
            getTrackedModels(Show).forEach((trackedShow) => trackedShow.relatedSeasons.unload());

            return updates;
        });

        // Act
        await EpisodesSync.sync();

        // Assert
        expect(await episodeCounts(show)).toEqual({ 1: 3 });
    });

    it('Creates new seasons with the same url in all devices', async () => {
        // Arrange
        const show = await createShow(1, { 1: 1 });

        mockTMDBShowUpdates({ 1: 1, 2: 1 });

        // Act
        await EpisodesSync.sync();

        // Assert
        const { seasonUrls } = await Show.findOrFail(show.url);

        expect(seasonUrls).toHaveLength(2);
        expect(seasonUrls).toContain(`${show.requireDocumentUrl()}#season-2`);
    });

    it('Does not modify documents without new episodes', async () => {
        // Arrange
        await createShow(1, { 1: 2 });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });
        const updateDocument = vi.spyOn(requireEngine(), 'updateDocument');
        const createDocument = vi.spyOn(requireEngine(), 'createDocument');

        // Act
        await EpisodesSync.sync();

        // Assert
        expect(getShowUpdates).toHaveBeenCalledTimes(1);
        expect(updateDocument).not.toHaveBeenCalled();
        expect(createDocument).not.toHaveBeenCalled();
    });

    it('Skips shows that do not need new episodes', async () => {
        // Arrange
        await createShow(1, { 1: 1 }, { status: 'dropped' });
        await createShow(2, { 1: 1 }, { status: 'pending' });
        await createShow(3, { 1: 6 }, { watched: false });
        await createShow(4, { 1: 5 }, { watched: false });
        await createShow(5, { 1: 1 }, { status: 'completed' });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 1 });

        // Act
        await EpisodesSync.sync();

        // Assert
        expect(syncedShowIds(getShowUpdates)).toEqual([4, 5]);
    });

    it('Synchronizes as many shows as necessary', async () => {
        // Arrange
        for (let id = 1; id <= 21; id++) {
            await createShow(id, { 1: 1 });
        }

        const getShowUpdates = mockTMDBShowUpdates({ 1: 1 });

        // Act
        await EpisodesSync.sync();

        // Assert
        expect(getShowUpdates).toHaveBeenCalledTimes(21);
    });

    it('Synchronizes only outdated shows', async () => {
        // Arrange
        await createShow(1, { 1: 1 }, { status: 'dropped' });
        await createShow(2, { 1: 1 }, { status: 'pending' });
        await createShow(3, { 1: 11 }, { watched: false });
        await createShow(4, { 1: 1 }, { status: 'completed' });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });

        // Act - Outdated shows
        await EpisodesSync.sync();

        // Assert - Outdated shows
        expect(syncedShowIds(getShowUpdates)).toEqual([4]);
        expect(EpisodesSync.progress).toEqual({ status: 'completed', completed: 1, total: 1, updated: 1 });

        // Act - Without outdated shows
        await EpisodesSync.sync({ force: true });

        // Assert - Without outdated shows
        expect(syncedShowIds(getShowUpdates)).toEqual([4]);
        expect(EpisodesSync.progress).toBeNull();
    });

    it('Synchronizes shows according to their schedule', async () => {
        // Arrange
        const endDate = daysFromNow(-3);
        const schedules: ({ interval: number; seasons: Seasons } & ShowOptions)[] = [
            { interval: 1, seasons: { 1: 1 }, airDates: [daysFromNow(-3)] },
            {
                interval: 1,
                seasons: { 1: 3 },
                airDates: [daysFromNow(-300), daysFromNow(5), daysFromNow(60)],
                watched: false,
            },
            { interval: 7, seasons: { 1: 1 }, airDates: [daysFromNow(-3)], status: 'completed' },
            { interval: 7, seasons: { 1: 2 }, airDates: [daysFromNow(-30), daysFromNow(60)], watched: false },
            { interval: 7, seasons: {} },
            { interval: 30, seasons: { 1: 1 }, airDates: [daysFromNow(-3)], endDate },
            { interval: 30, seasons: { 1: 1 }, status: 'completed', endDate },
        ];

        for (const [index, { interval, seasons, ...options }] of schedules.entries()) {
            const recentId = index + 1;
            const outdatedId = index + 101;

            await createShow(recentId, seasons, options);
            await createShow(outdatedId, seasons, options);
            await Cache.set(`episodes-sync:${recentId}`, daysFromNow(0.1 - interval));
            await Cache.set(`episodes-sync:${outdatedId}`, daysFromNow(-0.5 - interval));
        }

        const getShowUpdates = mockTMDBShowUpdates({ 1: 1 });

        // Act
        await EpisodesSync.sync();

        // Assert
        expect(syncedShowIds(getShowUpdates)).toEqual([101, 102, 103, 104, 105, 106, 107]);
    });

    it('Pauses and resumes with the remaining shows', async () => {
        // Arrange
        for (let id = 1; id <= 7; id++) {
            await createShow(id, { 1: 1 });
        }

        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });
        const mockedUpdates = getShowUpdates.getMockImplementation() as TMDBService['getShowUpdates'];
        const completedAfterPausing: (number | undefined)[] = [];

        getShowUpdates.mockImplementation((...args) => {
            void EpisodesSync.pause().then(() => completedAfterPausing.push(EpisodesSync.progress?.completed));

            return mockedUpdates(...args);
        });

        // Act - Pause
        await EpisodesSync.sync();

        // Assert - Pause
        expect(EpisodesSync.progress).toEqual({ status: 'paused', completed: 5, total: 7, updated: 5 });
        expect(completedAfterPausing).toEqual([5, 5, 5, 5, 5]);

        // Act - Resume
        getShowUpdates.mockImplementation(mockedUpdates);

        await EpisodesSync.resume();

        // Assert - Resume
        expect(new Set(getShowUpdates.mock.calls.map(([id]) => id)).size).toBe(7);
        expect(getShowUpdates).toHaveBeenCalledTimes(7);
        expect(EpisodesSync.progress).toEqual({ status: 'completed', completed: 2, total: 2, updated: 2 });
    });

    it('Finishes when it is paused with the last shows', async () => {
        // Arrange
        await createShow(1, { 1: 1 });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });
        const mockedUpdates = getShowUpdates.getMockImplementation() as TMDBService['getShowUpdates'];

        getShowUpdates.mockImplementation((...args) => {
            void EpisodesSync.pause();

            return mockedUpdates(...args);
        });

        // Act
        await EpisodesSync.sync();

        // Assert
        expect(EpisodesSync.progress).toEqual({ status: 'completed', completed: 1, total: 1, updated: 1 });
    });

    it('Stops after the shows that are already being synchronized', async () => {
        // Arrange
        for (let id = 1; id <= 7; id++) {
            await createShow(id, { 1: 1 });
        }

        const response = new PromisedValue<void>();
        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });
        const mockedUpdates = getShowUpdates.getMockImplementation() as TMDBService['getShowUpdates'];

        getShowUpdates.mockImplementation(async (...args) => {
            await response;

            return mockedUpdates(...args);
        });

        // Act - Request stop
        const synchronized = EpisodesSync.sync();

        await vi.waitFor(() => expect(getShowUpdates).toHaveBeenCalledTimes(5));

        const stopped = EpisodesSync.stop();

        // Assert - Request stop
        expect(EpisodesSync.running).toBe(true);

        // Act - Finish current shows
        response.resolve();

        await stopped;

        // Assert - Finish current shows
        expect(EpisodesSync.progress).toBeNull();

        await synchronized;

        expect(EpisodesSync.progress).toBeNull();
        expect(getShowUpdates).toHaveBeenCalledTimes(5);
    });

    it('Waits for paused shows before synchronizing again', async () => {
        // Arrange
        for (let id = 1; id <= 7; id++) {
            await createShow(id, { 1: 1 });
        }

        const response = new PromisedValue<void>();
        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });
        const mockedUpdates = getShowUpdates.getMockImplementation() as TMDBService['getShowUpdates'];

        getShowUpdates.mockImplementation(async (...args) => {
            await response;

            return mockedUpdates(...args);
        });

        // Act - Pause
        const interrupted = EpisodesSync.sync();

        await vi.waitFor(() => expect(getShowUpdates).toHaveBeenCalledTimes(5));

        void EpisodesSync.pause();

        // Act - Synchronize again
        const synchronized = EpisodesSync.sync({ force: true });

        await after({ ms: 50 });

        expect(getShowUpdates).toHaveBeenCalledTimes(5);

        response.resolve();

        await Promise.all([interrupted, synchronized]);

        // Assert
        expect(syncedShowIds(getShowUpdates)).toEqual([1, 2, 3, 4, 5, 6, 7]);
        expect(EpisodesSync.progress).toEqual({ status: 'completed', completed: 2, total: 2, updated: 2 });
    });

    it('Reacts immediately while waiting for paused shows', async () => {
        // Arrange
        for (let id = 1; id <= 7; id++) {
            await createShow(id, { 1: 1 });
        }

        const response = new PromisedValue<void>();
        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });
        const mockedUpdates = getShowUpdates.getMockImplementation() as TMDBService['getShowUpdates'];

        getShowUpdates.mockImplementation(async (...args) => {
            await response;

            return mockedUpdates(...args);
        });

        const interrupted = EpisodesSync.sync();

        await vi.waitFor(() => expect(getShowUpdates).toHaveBeenCalledTimes(5));

        void EpisodesSync.pause();

        // Act - Resume
        const resumed = EpisodesSync.resume();

        // Assert - Resume
        expect(EpisodesSync.progress).toEqual({ status: 'running', completed: 0, total: 7, updated: 0 });

        // Act - Pause again
        void EpisodesSync.pause();

        // Assert - Pause again
        expect(EpisodesSync.progress?.status).toBe('paused');

        response.resolve();

        await Promise.all([interrupted, resumed]);

        expect(EpisodesSync.progress).toEqual({ status: 'paused', completed: 5, total: 7, updated: 5 });
        expect(getShowUpdates).toHaveBeenCalledTimes(5);
    });

    it('Does not start after being dismissed while looking for outdated shows', async () => {
        // Arrange
        await createShow(1, { 1: 1 });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });

        // Act
        const synchronized = EpisodesSync.sync({ force: true });

        // Assert
        expect(EpisodesSync.running).toBe(true);

        EpisodesSync.dismiss();

        await synchronized;

        expect(EpisodesSync.progress).toBeNull();
        expect(getShowUpdates).not.toHaveBeenCalled();
    });

    it('Does not start after being paused while looking for outdated shows', async () => {
        // Arrange
        await createShow(1, { 1: 1 });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });

        // Act
        const startup = EpisodesSync.sync();
        const forced = EpisodesSync.sync({ force: true });

        void EpisodesSync.pause();

        await Promise.all([startup, forced]);

        // Assert
        expect(EpisodesSync.progress?.status).toBe('paused');
        expect(getShowUpdates).not.toHaveBeenCalled();
    });

    it('Clears progress when looking for outdated shows fails', async () => {
        // Arrange
        await createShow(1, { 1: 1 });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });

        vi.spyOn(Cache.requireInstance(), 'get').mockRejectedValueOnce(new Error('Cache unavailable'));

        // Act
        const synchronized = EpisodesSync.sync({ force: true });

        // Assert
        expect(EpisodesSync.running).toBe(true);

        await expect(synchronized).rejects.toThrow('Cache unavailable');

        expect(EpisodesSync.progress).toBeNull();
        expect(getShowUpdates).not.toHaveBeenCalled();
    });

    it('Waits for dismissed shows before synchronizing again', async () => {
        // Arrange
        for (let id = 1; id <= 7; id++) {
            await createShow(id, { 1: 1 });
        }

        const response = new PromisedValue<void>();
        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });
        const mockedUpdates = getShowUpdates.getMockImplementation() as TMDBService['getShowUpdates'];

        getShowUpdates.mockImplementation(async (...args) => {
            await response;

            return mockedUpdates(...args);
        });

        // Act - Dismiss
        const interrupted = EpisodesSync.sync();

        await vi.waitFor(() => expect(getShowUpdates).toHaveBeenCalledTimes(5));

        EpisodesSync.dismiss();

        // Act - Synchronize again
        const synchronized = EpisodesSync.sync({ force: true });

        await after({ ms: 50 });

        expect(getShowUpdates).toHaveBeenCalledTimes(5);

        response.resolve();

        await Promise.all([interrupted, synchronized]);

        // Assert
        expect(syncedShowIds(getShowUpdates)).toEqual([1, 2, 3, 4, 5, 6, 7]);
        expect(EpisodesSync.progress).toEqual({ status: 'completed', completed: 2, total: 2, updated: 2 });
    });

    it('Finishes the shows that are being synchronized before purging the storage', async () => {
        // Arrange
        const show = await createShow(1, { 1: 1 });
        const response = new PromisedValue<void>();
        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });
        const mockedUpdates = getShowUpdates.getMockImplementation() as TMDBService['getShowUpdates'];
        let episodesBeforePurge: Seasons | null = null;

        getShowUpdates.mockImplementation(async (...args) => {
            await response;

            return mockedUpdates(...args);
        });

        await EpisodesSync.launch();

        const removeListener = Events.on('purge-storage', async () => {
            episodesBeforePurge = await episodeCounts(show);
        });

        // Act - Purge
        const synchronized = EpisodesSync.sync();

        await vi.waitFor(() => expect(getShowUpdates).toHaveBeenCalledTimes(1));

        const purged = Events.emit('purge-storage');

        await after({ ms: 50 });

        // Assert - Purge
        expect(episodesBeforePurge).toBeNull();

        // Act - Finish current shows
        response.resolve();

        await Promise.all([synchronized, purged]);

        removeListener();

        // Assert - Finish current shows
        expect(episodesBeforePurge).toEqual({ 1: 2 });
        expect(EpisodesSync.progress).toBeNull();
    });

    it('Finishes synchronizations that failed', async () => {
        // Arrange
        await createShow(1, { 1: 1 });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 1 });

        // Act - Unavailable
        getShowUpdates.mockRejectedValueOnce(new TMDBUnavailableError('testing'));

        await EpisodesSync.sync();

        // Assert - Unavailable
        expect(EpisodesSync.progress).toBeNull();

        // Act - Failed
        getShowUpdates.mockRejectedValueOnce(new Error('testing'));

        await EpisodesSync.sync();

        // Assert - Failed
        expect(getShowUpdates).toHaveBeenCalledTimes(2);
        expect(EpisodesSync.progress).toBeNull();
    });

    it('Synchronizes new episodes once at a time', async () => {
        // Arrange
        await createShow(1, { 1: 1 });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 1 });

        // Act
        await Promise.all([EpisodesSync.sync(), EpisodesSync.sync()]);

        // Assert
        expect(getShowUpdates).toHaveBeenCalledTimes(1);
    });

    it('Starts without outdated shows only when forced', async () => {
        // Arrange
        const show = await createShow(1, { 1: 1 });
        const getShowUpdates = mockTMDBShowUpdates({ 1: 1 });
        const previousProgress = { status: 'completed', completed: 1, total: 1, updated: 1 } as const;

        await EpisodesSync.markAsSynced(show);

        EpisodesSync.setState({ progress: previousProgress });

        // Act - Default
        await EpisodesSync.sync();

        // Assert - Default
        expect(EpisodesSync.progress).toEqual(previousProgress);

        // Act - Forced
        await EpisodesSync.sync({ force: true });

        // Assert - Forced
        expect(EpisodesSync.progress).toBeNull();
        expect(getShowUpdates).not.toHaveBeenCalled();
    });

    it('Shows the toast once', async () => {
        // Arrange
        UI.setState({ toasts: [] });

        // Act - Without synchronizing
        await EpisodesSync.sync();

        // Assert - Without synchronizing
        expect(UI.toasts).toHaveLength(0);

        // Act - Synchronizing
        await EpisodesSync.sync({ force: true });
        await EpisodesSync.sync({ force: true });

        // Assert - Synchronizing
        expect(UI.toasts.map(({ component }) => component)).toEqual([EpisodesSyncToast]);
    });

    it('Does not show the toast to logged in users', async () => {
        // Arrange
        UI.setState({ toasts: [] });
        vi.spyOn(Solid.requireInstance(), 'hasLoggedIn').mockReturnValue(true);

        // Act
        await EpisodesSync.sync({ force: true });

        // Assert
        expect(UI.toasts).toHaveLength(0);
    });

    it('Synchronizes on startup after restoring the session', async () => {
        // Arrange
        await createShow(1, { 1: 1 });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });

        Solid.sessionRestored.reset();

        await EpisodesSync.launch();

        // Act - Mount
        await Events.emit('application-mounted');
        await new Promise((resolve) => setTimeout(resolve, 50));

        // Assert - Mount
        expect(getShowUpdates).not.toHaveBeenCalled();

        // Act - Restore session
        Solid.sessionRestored.resolve();

        // Assert - Restore session
        await vi.waitFor(() => expect(EpisodesSync.progress?.status).toBe('completed'));

        expect(getShowUpdates).toHaveBeenCalledTimes(1);
    });

    it('Can be disabled on startup', async () => {
        // Arrange
        await createShow(1, { 1: 1 });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });

        Solid.sessionRestored.resolve();
        EpisodesSync.runOnStartup = false;

        await EpisodesSync.launch();

        // Act - Startup
        await Events.emit('application-mounted');
        await new Promise((resolve) => setTimeout(resolve, 50));

        // Assert - Startup
        expect(getShowUpdates).not.toHaveBeenCalled();

        // Act - By hand
        await EpisodesSync.sync({ force: true });

        // Assert - By hand
        expect(getShowUpdates).toHaveBeenCalledTimes(1);
    });

    it('Stops when TMDB is unavailable, and tries again later', async () => {
        // Arrange
        for (let id = 1; id <= 6; id++) {
            await createShow(id, { 1: 1 });
        }

        const getShowUpdates = vi
            .spyOn(TMDB.requireInstance(), 'getShowUpdates')
            .mockRejectedValue(new TMDBUnavailableError('testing'));

        // Act - Unavailable
        await EpisodesSync.sync();

        // Assert - Unavailable
        expect(getShowUpdates).toHaveBeenCalledTimes(5);

        // Act - Retry
        getShowUpdates.mockClear();
        mockTMDBShowUpdates({ 1: 1 });

        await EpisodesSync.sync();

        // Assert - Retry
        expect(getShowUpdates).toHaveBeenCalledTimes(6);
    });

    it('Does nothing offline', async () => {
        // Arrange
        await createShow(1, { 1: 1 });

        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });

        Browser.setState({ online: false });

        // Act
        await EpisodesSync.sync();

        // Assert
        expect(getShowUpdates).not.toHaveBeenCalled();
    });

    it('Resumes completed shows with new episodes', async () => {
        // Arrange
        const updated = await createShow(1, { 1: 2 }, { status: 'completed' });
        const unwatched = await createShow(2, { 1: 3 }, { status: 'completed', watched: false });
        const withoutEpisodes = await createShow(3, {}, { status: 'completed' });

        mockTMDBShowUpdates({ 1: 3 });

        // Act
        await EpisodesSync.sync();

        // Assert
        expect(await watchingStatus(updated)).toBe('watching');
        expect(await watchingStatus(unwatched)).toBe('completed');
        expect(await watchingStatus(withoutEpisodes)).toBe('completed');
    });

    it('Resumes completed shows with episodes that have not aired yet', async () => {
        // Arrange
        const show = await createShow(1, { 1: 2 }, { status: 'completed' });

        mockTMDBShowUpdates({ 1: 2, 2: 1 }, { airDate: daysFromNow(90) });

        // Act
        await EpisodesSync.sync();

        // Assert
        expect(await watchingStatus(show)).toBe('watching');
        expect(await episodeCounts(show)).toEqual({ 1: 2, 2: 1 });
    });

    it('Completes watched shows when they end', async () => {
        // Arrange
        const watched = await createShow(1, { 1: 2 });
        const pending = await createShow(2, { 1: 2 }, { watched: false });
        const rewatching = await createShow(3, { 1: 2 }, { endDate: new Date('2020-01-01') });

        mockTMDBShowUpdates({ 1: 2 }, { status: 'Ended' });

        // Act
        await EpisodesSync.sync();

        // Assert
        expect((await Show.findOrFail(watched.url)).endDate).toEqual(new Date('2020-01-01'));
        expect(await watchingStatus(watched)).toBe('completed');
        expect(await watchingStatus(pending)).toBe('watching');
        expect(await watchingStatus(rewatching)).toBe('watching');
    });

    it('Does not complete watched shows that could have more episodes', async () => {
        // Arrange
        const show = await createShow(1, { 1: 2 });

        mockTMDBShowUpdates({ 1: 2 });

        // Act
        await EpisodesSync.sync();
        await EpisodesSync.completeShowIfFinished(show);

        // Assert
        expect(await watchingStatus(show)).toBe('watching');
    });

    it('Forgets the end date of revived shows', async () => {
        // Arrange
        const show = await createShow(1, { 1: 2 }, { status: 'completed', endDate: new Date('2020-01-01') });

        mockTMDBShowUpdates({ 1: 2, 2: 1 });

        // Act
        await EpisodesSync.sync();

        // Assert
        expect((await Show.findOrFail(show.url)).endDate).toBeUndefined();
        expect(await watchingStatus(show)).toBe('watching');
    });

    it('Completes ended shows after watching the last episode', async () => {
        // Arrange
        const show = await createShow(1, { 0: 1, 1: 2 }, { watched: false, endDate: new Date('2020-01-01') });
        const getShowUpdates = mockTMDBShowUpdates({ 0: 1, 1: 2 }, { status: 'Ended' });

        await show.loadAllRelationsIfUnloaded();

        const [first, last] = show.regularEpisodes;

        // Act - First episode
        await first?.watch();
        await EpisodesSync.completeShowIfFinished(show);

        // Assert - First episode
        expect(await watchingStatus(show)).toBe('watching');

        // Act - Last episode
        await last?.watch();
        await EpisodesSync.completeShowIfFinished(show);

        // Assert - Last episode
        expect(await watchingStatus(show)).toBe('completed');
        expect(getShowUpdates).not.toHaveBeenCalled();
    });

    it('Completes ended shows when their status is not loaded', async () => {
        // Arrange
        const { url } = await createShow(1, { 1: 1 }, { endDate: new Date('2020-01-01') });
        const show = await Show.findOrFail(url);

        show.relatedWatching.unload();

        // Act
        await EpisodesSync.completeShowIfFinished(show);

        // Assert
        expect(await watchingStatus(show)).toBe('completed');
    });

    it('Finds out if a show with too many pending episodes has ended after watching it', async () => {
        // Arrange
        const show = await createShow(1, { 1: 11 }, { watched: false });
        const getShowUpdates = mockTMDBShowUpdates({ 1: 11 }, { status: 'Canceled' });

        // Act - Startup
        await EpisodesSync.sync();

        // Assert - Startup
        expect(getShowUpdates).not.toHaveBeenCalled();

        // Act - Watch
        await show.loadAllRelationsIfUnloaded();

        for (const episode of show.regularEpisodes) {
            await episode.watch();
        }

        await EpisodesSync.completeShowIfFinished(show);

        // Assert - Watch
        expect(getShowUpdates).toHaveBeenCalledTimes(1);
        expect(await watchingStatus(show)).toBe('completed');
    });

    function syncedShowIds(getShowUpdates: ReturnType<typeof mockTMDBShowUpdates>): number[] {
        return getShowUpdates.mock.calls.map(([id]) => id).sort((a, b) => a - b);
    }

    async function episodeCounts(show: ModelWithUrl<Show>): Promise<Seasons> {
        const freshShow = await Show.findOrFail(show.url);

        await freshShow.loadAllRelationsIfUnloaded();

        expect(new Set(freshShow.seasons?.map(({ number }) => number)).size).toBe(freshShow.seasons?.length);

        return Object.fromEntries(
            freshShow.seasons?.map((season) => [season.number, season.episodes?.length ?? 0]) ?? [],
        );
    }

    async function watchingStatus(show: ModelWithUrl<Show>): Promise<ShowWatchingStatus> {
        const freshShow = await Show.findOrFail(show.url);

        await freshShow.loadRelationIfUnloaded('watching');

        return freshShow.watchingStatus;
    }

    function daysFromNow(days: number): Date {
        return new Date(Date.now() + days * DAY_MILLISECONDS);
    }
});
