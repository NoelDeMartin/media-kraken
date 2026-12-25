<template>
    <section v-if="!loading && pendingMovies.length > 0">
        <div class="flex items-center justify-between">
            <SectionTitle>
                <i-ph-film-slate class="size-6" />
                {{ $t('home.movies') }}
            </SectionTitle>
            <Link
                route="movies.index"
                class="flex shrink-0 items-center gap-1 text-sm"
                :aria-label="$ui.mobile ? $t('home.moviesAll') : undefined"
            >
                <span>{{ $t($ui.mobile ? 'home.viewAll' : 'home.moviesAll') }}</span>
                <i-ph-arrow-right class="size-4" />
            </Link>
        </div>
        <MediaGrid
            class="mt-4"
            :leave-target="$ui.mobile ? undefined : '#my-collection-menu'"
            :animate="!loadingMovies"
        >
            <MovieCard v-for="movie of pendingMovies" :key="movie.url" :movie />
        </MediaGrid>
    </section>
</template>

<script setup lang="ts">
import { useModels } from '@aerogel/reactivity';
import { computed } from 'vue';

import Movie from '@/models/Movie';

const SAMPLE_MOVIES_LENGTH = 10;

const { models: movies, loading: loadingCollection } = useModels(Movie);
const {
    models: pendingMovies,
    loading: loadingMovies,
    stale,
} = useModels(Movie, {
    load: ['watchActions'],
    where: (movie) => movie.watchingStatus === 'pending',
    orderBy: 'createdAt',
    direction: 'desc',
    limit: SAMPLE_MOVIES_LENGTH,
    cacheKey: 'pendingMovies',
});
const loading = computed(() => loadingMovies.value && !stale.value);

defineExpose({
    loading,
    loadingCollection,
    empty: computed(() => movies.value.length === 0),
    caughtUp: computed(() => !loading.value && pendingMovies.value.length === 0),
});
</script>
