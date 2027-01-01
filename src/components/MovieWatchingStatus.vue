<template>
    <span
        :class="[
            'flex items-center gap-1',
            {
                'text-watched-700 dark:text-watched-400': value === 'watched',
                'text-pending-700 dark:text-pending-400': value === 'pending',
                'text-secondary-text': value === 'dropped',
            },
        ]"
    >
        <i-material-symbols-check v-if="value === 'watched'" class="size-4" />
        <i-ph-archive-fill v-else-if="value === 'dropped'" class="size-4" />
        <i-mdi-clock-outline v-else class="size-4" />
        {{ $t(`movies.${value}`) }}
    </span>
</template>

<script setup lang="ts">
import type { MovieWatchingStatus } from '@/models/WatchAction';

defineProps<{ value: MovieWatchingStatus }>();
</script>
