<template>
    <Page>
        <div v-if="loading" class="flex items-center justify-center py-16">
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <HomeWelcome v-else-if="isEmpty" />
        <HomeCaughtUp v-else-if="isCaughtUp" />
        <PageTitle v-else class="sr-only">{{ $t('home.title') }}</PageTitle>
        <div v-show="!loading && !isEmpty && !isCaughtUp" class="flex flex-col gap-8">
            <HomeShows ref="$showsRef" />
            <HomeMovies ref="$moviesRef" />
        </div>
    </Page>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';

const $shows = useTemplateRef('$showsRef');
const $movies = useTemplateRef('$moviesRef');
const isCaughtUp = computed(() => Boolean($shows.value?.caughtUp && $movies.value?.caughtUp));
const isEmpty = computed(() => isCaughtUp.value && Boolean($shows.value?.empty && $movies.value?.empty));
const loadingSections = computed(() => ($shows.value?.loading ?? true) || ($movies.value?.loading ?? true));
const loadingCollection = computed(() => $shows.value?.loadingCollection || $movies.value?.loadingCollection);
const loading = computed(() => loadingSections.value || (isEmpty.value && loadingCollection.value));
</script>
