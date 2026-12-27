import { useModels } from '@aerogel/reactivity';

import { hasNextEpisode } from '@/lib/episodes';
import { getWatchingSortKeys } from '@/lib/shows';
import Show from '@/models/Show';

// oxlint-disable-next-line typescript/explicit-module-boundary-types
export function useWatchingShows() {
    return useModels(Show, {
        load: ['watching', 'watchProgress'],
        where: (show) =>
            show.watchingStatus === 'watching' &&
            !!show.watchProgress.value &&
            hasNextEpisode(show.watchProgress.value),
        orderBy: getWatchingSortKeys,
        direction: 'desc',
        cacheKey: 'upcomingShows',
    });
}
