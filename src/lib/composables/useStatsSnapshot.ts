import { computedModels, useModels } from '@aerogel/reactivity';
import { computed, type ComputedRef } from 'vue';

import { getStatsSnapshot, type StatsSnapshot } from '@/lib/snapshot';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

export function useStatsSnapshot(): ComputedRef<StatsSnapshot | null> {
    const { models: movies, loading: loadingMovies } = useModels(Movie);
    const { models: shows, loading: loadingShows } = useModels(Show);
    const loading = computed(() => loadingMovies.value || loadingShows.value);

    return computedModels(
        [Movie, Show],
        () => {
            if (loading.value) {
                return null;
            }

            return getStatsSnapshot(movies.value, shows.value);
        },
        { watchComputedAttributes: ['credits', 'watchedEpisodes'], cacheKey: 'stats' },
    );
}
