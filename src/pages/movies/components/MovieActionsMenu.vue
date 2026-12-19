<template>
    <div class="inline-flex">
        <i-mdi-sync v-if="syncing" class="m-2.5 size-5 animate-spin" />
        <DropdownMenu v-else :align :options="menuOptions">
            <slot />
        </DropdownMenu>
    </div>
</template>

<script setup lang="ts">
import { DropdownMenu, translate, UI, useLoading } from '@aerogel/core';
import { Router } from '@aerogel/plugin-routing';
import { arrayFilter } from '@noeldemartin/utils';
import { computed } from 'vue';
import type { ComponentProps } from 'vue-component-type-helpers';
import IconCheck from '~icons/material-symbols/check';
import IconClock from '~icons/mdi/clock-outline';
import IconRewatch from '~icons/mdi/repeat';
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
import type Movie from '@/models/Movie';
import type { MovieWatchingStatus } from '@/models/WatchAction';
import Catalog from '@/services/Catalog';
import Lists from '@/services/Lists';
import type { TMDBMovie, TMDBShow } from '@/services/TMDB';

const { movie } = defineProps<{ movie: Movie; align: ComponentProps<typeof DropdownMenu>['align'] }>();
const emit = defineEmits<{ beforeDelete: [] }>();
const { loading: syncing, run: runSync } = useLoading();

const watchingStatusOptions = computed(() => {
    const statuses = [
        {
            value: 'watched' as const,
            label: translate('movies.watch'),
            icon: IconCheck,
        },
        {
            value: 'dropped' as const,
            label: translate('movies.markAsDropped'),
            icon: IconArchive,
        },
        {
            value: 'pending' as const,
            label: translate('movies.watchLater'),
            icon: IconClock,
        },
    ];

    const options = statuses
        .filter((status) => status.value !== movie.watchingStatus)
        .map((status) => ({
            label: status.label,
            icon: status.icon,
            click: () => updateWatchingStatus(status.value),
        }));

    if (movie.watchingStatus === 'watched') {
        options.unshift({ label: translate('movies.rewatch'), icon: IconRewatch, click: rewatch });
    }

    return options;
});

const menuOptions = computed(() =>
    arrayFilter([
        ...watchingStatusOptions.value,
        movie.hasUrl() && {
            label: translate('lists.manage.action'),
            icon: IconManageLists,
            click: () => UI.modal(ListManageModal, { media: movie }),
        },
        {
            label: movie.notes ? translate('media.notes.edit') : translate('media.notes.add'),
            icon: IconNotes,
            click: () => UI.modal(MediaNotesModal, { media: movie }),
        },
        {
            label: translate('media.synchronize'),
            icon: IconSync,
            click: () => runSync(Catalog.sync(movie)),
        },
        {
            label: translate('media.identify.title'),
            icon: IconIdentify,
            click: identify,
        },
        movie.tmdbId && {
            label: translate('media.detach.action'),
            icon: IconDetach,
            click: detach,
        },
        {
            label: translate('movies.delete.action'),
            icon: IconDelete,
            click: deleteMovie,
        },
    ]),
);

async function updateWatchingStatus(status: MovieWatchingStatus) {
    if (
        movie.watchCount > 0 &&
        status !== 'watched' &&
        !(await UI.confirm(
            translate('movies.resetWatchHistory.title'),
            translate(`movies.resetWatchHistory.${status}`, movie.watchCount),
            { acceptVariant: 'danger', acceptText: translate('movies.resetWatchHistory.accept') },
        ))
    ) {
        return;
    }

    await movie.updateWatchingStatus(status);

    if (status === 'watched') {
        UI.toast(translate('movies.markedAsWatched', { movie: movie.title }));
    }
}

async function rewatch() {
    await movie.rewatch();

    UI.toast(translate('movies.rewatched', { movie: movie.title }));
}

async function identify() {
    const { media } = await UI.modal(MediaIdentifyModal, { initialQuery: movie.title });

    if (!media) {
        return;
    }

    if ('name' in media) {
        await identifyAsShow(media);

        return;
    }

    await identifyAsMovie(media);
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
        movie.update({
            externalUrls: movie.externalUrls.filter((url) => !url.includes('themoviedb.org')),
        }),
    );
}

async function deleteMovie() {
    if (
        !(await UI.confirm(translate('movies.delete.title'), translate('movies.delete.message'), {
            acceptVariant: 'danger',
            acceptText: translate('movies.delete.accept'),
        }))
    ) {
        return;
    }

    emit('beforeDelete');

    await runSync(movie.delete());

    UI.toast(translate('movies.delete.success', { movie: movie.title }));
}

async function identifyAsMovie(tmdbMovie: TMDBMovie) {
    await runSync(Catalog.identify(movie, tmdbMovie));
}

async function identifyAsShow(tmdbShow: TMDBShow) {
    if (
        !(await UI.confirm(translate('movies.identifyAsShow.title'), translate('movies.identifyAsShow.message'), {
            acceptVariant: 'danger',
            acceptText: translate('movies.identifyAsShow.accept'),
        }))
    ) {
        return;
    }

    await runSync(async () => {
        const show = await Catalog.importShowFromTMDB(tmdbShow.id, {
            watchingStatus: movie.watchingStatus === 'watched' ? 'completed' : movie.watchingStatus,
            rating: movie.rating,
            notes: movie.notes,
        });

        await Lists.replaceInLists(movie, show);
        await Router.push(show.route);
        await movie.delete();
    });
}
</script>
