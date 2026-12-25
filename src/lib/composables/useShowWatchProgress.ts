import { useModel } from '@aerogel/reactivity';
import { arraySorted } from '@noeldemartin/utils';
import { computed, type MaybeRefOrGetter } from 'vue';

import { hasUpcomingEpisodes } from '@/lib/episodes';
import Episode from '@/models/Episode';
import type Show from '@/models/Show';

// oxlint-disable-next-line typescript/explicit-module-boundary-types
export function useShowWatchProgress(show: MaybeRefOrGetter<Show>) {
    const { model } = useModel(show, { load: ['watchProgress'] });
    const watchProgress = computed(() => model.value?.watchProgress.value);
    const upcomingUnreleased = computed(() =>
        watchProgress.value
            ? arraySorted(
                  watchProgress.value.unreleasedEpisodes.filter(({ publishedAt }) => Episode.isUpcoming(publishedAt)),
                  'publishedAt',
              )
            : null,
    );
    const releasedCount = computed(() => {
        if (!watchProgress.value || !upcomingUnreleased.value) {
            return null;
        }

        const newlyReleased = upcomingUnreleased.value.filter(({ publishedAt }) =>
            Episode.isReleased(publishedAt),
        ).length;

        return watchProgress.value.releasedPendingCount + newlyReleased;
    });
    const nextEpisode = computed(() => {
        if (!watchProgress.value || !upcomingUnreleased.value) {
            return null;
        }

        return watchProgress.value.nextReleasedEpisode ?? upcomingUnreleased.value[0] ?? null;
    });
    const hasUpcoming = computed(() => (watchProgress.value ? hasUpcomingEpisodes(watchProgress.value) : false));

    return {
        watchProgress,
        releasedCount,
        nextEpisode,
        hasUpcoming,
    };
}
