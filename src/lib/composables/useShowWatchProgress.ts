import { useModel } from '@aerogel/reactivity';
import { computed, type MaybeRefOrGetter } from 'vue';

import { getEpisodesQueue } from '@/lib/episodes';
import type Show from '@/models/Show';

// oxlint-disable-next-line typescript/explicit-module-boundary-types
export function useShowWatchProgress(show: MaybeRefOrGetter<Show>) {
    const { model } = useModel(show, { load: ['watchProgress'] });
    const watchProgress = computed(() => model.value?.watchProgress.value);
    const queue = computed(() => (watchProgress.value ? getEpisodesQueue(watchProgress.value) : null));
    const releasedCount = computed(() => queue.value?.releasedCount ?? null);
    const nextEpisode = computed(() => queue.value?.nextEpisode ?? null);
    const hasNextEpisode = computed(() => !!nextEpisode.value);

    return {
        watchProgress,
        releasedCount,
        nextEpisode,
        hasNextEpisode,
    };
}
