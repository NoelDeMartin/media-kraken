<template>
    <span v-if="movie.watchingStatus === 'watched'" :class="renderedSpanClass">
        <i-app-bookmark class="text-watched-200 size-12" />
        <span
            v-if="movie.watchCount > 1"
            aria-hidden="true"
            class="text-watched-800 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-sm font-bold"
        >
            ×{{ movie.watchCount }}
        </span>
        <i-material-symbols-check
            v-else
            class="text-watched-700 absolute top-1/2 left-1/2 size-6 -translate-x-1/2 -translate-y-1/2"
        />
    </span>
    <span v-else-if="movie.watchingStatus === 'dropped'" :class="renderedSpanClass">
        <i-app-bookmark class="size-12 text-gray-200" />
        <i-ph-archive-fill class="absolute top-1/2 left-1/2 size-5 -translate-x-1/2 -translate-y-1/2 text-gray-700" />
    </span>
    <button
        v-else
        type="button"
        :class="renderedButtonClass"
        :disabled="loading"
        :title="$t('movies.watch')"
        @click="markWatched($event)"
    >
        <i-app-bookmark
            class="text-pending-200 group-focus-within:text-watched-200 group-hover:text-watched-200 size-12"
        />
        <i-mdi-clock-outline
            class="text-pending-700 absolute top-1/2 left-1/2 size-5 -translate-x-1/2 -translate-y-1/2 group-focus-within:hidden group-hover:hidden"
        />
        <i-material-symbols-check
            class="text-watched-700 absolute top-1/2 left-1/2 hidden size-6 -translate-x-1/2 -translate-y-1/2 group-focus-within:block group-hover:block"
        />
        <span class="sr-only">{{ $t('movies.watchMovie', { movie: movie.title }) }}</span>
    </button>
</template>

<script setup lang="ts">
import { classes, getFocusedTarget, translate, UI, useLoading } from '@aerogel/core';
import { computed } from 'vue';
import type { HTMLAttributes } from 'vue';

import type Movie from '@/models/Movie';

const { movie, class: className = '' } = defineProps<{ movie: Movie; class?: HTMLAttributes['class'] }>();
const { loading, run } = useLoading({ min: 0 });
const renderedSpanClass = computed(() => classes('relative drop-shadow-sm pointer-events-none', className));
const renderedButtonClass = computed(() =>
    classes(
        'group relative drop-shadow-sm cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus',
        className,
    ),
);

function keepFocusInCard(event: MouseEvent) {
    getFocusedTarget(event)?.closest('article')?.querySelector('a')?.focus();
}

async function markWatched(event: MouseEvent) {
    keepFocusInCard(event);

    await run(async () => {
        await movie.updateWatchingStatus('watched');

        UI.toast(translate('movies.markedAsWatched', { movie: movie.title }));
    });
}
</script>
