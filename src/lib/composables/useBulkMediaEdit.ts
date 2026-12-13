import { translate, UI } from '@aerogel/core';
import { isInstanceOf } from '@noeldemartin/utils';
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';

import MediaBulkEditModal from '@/components/modals/MediaBulkEditModal.vue';
import { runBulkOperation } from '@/lib/bulkEdit';
import type { Media } from '@/lib/media';
import Movie from '@/models/Movie';
import type { ShowWatchingStatus } from '@/models/ShowWatching';
import type { MovieWatchingStatus } from '@/models/WatchAction';

import type { IndexDisplay } from './useMediaFilters';

export interface BulkMediaEdit<T> {
    enabled: Ref<boolean>;
    selectedUrls: Ref<string[]>;
    selectedItems: ComputedRef<T[]>;
    toggle(): void;
    selectAll(): void;
    clearSelection(): void;
    changeStatus(): Promise<void>;
    deleteSelected(): Promise<void>;
}

export function useBulkMediaEdit<T extends Media>(
    type: 'movies' | 'shows',
    items: Ref<T[]>,
    display: Ref<IndexDisplay>,
): BulkMediaEdit<T> {
    const enabled = ref(false);
    const selectedUrls = ref<string[]>([]);
    const selectedItems = computed(() => {
        const urls = new Set(selectedUrls.value);

        return items.value.filter((item) => item.url && urls.has(item.url));
    });

    function toggle(): void {
        display.value = 'table';
        enabled.value = !enabled.value;
    }

    function selectAll(): void {
        selectedUrls.value = items.value.map((item) => item.url).filter((url): url is string => !!url);
    }

    function clearSelection(): void {
        selectedUrls.value = [];
    }

    async function changeStatus(): Promise<void> {
        const { status } = (await UI.modal(MediaBulkEditModal, { type, media: selectedItems })) as {
            status?: string;
        };

        if (!status) {
            return;
        }

        await runBulkOperation({
            items: selectedItems.value.filter((item) => item.watchingStatus !== status),
            operation: (item) =>
                isInstanceOf(item, Movie)
                    ? item.updateWatchingStatus(status as MovieWatchingStatus)
                    : item.updateWatchingStatus(status as ShowWatchingStatus),
            successMessage: (count) => translate(`${type}.bulkEdit.updated`, count),
            onComplete: clearSelection,
        });
    }

    async function deleteSelected(): Promise<void> {
        const message = computed(() => translate(`${type}.bulkEdit.deleteMessage`, selectedItems.value.length));
        const confirmed = await UI.confirm(translate(`${type}.bulkEdit.deleteTitle`), message, {
            acceptVariant: 'danger',
            acceptText: translate(`${type}.delete.accept`),
        });

        if (!confirmed) {
            return;
        }

        await runBulkOperation({
            items: selectedItems.value,
            operation: (item) => item.delete(),
            successMessage: (deleted) => translate(`${type}.bulkEdit.deleted`, deleted),
            onComplete: clearSelection,
        });
    }

    watch(display, (value) => {
        if (value !== 'table') {
            enabled.value = false;
        }
    });

    watch(enabled, (value) => {
        if (!value) {
            clearSelection();
        }
    });

    return { enabled, selectedUrls, selectedItems, toggle, selectAll, clearSelection, changeStatus, deleteSelected };
}
