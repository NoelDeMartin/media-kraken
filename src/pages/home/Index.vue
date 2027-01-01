<template>
    <Page>
        <div v-if="loading" class="flex items-center justify-center py-16">
            <LoadingIndicator />
        </div>
        <HomeWelcome v-else-if="isEmpty" />
        <HomeCaughtUp v-else-if="isCaughtUp" />
        <PageTitle v-else class="sr-only">{{ $t('home.title') }}</PageTitle>
        <div v-show="!loading && !isEmpty && !isCaughtUp" ref="$sectionsRef" class="flex flex-col gap-8">
            <HomeShows ref="$showsRef" />
            <HomeMovies ref="$moviesRef" />
        </div>
    </Page>
</template>

<script setup lang="ts">
import { restoreLostFocus } from '@aerogel/core';
import { computed, useTemplateRef, watch } from 'vue';

const $sections = useTemplateRef('$sectionsRef');
const $shows = useTemplateRef('$showsRef');
const $movies = useTemplateRef('$moviesRef');
const isCaughtUp = computed(() => Boolean($shows.value?.caughtUp && $movies.value?.caughtUp));
const isEmpty = computed(() => isCaughtUp.value && Boolean($shows.value?.empty && $movies.value?.empty));
const loadingSections = computed(() => ($shows.value?.loading ?? true) || ($movies.value?.loading ?? true));
const loadingCollection = computed(() => $shows.value?.loadingCollection || $movies.value?.loadingCollection);
const loading = computed(() => loadingSections.value || (isEmpty.value && loadingCollection.value));

async function recoverFocusFromRemovedSection() {
    if (!$sections.value?.contains(document.activeElement)) {
        return;
    }

    await restoreLostFocus(() => document.querySelector<HTMLElement>('main h1'), { preventScroll: true });
}

watch([() => $shows.value?.caughtUp, () => $movies.value?.caughtUp], recoverFocusFromRemovedSection);
</script>
