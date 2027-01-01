<template>
    <article class="rounded-card border-divider relative isolate aspect-4/3 overflow-hidden border shadow-sm">
        <MediaImage :url="show.backdropUrl || show.posterUrl" class="size-full" />
        <div
            class="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-black/85 via-black/45 to-transparent"
        />
        <RouterLink :to="show.route" tabindex="-1" aria-hidden="true" class="group">
            <div
                class="absolute inset-0 bg-black/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
            <span class="absolute inset-0"></span>
        </RouterLink>
        <span
            v-if="hasNextEpisode"
            class="bg-pending-200 text-pending-700 pointer-events-none absolute top-2.5 right-2.5 flex items-center justify-center rounded-full text-xs font-semibold shadow-sm"
            :class="{
                'px-2.5 py-1': !hasPendingEpisodes,
                'size-7': hasPendingEpisodes,
            }"
        >
            {{ hasPendingEpisodes ? releasedCount : $t('shows.upcomingEpisodeIn', { days: nextEpisodeIn }) }}
        </span>
        <div class="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2.5 px-3.5 py-3">
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2 class="min-w-0">
                    <RouterLink
                        :to="show.route"
                        :title="show.name"
                        class="focus-visible:ring-focus block truncate text-sm leading-tight font-semibold tracking-tight text-white drop-shadow-xs hover:underline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-black/60 focus-visible:outline-hidden"
                    >
                        {{ show.name }}
                    </RouterLink>
                </h2>
                <p :title="nextEpisodeLabel" class="truncate text-xs leading-snug font-normal text-white/80">
                    {{ nextEpisodeLabel }}
                </p>
            </div>
            <Button
                v-if="hasPendingEpisodes"
                variant="outline"
                size="icon"
                class="hover:bg-watched-700 hover:ring-watched-600 -mr-1 shrink-0 bg-black/25 text-white ring-white/45 backdrop-blur-xs transition-colors hover:text-white"
                :disabled="watchingEpisode"
                @click="watchNextEpisode($event)"
            >
                <i-material-symbols-check class="size-5" />
                <span class="sr-only">{{
                    $t('shows.watchEpisodeName', { episode: `${show.name} ${nextEpisodeLabel}` })
                }}</span>
            </Button>
            <span
                v-else-if="hasNextEpisode"
                class="-mr-1 flex size-10 shrink-0 items-center justify-center text-white/80"
            >
                <i-mdi-clock-outline class="size-5" />
            </span>
        </div>
    </article>
</template>

<script setup lang="ts">
import { getFocusedTarget, translate, useLoading } from '@aerogel/core';
import { DAY_MILLISECONDS } from '@noeldemartin/utils';
import { computed, nextTick } from 'vue';

import { useShowWatchProgress } from '@/lib/composables/useShowWatchProgress';
import { NOW } from '@/lib/time';
import type Show from '@/models/Show';
import EpisodesSync from '@/services/EpisodesSync';

const { show } = defineProps<{ show: Show }>();
const { loading: watchingEpisode, run: runWatchEpisode } = useLoading({ min: 0 });
const { releasedCount, nextEpisode, hasNextEpisode } = useShowWatchProgress(() => show);
const hasPendingEpisodes = computed(() => (releasedCount.value ?? 0) > 0);
const nextEpisodeIn = computed(
    () =>
        nextEpisode.value?.publishedAt && Math.ceil((nextEpisode.value.publishedAt.getTime() - NOW) / DAY_MILLISECONDS),
);
const nextEpisodeLabel = computed(() =>
    hasNextEpisode.value && nextEpisode.value
        ? translate('shows.nextEpisode', {
              season: nextEpisode.value.seasonNumber,
              number: nextEpisode.value.episodeNumber,
              name: nextEpisode.value.name,
          })
        : translate('shows.noUpcomingEpisodes'),
);

function holdFocusInTitle(event: MouseEvent): () => void {
    const $button = getFocusedTarget(event);
    const $title = $button?.closest('article')?.querySelector<HTMLElement>('h2 a');

    $title?.focus();

    return () => {
        if ($title && document.activeElement === $title) {
            $button?.focus();
        }
    };
}

async function watchNextEpisode(event: MouseEvent) {
    const episodeUrl = nextEpisode.value?.url;

    if (!episodeUrl) {
        return;
    }

    const restoreButtonFocus = holdFocusInTitle(event);

    try {
        await runWatchEpisode(async () => {
            const seasons = await show.loadRelationIfUnloaded('seasons');
            const season = seasons?.find(({ episodeUrls }) => episodeUrls.includes(episodeUrl));
            const episodes = await season?.loadRelationIfUnloaded('episodes');

            await episodes?.find(({ url }) => url === episodeUrl)?.watch();
        });
    } finally {
        await nextTick();

        restoreButtonFocus();
    }

    await EpisodesSync.completeShowIfFinished(show);
}
</script>
