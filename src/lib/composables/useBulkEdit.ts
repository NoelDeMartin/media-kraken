import { translate, UI } from '@aerogel/core';
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';

import type { IndexDisplay } from './useMediaFilters';

export interface BulkEdit<T> {
    enabled: Ref<boolean>;
    selectedUrls: Ref<string[]>;
    selectedItems: ComputedRef<T[]>;
    selectAll(): void;
    clearSelection(): void;
    run(
        operation: (item: T) => Promise<unknown>,
        successMessage: (count: number) => string,
        targets?: T[],
    ): Promise<void>;
}

/**
 * Selected urls are bound to a selectable DataTable, which keeps track of the whole selection and only exposes the
 * urls of the items that are currently visible. Writing to them replaces the whole selection.
 */
export function useBulkEdit<T extends { url?: string | null }>(
    items: Ref<T[]>,
    display: Ref<IndexDisplay>,
): BulkEdit<T> {
    const enabled = ref(false);
    const selectedUrls = ref<string[]>([]);
    const selectedItems = computed(() => {
        const urls = new Set(selectedUrls.value);

        return items.value.filter((item) => item.url && urls.has(item.url));
    });

    function selectAll(): void {
        selectedUrls.value = items.value.map((item) => item.url).filter((url): url is string => !!url);
    }

    function clearSelection(): void {
        selectedUrls.value = [];
    }

    async function run(
        operation: (item: T) => Promise<unknown>,
        successMessage: (count: number) => string,
        targets: T[] = selectedItems.value,
    ) {
        if (targets.length === 0) {
            return;
        }

        await UI.loading(translate('media.bulkEdit.updating'), async () => {
            for (const item of targets) {
                await operation(item);
            }
        });

        clearSelection();
        UI.toast(successMessage(targets.length));
    }

    watch(display, (value) => value !== 'table' && (enabled.value = false));
    watch(enabled, (value) => !value && clearSelection());

    return { enabled, selectedUrls, selectedItems, selectAll, clearSelection, run };
}
