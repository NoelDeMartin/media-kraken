<template>
    <Page>
        <article class="flex flex-col gap-6 sm:flex-row">
            <MediaImage
                :url="show.posterUrl"
                class="aspect-2/3 w-48 shrink-0 self-center rounded shadow sm:w-64 sm:self-auto"
            />
            <div class="flex flex-1 flex-col">
                <div class="flex items-center justify-between gap-2">
                    <PageTitle>
                        {{ show.name }}
                        <span v-if="show.releaseYear" class="text-lg font-medium"> ({{ show.releaseYear }}) </span>
                    </PageTitle>
                    <ShowActionsMenu :show align="end" @before-delete="Router.push('/shows')">
                        <Button size="icon" variant="ghost" :title="$t('shows.openActionsMenu')" class="-mr-4">
                            <i-mdi-dots-vertical class="size-5" />
                            <span class="sr-only">{{ $t('shows.openActionsMenu') }}</span>
                        </Button>
                    </ShowActionsMenu>
                </div>
                <div class="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-gray-600 dark:text-gray-400">
                    <ShowWatchingStatus :value="show.watchingStatus" class="lowercase">
                        <ShowPendingEpisodesCount
                            v-if="show.watchingStatus === 'watching'"
                            :show
                            lang-key="shows.upcomingEpisodes"
                        />
                    </ShowWatchingStatus>
                    <template v-if="show.numberOfSeasons">
                        <span aria-hidden="true">·</span>
                        <span>{{ $t('shows.seasonsCount', { count: show.numberOfSeasons }) }}</span>
                    </template>
                    <template v-if="show.numberOfEpisodes">
                        <span aria-hidden="true">·</span>
                        <span>{{ $t('shows.episodesCount', { count: show.numberOfEpisodes }) }}</span>
                    </template>
                    <template v-if="show.watchingStatus !== 'pending' || show.rating !== null">
                        <span aria-hidden="true">·</span>
                        <MediaRating
                            :model-value="show.rating"
                            class="-ml-0.5"
                            @update:model-value="(rating) => show.updateRating(rating)"
                        />
                    </template>
                </div>
                <p v-if="show.description" class="mt-4 leading-relaxed text-gray-700 dark:text-gray-300">
                    {{ show.description }}
                </p>
                <div class="min-h-6 flex-1" />

                <div class="flex flex-wrap items-end gap-6">
                    <dl
                        v-if="show.creators?.length || details.length > 0"
                        class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm"
                        :aria-label="$t('shows.details.title')"
                    >
                        <template v-if="show.creators?.length">
                            <dt class="text-primary-text font-medium">
                                {{ $t('shows.details.createdBy') }}
                            </dt>
                            <dd class="text-gray-700 dark:text-gray-300">
                                <template v-for="(creator, index) in show.creators" :key="creator.url">
                                    <MaybeLink
                                        :href="creator.tmdbUrl"
                                        target="_blank"
                                        rel="noopener"
                                        class="focus-visible:ring-focus rounded focus-visible:ring-2 focus-visible:outline-none"
                                        :class="creator.tmdbUrl ? 'hover:underline' : ''"
                                    >
                                        {{ creator.name }}
                                    </MaybeLink>
                                    <template v-if="index < show.creators.length - 1">, </template>
                                </template>
                            </dd>
                        </template>
                        <template v-for="detail in details" :key="detail.label">
                            <dt class="text-primary-text font-medium">{{ detail.label }}</dt>
                            <dd class="text-gray-700 dark:text-gray-300">{{ detail.value }}</dd>
                        </template>
                    </dl>
                    <ul :aria-label="$t('shows.externalSites')" class="ml-auto flex items-center gap-2">
                        <li v-for="(url, index) in externalUrls" :key="index">
                            <ExternalSiteLink :url />
                        </li>
                    </ul>
                </div>
            </div>
        </article>
        <section v-if="show.notes" class="mt-10" aria-labelledby="notes">
            <SectionTitle id="notes">{{ $t('media.notes.title') }}</SectionTitle>
            <Markdown :text="show.notes" class="mt-4 max-w-none wrap-break-word text-gray-700 dark:text-gray-300" />
        </section>
        <section v-if="cast.length" class="mt-10" aria-labelledby="cast">
            <SectionTitle id="cast">{{ $t('shows.details.topCast') }}</SectionTitle>
            <ul class="mt-4 grid grid-cols-3 gap-4 md:grid-cols-6">
                <li v-for="role in cast" :key="role.url">
                    <PersonCard :person="role.actor" :characters="role.characterNames" />
                </li>
            </ul>
        </section>
        <section v-if="seasons && !ignoresSeasons(show.watchingStatus)" class="mt-10" aria-labelledby="seasons">
            <SectionTitle id="seasons" :menu="seasonsMenuOptions">{{ $t('shows.seasons') }}</SectionTitle>
            <p v-if="seasons.length === 0" class="mt-4 text-sm text-gray-500 dark:text-gray-400">
                {{ $t('shows.noSeasons') }}
            </p>
            <div v-else class="mt-6 flex flex-col gap-8">
                <ShowSeason
                    v-for="season of seasons"
                    :key="season.url"
                    :show
                    :season
                    :open="defaultSeason?.url === season.url"
                    :selectable="bulkEditing"
                    :selected="episodesSelection.keys.value"
                    @select-episode="(episode, value, range) => episodesSelection.toggle(episode, value, { range })"
                    @select-season="(episodes, value) => episodesSelection.toggleMany(episodes, value)"
                />
            </div>
        </section>
        <PageDock v-if="bulkEditing">
            <MediaBulkEditBar
                :selected-count="episodesSelection.items.value.length"
                :total-count="allEpisodes.length"
                @select-all="episodesSelection.toggleMany(allEpisodes, true)"
                @clear-selection="episodesSelection.clear()"
                @close="bulkEditing = false"
            >
                <Button
                    size="small"
                    variant="outline"
                    class="px-2.5 py-1.5"
                    :disabled="selectedWatchedEpisodes.length === 0"
                    @click="unwatchSelectedEpisodes()"
                >
                    <i-ph-eye-slash class="size-4" />
                    {{ $t('shows.bulkEdit.clearWatched') }}
                </Button>
                <Button
                    size="small"
                    variant="outline"
                    class="px-2.5 py-1.5"
                    :disabled="selectedUnwatchedEpisodes.length === 0"
                    @click="watchSelectedEpisodes()"
                >
                    <i-material-symbols-check class="size-4" />
                    {{ $t('shows.bulkEdit.markWatched') }}
                </Button>
            </MediaBulkEditBar>
        </PageDock>
    </Page>
</template>

<script setup lang="ts">
import { translate, UI, useSelection } from '@aerogel/core';
import { PageDock, Router } from '@aerogel/plugin-routing';
import { useModel } from '@aerogel/reactivity';
import { arraySorted } from '@noeldemartin/utils';
import type { ModelWithUrl } from 'soukai-bis';
import { computed, ref, watch } from 'vue';
import IconBulkEdit from '~icons/ph/check-square';

import { runBulkOperation } from '@/lib/bulkEdit';
import { sortExternalUrls } from '@/lib/domains';
import { formatCountries, formatGenres, formatLanguages } from '@/lib/formatting';
import { ignoresSeasons } from '@/lib/shows';
import type PerformanceRole from '@/models/PerformanceRole';
import type Person from '@/models/Person';
import Show from '@/models/Show';
import EpisodesSync from '@/services/EpisodesSync';

const { show } = defineProps<{ show: ModelWithUrl<Show> }>();

useModel(() => show, {
    load: ['cast.actor', 'creators', 'note', 'review.rating', 'seasons.episodes.watched', 'watching'],
});

const externalUrls = computed(() => sortExternalUrls(show.externalUrls));
const seasons = computed(() => show.seasons && arraySorted(show.seasons, 'number'));
const bulkEditing = ref(false);
const allEpisodes = computed(() =>
    (seasons.value ?? []).flatMap((season) => arraySorted(season.episodes ?? [], 'number')),
);
const episodesSelection = useSelection(allEpisodes, { key: 'url' });
const selectedWatchedEpisodes = computed(() =>
    episodesSelection.items.value.filter((episode) => Boolean(episode.watched)),
);
const selectedUnwatchedEpisodes = computed(() => episodesSelection.items.value.filter((episode) => !episode.watched));
const seasonsMenuOptions = computed(() =>
    allEpisodes.value.length > 0
        ? [
              {
                  label: bulkEditing.value ? translate('shows.bulkEdit.exit') : translate('shows.bulkEdit.action'),
                  icon: IconBulkEdit,
                  click: () => (bulkEditing.value = !bulkEditing.value),
              },
          ]
        : undefined,
);

const defaultSeason = computed(() => {
    const seasonsWithoutSpecials = seasons.value?.filter((season) => season.number !== 0) ?? [];
    const firstUnwatchedSeason = seasonsWithoutSpecials.find((season) =>
        season.episodes?.some((episode) => !episode.watched),
    );

    return firstUnwatchedSeason ?? seasonsWithoutSpecials.at(-1) ?? seasons.value?.at(-1);
});

const cast = computed(() =>
    (show.cast ?? []).filter((role): role is PerformanceRole & { actor: Person } => !!role.actor),
);
const details = computed(() => {
    return [
        {
            label: translate('shows.details.genres'),
            value: formatGenres(show.genreKeys),
        },
        {
            label: translate('shows.details.countries'),
            value: formatCountries(show.countryCodes),
        },
        {
            label: translate('shows.details.languages'),
            value: formatLanguages(show.languages),
        },
    ].filter((detail) => detail.value);
});

async function watchSelectedEpisodes(): Promise<void> {
    await runBulkOperation({
        items: selectedUnwatchedEpisodes.value,
        operation: (episode) => episode.watch(),
        successMessage: (count) => translate('shows.bulkEdit.watched', count),
        onComplete: () => episodesSelection.clear(),
    });
    await EpisodesSync.completeShowIfFinished(show);
}

async function unwatchSelectedEpisodes(): Promise<void> {
    const confirmed = await UI.confirm(
        translate('shows.bulkEdit.clearWatchedTitle'),
        translate('shows.bulkEdit.clearWatchedMessage', selectedWatchedEpisodes.value.length),
        {
            acceptVariant: 'danger',
            acceptText: translate('shows.bulkEdit.clearWatchedAccept'),
        },
    );

    if (!confirmed) {
        return;
    }

    await runBulkOperation({
        items: selectedWatchedEpisodes.value,
        operation: (episode) => episode.unwatch(),
        successMessage: (count) => translate('shows.bulkEdit.cleared', count),
        onComplete: () => episodesSelection.clear(),
    });
}

watch(bulkEditing, (value) => {
    if (!value) {
        episodesSelection.clear();
    }
});

watch(
    () => !allEpisodes.value.length || ignoresSeasons(show.watchingStatus),
    (hidden) => {
        if (hidden) {
            bulkEditing.value = false;
        }
    },
);
</script>
