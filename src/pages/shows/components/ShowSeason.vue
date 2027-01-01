<template>
    <div class="relative">
        <Checkbox
            v-if="selectable"
            class="absolute top-1.5 left-1 z-10"
            :model-value="seasonSelection === 'all'"
            :indeterminate="seasonSelection === 'some'"
            :disabled="episodes.length === 0"
            :label="$t('shows.bulkEdit.selectSeason', { season: seasonName })"
            label-class="sr-only"
            @update:model-value="emit('selectSeason', episodes, !!$event)"
        />
        <details class="group" :open>
            <summary
                ref="$summaryRef"
                class="grid cursor-pointer list-none items-center gap-x-2 py-1 [&::-webkit-details-marker]:hidden"
                :class="gridColumns"
            >
                <span v-if="selectable" />
                <i-mdi-chevron-right
                    class="text-muted-text size-5 justify-self-center transition-transform group-open:rotate-90"
                    aria-hidden="true"
                />
                <SectionTitle :level="3">
                    {{ seasonName }}
                </SectionTitle>
                <span class="text-muted-text text-sm">
                    {{
                        selectable && selectedCount > 0
                            ? $t('media.bulkEdit.selected', { count: selectedCount })
                            : $t('shows.episodesWatched', { watched: watchedCount, total: episodes.length })
                    }}
                </span>
            </summary>
            <ol class="mt-1 flex flex-col">
                <li
                    v-for="episode of episodes"
                    :key="episode.url"
                    class="grid items-center gap-x-2 rounded py-2"
                    :class="[gridColumns, { 'bg-primary-50 dark:bg-primary-950/40': isSelected(episode) }]"
                >
                    <Checkbox
                        v-if="selectable"
                        class="justify-self-center"
                        :model-value="isSelected(episode)"
                        :label="$t('shows.bulkEdit.selectEpisode', { episode: episode.name })"
                        label-class="sr-only"
                        @click.capture="setRangeSelection($event.shiftKey)"
                        @update:model-value="selectEpisode(episode, !!$event)"
                    />
                    <span class="text-muted-text justify-self-center text-sm font-medium tabular-nums">
                        {{ String(episode.number).padStart(2, '0') }}
                    </span>
                    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span class="text-primary-text truncate text-sm font-medium">
                            {{ episode.name }}
                        </span>
                        <span v-if="episode.publishedAt" class="text-muted-text text-xs">
                            {{ formatDate(episode.publishedAt) }}
                        </span>
                    </div>
                    <div class="flex shrink-0 items-center">
                        <Tooltip
                            v-if="episode.watched"
                            :text="
                                episode.watched.date
                                    ? $t('shows.episodeWatchedAt', { date: formatDate(episode.watched.date) })
                                    : undefined
                            "
                        >
                            <span
                                :tabindex="episode.watched.date ? 0 : undefined"
                                class="text-watched-700 dark:text-watched-400 flex items-center gap-1 px-2.5 text-sm"
                                :class="{
                                    'focus-visible:ring-focus rounded focus-visible:ring-2 focus-visible:outline-hidden':
                                        episode.watched.date,
                                    'cursor-pointer': episode.watched.date && !Browser.supportsHover,
                                }"
                            >
                                <i-material-symbols-check class="size-5" />
                                <span class="sr-only">{{ $t('shows.episodeWatched') }}</span>
                            </span>
                        </Tooltip>
                        <Button
                            v-else-if="!selectable"
                            variant="ghost"
                            :disabled="loadingEpisode === episode.url"
                            :title="$t('shows.watchEpisode')"
                            @click="watchEpisode(episode, $event)"
                        >
                            <i-mdi-clock-outline class="text-pending-600 size-5" />
                            <span class="sr-only">{{ $t('shows.watchEpisodeName', { episode: episode.name }) }}</span>
                        </Button>
                    </div>
                </li>
            </ol>
            <div v-if="!selectable && unwatchedEpisodes.length > 0" class="mt-3 flex justify-end">
                <Button
                    variant="secondary"
                    size="small"
                    :disabled="loadingEpisode !== null"
                    @click="watchSeason($event)"
                >
                    <i-material-symbols-check class="size-4" />
                    {{ $t('shows.watchSeason') }}
                </Button>
            </div>
        </details>
    </div>
</template>

<script setup lang="ts">
import { Browser, getFocusedTarget, restoreLostFocus, translate } from '@aerogel/core';
import { computed, ref, useTemplateRef } from 'vue';

import { runBulkOperation } from '@/lib/bulkEdit';
import { formatDate } from '@/lib/formatting';
import type Episode from '@/models/Episode';
import type Season from '@/models/Season';
import type Show from '@/models/Show';
import EpisodesSync from '@/services/EpisodesSync';

const emit = defineEmits<{
    selectEpisode: [episode: Episode, value: boolean, range: boolean];
    selectSeason: [episodes: Episode[], value: boolean];
}>();

const {
    show,
    season,
    selectable,
    selected = [],
} = defineProps<{ show: Show; season: Season; open?: boolean; selectable?: boolean; selected?: string[] }>();
const $summary = useTemplateRef('$summaryRef');
const episodes = computed(() => season.episodes ?? []);
const seasonName = computed(() =>
    season.number === 0 ? translate('shows.specials') : translate('shows.seasonNumber', { number: season.number }),
);
const watchedCount = computed(() => episodes.value.filter((episode) => episode.watched).length);
const unwatchedEpisodes = computed(() => episodes.value.filter((episode) => !episode.watched));
const selectedCount = computed(() => episodes.value.filter((episode) => isSelected(episode)).length);
const seasonSelection = computed(() => {
    if (selectedCount.value === 0) {
        return 'none';
    }

    return selectedCount.value === episodes.value.length ? 'all' : 'some';
});
const gridColumns = computed(() =>
    selectable ? 'grid-cols-[1.5rem_1.5rem_minmax(0,1fr)_auto]' : 'grid-cols-[1.5rem_minmax(0,1fr)_auto]',
);
const loadingEpisode = ref<string | null>(null);
let rangeSelection = false;

function setRangeSelection(value: boolean): void {
    rangeSelection = value;
}

function selectEpisode(episode: Episode, value: boolean): void {
    emit('selectEpisode', episode, value, rangeSelection);

    rangeSelection = false;
}

function isSelected(episode: Episode): boolean {
    return !!selectable && !!episode.url && selected.includes(episode.url);
}

async function watchEpisode(episode: Episode, event: MouseEvent) {
    const $row = getFocusedTarget(event)?.closest('li');

    loadingEpisode.value = episode.url ?? null;

    try {
        await episode.watch();
    } finally {
        loadingEpisode.value = null;
    }

    await restoreLostFocus(() => $row?.querySelector<HTMLElement>('[tabindex="0"], button'));
    await EpisodesSync.completeShowIfFinished(show);
}

async function watchSeason(event: MouseEvent): Promise<void> {
    const isPointerClick = event.detail > 0;

    await runBulkOperation({
        items: unwatchedEpisodes.value,
        operation: (episode) => episode.watch(),
        successMessage: (count) => translate('shows.bulkEdit.watched', count),
    });

    await restoreLostFocus(() => $summary.value, { preventScroll: isPointerClick });
    await EpisodesSync.completeShowIfFinished(show);
}
</script>
