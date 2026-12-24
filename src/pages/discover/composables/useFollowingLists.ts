import { Errors, EventListenerPriorities, useEvent } from '@aerogel/core';
import { Solid, userDisplayName } from '@aerogel/plugin-solid';
import type { SolidUserProfile } from '@noeldemartin/solid-utils';
import { isDevelopment } from '@noeldemartin/utils';
import type { ModelWithUrl } from 'soukai-bis';
import { computed, inject, provide, ref, shallowRef, watch } from 'vue';
import type { ComputedRef, InjectionKey, ShallowRef } from 'vue';

import { useFollowing } from '@/lib/composables/useFollowing';
import type { FollowingListEntry } from '@/lib/recommendations';
import type List from '@/models/List';
import Discovery from '@/services/Discovery';

const FollowingListsKey: InjectionKey<FollowingListsState> = Symbol('FollowingLists');

function createFollowingListsState(): FollowingListsState {
    let sessionId = 0;
    let activeLoads = 0;
    const loadedWebIds = new Set<string>();
    const loadingLists = ref(false);
    const followingLists = shallowRef<FollowingListEntry[]>([]);
    const { followees, loading: loadingFollowees } = useFollowing();
    const loading = computed(() => loadingLists.value || loadingFollowees.value);

    function appendFolloweeLists(owner: SolidUserProfile, lists: ModelWithUrl<List>[]): void {
        const existingUrls = new Set(followingLists.value.map(({ list }) => list.url));
        const newLists = lists.filter((list) => !existingUrls.has(list.url)).map((list) => ({ owner, list }));

        if (newLists.length > 0) {
            followingLists.value = followingLists.value.concat(newLists);
        }
    }

    async function loadFolloweeLists(owner: SolidUserProfile, isStale: () => boolean): Promise<void> {
        try {
            const lists = await Discovery.fetchPublicLists(owner);

            if (isStale()) {
                return;
            }

            appendFolloweeLists(owner, lists);
        } catch (error) {
            if (isStale() || !isDevelopment()) {
                return;
            }

            // oxlint-disable-next-line no-console
            console.error(`Lists shared by ${userDisplayName(owner)} couldn't be loaded`, error);
        }
    }

    async function syncFollowingLists(reset: boolean): Promise<void> {
        if (reset) {
            sessionId++;
            activeLoads = 0;
            loadingLists.value = false;
            loadedWebIds.clear();
            followingLists.value = [];
        }

        const currentFollowees = new Set(followees.value);

        for (const webId of loadedWebIds) {
            if (!currentFollowees.has(webId)) {
                loadedWebIds.delete(webId);
            }
        }

        const filteredLists = followingLists.value.filter(({ owner }) => currentFollowees.has(owner.webId));

        if (filteredLists.length !== followingLists.value.length) {
            followingLists.value = filteredLists;
        }

        const addedWebIds = followees.value.filter((webId) => !loadedWebIds.has(webId));

        if (addedWebIds.length === 0) {
            return;
        }

        addedWebIds.forEach((webId) => loadedWebIds.add(webId));

        const currentSessionId = sessionId;
        const isStale = () => currentSessionId !== sessionId;

        activeLoads++;
        loadingLists.value = true;

        try {
            await Solid.sessionRestored;

            if (isStale()) {
                return;
            }

            const loadedFollowees = await Discovery.fetchFollowees(addedWebIds);

            if (isStale()) {
                return;
            }

            await Promise.all(
                loadedFollowees.map((owner) =>
                    loadFolloweeLists(owner, () => isStale() || !followees.value.includes(owner.webId)),
                ),
            );
        } catch (error) {
            if (!isStale()) {
                addedWebIds.forEach((webId) => loadedWebIds.delete(webId));
                await Errors.report(error);
            }
        } finally {
            if (!isStale()) {
                activeLoads = Math.max(0, activeLoads - 1);
                loadingLists.value = activeLoads > 0;
            }
        }
    }

    watch(
        [() => Solid.user?.webId, () => Solid.isLoggedIn(), followees],
        ([webId, loggedIn], oldValues) => {
            const accountChanged = !oldValues || webId !== oldValues[0] || loggedIn !== oldValues[1];

            void syncFollowingLists(accountChanged);
        },
        { immediate: true },
    );

    useEvent('clear-cache', { priority: EventListenerPriorities.Low }, () => {
        void syncFollowingLists(true);
    });

    return {
        followingLists,
        followees,
        loading,
    };
}

export type { FollowingListEntry };

export interface FollowingListsState {
    followingLists: ShallowRef<FollowingListEntry[]>;
    followees: ComputedRef<string[]>;
    loading: ComputedRef<boolean>;
}

export function provideFollowingLists(): FollowingListsState {
    const state = createFollowingListsState();

    provide(FollowingListsKey, state);

    return state;
}

export function useFollowingLists(): FollowingListsState {
    return inject(FollowingListsKey, () => createFollowingListsState(), true);
}
