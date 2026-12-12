<template>
    <section v-if="pendingMovies && pendingMovies.length > 0">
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
import { computedModels, useModels } from '@aerogel/reactivity';
import { arraySorted } from '@noeldemartin/utils';
import { computed } from 'vue';

import Movie from '@/models/Movie';

const SAMPLE_MOVIES_LENGTH = 10;

const { models: movies, loading: loadingMovies } = useModels(Movie);
const pendingMovies = computedModels(
    Movie,
    () => {
        if (loadingMovies.value) {
            return null;
        }

        const sample: Movie[] = [];
        const sortedMovies = arraySorted(movies.value, 'createdAt', 'desc');

        for (const movie of sortedMovies) {
            if (movie.watchingStatus !== 'pending') {
                continue;
            }

            sample.push(movie);

            if (sample.length === SAMPLE_MOVIES_LENGTH) {
                break;
            }
        }

        return sample;
    },
    { cacheKey: 'pendingMovies' },
);

defineExpose({
    loading: computed(() => !pendingMovies.value),
    empty: computed(() => movies.value.length === 0),
    caughtUp: computed(() => pendingMovies.value?.length === 0),
});
</script>
