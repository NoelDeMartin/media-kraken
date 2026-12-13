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
                    label: $t('movies.import'),
                    click: () => $ui.modal(MediaImportModal, { defaultType: 'movie' }),
                },
                {
                    icon: IconSync,
                    label: $t('media.synchronizeAll'),
                    click: () => $ui.modal(MediaSynchronizeModal, { media: allMovies, type: 'movies' }),
                },
                !hasEmptyCollection && {
                    icon: IconBulkEdit,
                    label: bulkEditing ? $t('media.bulkEdit.exit') : $t('media.bulkEdit.action'),
                    click: toggleBulkEdit,
                },
            ]"
        >
            {{ $t('movies.title') }} ({{ sortedMovies.length }})
            <template v-if="!hasEmptyCollection" #actions>
                <div class="-mr-1.5 flex items-center gap-1">
                    <Button
                        @click="display = display === 'table' ? 'grid' : 'table'"
                        variant="ghost"
                        class="px-1.5"
                        :title="display === 'grid' ? $t('movies.viewList') : $t('movies.viewGrid')"
                    >
                        <template v-if="display === 'grid'">
                            <i-mdi-view-grid class="size-6" />
                            <span class="sr-only">{{ $t('movies.viewList') }}</span>
                        </template>
                        <template v-else>
                            <i-mdi-view-list class="size-6" />
                            <span class="sr-only">{{ $t('movies.viewGrid') }}</span>
                        </template>
                    </Button>
                    <Button
                        variant="ghost"
                        :title="$t('movies.advancedFilters.button')"
                        :class="{ 'text-primary-500': hasAdvancedFilters }"
                        class="relative px-1.5"
                        @click="updateAdvancedFilters()"
                    >
                        <i-mdi-filter class="size-6" />
                        <span
                            v-if="hasAdvancedFilters"
                            class="bg-primary-500 ring-background pointer-events-none absolute top-1.5 right-1.5 size-2 rounded-full ring-2"
                        />
                        <span class="sr-only">{{ $t('movies.advancedFilters.button') }}</span>
                    </Button>
                    <FluidSearch
                        ref="quickFilter"
                        v-model="quickFilter"
                        :placeholder="$t('movies.quickFilter')"
                        :label="$t('movies.quickFilterTitle')"
                        :searching-label="$t('movies.quickFilterLabel')"
                        :searching-class="$ui.mobile ? undefined : 'pr-1.5'"
                        :input-class="$ui.mobile ? 'w-full min-w-0' : undefined"
                        :teleport-input-to="$ui.mobile ? $quickFilterRow : undefined"
                    />
                </div>
            </template>
        </SectionTitle>
        <div ref="quickFilterRow" class="mx-auto mt-2 w-full empty:hidden" :class="headerWidthClass" />
        <div v-if="loading && allMovies.length === 0" class="flex items-center justify-center py-16">
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <VirtualMediaGrid
            v-else-if="display === 'grid'"
            by="url"
            class="mt-2 flex grow flex-col"
            :items="sortedMovies"
            :animate="!loading"
        >
            <template #default="{ item: movie }">
                <MovieCard :movie />
            </template>

            <template #empty>
                <MoviesEmptyState :empty-collection="hasEmptyCollection" @clear-filters="clearAllFilters()" />
            </template>
        </VirtualMediaGrid>
        <MoviesTable
            v-else
            v-model:page="page"
            v-model:sort-by="sort"
            v-model:selected="selectedUrls"
            :selectable="bulkEditing"
            :loading
            :movies="sortedMovies"
            class="mt-2"
        >
            <template #empty>
                <MoviesEmptyState :empty-collection="hasEmptyCollection" @clear-filters="clearAllFilters()" />
            </template>
        </MoviesTable>
        <PageDock v-if="bulkEditing">
            <MediaBulkEditBar
                v-slot="{ disabled }"
                :class="headerWidthClass"
                :selected-count="selectedMovies.length"
                :total-count="sortedMovies.length"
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
import MoviesFilterModal from '@/components/modals/MoviesFilterModal.vue';
import { useBulkEdit } from '@/lib/composables/useBulkEdit';
import { useMediaFilters } from '@/lib/composables/useMediaFilters';
import { toSearchText } from '@/lib/media';
import {
    createMovieSearchEntry,
    hasActiveMovieFilters,
    movieMatchesFilters,
    movieMatchesQuery,
    MOVIES_FILTER_FIELDS,
    type MoviesFilter,
    type MovieTableItem,
} from '@/lib/movies';
import Movie from '@/models/Movie';
import type { MovieWatchingStatus } from '@/models/WatchAction';

const $quickFilter = useTemplateRef('quickFilter');
const $quickFilterRow = useTemplateRef('quickFilterRow');
const { models: allMovies, loading } = useModels(Movie);
const {
    quickFilter,
    advancedFilters,
    display,
    page,
    sort,
    clear: clearAllFilters,
} = useMediaFilters<MoviesFilter, MovieTableItem>(MOVIES_FILTER_FIELDS);
const hasEmptyCollection = computed(() => !loading.value && allMovies.value.length === 0);
const hasAdvancedFilters = computed(() => hasActiveMovieFilters(advancedFilters.value));
const headerWidthClass = computed(() =>
    display.value === 'table'
        ? 'max-w-[calc(var(--breakpoint-content)-2*var(--spacing-edge))]'
        : 'max-w-screen-content',
);

const moviesSearchIndex = computed(() => allMovies.value.map(createMovieSearchEntry));
const filteredMovies = computed(() => {
    if (!quickFilter.value && !hasAdvancedFilters.value) {
        return allMovies.value;
    }

    const searchQuery = quickFilter.value && toSearchText(quickFilter.value);

    return moviesSearchIndex.value
        .filter((entry) => movieMatchesQuery(entry, searchQuery) && movieMatchesFilters(entry, advancedFilters.value))
        .map((entry) => entry.movie);
});
const sortedMovies = computed(() => arraySorted(filteredMovies.value, 'createdAt', 'desc'));
const {
    enabled: bulkEditing,
    selectedUrls,
    selectedItems: selectedMovies,
    selectAll,
    clearSelection,
    run: runBulkEdit,
} = useBulkEdit(sortedMovies, display);

function toggleBulkEdit() {
    display.value = 'table';
    bulkEditing.value = !bulkEditing.value;
}

async function bulkChangeStatus() {
    const { status } = await UI.modal(MediaBulkEditModal, { type: 'movies', media: selectedMovies });

    if (!status) {
        return;
    }

    await runBulkEdit(
        (movie) => movie.updateWatchingStatus(status as MovieWatchingStatus),
        (count) => translate('movies.bulkEdit.updated', count),
        selectedMovies.value.filter((movie) => movie.watchingStatus !== status),
    );
}

async function bulkDelete() {
    const message = computed(() => translate('movies.bulkEdit.deleteMessage', selectedMovies.value.length));
    const confirmed = await UI.confirm(translate('movies.bulkEdit.deleteTitle'), message, {
        acceptVariant: 'danger',
        acceptText: translate('movies.delete.accept'),
    });

    if (!confirmed) {
        return;
    }

    await runBulkEdit(
        (movie) => movie.delete(),
        (deleted) => translate('movies.bulkEdit.deleted', deleted),
    );
}

async function updateAdvancedFilters() {
    const { filters } = await UI.modal(MoviesFilterModal, {
        filters: advancedFilters.value,
        movies: allMovies.value,
    });

    if (filters) {
        advancedFilters.value = filters;
    }
}

useKeyboardShortcut('f', () => $quickFilter.value?.focus());
</script>
