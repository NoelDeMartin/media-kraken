<template>
    <span
        :class="[
            'flex items-center gap-1',
            {
                'text-green-700 dark:text-green-400': value === 'watched',
                'text-blue-700 dark:text-blue-400': value === 'pending',
                'text-gray-700 dark:text-gray-300': value === 'dropped',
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
