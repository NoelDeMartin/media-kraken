import { Browser, Errors } from '@aerogel/core';
import { debounce, fail } from '@noeldemartin/utils';
import { computed, ref, shallowRef, toRaw, watch } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

import type { Media } from '@/lib/media';
import Movie from '@/models/Movie';
import Show from '@/models/Show';
import type { ShowWatchingStatus } from '@/models/ShowWatching';
import type { MovieWatchingStatus } from '@/models/WatchAction';
import TMDB, { type TMDBSearchResult } from '@/services/TMDB';

export type SearchResult = Media;

export interface CollectionSearchEntry<TStatus extends string = MovieWatchingStatus | ShowWatchingStatus> {
    status: TStatus;
    route: RouteLocationRaw;
}

export interface MediaSearchResult {
    media: SearchResult;
    collectionEntry?: CollectionSearchEntry;
}

// oxlint-disable-next-line typescript/explicit-module-boundary-types
export function useMediaSearch(options: { initialQuery?: string } = {}) {
    const query = ref(options.initialQuery ?? '');
    const trimmedQuery = computed(() => query.value.trim());
    const loading = ref(false);
    const results = shallowRef<SearchResult[]>([]);
    const tmdbResults = new WeakMap<SearchResult, TMDBSearchResult>();
    const updateSearch = debounce(async (searchQuery: string, isCurrent: () => boolean) => {
        try {
            const queriedResults = await TMDB.search(searchQuery);

            if (!isCurrent()) {
                return;
            }

            results.value = queriedResults.map((tmdb) => {
                const model =
                    tmdb.media_type === 'movie'
                        ? Movie.fromTMDB(tmdb, { posterSize: 'small', mintUrl: true })
                        : Show.fromTMDB(tmdb, { posterSize: 'small', mintUrl: true });

                tmdbResults.set(model, tmdb);

                return model;
            });
        } catch (error) {
            if (!isCurrent()) {
                return;
            }

            results.value = [];

            void Errors.report(error);
        } finally {
            if (isCurrent()) {
                loading.value = false;
            }
        }
    }, 350);

    function getTMDBResult(result: SearchResult): TMDBSearchResult {
        return tmdbResults.get(toRaw(result)) ?? fail<TMDBSearchResult>('Result not found');
    }

    watch(
        [trimmedQuery, () => Browser.online ?? false],
        ([newQuery, online], _, onCleanup) => {
            if (!online || newQuery.length === 0) {
                results.value = [];
                loading.value = false;

                return;
            }

            let active = true;
            onCleanup(() => {
                active = false;
                updateSearch.cancel();
            });

            loading.value = true;
            updateSearch(newQuery, () => active && online);
        },
        { immediate: true },
    );

    return { query, trimmedQuery, loading, results, getTMDBResult };
}
