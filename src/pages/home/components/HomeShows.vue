<template>
    <section v-if="visibleShows && visibleShows.length > 0">
        <div class="flex items-center justify-between">
            <SectionTitle>
                <i-ph-television-simple class="size-6" />
                {{ $t('home.shows') }}
            </SectionTitle>
            <Link
                route="shows.index"
                class="flex shrink-0 items-center gap-1 text-sm"
                :aria-label="$ui.mobile ? $t('home.showsAll') : undefined"
            >
                <span>{{ $t($ui.mobile ? 'home.viewAll' : 'home.showsAll') }}</span>
                <i-ph-arrow-right class="size-4" />
            </Link>
        </div>
        <MediaGrid ref="$gridRef" class="mt-4" item-width="14rem" :animate="!loadingShows">
            <ShowWatchingCard v-for="show of visibleShows" :key="show.url" :show />
        </MediaGrid>
        <ShowMoreButton v-if="remainingShowsCount > 0" class="mt-4" @click="rows++">
            {{ $t('home.showsMore', { count: remainingShowsCount }) }}
        </ShowMoreButton>
    </section>
</template>

<script setup lang="ts">
import { computedDebounce, computedModels, useModels } from '@aerogel/reactivity';
import { arraySorted } from '@noeldemartin/utils';
import { computed, ref, useTemplateRef } from 'vue';

import { hasUpcomingEpisodes } from '@/lib/episodes';
import Show from '@/models/Show';

const INITIAL_ROWS = 2;
const DEFAULT_COLUMNS = 3;
const MIN_ROW_SIZE = 2;

const $grid = useTemplateRef('$gridRef');
const rows = ref(INITIAL_ROWS);
const { models: shows, loading: loadingShows } = useModels(Show);
const activeShows = computedModels(Show, () => shows.value.filter((show) => show.watchingStatus === 'watching'));
const upcomingShows = computedModels(
    Show,
    () => {
        if (loadingShows.value) {
            return null;
        }

        const filtered = activeShows.value.filter(
            (show) => show.watchProgress.value && hasUpcomingEpisodes(show.watchProgress.value),
        );

        return arraySorted(filtered, (a, b) => {
            const aTime = a.watchProgress.value?.lastWatchedAt?.getTime() ?? -1;
            const bTime = b.watchProgress.value?.lastWatchedAt?.getTime() ?? -1;

            if (aTime !== bTime) {
                return bTime - aTime;
            }

            return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
        });
    },
    { watchComputedAttributes: ['watchProgress'], cacheKey: 'upcomingShows' },
);
const debouncedOrder = computedDebounce(
    {
        delay: 3000,
        shouldDebounce: (next, prev) => Boolean(next && prev),
    },
    () => upcomingShows.value?.map((show) => show.url) ?? null,
);
const orderedUpcomingShows = computed(() => {
    if (!upcomingShows.value) {
        return null;
    }

    if (!debouncedOrder.value) {
        return upcomingShows.value;
    }

    const showsByUrl = new Map(upcomingShows.value.map((show) => [show.url, show]));
    const ordered: Show[] = [];

    for (const url of debouncedOrder.value) {
        const show = showsByUrl.get(url);

        if (show) {
            ordered.push(show);
            showsByUrl.delete(url);
        }
    }

    for (const show of showsByUrl.values()) {
        ordered.push(show);
    }

    return ordered;
});
const rowSize = computed(() => Math.max(MIN_ROW_SIZE, $grid.value?.columns ?? DEFAULT_COLUMNS));
const visibleLimit = computed(() => rows.value * rowSize.value);
const visibleShows = computed(() => orderedUpcomingShows.value?.slice(0, visibleLimit.value) ?? null);
const remainingShowsCount = computed(() => Math.max(0, (orderedUpcomingShows.value?.length ?? 0) - visibleLimit.value));

defineExpose({
    loading: computed(() => !upcomingShows.value),
    empty: computed(() => shows.value.length === 0),
    caughtUp: computed(() => upcomingShows.value?.length === 0),
});
</script>
