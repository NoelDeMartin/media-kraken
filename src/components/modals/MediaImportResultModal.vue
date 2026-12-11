<template>
    <Modal :title="$t('import.result.title')">
        <ul class="mt-2 flex flex-col gap-3">
            <li v-for="section in addedSections" :key="section.titleKey" class="flex flex-col">
                <div class="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
                    <component :is="section.icon" class="size-5 shrink-0" :class="section.iconClass" />
                    <Markdown :text="$t(section.titleKey, { count: section.items.length })" inline />
                </div>
                <button
                    type="button"
                    class="ml-7 cursor-pointer text-left text-xs text-blue-600 hover:underline dark:text-blue-400"
                    @click="inspectAdded(section.detailsTitleKey, section.items)"
                >
                    {{ $t('import.result.viewDetails') }}
                </button>
            </li>
            <li v-if="result.episodesWatched.length > 0" class="flex flex-col">
                <div class="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
                    <i-material-symbols-check class="size-5 shrink-0 text-green-600 dark:text-green-400" />
                    <Markdown
                        :text="$t('import.result.episodesWatchedAdded', { count: result.episodesWatched.length })"
                        inline
                    />
                </div>
                <button
                    type="button"
                    class="ml-7 cursor-pointer text-left text-xs text-blue-600 hover:underline dark:text-blue-400"
                    @click="inspectEpisodesWatched"
                >
                    {{ $t('import.result.viewDetails') }}
                </button>
            </li>
            <li v-if="result.ignored.length > 0" class="flex flex-col">
                <div class="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
                    <i-mdi-information-outline class="size-5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <Markdown :text="$t('import.result.ignored', { count: result.ignored.length })" inline />
                </div>
                <button
                    type="button"
                    class="ml-7 cursor-pointer text-left text-xs text-blue-600 hover:underline dark:text-blue-400"
                    @click="inspectIgnored"
                >
                    {{ $t('import.result.viewDetails') }}
                </button>
            </li>
            <li v-if="result.unprocessed.length > 0" class="flex flex-col">
                <div class="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
                    <i-mdi-information-outline class="size-5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <Markdown :text="$t('import.result.unprocessed', { count: result.unprocessed.length })" inline />
                </div>
                <button
                    type="button"
                    class="ml-7 cursor-pointer text-left text-xs text-blue-600 hover:underline dark:text-blue-400"
                    @click="inspectUnprocessed"
                >
                    {{ $t('import.result.viewDetails') }}
                </button>
            </li>
            <li v-if="result.invalid.length > 0" class="flex flex-col">
                <div class="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
                    <i-mdi-alert-circle-outline class="size-5 shrink-0 text-red-600 dark:text-red-400" />
                    <Markdown :text="$t('import.result.invalid', { count: result.invalid.length })" inline />
                </div>
                <button
                    type="button"
                    class="ml-7 cursor-pointer text-left text-xs text-blue-600 hover:underline dark:text-blue-400"
                    @click="inspectInvalid"
                >
                    {{ $t('import.result.viewDetails') }}
                </button>
            </li>
            <li v-if="result.failed.length > 0" class="flex flex-col">
                <div class="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
                    <i-mdi-alert-circle-outline class="size-5 shrink-0 text-red-600 dark:text-red-400" />
                    <Markdown :text="$t('import.result.failed', { count: result.failed.length })" inline />
                </div>
                <button
                    type="button"
                    class="ml-7 cursor-pointer text-left text-xs text-blue-600 hover:underline dark:text-blue-400"
                    @click="inspectFailed"
                >
                    {{ $t('import.result.viewDetails') }}
                </button>
            </li>
        </ul>
        <template #footer>
            <div class="mt-2 flex justify-end">
                <Button @click="close()">
                    {{ $t('ui.ok') }}
                </Button>
            </div>
        </template>
    </Modal>
</template>

<script setup lang="ts">
import { translate, UI, useModal } from '@aerogel/core';
import { computed } from 'vue';
import IconCheck from '~icons/material-symbols/check';
import IconClockOutline from '~icons/mdi/clock-outline';
import IconPlayCircleOutline from '~icons/mdi/play-circle-outline';
import IconArchiveFill from '~icons/ph/archive-fill';

import type { ImportMediaJobResult } from '@/jobs/ImportMedia';
import { mediaDisplayName, type Media } from '@/lib/media';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

const { result } = defineProps<{ result: ImportMediaJobResult }>();
const { close } = useModal();

const addedSections = computed(() => {
    const movies = result.added.filter((media): media is Movie => media instanceof Movie);
    const shows = result.added.filter((media): media is Show => media instanceof Show);

    return [
        {
            items: movies.filter((movie) => movie.watchingStatus === 'watched'),
            titleKey: 'import.result.watchedAdded',
            detailsTitleKey: 'import.result.details.watchedTitle',
            icon: IconCheck,
            iconClass: 'text-green-600 dark:text-green-400',
        },
        {
            items: movies.filter((movie) => movie.watchingStatus === 'pending'),
            titleKey: 'import.result.pendingAdded',
            detailsTitleKey: 'import.result.details.pendingTitle',
            icon: IconClockOutline,
            iconClass: 'text-blue-600 dark:text-blue-400',
        },
        {
            items: movies.filter((movie) => movie.watchingStatus === 'dropped'),
            titleKey: 'import.result.droppedAdded',
            detailsTitleKey: 'import.result.details.droppedTitle',
            icon: IconArchiveFill,
            iconClass: 'text-gray-600 dark:text-gray-400',
        },
        {
            items: shows.filter((show) => show.watchingStatus === 'watching'),
            titleKey: 'import.result.showsWatchingAdded',
            detailsTitleKey: 'import.result.details.showsWatchingTitle',
            icon: IconPlayCircleOutline,
            iconClass: 'text-blue-600 dark:text-blue-400',
        },
        {
            items: shows.filter((show) => show.watchingStatus === 'completed'),
            titleKey: 'import.result.showsCompletedAdded',
            detailsTitleKey: 'import.result.details.showsCompletedTitle',
            icon: IconCheck,
            iconClass: 'text-green-600 dark:text-green-400',
        },
        {
            items: shows.filter((show) => show.watchingStatus === 'pending'),
            titleKey: 'import.result.showsPendingAdded',
            detailsTitleKey: 'import.result.details.showsPendingTitle',
            icon: IconClockOutline,
            iconClass: 'text-blue-600 dark:text-blue-400',
        },
        {
            items: shows.filter((show) => show.watchingStatus === 'dropped'),
            titleKey: 'import.result.showsDroppedAdded',
            detailsTitleKey: 'import.result.details.showsDroppedTitle',
            icon: IconArchiveFill,
            iconClass: 'text-gray-600 dark:text-gray-400',
        },
    ].filter((section) => section.items.length > 0);
});

function inspectAdded(titleKey: string, items: Media[]) {
    const lines = items.map((media, i) => `${i + 1}. ${mediaDisplayName(media)}`);

    UI.alert(translate(titleKey), lines.join('\n'));
}

function inspectEpisodesWatched() {
    const lines = result.episodesWatched.map(
        ({ show, seasonNumber, episode }, i) =>
            `${i + 1}. ${show.name} — ${seasonNumber}x${episode.number} ${episode.name}`,
    );

    UI.alert(translate('import.result.details.episodesWatchedTitle'), lines.join('\n'));
}

function inspectIgnored() {
    const lines: string[] = [];

    result.ignored.forEach(({ reason, data }, i) => {
        lines.push(`${i + 1}. ${reason}`);
        lines.push('```json\n' + JSON.stringify(data, null, 2) + '\n```');
    });

    UI.alert(translate('import.result.details.ignoredTitle'), lines.join('\n'));
}

function inspectUnprocessed() {
    const lines: string[] = [];

    result.unprocessed.forEach((data, i) => {
        lines.push(`${i + 1}. ${translate('import.result.details.unprocessedItem')}`);
        lines.push('```json\n' + JSON.stringify(data, null, 2) + '\n```');
    });

    UI.alert(translate('import.result.details.unprocessedTitle'), lines.join('\n'));
}

function inspectInvalid() {
    const lines: string[] = [];

    result.invalid.forEach(({ reason, data }, i) => {
        lines.push(`${i + 1}. ${reason}`);
        lines.push('```json\n' + JSON.stringify(data, null, 2) + '\n```');
    });

    UI.alert(translate('import.result.details.invalidTitle'), lines.join('\n'));
}

function inspectFailed() {
    const lines: string[] = [];

    result.failed.forEach(({ notFound, error, data }, i) => {
        if (notFound) {
            lines.push(`${i + 1}. ${error.message}`);
        } else {
            lines.push(`${i + 1}. ${translate('import.result.details.error', { message: error.message })}`);
        }
        lines.push('```json\n' + JSON.stringify(data, null, 2) + '\n```');
    });

    UI.alert(translate('import.result.details.failedTitle'), lines.join('\n'));
}
</script>
