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
                    <i-mdi-sync v-if="syncing" class="m-2.5 size-5 animate-spin" />
                    <DropdownMenu v-else align="end" :options="menuOptions">
                        <Button size="icon" variant="ghost" :title="$t('shows.openActionsMenu')" class="-mr-4">
                            <i-mdi-dots-vertical class="size-5" />
                            <span class="sr-only">{{ $t('shows.openActionsMenu') }}</span>
                        </Button>
                    </DropdownMenu>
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
        <section
            v-if="seasons && !$catalog.ignoresSeasons(show.watchingStatus)"
            class="mt-10"
            aria-labelledby="seasons"
        >
            <SectionTitle id="seasons" :menu="seasonsMenuOptions">{{ $t('shows.seasons') }}</SectionTitle>
            <p v-if="seasons.length === 0" class="mt-4 text-sm text-gray-500 dark:text-gray-400">
                {{ $t('shows.noSeasons') }}
            </p>
            <div v-else class="mt-6 flex flex-col gap-8">
                <ShowSeason
                    v-for="season of seasons"
                    :key="season.url"
                    :season
                    :open="defaultSeason?.url === season.url"
                    :selectable="bulkEditing"
                    :selected="episodesSelection.keys.value"
                    @select="selectEpisodes"
                />
            </div>
        </section>
        <PageDock v-if="bulkEditing">
            <MediaBulkEditBar
                v-slot="{ disabled }"
                :selected-count="episodesSelection.items.value.length"
                @clear-selection="episodesSelection.clear()"
                @close="bulkEditing = false"
            >
                <Button size="small" :disabled @click="watchSelectedEpisodes()">
                    <i-material-symbols-check class="size-4" />
                    {{ $t('shows.bulkEdit.markWatched') }}
                </Button>
            </MediaBulkEditBar>
        </PageDock>
    </Page>
</template>

<script setup lang="ts">
import { translate, UI, useLoading, useSelection } from '@aerogel/core';
import { PageDock, Router } from '@aerogel/plugin-routing';
import { computedModels } from '@aerogel/reactivity';
import { arrayFilter, arraySorted } from '@noeldemartin/utils';
import type { ModelWithUrl } from 'soukai-bis';
import { computed, ref, watch } from 'vue';
import IconCheck from '~icons/material-symbols/check';
import IconClock from '~icons/mdi/clock-outline';
import IconPlay from '~icons/mdi/play-circle-outline';
import IconSync from '~icons/mdi/sync';
import IconArchive from '~icons/ph/archive-fill';
import IconBulkEdit from '~icons/ph/check-square';
import IconDetach from '~icons/ph/link-break-bold';
import IconIdentify from '~icons/ph/list-magnifying-glass';
import IconManageLists from '~icons/ph/list-plus';
import IconNotes from '~icons/ph/note-pencil';
import IconDelete from '~icons/ph/trash';

import ListManageModal from '@/components/modals/ListManageModal.vue';
import MediaIdentifyModal from '@/components/modals/MediaIdentifyModal.vue';
import MediaNotesModal from '@/components/modals/MediaNotesModal.vue';
import { sortExternalUrls } from '@/lib/domains';
import { formatCountries, formatGenres, formatLanguages } from '@/lib/formatting';
import Episode from '@/models/Episode';
import type PerformanceRole from '@/models/PerformanceRole';
import type Person from '@/models/Person';
import Show from '@/models/Show';
import type { MovieWatchingStatus } from '@/models/WatchAction';
import Catalog from '@/services/Catalog';
import Lists from '@/services/Lists';
import type { TMDBMovie, TMDBShow } from '@/services/TMDB';

const SHOW_TO_MOVIE_WATCHING_STATUSES: Record<Show['watchingStatus'], MovieWatchingStatus> = {
    watching: 'pending',
    completed: 'watched',
    dropped: 'dropped',
    pending: 'pending',
};

const { show } = defineProps<{ show: ModelWithUrl<Show> }>();
const { loading: syncing, run: runSync } = useLoading();
const externalUrls = computed(() => sortExternalUrls(show.externalUrls));
const seasons = computed(() => show.seasons && arraySorted(show.seasons, 'number'));
const watchingStatusOptions = computed(() => {
    const statuses = [
        {
            value: 'watching' as const,
            label: translate('shows.markAsWatching'),
            icon: IconPlay,
        },
        {
            value: 'completed' as const,
            label: translate('shows.markAsCompleted'),
            icon: IconCheck,
        },
        {
            value: 'dropped' as const,
            label: translate('shows.markAsDropped'),
            icon: IconArchive,
        },
        {
            value: 'pending' as const,
            label: translate('shows.markAsPending'),
            icon: IconClock,
        },
    ];

    return statuses
        .filter((status) => status.value !== show.watchingStatus)
        .map((status) => ({
            label: status.label,
            icon: status.icon,
            async click() {
                await show.updateWatchingStatus(status.value);

                if (await Catalog.needsSync(show)) {
                    await sync();
                }
            },
        }));
});
const bulkEditing = ref(false);
const allEpisodes = computedModels(Episode, () =>
    (seasons.value ?? []).flatMap((season) => arraySorted(season.episodes ?? [], 'number')),
);
const unwatchedEpisodes = computed(() => allEpisodes.value.filter((episode) => !episode.watched));
const episodesSelection = useSelection(unwatchedEpisodes, { key: 'url' });
const seasonsMenuOptions = computed(() =>
    seasons.value?.length
        ? [
              {
                  label: bulkEditing.value ? translate('shows.bulkEdit.exit') : translate('shows.bulkEdit.action'),
                  icon: IconBulkEdit,
                  click: () => (bulkEditing.value = !bulkEditing.value),
              },
          ]
        : undefined,
);
const menuOptions = computed(() =>
    arrayFilter([
        ...watchingStatusOptions.value,
        {
            label: translate('lists.manage.action'),
            icon: IconManageLists,
            click: () => UI.modal(ListManageModal, { media: show }),
        },
        {
            label: show.notes ? translate('media.notes.edit') : translate('media.notes.add'),
            icon: IconNotes,
            click: () => UI.modal(MediaNotesModal, { media: show }),
        },
        {
            label: translate('media.synchronize'),
            icon: IconSync,
            click: sync,
        },
        {
            label: translate('media.identify.title'),
            icon: IconIdentify,
            click: identify,
        },
        show.tmdbId && {
            label: translate('media.detach.action'),
            icon: IconDetach,
            click: detach,
        },
        {
            label: translate('shows.delete.action'),
            icon: IconDelete,
            click: deleteShow,
        },
    ]),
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

function selectEpisodes(episodes: Episode[], value: boolean, range: boolean): void {
    const [episode] = episodes;

    if (episodes.length === 1 && episode) {
        episodesSelection.toggle(episode, value, { range });

        return;
    }

    episodesSelection.toggleMany(episodes, value);
}

async function watchSelectedEpisodes(): Promise<void> {
    const episodes = episodesSelection.items.value;

    await UI.loading(translate('media.bulkEdit.updating'), async () => {
        for (const episode of episodes) {
            await episode.watch();
        }
    });

    episodesSelection.clear();
    UI.toast(translate('shows.bulkEdit.watched', episodes.length));
}

watch(bulkEditing, (value) => !value && episodesSelection.clear());
watch(
    () => !seasons.value?.length || Catalog.ignoresSeasons(show.watchingStatus),
    (hidden) => hidden && (bulkEditing.value = false),
);

async function sync() {
    await runSync(Catalog.sync(show));
}

async function identify() {
    const { media } = await UI.modal(MediaIdentifyModal, { initialQuery: show.name });

    if (!media) {
        return;
    }

    if ('title' in media) {
        await identifyAsMovie(media);

        return;
    }

    await identifyAsShow(media);
}

async function detach() {
    if (
        !(await UI.confirm(translate('media.detach.title'), translate('media.detach.message'), {
            acceptVariant: 'danger',
            acceptText: translate('media.detach.accept'),
        }))
    ) {
        return;
    }

    await runSync(
        show.update({
            externalUrls: show.externalUrls.filter((url) => !url.includes('themoviedb.org')),
        }),
    );
}

async function deleteShow() {
    if (
        !(await UI.confirm(translate('shows.delete.title'), translate('shows.delete.message'), {
            acceptVariant: 'danger',
            acceptText: translate('shows.delete.accept'),
        }))
    ) {
        return;
    }

    await runSync(show.delete());
    await Router.push('/shows');

    UI.toast(translate('shows.delete.success', { show: show.name }));
}

async function identifyAsShow(tmdbShow: TMDBShow) {
    await runSync(Catalog.identify(show, tmdbShow));
}

async function identifyAsMovie(tmdbMovie: TMDBMovie) {
    if (
        !(await UI.confirm(translate('shows.identifyAsMovie.title'), translate('shows.identifyAsMovie.message'), {
            acceptVariant: 'danger',
            acceptText: translate('shows.identifyAsMovie.accept'),
        }))
    ) {
        return;
    }

    await runSync(async () => {
        const movie = await Catalog.importMovieFromTMDB(tmdbMovie.id, {
            watchingStatus: SHOW_TO_MOVIE_WATCHING_STATUSES[show.watchingStatus],
            rating: show.rating,
            notes: show.notes,
        });

        await Lists.replaceInLists(show, movie);
        await Router.push(movie.route);
        await show.delete();
    });
}

watch(
    () => show,
    (model) => model.loadAllRelationsIfUnloaded(),
    { immediate: true },
);
</script>
