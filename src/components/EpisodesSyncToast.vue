<template>
    <ToastRoot
        :key="finished ? 'result' : 'progress'"
        :open
        type="background"
        :duration="finished ? undefined : Infinity"
        class="bg-surface text-primary-text order-last mb-0! flex w-96 max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl p-3 shadow-lg ring-1 ring-black/10 not-last:mt-4 dark:ring-white/10"
        @update:open="$event || close()"
    >
        <template v-if="sync">
            <i-ph-television-simple class="text-success-600 dark:text-success-400 size-6 shrink-0" aria-hidden="true" />
            <div class="min-w-0 flex-1 text-sm">
                <p class="font-medium">{{ message }}</p>
                <p v-if="!finished && sync.total > 0" class="text-primary-text/70 text-xs tabular-nums">
                    {{ $t('shows.episodesSync.progress', { completed: sync.completed, total: sync.total }) }}
                </p>
                <ProgressBar
                    v-if="sync.status === 'running'"
                    :progress="sync.completed / Math.max(sync.total, 1)"
                    class="h-1.5"
                    filled-class="bg-success-600 dark:bg-success-400"
                />
            </div>
            <div v-if="!finished" class="flex">
                <Button variant="ghost" size="icon" :title="toggleLabel" @click="toggle()">
                    <i-ic-baseline-pause v-if="sync.status === 'running'" class="size-5" />
                    <i-ic-baseline-play-arrow v-else class="size-5" />
                    <span class="sr-only">{{ toggleLabel }}</span>
                </Button>
                <Button
                    v-if="sync.status === 'paused'"
                    variant="ghost"
                    size="icon"
                    :title="$t('shows.episodesSync.dismiss')"
                    @click="$episodesSync.dismiss()"
                >
                    <i-ph-x class="size-4" />
                    <span class="sr-only">{{ $t('shows.episodesSync.dismiss') }}</span>
                </Button>
            </div>
        </template>
    </ToastRoot>
</template>

<script setup lang="ts">
import { translate } from '@aerogel/core';
import { ToastRoot } from 'reka-ui';
import { computed } from 'vue';

import EpisodesSync from '@/services/EpisodesSync';

defineProps<{ message?: string }>();

const sync = computed(() => EpisodesSync.progress);
const finished = computed(() => sync.value?.status === 'completed');
const open = computed(() => !!sync.value);
const message = computed(() => {
    switch (sync.value?.status) {
        case 'running':
            return translate('shows.episodesSync.running');
        case 'paused':
            return translate('shows.episodesSync.paused');
        default:
            return translate('shows.episodesSync.updated', sync.value?.updated ?? 0);
    }
});

const toggleLabel = computed(() =>
    sync.value?.status === 'running' ? translate('shows.episodesSync.pause') : translate('shows.episodesSync.resume'),
);

function toggle(): void {
    void (sync.value?.status === 'running' ? EpisodesSync.pause() : EpisodesSync.resume());
}

function close(): void {
    if (sync.value?.status === 'running') {
        return;
    }

    EpisodesSync.dismiss();
}
</script>
