<template>
    <Page :fullbleed="display === 'table'">
        <SectionTitle
            :level="1"
            class="mx-auto w-full"
            :class="headerWidthClass"
            :loading
            :menu="[
                {
                    icon: IconUpload,
                    label: $t('shows.import'),
                    click: () => $ui.modal(MediaImportModal, { defaultType: 'show' }),
                },
                {
                    icon: IconSync,
                    label: $t('media.synchronizeAll'),
                    click: () => $ui.modal(MediaSynchronizeModal, { media: allShows, type: 'shows' }),
                },
                !hasEmptyCollection && {
                    icon: IconBulkEdit,
                    label: bulkEditing ? $t('media.bulkEdit.exit') : $t('media.bulkEdit.action'),
                    click: toggleBulkEdit,
                },
            ]"
        >
            {{ $t('shows.title') }} ({{ sortedShows.length }})
            <template v-if="!hasEmptyCollection" #actions>
                <div class="-mr-1.5 flex items-center gap-1">
                    <Button
                        @click="display = display === 'table' ? 'grid' : 'table'"
                        variant="ghost"
                        class="px-1.5"
                        :title="display === 'grid' ? $t('shows.viewList') : $t('shows.viewGrid')"
                    >
                        <template v-if="display === 'grid'">
                            <i-mdi-view-grid class="size-6" />
                            <span class="sr-only">{{ $t('shows.viewList') }}</span>
                        </template>
                        <template v-else>
                            <i-mdi-view-list class="size-6" />
                            <span class="sr-only">{{ $t('shows.viewGrid') }}</span>
                        </template>
                    </Button>
                    <Button
                        variant="ghost"
                        :title="$t('shows.advancedFilters.button')"
                        :class="{ 'text-primary-500': hasAdvancedFilters }"
                        class="relative px-1.5"
                        @click="updateAdvancedFilters()"
                    >
                        <i-mdi-filter class="size-6" />
                        <span
                            v-if="hasAdvancedFilters"
                            class="bg-primary-500 ring-background pointer-events-none absolute top-1.5 right-1.5 size-2 rounded-full ring-2"
                        />
                        <span class="sr-only">{{ $t('shows.advancedFilters.button') }}</span>
                    </Button>
                    <FluidSearch
                        ref="quickFilter"
                        v-model="quickFilter"
                        :placeholder="$t('shows.quickFilter')"
                        :label="$t('shows.quickFilterTitle')"
                        :searching-label="$t('shows.quickFilterLabel')"
                        :searching-class="$ui.mobile ? undefined : 'pr-1.5'"
                        :input-class="$ui.mobile ? 'w-full min-w-0' : undefined"
                        :teleport-input-to="$ui.mobile ? $quickFilterRow : undefined"
                    />
                </div>
            </template>
        </SectionTitle>
        <div ref="quickFilterRow" class="mx-auto mt-2 w-full empty:hidden" :class="headerWidthClass" />
        <div v-if="loading && allShows.length === 0" class="flex items-center justify-center py-16">
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <VirtualMediaGrid
            v-else-if="display === 'grid'"
            by="url"
            class="mt-2 flex grow flex-col"
            :items="sortedShows"
            :animate="!loading"
        >
            <template #default="{ item: show }">
                <ShowCard :show />
            </template>

            <template #empty>
                <ShowsEmptyState :empty-collection="hasEmptyCollection" @clear-filters="clearAllFilters()" />
            </template>
        </VirtualMediaGrid>
        <ShowsTable
            v-else
            v-model:page="page"
            v-model:sort-by="sort"
            v-model:selected="selectedUrls"
            :selectable="bulkEditing"
            :loading
            :shows="sortedShows"
            class="mt-2"
        >
            <template #empty>
                <ShowsEmptyState :empty-collection="hasEmptyCollection" @clear-filters="clearAllFilters()" />
            </template>
        </ShowsTable>
        <PageDock v-if="bulkEditing">
            <MediaBulkEditBar
                v-slot="{ disabled }"
                :class="headerWidthClass"
                :selected-count="selectedShows.length"
                :total-count="sortedShows.length"
                @select-all="selectAll()"
                @clear-selection="clearSelection()"
                @close="bulkEditing = false"
            >
                <Button size="small" variant="outline" :disabled @click="bulkChangeStatus()">
                    <i-ph-swap class="size-4" />
                    {{ $t('media.bulkEdit.changeStatus.action') }}
                </Button>
                <Button size="small" variant="danger" :disabled @click="bulkDelete()">
                    <i-ph-trash class="size-4" />
                    {{ $t('media.bulkEdit.delete') }}
                </Button>
            </MediaBulkEditBar>
        </PageDock>
    </Page>
</template>

<script setup lang="ts">
import { translate, UI, useKeyboardShortcut } from '@aerogel/core';
import { PageDock } from '@aerogel/plugin-routing';
import { useModels } from '@aerogel/reactivity';
import { arraySorted } from '@noeldemartin/utils';
import { computed, useTemplateRef } from 'vue';
import IconSync from '~icons/mdi/sync';
import IconUpload from '~icons/mdi/upload';
import IconBulkEdit from '~icons/ph/check-square';

import MediaBulkEditModal from '@/components/modals/MediaBulkEditModal.vue';
import MediaImportModal from '@/components/modals/MediaImportModal.vue';
import MediaSynchronizeModal from '@/components/modals/MediaSynchronizeModal.vue';
import ShowsFilterModal from '@/components/modals/ShowsFilterModal.vue';
import { useBulkEdit } from '@/lib/composables/useBulkEdit';
import { useMediaFilters } from '@/lib/composables/useMediaFilters';
import { toSearchText } from '@/lib/media';
import {
    createShowSearchEntry,
    hasActiveShowFilters,
    showMatchesFilters,
    showMatchesQuery,
    SHOWS_FILTER_FIELDS,
    type ShowsFilter,
    type ShowTableItem,
} from '@/lib/shows';
import Show from '@/models/Show';
import type { ShowWatchingStatus } from '@/models/ShowWatching';

const $quickFilter = useTemplateRef('quickFilter');
const $quickFilterRow = useTemplateRef('quickFilterRow');
const { models: allShows, loading } = useModels(Show);
const {
    quickFilter,
    advancedFilters,
    display,
    page,
    sort,
    clear: clearAllFilters,
} = useMediaFilters<ShowsFilter, ShowTableItem>(SHOWS_FILTER_FIELDS);
const hasEmptyCollection = computed(() => !loading.value && allShows.value.length === 0);
const hasAdvancedFilters = computed(() => hasActiveShowFilters(advancedFilters.value));
const headerWidthClass = computed(() =>
    display.value === 'table'
        ? 'max-w-[calc(var(--breakpoint-content)-2*var(--spacing-edge))]'
        : 'max-w-screen-content',
);

const showsSearchIndex = computed(() => allShows.value.map(createShowSearchEntry));
const filteredShows = computed(() => {
    if (!quickFilter.value && !hasAdvancedFilters.value) {
        return allShows.value;
    }

    const searchQuery = quickFilter.value && toSearchText(quickFilter.value);

    return showsSearchIndex.value
        .filter((entry) => showMatchesQuery(entry, searchQuery) && showMatchesFilters(entry, advancedFilters.value))
        .map((entry) => entry.show);
});
const sortedShows = computed(() => arraySorted(filteredShows.value, 'createdAt', 'desc'));
const {
    enabled: bulkEditing,
    selectedUrls,
    selectedItems: selectedShows,
    selectAll,
    clearSelection,
    run: runBulkEdit,
} = useBulkEdit(sortedShows, display);

function toggleBulkEdit() {
    display.value = 'table';
    bulkEditing.value = !bulkEditing.value;
}

async function bulkChangeStatus() {
    const { status } = await UI.modal(MediaBulkEditModal, { type: 'shows', media: selectedShows });

    if (!status) {
        return;
    }

    await runBulkEdit(
        (show) => show.updateWatchingStatus(status as ShowWatchingStatus),
        (count) => translate('shows.bulkEdit.updated', count),
        selectedShows.value.filter((show) => show.watchingStatus !== status),
    );
}

async function bulkDelete() {
    const message = computed(() => translate('shows.bulkEdit.deleteMessage', selectedShows.value.length));
    const confirmed = await UI.confirm(translate('shows.bulkEdit.deleteTitle'), message, {
        acceptVariant: 'danger',
        acceptText: translate('shows.delete.accept'),
    });

    if (!confirmed) {
        return;
    }

    await runBulkEdit(
        (show) => show.delete(),
        (deleted) => translate('shows.bulkEdit.deleted', deleted),
    );
}

async function updateAdvancedFilters() {
    const { filters } = await UI.modal(ShowsFilterModal, {
        filters: advancedFilters.value,
        shows: allShows.value,
    });

    if (filters) {
        advancedFilters.value = filters;
    }
}

useKeyboardShortcut('f', () => $quickFilter.value?.focus());
</script>
