import { UI } from '@aerogel/core';
import { LocalFirst } from '@aerogel/plugin-local-first';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { nextTick, ref, shallowRef } from 'vue';

import Movie from '@/models/Movie';

import { useBulkMediaEdit } from './useBulkMediaEdit';
import type { IndexDisplay } from './useMediaFilters';

describe('useBulkMediaEdit', () => {
    beforeEach(() => {
        vi.spyOn(UI.requireInstance(), 'loading').mockImplementation(async (_message, operation) => {
            if (typeof operation === 'function') {
                return operation();
            }

            return operation;
        });
        vi.spyOn(UI.requireInstance(), 'toast').mockImplementation(() => {});
        vi.spyOn(LocalFirst.requireInstance(), 'withDeferredSync').mockImplementation(async (operation) => operation());
    });

    it('forces table display when toggled on', () => {
        // Arrange
        const items = shallowRef<Movie[]>([]);
        const display = ref<IndexDisplay>('grid');
        const bulkEdit = useBulkMediaEdit('movies', items, display);

        // Act
        bulkEdit.toggle();

        // Assert
        expect(display.value).toBe('table');
        expect(bulkEdit.enabled.value).toBe(true);

        // Act - Toggle off
        bulkEdit.toggle();

        // Assert
        expect(bulkEdit.enabled.value).toBe(false);
    });

    it('disables bulk edit and clears selection when switching away from table display', async () => {
        // Arrange
        const movie = createMovie('https://example.com/movies/1');
        const items = shallowRef<Movie[]>([movie]);
        const display = ref<IndexDisplay>('table');
        const bulkEdit = useBulkMediaEdit('movies', items, display);

        bulkEdit.toggle();
        bulkEdit.selectAll();

        expect(bulkEdit.selectedUrls.value).toEqual([movie.url]);

        // Act
        display.value = 'grid';
        await nextTick();
        await nextTick();

        // Assert
        expect(bulkEdit.enabled.value).toBe(false);
        expect(bulkEdit.selectedUrls.value).toEqual([]);
    });

    it('excludes filtered-out URLs from selectedItems', () => {
        // Arrange
        const first = createMovie('https://example.com/movies/1');
        const second = createMovie('https://example.com/movies/2');
        const items = shallowRef<Movie[]>([first, second]);
        const display = ref<IndexDisplay>('table');
        const bulkEdit = useBulkMediaEdit('movies', items, display);

        bulkEdit.selectedUrls.value = [first.url!, second.url!];

        // Act
        items.value = [first];

        // Assert
        expect(bulkEdit.selectedItems.value).toEqual([first]);
    });

    it('skips items already in the target status when changing status', async () => {
        // Arrange
        const pending = createMovie('https://example.com/movies/1', 'pending');
        const watched = createMovie('https://example.com/movies/2', 'watched');
        const items = shallowRef<Movie[]>([pending, watched]);
        const display = ref<IndexDisplay>('table');
        const bulkEdit = useBulkMediaEdit('movies', items, display);

        bulkEdit.selectedUrls.value = [pending.url!, watched.url!];
        vi.spyOn(UI.requireInstance(), 'modal').mockResolvedValue({ status: 'watched' } as never);

        // Act
        await bulkEdit.changeStatus();

        // Assert
        expect(LocalFirst.requireInstance().withDeferredSync).toHaveBeenCalledTimes(1);
        expect(pending.updateWatchingStatus).toHaveBeenCalledWith('watched');
        expect(watched.updateWatchingStatus).not.toHaveBeenCalled();
        expect(bulkEdit.selectedUrls.value).toEqual([]);
        expect(UI.requireInstance().toast).toHaveBeenCalledTimes(1);
    });

    it('does not delete items when confirmation is cancelled', async () => {
        // Arrange
        const movie = createMovie('https://example.com/movies/1');
        const items = shallowRef<Movie[]>([movie]);
        const display = ref<IndexDisplay>('table');
        const bulkEdit = useBulkMediaEdit('movies', items, display);

        bulkEdit.selectedUrls.value = [movie.url!];
        vi.spyOn(UI.requireInstance(), 'confirm').mockResolvedValue(false as never);

        // Act
        await bulkEdit.deleteSelected();

        // Assert
        expect(movie.delete).not.toHaveBeenCalled();
        expect(bulkEdit.selectedUrls.value).toEqual([movie.url]);
        expect(UI.requireInstance().toast).not.toHaveBeenCalled();
    });

    it('deletes selected items when confirmed', async () => {
        // Arrange
        const first = createMovie('https://example.com/movies/1');
        const second = createMovie('https://example.com/movies/2');
        const items = shallowRef<Movie[]>([first, second]);
        const display = ref<IndexDisplay>('table');
        const bulkEdit = useBulkMediaEdit('movies', items, display);

        bulkEdit.selectedUrls.value = [first.url!, second.url!];
        vi.spyOn(UI.requireInstance(), 'confirm').mockResolvedValue(true as never);

        // Act
        await bulkEdit.deleteSelected();

        // Assert
        expect(LocalFirst.requireInstance().withDeferredSync).toHaveBeenCalledTimes(1);
        expect(first.delete).toHaveBeenCalledTimes(1);
        expect(second.delete).toHaveBeenCalledTimes(1);
        expect(bulkEdit.selectedUrls.value).toEqual([]);
        expect(UI.requireInstance().toast).toHaveBeenCalledTimes(1);
    });

    function createMovie(url: string, status: 'pending' | 'watched' | 'dropped' = 'pending'): Movie {
        const movie = new Movie({ url, title: url });

        vi.spyOn(movie, 'watchingStatus', 'get').mockReturnValue(status);
        vi.spyOn(movie, 'updateWatchingStatus').mockResolvedValue();
        vi.spyOn(movie, 'delete').mockResolvedValue(movie);

        return movie;
    }
});
