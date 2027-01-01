<template>
    <span :class="renderedClass">
        <i-app-bookmark
            class="size-12"
            :class="{
                'text-watched-200': show.watchingStatus === 'completed',
                'text-pending-200': show.watchingStatus === 'pending' || show.watchingStatus === 'watching',
                'text-gray-200': show.watchingStatus === 'dropped',
            }"
        />
        <ShowPendingEpisodesCount
            v-if="show.watchingStatus === 'watching'"
            :show
            aria-hidden="true"
            class="text-pending-700 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-sm font-bold"
        >
            <template #fallback-loading>
                <i-svg-spinners-180-ring class="size-5 motion-reduce:hidden" />
                <i-mdi-loading class="size-5 motion-safe:hidden" />
            </template>
        </ShowPendingEpisodesCount>
        <i-mdi-clock-outline
            v-else-if="show.watchingStatus === 'pending'"
            class="text-pending-700 absolute top-1/2 left-1/2 size-5 -translate-x-1/2 -translate-y-1/2"
        />
        <i-material-symbols-check
            v-else-if="show.watchingStatus === 'completed'"
            class="text-watched-700 absolute top-1/2 left-1/2 size-6 -translate-x-1/2 -translate-y-1/2"
        />
        <i-ph-archive-fill
            v-else-if="show.watchingStatus === 'dropped'"
            class="absolute top-1/2 left-1/2 size-5 -translate-x-1/2 -translate-y-1/2 text-gray-700"
        />
    </span>
</template>

<script setup lang="ts">
import { classes } from '@aerogel/core';
import { computed } from 'vue';
import type { HTMLAttributes } from 'vue';

import type Show from '@/models/Show';

const { class: className = '' } = defineProps<{ show: Show; class?: HTMLAttributes['class'] }>();
const renderedClass = computed(() => classes('relative drop-shadow-sm pointer-events-none', className));
</script>
