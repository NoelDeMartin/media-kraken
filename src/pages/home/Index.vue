<template>
    <Page>
        <div v-if="!upcomingShows || !pendingMovies" class="flex items-center justify-center py-16">
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <HomeWelcome v-else-if="isEmpty" />
        <HomeCaughtUp v-else-if="isCaughtUp" />
        <template v-else>
            <PageTitle class="sr-only">{{ $t('home.title') }}</PageTitle>
            <template v-if="upcomingShows.length > 0">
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
                <MediaGrid class="mt-4" item-width="14rem" :animate="!loadingShows">
                    <ShowWatchingCard v-for="show of upcomingShows" :key="show.url" :show />
                </MediaGrid>
            </template>
            <template v-if="pendingMovies.length > 0">
                <div class="flex items-center justify-between" :class="{ 'mt-8': upcomingShows.length > 0 }">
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
            </template>
        </template>
    </Page>
</template>

<script setup lang="ts">
import { computedModels, useModels } from '@aerogel/reactivity';
import { arraySorted } from '@noeldemartin/utils';
import { computed } from 'vue';

import Episode from '@/models/Episode';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

const SAMPLE_MOVIES_LENGTH = 10;

const { models: shows, loading: loadingShows } = useModels(Show);
const { models: movies, loading: loadingMovies } = useModels(Movie);
const activeShows = computedModels(Show, () => shows.value.filter((show) => show.watchingStatus === 'watching'));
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
const upcomingShows = computedModels(
    Show,
    () => {
        if (loadingShows.value) {
            return null;
        }

        return activeShows.value.filter((show) =>
            show.pendingEpisodes.value?.some(({ publishedAt }) => Episode.isUpcoming(publishedAt)),
        );
    },
    { watchComputedAttributes: ['pendingEpisodes'], cacheKey: 'upcomingShows' },
);
const isEmpty = computed(() => movies.value?.length === 0 && shows.value?.length === 0);
const isCaughtUp = computed(() => upcomingShows.value?.length === 0 && pendingMovies.value?.length === 0);
</script>
