import { Cache } from '@aerogel/core';
import { Solid } from '@aerogel/plugin-solid';
import { DAY_MILLISECONDS } from '@noeldemartin/utils';
import { InMemoryEngine, requireEngine, setRemoteEngine } from 'soukai-bis';
import type { ModelWithUrl, SolidEngine } from 'soukai-bis';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import Show from '@/models/Show';
import ShowSyncAction from '@/models/ShowSyncAction';

import EpisodesSync from './EpisodesSync';
import { createShow, mockTMDBShowUpdates, resetEpisodesSync } from './testing/helpers';

describe('EpisodesSync with a POD', () => {
    const containerUrl = 'https://alice.example/shows/';
    const documentUrl = `${containerUrl}show-1/index`;
    let remoteEngine: InMemoryEngine;

    beforeEach(async () => {
        await resetEpisodesSync();

        remoteEngine = new InMemoryEngine();

        setRemoteEngine(remoteEngine as unknown as SolidEngine);
        vi.spyOn(Solid.requireInstance(), 'isLoggedIn').mockReturnValue(true);
        Show.defaultContainerUrl = containerUrl;
    });

    it('Shares sync dates without creating operations', async () => {
        // Arrange
        const show = await createSyncedShow();
        const getShowUpdates = mockTMDBShowUpdates({ 1: 1 });

        // Act - First device
        await EpisodesSync.sync();

        // Assert - First device
        const syncAction = await findSyncAction(show);
        const remoteTypes = (await remoteEngine.readDocument(documentUrl)).statements(undefined, 'rdf:type');
        const localDocument = await requireEngine().readDocument(documentUrl);

        expect(syncAction.showUrl).toBe(show.url);
        expect(Date.now() - syncAction.syncedAt.getTime()).toBeLessThan(10_000);
        expect(remoteTypes).toHaveLength(localDocument.statements(undefined, 'rdf:type').length + 1);
        expect(localDocument.contains(syncAction.url)).toBe(false);

        // Act - Another device
        await Cache.clear();
        await EpisodesSync.sync();

        // Assert - Another device
        expect(getShowUpdates).toHaveBeenCalledTimes(1);

        // Act - Cached date
        const readDocument = vi.spyOn(remoteEngine, 'readDocument');

        await EpisodesSync.sync();

        // Assert - Cached date
        expect(readDocument).not.toHaveBeenCalled();
    });

    it('Updates outdated sync dates', async () => {
        // Arrange
        const show = await createSyncedShow();
        const getShowUpdates = mockTMDBShowUpdates({ 1: 1 });

        await ShowSyncAction.updateForShow(show, daysAgo(8));

        // Act
        await EpisodesSync.sync();

        // Assert
        const { syncedAt } = await findSyncAction(show);

        expect(getShowUpdates).toHaveBeenCalledTimes(1);
        expect(syncedAt.getTime()).toBeGreaterThan(daysAgo(1).getTime());
    });

    it('Pulls new episodes when sync dates cannot be read', async () => {
        // Arrange
        const show = await createSyncedShow();
        const getShowUpdates = mockTMDBShowUpdates({ 1: 2 });

        vi.spyOn(remoteEngine, 'readDocument').mockRejectedValue(new Error('Service unavailable'));

        // Act
        await EpisodesSync.sync();

        // Assert
        const updatedShow = await Show.findOrFail(show.url);

        await updatedShow.loadAllRelationsIfUnloaded();

        expect(getShowUpdates).toHaveBeenCalledTimes(1);
        expect(updatedShow.regularEpisodes).toHaveLength(2);
    });

    it('Shares sync dates of shows synchronized individually', async () => {
        // Arrange
        const show = await createSyncedShow();

        // Act
        await EpisodesSync.markAsSynced(show);

        // Assert
        expect(await ShowSyncAction.findForShow(show)).not.toBeNull();
    });

    async function createSyncedShow(): Promise<ModelWithUrl<Show>> {
        const show = await createShow(1, { 1: 1 });
        const document = await requireEngine().readDocument(documentUrl);

        await remoteEngine.createDocument(documentUrl, document.getQuads());

        return show;
    }

    async function findSyncAction(show: Show): Promise<ModelWithUrl<ShowSyncAction>> {
        const syncActions = await ShowSyncAction.all({ $in: [show.requireDocumentUrl()] });

        expect(syncActions).toHaveLength(1);

        return syncActions[0] as ModelWithUrl<ShowSyncAction>;
    }

    function daysAgo(days: number): Date {
        return new Date(Date.now() - days * DAY_MILLISECONDS);
    }
});
