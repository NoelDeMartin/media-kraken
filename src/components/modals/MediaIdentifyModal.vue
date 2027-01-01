<template>
    <Modal :title="$t('media.identify.title')" wrapper-class="sm:max-w-xl" fullscreen-on-mobile>
        <div class="bg-surface sticky top-0 z-10 -mx-4 px-4 pt-1 pb-2">
            <div class="relative">
                <input
                    ref="$inputRef"
                    type="search"
                    v-model="query"
                    :placeholder="$t('media.identify.searchPlaceholder')"
                    :aria-label="$t('media.identify.searchPlaceholder')"
                    class="focus:ring-focus bg-surface text-primary-text ring-field-border placeholder:text-muted-text block w-full rounded-md border-0 py-1.5 pr-2.5 pl-9 ring-1 ring-inset focus:ring-2 focus:ring-inset"
                />
                <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5">
                    <i-ph-magnifying-glass class="text-muted-text size-5" />
                </div>
            </div>
        </div>

        <div v-if="loading" class="py-12 text-center">
            <LoadingIndicator :label="$t('app.search.loading')" />
        </div>
        <p v-else-if="results.length === 0" class="text-muted-text py-12 text-center text-sm">
            {{ $t($browser.online ? 'media.identify.noResults' : 'media.identify.offline') }}
        </p>
        <ul v-else class="divide-divider mt-2 divide-y">
            <li v-for="result of results" :key="result.url" class="flex items-center gap-4 py-3">
                <MediaImage :url="result.posterUrl" class="size-12 rounded" />
                <div class="min-w-0 flex-1">
                    <h3 class="truncate text-sm font-medium">
                        {{ mediaDisplayName(result) }}
                    </h3>
                    <p class="text-muted-text flex items-center gap-1 text-xs">
                        <template v-if="isInstanceOf(result, Movie)">
                            <i-ph-film-slate class="size-4" />
                            <span class="sr-only">{{ $t('app.search.movie') }} — </span>
                        </template>
                        <template v-else>
                            <i-ph-television-simple class="size-4" />
                            <span class="sr-only">{{ $t('app.search.show') }} — </span>
                        </template>
                        {{ result.releaseYear ?? '—' }}
                    </p>
                </div>
                <Button
                    :aria-label="$t('media.identify.updateA11y', { name: mediaDisplayName(result) })"
                    @click="selectResult(result)"
                >
                    {{ $t('media.identify.update') }}
                </Button>
            </li>
        </ul>
    </Modal>
</template>

<script setup lang="ts">
import { isInstanceOf } from '@noeldemartin/utils';
import { nextTick, onMounted, useTemplateRef } from 'vue';

import { useMediaSearch, type SearchResult } from '@/lib/composables/useMediaSearch';
import { mediaDisplayName } from '@/lib/media';
import Movie from '@/models/Movie';
import type { TMDBMovie, TMDBShow } from '@/services/TMDB';

const emit = defineEmits<{ close: [{ media: TMDBMovie | TMDBShow }] }>();
const { initialQuery = '' } = defineProps<{ initialQuery: string }>();
const { query, loading, results, getTMDBResult } = useMediaSearch({ initialQuery });
const $input = useTemplateRef('$inputRef');

function selectResult(result: SearchResult) {
    emit('close', { media: getTMDBResult(result) });
}

onMounted(async () => {
    await nextTick();

    $input.value?.focus();
});
</script>
