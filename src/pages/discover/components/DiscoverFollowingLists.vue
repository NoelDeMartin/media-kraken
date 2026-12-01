<template>
    <section>
        <SectionTitle>
            <i-ph-users-three class="size-6" />
            {{ $t('discover.followingLists') }}
            <template #actions>
                <Button
                    variant="secondary"
                    size="small"
                    :title="$t('discover.manageFollows.action')"
                    @click="$ui.modal(FollowsModal)"
                >
                    <i-ph-users class="size-4" />
                    <span class="sr-only sm:not-sr-only">{{ $t('discover.manageFollows.action') }}</span>
                </Button>
            </template>
        </SectionTitle>
        <div
            v-if="(loading || loadingFollowees) && followingLists.length === 0"
            class="flex items-center justify-center py-16"
        >
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <p v-else-if="followingLists.length === 0" class="mt-8 text-center text-gray-600 dark:text-gray-400">
            {{ followees.length === 0 ? $t('discover.noFollowing') : $t('discover.noLists') }}
        </p>
        <MediaGrid v-else class="mt-4" item-width="16rem">
            <ListCard v-for="{ owner, list } of sortedFollowingLists" :key="list.url" :list :owner />
        </MediaGrid>
    </section>
</template>

<script setup lang="ts">
import { Errors } from '@aerogel/core';
import { Solid, userDisplayName } from '@aerogel/plugin-solid';
import type { SolidUserProfile } from '@noeldemartin/solid-utils';
import { isDevelopment } from '@noeldemartin/utils';
import type { ModelWithUrl } from 'soukai-bis';
import { computed, ref, shallowRef, watch } from 'vue';

import FollowsModal from '@/components/modals/FollowsModal.vue';
import { useFollowing } from '@/lib/composition/following';
import { sortByLocale } from '@/lib/media';
import type List from '@/models/List';
import Discovery from '@/services/Discovery';

let sessionId = 0;
let activeLoads = 0;
const loadedWebIds = new Set<string>();
const loading = ref(false);
const followingLists = shallowRef<{ owner: SolidUserProfile; list: ModelWithUrl<List> }[]>([]);
const { followees, loading: loadingFollowees } = useFollowing();
const sortedFollowingLists = computed(() => sortByLocale(followingLists.value, ({ list }) => list.name));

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
        loadedWebIds.clear();
        followingLists.value = [];
    }

    const currentFollowees = new Set(followees.value);

    for (const webId of loadedWebIds) {
        if (!currentFollowees.has(webId)) {
            loadedWebIds.delete(webId);
        }
    }

    followingLists.value = followingLists.value.filter(({ owner }) => currentFollowees.has(owner.webId));

    const addedWebIds = followees.value.filter((webId) => !loadedWebIds.has(webId));

    if (addedWebIds.length === 0) {
        return;
    }

    addedWebIds.forEach((webId) => loadedWebIds.add(webId));

    const currentSessionId = sessionId;
    const isStale = () => currentSessionId !== sessionId;

    activeLoads++;
    loading.value = true;

    try {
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
            loading.value = activeLoads > 0;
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
</script>
