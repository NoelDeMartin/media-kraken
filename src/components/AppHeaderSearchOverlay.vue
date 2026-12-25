<template>
    <div class="flex items-center">
        <MediaSearch
            ref="$mediaSearchRef"
            :loading
            :results
            v-model:open="open"
            v-model:query="query"
            @select="selectResult($event)"
            @exit="close({ refocusButton: true })"
            @blur="onBlur()"
        />
        <div class="sr-only" aria-live="polite" aria-atomic="true">
            <template v-if="trimmedQuery.length > 0">
                <span v-if="!$browser.online">
                    {{ $t('app.search.offline') }}
                </span>
                <span v-else-if="loading">
                    {{ $t('app.search.loading') }}
                </span>
                <span v-else-if="results.length > 0">
                    {{ $t('app.search.resultsCount', { count: results.length }) }}
                </span>
                <span v-else>
                    {{ $t('app.search.noResults') }}
                </span>
            </template>
        </div>
    </div>
</template>

<script setup lang="ts">
import { UI, useCache } from '@aerogel/core';
import { Router } from '@aerogel/plugin-routing';
import { useModels } from '@aerogel/reactivity';
import { isInstanceOf } from '@noeldemartin/utils';
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue';

import MoviePreviewModal from '@/components/modals/MoviePreviewModal.vue';
import ShowPreviewModal from '@/components/modals/ShowPreviewModal.vue';
import {
    useMediaSearch,
    type CollectionSearchEntry,
    type MediaSearchResult,
    type SearchResult,
} from '@/lib/composables/useMediaSearch';
import {
    findCollectionSearchEntry,
    getCollectionMediaEntry,
    indexCollectionMedia,
    type CollectionSearchIndex,
} from '@/lib/search-index';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

const COLLECTION_INDEX_CACHE_KEY = 'search-collection-index';

const emit = defineEmits<{
    close: [options: { refocusButton: boolean }];
    blur: [];
}>();
const { autofocus } = defineProps<{ autofocus?: boolean }>();

const $mediaSearch = useTemplateRef('$mediaSearchRef');
const open = ref(false);
const { query, trimmedQuery, loading, results: searchResults, getTMDBResult } = useMediaSearch();
const { value: cachedIndex } = useCache<CollectionSearchIndex>(COLLECTION_INDEX_CACHE_KEY, {
    defaultValue: { movies: {}, shows: {} },
});
const { models: movies, loaded: loadedMovies } = useModels(Movie, { map: getCollectionMediaEntry<Movie> });
const { models: shows, loaded: loadedShows } = useModels(Show, { map: getCollectionMediaEntry<Show> });

const liveIndex = computed<CollectionSearchIndex | null>(() => {
    if (!loadedMovies.value || !loadedShows.value) {
        return null;
    }

    return {
        movies: indexCollectionMedia(movies.value),
        shows: indexCollectionMedia(shows.value),
    };
});

const collectionIndex = computed(() => liveIndex.value ?? cachedIndex.value);

const results = computed<MediaSearchResult[]>(() =>
    searchResults.value.map((media) => ({
        media,
        collectionEntry: findCollectionEntry(media),
    })),
);

function findCollectionEntry(media: SearchResult): CollectionSearchEntry | undefined {
    if (media.tmdbId === null) {
        return undefined;
    }

    return findCollectionSearchEntry(
        collectionIndex.value,
        isInstanceOf(media, Movie) ? 'movie' : 'show',
        media.tmdbId,
    );
}

function close(options: { refocusButton: boolean }) {
    open.value = false;

    emit('close', options);
}

function onBlur() {
    open.value = false;

    emit('blur');
}

async function selectResult(result: MediaSearchResult) {
    if (result.collectionEntry) {
        close({ refocusButton: false });
        await Router.push(result.collectionEntry.route);

        return;
    }

    const tmdb = getTMDBResult(result.media);

    close({ refocusButton: true });

    switch (tmdb.media_type) {
        case 'movie':
            await UI.modal(MoviePreviewModal, { movie: tmdb });
            break;
        case 'tv':
            await UI.modal(ShowPreviewModal, { show: tmdb });
            break;
    }
}

watch(
    liveIndex,
    (index) => {
        if (index) {
            cachedIndex.value = index;
        }
    },
    { immediate: true },
);

watch(trimmedQuery, (newQuery) => {
    if (newQuery.length > 0) {
        return;
    }

    open.value = false;
});

onMounted(async () => {
    if (!autofocus) {
        return;
    }

    await nextTick();

    $mediaSearch.value?.focus();
});

defineExpose({ focus: () => $mediaSearch.value?.focus() });
</script>
