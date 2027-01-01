<template>
    <HeadlessCombobox
        :open
        role="search"
        ref="$comboboxRef"
        wrapper-class="w-full"
        ignore-filter
        @update:open="$emit('update:open', $event)"
        @update:model-value="(value) => value && $emit('select', value as MediaSearchResult)"
    >
        <label class="sr-only" for="global-search">{{ $t('app.search.label') }}</label>
        <div class="relative rounded-md shadow-2xs">
            <HeadlessComboboxInput
                id="global-search"
                type="search"
                class="focus:ring-focus bg-surface text-primary-text ring-field-border placeholder:text-muted-text block w-full rounded-md border-0 py-1.5 pr-2.5 pl-9 ring-1 ring-inset focus:ring-2 focus:ring-inset"
                :model-value="query"
                :placeholder="$t('app.search.placeholder')"
                :display-value="() => ''"
                @update:model-value="(value) => $emit('update:query', value)"
                @keydown.escape="$emit('exit')"
                @blur="$emit('blur')"
            />
            <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5">
                <i-ph-magnifying-glass class="text-muted-text size-5" />
            </div>
        </div>

        <HeadlessComboboxContent
            id="search-results"
            class="bg-surface z-20 mt-1 max-h-[calc(100dvh-(--spacing(26)))] w-full overflow-auto rounded-md p-1 text-base shadow-lg ring-1 ring-black/5 focus:outline-hidden max-md:w-[calc(100vw-2*var(--spacing-edge))] sm:text-sm dark:ring-white/10"
            :collision-padding="16"
            :aria-busy="loading"
        >
            <div
                v-if="loading"
                class="text-muted-text relative cursor-default px-4 py-3 text-center text-sm select-none"
            >
                <i-svg-spinners-3-dots-scale-middle class="text-primary-accent h-8 w-full motion-reduce:hidden" />
                <span class="motion-safe:sr-only">{{ $t('app.search.loading') }}</span>
            </div>
            <HeadlessComboboxEmpty
                v-else-if="results.length === 0"
                class="text-muted-text relative cursor-default px-4 py-3 text-center text-sm select-none"
            >
                {{ $t($browser.online ? 'app.search.noResults' : 'app.search.offline') }}
            </HeadlessComboboxEmpty>
            <HeadlessComboboxGroup v-else>
                <HeadlessComboboxOption v-for="result of results" :key="result.media.url" :value="result" as-child>
                    <li
                        :id="`result-${result.media.url}`"
                        class="text-primary-text data-highlighted:bg-surface-muted relative flex cursor-pointer items-center gap-3 rounded-md px-2 py-1 transition-colors duration-150 select-none data-highlighted:font-medium"
                    >
                        <MediaImage :url="result.media.posterUrl" class="size-12 shrink-0 rounded" />
                        <div class="min-w-0 flex-auto">
                            <p class="truncate text-sm font-medium">
                                {{ mediaDisplayName(result.media) }}
                            </p>
                            <p class="text-muted-text flex items-center gap-1 text-xs">
                                <template v-if="isInstanceOf(result.media, Movie)">
                                    <i-ph-film-slate class="size-4" />
                                    <span class="sr-only">{{ $t('app.search.movie') }} — </span>
                                </template>
                                <template v-else>
                                    <i-ph-television-simple class="size-4" />
                                    <span class="sr-only">{{ $t('app.search.show') }} — </span>
                                </template>
                                {{ result.media.releaseYear ?? '—' }}
                            </p>
                        </div>
                        <MovieWatchingStatus
                            v-if="result.collectionEntry && isInstanceOf(result.media, Movie)"
                            :value="result.collectionEntry.status as MovieWatchingStatus"
                            class="shrink-0 text-xs font-normal"
                        />
                        <ShowWatchingStatus
                            v-else-if="result.collectionEntry"
                            :value="result.collectionEntry.status as ShowWatchingStatus"
                            class="shrink-0 text-xs font-normal"
                        />
                    </li>
                </HeadlessComboboxOption>
            </HeadlessComboboxGroup>
        </HeadlessComboboxContent>
    </HeadlessCombobox>
</template>

<script setup lang="ts">
import { isInstanceOf } from '@noeldemartin/utils';
import { useTemplateRef } from 'vue';

import type { MediaSearchResult } from '@/lib/composables/useMediaSearch';
import { mediaDisplayName } from '@/lib/media';
import Movie from '@/models/Movie';
import type { ShowWatchingStatus } from '@/models/ShowWatching';
import type { MovieWatchingStatus } from '@/models/WatchAction';

defineProps<{
    open: boolean;
    query: string;
    loading: boolean;
    results: MediaSearchResult[];
}>();

defineEmits<{
    'update:open': [value: boolean];
    'update:query': [value: string];
    select: [value: MediaSearchResult];
    exit: [];
    blur: [];
}>();

const $combobox = useTemplateRef('$comboboxRef');

defineExpose({
    focus: () => $combobox.value?.focus(),
});
</script>
