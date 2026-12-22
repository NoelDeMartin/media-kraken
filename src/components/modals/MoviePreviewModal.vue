<template>
    <Modal wrapper-class="sm:max-w-2xl" class="flex flex-col p-0 sm:flex-row">
        <MediaImage
            :url="model.posterUrl"
            class="mx-auto mt-4 aspect-2/3 w-40 shrink-0 rounded-[calc(var(--radius-lg)-(--spacing(1)))] sm:m-1 sm:w-56"
        />
        <div class="flex min-h-0 flex-1 flex-col gap-3 p-4">
            <HeadlessModalTitle class="text-primary-text pr-8 text-xl font-semibold">
                {{ model.title }}
                <span v-if="model.releaseYear" class="text-base font-medium"> ({{ model.releaseYear }}) </span>
            </HeadlessModalTitle>
            <div v-if="model.description" class="relative min-h-0 flex-1 overflow-auto">
                <p
                    class="overflow-auto text-sm leading-relaxed text-gray-700 sm:absolute sm:inset-0 dark:text-gray-300"
                >
                    {{ model.description }}
                </p>
            </div>
            <div v-else-if="loadingDetails" class="flex flex-1 items-center justify-center">
                <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-6 w-full" />
                <span class="sr-only">{{ $t('ui.loading') }}</span>
            </div>
            <ul :aria-label="$t('movies.externalSites')" class="ml-auto flex items-center gap-2">
                <li v-for="url of externalUrls" :key="url">
                    <ExternalSiteLink :url size="sm" />
                </li>
            </ul>
            <div class="mt-auto flex justify-end gap-2">
                <Button class="bg-blue-600 text-white hover:bg-blue-700" @click="saveToCollection('pending')">
                    <i-mdi-clock-outline class="size-4" />
                    {{ $t('movies.watchLater') }}
                </Button>
                <Button class="bg-green-600 text-white hover:bg-green-700" @click="saveToCollection('watched')">
                    <i-material-symbols-check class="size-4" />
                    {{ $t('movies.watched') }}
                </Button>
            </div>
        </div>
    </Modal>
</template>

<script setup lang="ts">
import { Errors, translate, UI, useModal } from '@aerogel/core';
import { arrayFilter, isInstanceOf, required } from '@noeldemartin/utils';
import { computed, onMounted, ref, shallowRef } from 'vue';

import { sortExternalUrls } from '@/lib/domains';
import { imdbUrl } from '@/lib/imdb';
import { isMediaPreview, type MediaPreview } from '@/lib/previews';
import { tmdbMovieUrl } from '@/lib/tmdb';
import { wikidataUrl } from '@/lib/wikidata';
import Movie from '@/models/Movie';
import type { MovieWatchingStatus } from '@/models/WatchAction';
import Catalog from '@/services/Catalog';
import type { TMDBMovie, TMDBMovieWithStaff } from '@/services/TMDB';
import TMDB from '@/services/TMDB';

interface MovieDisplay {
    title: string;
    posterUrl?: string;
    releaseYear: number | null;
    description?: string;
}

const { movie } = defineProps<{ movie: TMDBMovie | Movie | MediaPreview }>();
const { close } = useModal();
const tmdbId = getTmdbId();
const needsDetails = isInstanceOf(movie, Movie) || isMediaPreview(movie);
const details = shallowRef<TMDBMovieWithStaff | null>(null);
const detailsFailed = ref(false);
const loadingDetails = computed(() => !details.value && !detailsFailed.value && needsDetails);
const externalUrls = computed(() =>
    sortExternalUrls(
        arrayFilter([
            tmdbMovieUrl(tmdbId),
            details.value?.external_ids?.imdb_id && imdbUrl(details.value.external_ids.imdb_id),
            details.value?.external_ids?.wikidata_id && wikidataUrl(details.value.external_ids.wikidata_id),
        ]),
    ),
);
const model = computed<MovieDisplay>(() => {
    if (details.value) {
        return Movie.fromTMDB(details.value, { posterSize: 'large' });
    }

    if (isInstanceOf(movie, Movie)) {
        return movie;
    }

    if (isMediaPreview(movie)) {
        return { ...movie, description: movie.overview };
    }

    return Movie.fromTMDB(movie, { posterSize: 'large' });
});

function getTmdbId(): number {
    if (isInstanceOf(movie, Movie)) {
        return required(movie.tmdbId);
    }

    return isMediaPreview(movie) ? movie.tmdbId : movie.id;
}

async function saveToCollection(watchingStatus: MovieWatchingStatus) {
    close();

    await Catalog.importMovieFromTMDB(tmdbId, { watchingStatus });

    UI.toast(translate('movies.added', { movie: model.value.title }));
}

onMounted(async () => {
    try {
        details.value = await TMDB.getMovie(tmdbId, { includeCredits: false, includeKeywords: false });
    } catch (error) {
        detailsFailed.value = true;

        await Errors.report(error);
    }
});
</script>
