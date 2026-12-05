<template>
    <section>
        <div class="flex flex-wrap items-center justify-between gap-4">
            <SectionTitle class="w-full md:w-auto">
                <i-ph-compass class="size-6" />
                {{ $t('discover.recommendations.title') }}
                <template #actions>
                    <Button
                        variant="ghost"
                        :disabled="loading"
                        :title="$t('discover.recommendations.shuffle')"
                        class="md:hidden"
                        @click="shuffleRecommendations()"
                    >
                        <i-ph-shuffle class="size-5" />
                        <span class="sr-only">{{ $t('discover.recommendations.shuffle') }}</span>
                    </Button>
                </template>
            </SectionTitle>
            <div class="flex w-full flex-col gap-2 md:w-auto md:flex-row md:items-center">
                <Button
                    variant="ghost"
                    :disabled="loading"
                    :title="$t('discover.recommendations.shuffle')"
                    class="hidden md:inline-flex"
                    @click="shuffleRecommendations()"
                >
                    <i-ph-shuffle class="size-5" />
                    <span class="sr-only">{{ $t('discover.recommendations.shuffle') }}</span>
                </Button>
                <Select
                    v-if="sourceOptions.length > 1"
                    v-model="selectedSources"
                    multiple
                    :options="sourceOptions"
                    :placeholder="$t('discover.recommendations.allCategories')"
                    :render-option="(source) => source.label"
                    :compare-options="(a, b) => a.name === b.name"
                    :aria-label="$t('discover.recommendations.filterByCategory')"
                    class="order-2 w-full md:order-none md:w-48"
                />
                <RadioTabs
                    v-model="mediaType"
                    :options="mediaTypeOptions"
                    :aria-label="$t('discover.recommendations.filter')"
                    class="order-1 w-full md:order-none md:w-auto"
                />
            </div>
        </div>
        <div ref="contentRef" class="mt-4" :style="minHeight ? { minHeight: `${minHeight}px` } : undefined">
            <div v-if="loading && filteredRecommendations.length === 0" class="flex items-center justify-center py-16">
                <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
            </div>
            <p
                v-else-if="filteredRecommendations.length === 0"
                class="mt-4 text-center text-gray-600 dark:text-gray-400"
            >
                {{ $t('discover.recommendations.empty') }}
            </p>
            <VirtualMediaGrid v-else ref="gridRef" by="id" :items="visibleRecommendations">
                <template #default="{ item: recommendation }">
                    <DiscoverRecommendationCard :recommendation />
                </template>
            </VirtualMediaGrid>
            <div v-if="hasMoreRecommendations" class="mt-6 flex justify-center">
                <Button variant="secondary" @click="visibleRows++">
                    {{ $t('discover.recommendations.showMore') }}
                </Button>
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
import { Errors, translate } from '@aerogel/core';
import { useModels } from '@aerogel/reactivity';
import { computed, nextTick, onScopeDispose, ref, shallowRef, useTemplateRef, watch } from 'vue';

import { useStatsSnapshot } from '@/lib/composables/useStatsSnapshot';
import {
    shuffle,
    type Recommendation,
    type RecommendationMediaType,
    type RecommendationSource,
} from '@/lib/recommendations';
import { getStatsSnapshot, type StatsSnapshot } from '@/lib/snapshot';
import Movie from '@/models/Movie';
import Show from '@/models/Show';
import { useFollowingLists } from '@/pages/discover/composables/useFollowingLists';
import Discovery from '@/services/Discovery';

const INITIAL_VISIBLE_ROWS = 2;
const DEFAULT_GRID_COLUMNS = 5;

let requestId = 0;
const mediaType = ref<RecommendationMediaType>('movie');
const selectedSources = shallowRef<RecommendationSource[]>([]);
const loading = ref(true);
const contentRef = ref<HTMLElement | null>(null);
const gridRef = useTemplateRef<{ columns: number | null }>('gridRef');
const minHeight = ref<number>();
const columns = computed(() => gridRef.value?.columns ?? DEFAULT_GRID_COLUMNS);
const visibleRows = ref(INITIAL_VISIBLE_ROWS);
const rawRecommendations = shallowRef<Recommendation[]>([]);
const { models: movies, loading: loadingMovies } = useModels(Movie);
const { models: shows, loading: loadingShows } = useModels(Show);
const { followingLists, loading: loadingFollowingLists } = useFollowingLists();
const snapshot = useStatsSnapshot();
const isReady = computed(
    () => !loadingMovies.value && !loadingShows.value && !loadingFollowingLists.value && Boolean(snapshot.value),
);

const mediaTypeOptions = computed(() => [
    { value: 'movie' as const, label: translate('discover.recommendations.filters.movie') },
    { value: 'show' as const, label: translate('discover.recommendations.filters.show') },
]);

const recommendations = computed(() => {
    if ((mediaType.value === 'movie' && loadingMovies.value) || (mediaType.value === 'show' && loadingShows.value)) {
        const dismissed = new Set(Discovery.dismissedRecommendations);

        return rawRecommendations.value.filter(
            (recommendation) => recommendation.mediaType === mediaType.value && !dismissed.has(recommendation.id),
        );
    }

    return Discovery.reconcileRecommendations(
        rawRecommendations.value,
        movies.value,
        shows.value,
        mediaType.value,
        Discovery.dismissedRecommendations,
    );
});

const sourceOptions = computed(() => {
    const available = new Set(recommendations.value.flatMap((item) => item.badges.map((badge) => badge.source)));

    return Discovery.recommendationSources.filter((source) => available.has(source));
});

const filteredRecommendations = computed(() => {
    if (selectedSources.value.length === 0) {
        return recommendations.value;
    }

    const selected = new Set(selectedSources.value);

    return recommendations.value.filter((recommendation) =>
        recommendation.badges.some((badge) => selected.has(badge.source)),
    );
});

const visibleRecommendations = computed(() =>
    filteredRecommendations.value.slice(0, visibleRows.value * columns.value),
);
const hasMoreRecommendations = computed(
    () => visibleRecommendations.value.length < filteredRecommendations.value.length,
);

function preserveContentHeight(): void {
    if (!contentRef.value || filteredRecommendations.value.length === 0) {
        return;
    }

    minHeight.value = contentRef.value.offsetHeight;
}

function shuffleRecommendations(): void {
    rawRecommendations.value = shuffle(rawRecommendations.value, Math.random);
    visibleRows.value = INITIAL_VISIBLE_ROWS;
}

async function ensureRelevantCreditsLoaded(): Promise<boolean> {
    const relevantMedia: (Movie | Show)[] =
        mediaType.value === 'movie'
            ? movies.value.filter((movie) => movie.watchingStatus === 'watched')
            : shows.value.filter((show) => show.watchingStatus === 'watching' || show.watchingStatus === 'completed');
    const mediaWithoutCredits = relevantMedia.filter((media) => !media.credits.value);

    if (mediaWithoutCredits.length === 0) {
        return false;
    }

    await Promise.allSettled(mediaWithoutCredits.map((media) => media.credits.updateValue()));

    return true;
}

function resolveSnapshot(creditsUpdated: boolean): StatsSnapshot | null {
    if (!isReady.value) {
        return null;
    }

    return creditsUpdated ? getStatsSnapshot(movies.value, shows.value) : snapshot.value;
}

async function loadRecommendations(): Promise<void> {
    if (!isReady.value && rawRecommendations.value.length > 0) {
        return;
    }

    preserveContentHeight();

    const currentRequestId = ++requestId;
    const isStale = () => currentRequestId !== requestId;

    loading.value = true;

    try {
        const creditsUpdated = isReady.value && (await ensureRelevantCreditsLoaded());

        if (isStale()) {
            return;
        }

        const result = await Discovery.generateRecommendations({
            mediaType: mediaType.value,
            movies: movies.value,
            shows: shows.value,
            followingLists: followingLists.value,
            dismissedIds: Discovery.dismissedRecommendations,
            snapshot: resolveSnapshot(creditsUpdated),
        });

        if (isStale() || (!isReady.value && result.length === 0)) {
            return;
        }

        rawRecommendations.value = result;
        visibleRows.value = INITIAL_VISIBLE_ROWS;
    } catch (error) {
        if (!isStale()) {
            await Errors.report(error);
        }
    } finally {
        if (!isStale() && isReady.value) {
            loading.value = false;
            await nextTick();
            minHeight.value = undefined;
        }
    }
}

watch(sourceOptions, (options) => {
    if (selectedSources.value.length === 0) {
        return;
    }

    if (options.length <= 1) {
        selectedSources.value = [];

        return;
    }

    const availableNames = new Set(options.map((source) => source.name));
    const pruned = selectedSources.value.filter((source) => availableNames.has(source.name));

    if (pruned.length !== selectedSources.value.length) {
        selectedSources.value = pruned;
    }
});

watch(selectedSources, () => {
    visibleRows.value = INITIAL_VISIBLE_ROWS;
});

watch(
    mediaType,
    () => {
        preserveContentHeight();
        selectedSources.value = [];
        rawRecommendations.value = [];
    },
    { flush: 'sync' },
);

watch(
    [mediaType, loadingMovies, loadingShows, loadingFollowingLists, followingLists, () => Boolean(snapshot.value)],
    () => {
        void loadRecommendations();
    },
    { immediate: true },
);

onScopeDispose(() => {
    requestId++;
});
</script>
