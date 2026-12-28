<template>
    <Modal :title="$t('discover.manageFollows.title')" wrapper-class="sm:max-w-lg" fullscreen-on-mobile>
        <div class="bg-surface sticky top-0 z-10 -mx-4 px-4 pt-1 pb-2">
            <Form :form class="flex items-end gap-2" @submit="follow()">
                <Input
                    name="webId"
                    :label="atproto ? $t('discover.manageFollows.handle') : $t('discover.manageFollows.webId')"
                    label-class="sr-only"
                    :placeholder="
                        atproto
                            ? $t('discover.manageFollows.handlePlaceholder')
                            : $t('discover.manageFollows.webIdPlaceholder')
                    "
                    class="min-w-0 flex-1"
                    :disabled="adding"
                    @update:model-value="error = null"
                />
                <Button
                    submit
                    :disabled="!form.webId.trim() || adding"
                    :loading="adding && addingWebId === form.webId.trim()"
                >
                    {{ $t('discover.manageFollows.add') }}
                </Button>
            </Form>
            <p v-if="error" class="mt-2 text-sm text-red-600 dark:text-red-400">
                {{ error }}
            </p>
        </div>

        <div
            v-if="loadingFollowees || loadingProfiles || (loadingFriends && items.length === 0)"
            class="py-8 text-center"
        >
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <EmptyState v-else-if="items.length === 0" :title="$t('discover.manageFollows.empty')">
            <template v-if="suggestions.length > 0" #default>
                {{
                    friendSuggestions.length > 0
                        ? $t('discover.manageFollows.friendsSuggestion')
                        : $t('discover.manageFollows.creatorSuggestion')
                }}
            </template>
            <template v-if="suggestions.length > 0" #actions>
                <FollowSuggestionCard
                    v-for="suggestion of suggestions"
                    :key="suggestion.webId"
                    :web-id="suggestion.webId"
                    :profile="suggestion.profile"
                    :loading="addingWebId === suggestion.webId"
                    :disabled="adding"
                    class="max-w-sm"
                    @follow="follow(suggestion.webId)"
                    @open="close()"
                />
            </template>
        </EmptyState>
        <template v-else>
            <ul class="mt-2 divide-y divide-gray-200 dark:divide-white/10">
                <li v-for="item of items" :key="item.webId" class="flex items-center gap-3 py-2.5">
                    <RouterLink
                        :to="item.profileRoute"
                        tabindex="-1"
                        aria-hidden="true"
                        class="shrink-0"
                        @click="close()"
                    >
                        <SolidAvatar v-if="item.profile" :user="item.profile" class="size-9" />
                        <div
                            v-else
                            class="flex size-9 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/10"
                        >
                            <i-ph-user class="size-5" />
                        </div>
                    </RouterLink>
                    <div class="min-w-0 flex-1">
                        <RouterLink
                            :to="item.profileRoute"
                            class="text-primary-text block truncate text-sm font-medium hover:underline"
                            @click="close()"
                        >
                            {{ item.name }}
                        </RouterLink>
                        <span v-if="item.profile" class="block truncate text-xs text-gray-500 dark:text-gray-400">
                            {{ item.profile.handle ? `@${item.profile.handle}` : item.webId }}
                        </span>
                    </div>
                    <Button
                        type="button"
                        size="small"
                        variant="secondary"
                        :loading="unfollowingWebId === item.webId"
                        :disabled="Boolean(unfollowingWebId)"
                        @click="unfollow(item.webId)"
                    >
                        {{ $t('discover.manageFollows.unfollow') }}
                    </Button>
                </li>
            </ul>
            <section v-if="friendSuggestions.length > 0" class="mt-4">
                <h3 class="text-sm font-medium text-gray-500 dark:text-gray-400">
                    {{ $t('discover.manageFollows.suggestions') }}
                </h3>
                <div class="mt-2 flex flex-col gap-2">
                    <FollowSuggestionCard
                        v-for="suggestion of friendSuggestions"
                        :key="suggestion.webId"
                        :web-id="suggestion.webId"
                        :profile="suggestion.profile"
                        :loading="addingWebId === suggestion.webId"
                        :disabled="adding"
                        @follow="follow(suggestion.webId)"
                        @open="close()"
                    />
                </div>
            </section>
        </template>
    </Modal>
</template>

<script setup lang="ts">
import { Errors, translate, useForm, useModal } from '@aerogel/core';
import { Solid, userDisplayName } from '@aerogel/plugin-solid';
import type { SolidUserProfile } from '@noeldemartin/solid-utils';
import { computed, reactive, ref, shallowRef, watch } from 'vue';
import { z } from 'zod';

import { atproto } from '@/lib/atproto';
import { useFollowing } from '@/lib/composables/useFollowing';
import { useFollowSuggestions } from '@/lib/composables/useFollowSuggestions';
import { sortByLocale } from '@/lib/media';
import Discovery from '@/services/Discovery';

const CREATOR_WEBID = 'https://noeldemartin.solidcommunity.net/profile/card#me';

let activeProfileLoads = 0;
const { close } = useModal();
const { followees, isFollowing, loading: loadingFollowees } = useFollowing();
const profiles = reactive(new Map<string, SolidUserProfile | null>());
const loadingProfiles = ref(false);
const addingWebId = ref<string | null>(null);
const adding = computed(() => addingWebId.value !== null);
const unfollowingWebId = ref<string | null>(null);
const error = ref<string | null>(null);
const form = useForm({ webId: z.string().default('') });
const suggestCreator = computed(() => !atproto && Solid.user?.webId !== CREATOR_WEBID);
const creatorProfile = shallowRef<SolidUserProfile | null>(null);
const { suggestions: friends, loading: loadingFriends } = useFollowSuggestions();
const friendSuggestions = computed(() => friends.value.map((friend) => ({ webId: friend.webId, profile: friend })));
const suggestions = computed(() => {
    if (friendSuggestions.value.length > 0) {
        return friendSuggestions.value;
    }

    if (loadingFollowees.value || loadingFriends.value || followees.value.length > 0 || !suggestCreator.value) {
        return [];
    }

    return [{ webId: CREATOR_WEBID, profile: creatorProfile.value }];
});

const items = computed(() =>
    sortByLocale(
        followees.value.map((webId) => {
            const profile = profiles.get(webId) ?? null;

            return {
                webId,
                profile,
                name: profile ? userDisplayName(profile) : webId,
                profileRoute: { name: 'profile', query: { webId } },
            };
        }),
        (item) => item.name,
    ),
);

async function follow(suggestedWebId?: string): Promise<void> {
    const fromForm = suggestedWebId === undefined;
    const webId = (suggestedWebId ?? form.webId).trim();

    if (!webId || adding.value) {
        return;
    }

    error.value = null;

    if (!atproto && !['http:', 'https:'].includes(URL.parse(webId)?.protocol ?? '')) {
        error.value = translate('discover.manageFollows.invalidWebId');

        return;
    }

    if (webId === Solid.user?.webId) {
        error.value = translate('discover.manageFollows.cannotFollowSelf');

        return;
    }

    if (isFollowing(webId)) {
        error.value = translate('discover.manageFollows.alreadyFollowing');

        return;
    }

    addingWebId.value = webId;

    try {
        const profile = await Solid.getUserProfile(webId, { shallow: true }).catch(() => null);

        if (!profile) {
            error.value = translate(
                atproto ? 'discover.manageFollows.handleNotFound' : 'discover.manageFollows.profileNotFound',
            );

            return;
        }

        if (profile.webId === Solid.user?.webId) {
            error.value = translate('discover.manageFollows.cannotFollowSelf');

            return;
        }

        if (isFollowing(profile.webId)) {
            error.value = translate('discover.manageFollows.alreadyFollowing');

            return;
        }

        profiles.set(profile.webId, profile);
        await Discovery.follow(profile.webId);

        if (fromForm) {
            form.reset();
        }
    } catch (err) {
        await Errors.report(err);
    } finally {
        addingWebId.value = null;
    }
}

async function unfollow(webId: string): Promise<void> {
    if (unfollowingWebId.value) {
        return;
    }

    unfollowingWebId.value = webId;

    try {
        await Discovery.unfollow(webId);
    } catch (err) {
        await Errors.report(err);
    } finally {
        unfollowingWebId.value = null;
    }
}

watch(
    followees,
    async (urls, _, onCleanup) => {
        const missing = urls.filter((url) => !profiles.has(url));

        if (missing.length === 0) {
            return;
        }

        let cancelled = false;

        onCleanup(() => {
            cancelled = true;
        });

        activeProfileLoads++;
        loadingProfiles.value = true;

        try {
            const loaded = await Discovery.fetchFollowees(missing);

            if (cancelled) {
                return;
            }

            const loadedByWebId = new Map(loaded.map((profile) => [profile.webId, profile]));

            for (const url of missing) {
                profiles.set(url, loadedByWebId.get(url) ?? null);
            }
        } catch (err) {
            if (!cancelled) {
                await Errors.report(err);
            }
        } finally {
            activeProfileLoads = Math.max(0, activeProfileLoads - 1);
            loadingProfiles.value = activeProfileLoads > 0;
        }
    },
    { immediate: true },
);

watch(
    () => suggestions.value.some(({ webId }) => webId === CREATOR_WEBID),
    async (suggestingCreator) => {
        if (!suggestingCreator || creatorProfile.value) {
            return;
        }

        creatorProfile.value = await Solid.getUserProfile(CREATOR_WEBID, { shallow: true }).catch(() => null);
    },
    { immediate: true },
);
</script>
