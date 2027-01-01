<template>
    <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatsCard :title="$t('stats.overview.moviesWatched')">
            <span class="text-primary-text text-2xl font-semibold tabular-nums">
                {{ formatNumber(snapshot.counts.movies.watched) }}
            </span>
        </StatsCard>
        <StatsCard :title="$t('stats.overview.moviesWatchTime')">
            <span class="text-primary-text text-2xl font-semibold tabular-nums">
                {{ formatHours(Math.round(snapshot.moviesWatchTimeMinutes / 60)) }}
            </span>
        </StatsCard>
        <StatsCard :title="$t('stats.overview.showsCompleted')">
            <span class="text-primary-text text-2xl font-semibold tabular-nums">
                {{ formatNumber(snapshot.counts.shows.completed) }}
            </span>
        </StatsCard>
        <StatsCard :title="$t('stats.overview.episodesWatched')">
            <span class="text-primary-text text-2xl font-semibold tabular-nums">
                {{ formatNumber(snapshot.episodesWatched) }}
            </span>
        </StatsCard>
    </div>

    <div class="grid gap-4 md:grid-cols-2">
        <StatsCard :title="$t('stats.overview.moviesChart')" title-class="sr-only">
            <ChartDonut :label="$t('stats.overview.moviesChartLabel')" :slices="movieStatusSlices" />
        </StatsCard>
        <StatsCard :title="$t('stats.overview.showsChart')" title-class="sr-only">
            <ChartDonut :label="$t('stats.overview.showsChartLabel')" :slices="showStatusSlices" />
        </StatsCard>
    </div>
</template>

<script setup lang="ts">
import { translate } from '@aerogel/core';
import { computed } from 'vue';

import { formatHours, formatNumber } from '@/lib/formatting';
import type { StatsSnapshot } from '@/lib/snapshot';
import { SHOW_WATCHING_STATUSES } from '@/models/ShowWatching';
import type { ShowWatchingStatus } from '@/models/ShowWatching';
import { MOVIE_WATCHING_STATUSES } from '@/models/WatchAction';
import type { MovieWatchingStatus } from '@/models/WatchAction';

const MOVIE_STATUS_COLORS: Record<MovieWatchingStatus, string> = {
    watched: 'var(--color-watched-500)',
    dropped: 'var(--color-muted-text)',
    pending: 'var(--color-pending-500)',
};

const SHOW_STATUS_COLORS: Record<ShowWatchingStatus, string> = {
    watching: 'var(--color-pending-600)',
    completed: 'var(--color-watched-500)',
    dropped: 'var(--color-muted-text)',
    pending: 'var(--color-pending-300)',
};

const { snapshot } = defineProps<{ snapshot: StatsSnapshot }>();

const movieStatusSlices = computed(() =>
    (Object.keys(MOVIE_WATCHING_STATUSES) as MovieWatchingStatus[]).map((status) => ({
        label: translate(`movies.${status}`),
        value: snapshot.counts.movies[status],
        color: MOVIE_STATUS_COLORS[status],
    })),
);

const showStatusSlices = computed(() =>
    (Object.keys(SHOW_WATCHING_STATUSES) as ShowWatchingStatus[]).map((status) => ({
        label: translate(`shows.statuses.${status}`),
        value: snapshot.counts.shows[status],
        color: SHOW_STATUS_COLORS[status],
    })),
);
</script>
