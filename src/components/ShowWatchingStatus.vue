<template>
    <span
        :class="[
            'flex items-center gap-1',
            {
                'text-watched-700 dark:text-watched-400': value === 'completed',
                'text-pending-700 dark:text-pending-400': value === 'pending' || value === 'watching',
                'text-secondary-text': value === 'dropped',
            },
        ]"
    >
        <i-material-symbols-check v-if="value === 'completed'" class="size-4" />
        <i-mdi-play-circle-outline v-else-if="value === 'watching'" class="size-4" />
        <i-mdi-clock-outline v-else-if="value === 'pending'" class="size-4" />
        <i-ph-archive-fill v-else class="size-4" />
        {{ $t(`shows.statuses.${value}`) }}
        <slot />
    </span>
</template>

<script setup lang="ts">
import type { ShowWatchingStatus } from '@/models/ShowWatching';

defineProps<{ value: ShowWatchingStatus }>();
</script>
