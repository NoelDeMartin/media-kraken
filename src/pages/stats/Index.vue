<template>
    <Page>
        <PageTitle class="sr-only">{{ $t('stats.title') }}</PageTitle>

        <div v-if="!snapshot" class="flex items-center justify-center py-16">
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>

        <div v-else class="flex flex-col gap-4">
            <StatsRankAndTraits :snapshot />
            <StatsOverview :snapshot />
            <StatsMostWatched :snapshot />
            <StatsAchievements :snapshot />
        </div>
    </Page>
</template>

<script setup lang="ts">
import { useStatsSnapshot } from '@/lib/composables/useStatsSnapshot';

const snapshot = useStatsSnapshot();
</script>
