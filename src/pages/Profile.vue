<template>
    <NotFound v-if="notFound" />
    <Page v-else-if="!profile" class="items-center justify-center">
        <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
    </Page>
    <Page v-else>
        <header class="flex items-center gap-4">
            <SolidAvatar :user="profile" class="size-16 shrink-0 sm:size-20" />
            <div class="flex min-w-0 flex-col gap-1">
                <PageTitle class="truncate">{{ userDisplayName(profile) }}</PageTitle>
                <a
                    :href="profile.handle ? `https://bsky.app/profile/${profile.webId}` : profile.webId"
                    target="_blank"
                    rel="noopener"
                    class="truncate text-sm text-gray-500 hover:underline dark:text-gray-400"
                >
                    {{ profile.handle ? `@${profile.handle}` : profile.webId }}
                </a>
                <div class="mt-1 flex flex-wrap items-center gap-2">
                    <Button
                        v-if="isSelf && !$solid.backend"
                        size="small"
                        variant="secondary"
                        @click="$solid.editProfile()"
                    >
                        <i-ph-pencil-simple class="size-4 shrink-0" />
                        {{ $t('profile.edit.action') }}
                    </Button>
                    <Button
                        v-else-if="!isSelf && following"
                        size="small"
                        variant="secondary"
                        :loading="updatingFollow"
                        @click="unfollowProfile()"
                    >
                        <i-ph-user-check class="size-4 shrink-0" />
                        {{ $t('profile.following') }}
                    </Button>
                    <Button v-else-if="!isSelf" size="small" :loading="updatingFollow" @click="followProfile()">
                        {{ $t('profile.follow') }}
                    </Button>
                </div>
            </div>
        </header>
        <h2 class="sr-only">
            {{ $t('profile.lists') }}
        </h2>
        <div v-if="loadingLists && lists.length === 0" class="flex items-center justify-center py-16">
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <EmptyState v-else-if="lists.length === 0" :title="$t('profile.noLists')">
            {{ isSelf ? $t('profile.noListsSelfDescription') : $t('profile.noListsDescription') }}
            <template v-if="isSelf" #actions>
                <Button variant="secondary" route="lists.index">
                    {{ $t('profile.noListsSelfLink') }}
                </Button>
            </template>
        </EmptyState>
        <MediaGrid v-else class="mt-8" item-width="16rem">
            <ListCard v-for="list of sortedLists" :key="list.url" :list :sharing />
        </MediaGrid>
    </Page>
</template>

<script setup lang="ts">
import { Errors, translate, UI } from '@aerogel/core';
import { NotFound } from '@aerogel/plugin-routing';
import { Solid, userDisplayName } from '@aerogel/plugin-solid';
import type { SolidUserProfile } from '@noeldemartin/solid-utils';
import { isDevelopment } from '@noeldemartin/utils';
import type { ModelWithUrl } from 'soukai-bis';
import { computed, ref, shallowRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import { useFollowing } from '@/lib/composables/useFollowing';
import { sortByLocale } from '@/lib/media';
import type List from '@/models/List';
import Discovery from '@/services/Discovery';

const route = useRoute();
const sharing = computed(() => route.query.sharing === 'true');
const webId = computed(() => {
    const queryWebId = route.query.webId;

    return (typeof queryWebId === 'string' && queryWebId) || Solid.user?.webId || null;
});
const profile = shallowRef<SolidUserProfile | null>(null);
const notFound = ref(false);
const lists = shallowRef<ModelWithUrl<List>[]>([]);
const loadingLists = ref(false);
const updatingFollow = ref(false);
const sortedLists = computed(() => sortByLocale(lists.value, (list) => list.name));
const isSelf = computed(() => !!profile.value && profile.value.webId === Solid.user?.webId);
const { isFollowing } = useFollowing();
const following = computed(() => !!profile.value && isFollowing(profile.value.webId));

async function runFollowUpdate(action: (url: string) => Promise<unknown>): Promise<void> {
    if (!profile.value || updatingFollow.value) {
        return;
    }

    updatingFollow.value = true;

    try {
        await action(profile.value.webId);
    } catch (error) {
        await Errors.report(error);
    } finally {
        updatingFollow.value = false;
    }
}

async function followProfile(): Promise<void> {
    await runFollowUpdate((url) => Discovery.follow(url));
}

async function unfollowProfile(): Promise<void> {
    if (!profile.value || updatingFollow.value) {
        return;
    }

    const name = userDisplayName(profile.value);
    const confirmed = await UI.confirm(
        translate('profile.unfollow.title', { name }),
        translate('profile.unfollow.message', { name }),
        {
            acceptVariant: 'danger',
            acceptText: translate('profile.unfollow.confirm'),
        },
    );

    if (!confirmed) {
        return;
    }

    await runFollowUpdate((url) => Discovery.unfollow(url));
}

async function fetchProfile(url: string): Promise<SolidUserProfile | null> {
    if (url === Solid.user?.webId) {
        return Solid.user;
    }

    return Solid.getUserProfile(url, { shallow: true }).catch(() => null);
}

async function loadLists(user: SolidUserProfile, isStale: () => boolean): Promise<void> {
    loadingLists.value = true;

    try {
        const userLists = await Discovery.fetchPublicLists(user);

        if (!isStale()) {
            lists.value = userLists;
        }
    } catch (error) {
        if (isStale() || !isDevelopment()) {
            return;
        }

        // oxlint-disable-next-line no-console
        console.error(`Lists shared by ${userDisplayName(user)} couldn't be loaded`, error);
    } finally {
        if (!isStale()) {
            loadingLists.value = false;
        }
    }
}

watch(
    () => Solid.user,
    (user) => {
        if (user && user.webId === webId.value) {
            profile.value = user;
        }
    },
);

watch(
    [webId, () => Solid.isLoggedIn()],
    async ([url], [previousUrl], onCleanup) => {
        let stale = false;
        const isStale = () => stale;

        onCleanup(() => (stale = true));

        if (url !== previousUrl) {
            profile.value = null;
            lists.value = [];
        }

        loadingLists.value = false;
        notFound.value = false;

        if (!url) {
            notFound.value = true;

            return;
        }

        const user = await fetchProfile(url);

        if (isStale()) {
            return;
        }

        if (!user) {
            notFound.value = true;

            return;
        }

        profile.value = user;

        await loadLists(user, isStale);
    },
    { immediate: true },
);
</script>
