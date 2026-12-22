<template>
    <Modal wrapper-class="sm:max-w-2xl" class="flex flex-col p-0 sm:flex-row">
        <MediaImage
            :url="model.posterUrl"
            class="mx-auto mt-4 aspect-2/3 w-40 shrink-0 rounded-[calc(var(--radius-lg)-(--spacing(1)))] sm:m-1 sm:w-56"
        />
        <div class="flex min-h-0 flex-1 flex-col gap-3 p-4">
            <HeadlessModalTitle class="text-primary-text pr-8 text-xl font-semibold">
                {{ model.name }}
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
            <div class="mt-auto flex items-end justify-end gap-2">
                <Select
                    v-model="status"
                    :label="$t('shows.status')"
                    label-class="sr-only"
                    :options="statusOptions"
                    :render-option="renderStatus"
                    class="min-w-40"
                />
                <Button @click="saveToCollection()">
                    {{ $t('shows.add') }}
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
import { tmdbShowUrl } from '@/lib/tmdb';
import { wikidataUrl } from '@/lib/wikidata';
import Show from '@/models/Show';
import { SHOW_WATCHING_STATUSES, type ShowWatchingStatus } from '@/models/ShowWatching';
import Catalog from '@/services/Catalog';
import type { TMDBShow, TMDBExternalIds, TMDBShowWithStaff } from '@/services/TMDB';
import TMDB from '@/services/TMDB';

interface ShowDisplay {
    name: string;
    posterUrl?: string;
    releaseYear: number | null;
    description?: string;
}

const { show } = defineProps<{ show: TMDBShow | Show | MediaPreview }>();
const { close } = useModal();
const tmdbId = getTmdbId();
const needsDetails = isInstanceOf(show, Show) || isMediaPreview(show);
const details = shallowRef<TMDBShowWithStaff | null>(null);
const detailsFailed = ref(false);
const loadingDetails = computed(() => !details.value && !detailsFailed.value && needsDetails);
const model = computed<ShowDisplay>(() => {
    if (details.value) {
        return Show.fromTMDB(details.value, { posterSize: 'large' });
    }

    if (isInstanceOf(show, Show)) {
        return show;
    }

    if (isMediaPreview(show)) {
        return { ...show, name: show.title, description: show.overview };
    }

    return Show.fromTMDB(show, { posterSize: 'large' });
});
const statusOptions = Object.keys(SHOW_WATCHING_STATUSES) as ShowWatchingStatus[];
const status = ref<ShowWatchingStatus>('pending');
const externalIds = shallowRef<TMDBExternalIds | null>(null);
const externalUrls = computed(() =>
    sortExternalUrls(
        arrayFilter([
            tmdbShowUrl(tmdbId),
            externalIds.value?.imdb_id && imdbUrl(externalIds.value.imdb_id),
            externalIds.value?.wikidata_id && wikidataUrl(externalIds.value.wikidata_id),
        ]),
    ),
);

function renderStatus(option: ShowWatchingStatus): string {
    return translate(`shows.statuses.${option}`);
}

async function saveToCollection() {
    close();

    await Catalog.importShowFromTMDB(tmdbId, { watchingStatus: status.value });

    UI.toast(translate('shows.added', { show: model.value.name }));
}

function getTmdbId(): number {
    if (isInstanceOf(show, Show)) {
        return required(show.tmdbId);
    }

    return isMediaPreview(show) ? show.tmdbId : show.id;
}

async function loadDetails(): Promise<void> {
    if (!needsDetails) {
        externalIds.value = await TMDB.getShowExternalIds(tmdbId);

        return;
    }

    const result = await TMDB.getShow(tmdbId, { includeSeasons: false, includeCredits: false, includeKeywords: false });

    details.value = result.details;
    externalIds.value = result.externalIds;
}

onMounted(async () => {
    try {
        await loadDetails();
    } catch (error) {
        detailsFailed.value = true;

        await Errors.report(error);
    }
});
</script>
