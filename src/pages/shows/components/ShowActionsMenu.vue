<template>
    <div class="inline-flex">
        <i-mdi-sync v-if="syncing" class="m-2.5 size-5 animate-spin" />
        <DropdownMenu v-else :align :options="menuOptions">
            <slot />
        </DropdownMenu>
    </div>
</template>

<script setup lang="ts">
import { translate, UI, useLoading, DropdownMenu } from '@aerogel/core';
import { Router } from '@aerogel/plugin-routing';
import { arrayFilter } from '@noeldemartin/utils';
import { computed } from 'vue';
import type { ComponentProps } from 'vue-component-type-helpers';
import IconCheck from '~icons/material-symbols/check';
import IconClock from '~icons/mdi/clock-outline';
import IconPlay from '~icons/mdi/play-circle-outline';
import IconSync from '~icons/mdi/sync';
import IconArchive from '~icons/ph/archive-fill';
import IconDetach from '~icons/ph/link-break-bold';
import IconIdentify from '~icons/ph/list-magnifying-glass';
import IconManageLists from '~icons/ph/list-plus';
import IconNotes from '~icons/ph/note-pencil';
import IconDelete from '~icons/ph/trash';

import ListManageModal from '@/components/modals/ListManageModal.vue';
import MediaIdentifyModal from '@/components/modals/MediaIdentifyModal.vue';
import MediaNotesModal from '@/components/modals/MediaNotesModal.vue';
import type Show from '@/models/Show';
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

const { show } = defineProps<{ show: Show; align: ComponentProps<typeof DropdownMenu>['align'] }>();
const emit = defineEmits<{ beforeDelete: [] }>();
const { loading: syncing, run: runSync } = useLoading();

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

const menuOptions = computed(() =>
    arrayFilter([
        ...watchingStatusOptions.value,
        show.hasUrl() && {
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

    emit('beforeDelete');

    await runSync(show.delete());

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
</script>
