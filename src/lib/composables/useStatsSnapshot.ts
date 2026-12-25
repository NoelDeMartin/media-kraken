import { useCache } from '@aerogel/core';
import { useModels } from '@aerogel/reactivity';
import { debounce } from '@noeldemartin/utils';
import { computed, onScopeDispose, watch, type ComputedRef } from 'vue';

import { getMovieSnapshot, getShowSnapshot, summarizeSnapshots, type StatsSnapshot } from '@/lib/snapshot';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

export function useStatsSnapshot(): ComputedRef<StatsSnapshot | null> {
    const { value: cachedSnapshot } = useCache<StatsSnapshot | null>('stats', { defaultValue: null });
    const {
        models: movies,
        loading: loadingMovies,
        loaded: loadedMovies,
    } = useModels(Movie, {
        load: ['credits'],
        map: getMovieSnapshot,
    });
    const {
        models: shows,
        loading: loadingShows,
        loaded: loadedShows,
    } = useModels(Show, {
        load: ['credits', 'watchProgress'],
        map: getShowSnapshot,
    });
    const loaded = computed(() => loadedMovies.value && loadedShows.value);
    const hasLiveModels = computed(
        () => (loadedMovies.value || movies.value.length > 0) && (loadedShows.value || shows.value.length > 0),
    );
    const liveSnapshot = computed(() =>
        loadingMovies.value || loadingShows.value ? null : summarizeSnapshots(movies.value, shows.value),
    );

    const saveSnapshot = debounce((snapshot: StatsSnapshot) => {
        cachedSnapshot.value = snapshot;
    }, 500);

    watch(
        [liveSnapshot, loaded],
        ([snapshot, isComplete]) => {
            if (!snapshot || !isComplete) {
                saveSnapshot.cancel();

                return;
            }

            saveSnapshot(snapshot);
        },
        { immediate: true },
    );

    onScopeDispose(() => saveSnapshot.cancel());

    return computed(() =>
        hasLiveModels.value
            ? (liveSnapshot.value ?? cachedSnapshot.value)
            : (cachedSnapshot.value ?? liveSnapshot.value),
    );
}
