<template>
    <Modal :title="$t('discover.manageFollows.title')" wrapper-class="sm:max-w-lg">
        <Form :form class="flex items-end gap-2" @submit="follow()">
            <Input
                name="webId"
                :label="$t('discover.manageFollows.webId')"
                label-class="sr-only"
                :placeholder="$t('discover.manageFollows.webIdPlaceholder')"
                class="min-w-0 flex-1"
                :disabled="adding"
                @update:model-value="error = null"
            />
            <Button submit :disabled="!form.webId.trim() || adding" :loading="adding">
                <i-ph-user-plus class="size-4" />
                {{ $t('discover.manageFollows.add') }}
            </Button>
        </Form>
        <p v-if="error" class="mt-2 text-sm text-red-600 dark:text-red-400">
            {{ error }}
        </p>

        <div v-if="loadingFollowees || loadingProfiles" class="py-8 text-center">
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <p v-else-if="items.length === 0" class="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
            {{ $t('discover.manageFollows.empty') }}
        </p>
        <ul v-else class="mt-4 max-h-80 divide-y divide-gray-200 overflow-y-auto dark:divide-white/10">
            <li v-for="item of items" :key="item.webId" class="flex items-center gap-3 py-2.5">
                <SolidAvatar v-if="item.profile" :user="item.profile" class="size-9 shrink-0" />
                <div
                    v-else
                    class="flex size-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/10"
                >
                    <i-ph-user class="size-5" />
                </div>
                <div class="min-w-0 flex-1">
                    <RouterLink
                        :to="{ name: 'profile', query: { webId: item.webId } }"
                        class="text-primary-text block truncate text-sm font-medium hover:underline"
                        @click="close()"
                    >
                        {{ item.name }}
                    </RouterLink>
                    <span v-if="item.profile" class="block truncate text-xs text-gray-500 dark:text-gray-400">
                        {{ item.webId }}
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
    </Modal>
</template>

<script setup lang="ts">
import { Errors, translate, useForm, useModal } from '@aerogel/core';
import { Solid, userDisplayName } from '@aerogel/plugin-solid';
import type { SolidUserProfile } from '@noeldemartin/solid-utils';
import { computed, reactive, ref, watch } from 'vue';
import { z } from 'zod';

import { useFollowing } from '@/lib/composables/useFollowing';
import { sortByLocale } from '@/lib/media';
import Discovery from '@/services/Discovery';

const { close } = useModal();
const { followees, isFollowing, loading: loadingFollowees } = useFollowing();
const profiles = reactive(new Map<string, SolidUserProfile | null>());
const loadingProfiles = ref(false);
const adding = ref(false);
const unfollowingWebId = ref<string | null>(null);
const error = ref<string | null>(null);
const form = useForm({ webId: z.string().default('') });

const items = computed(() =>
    sortByLocale(
        followees.value.map((webId) => {
            const profile = profiles.get(webId) ?? null;

            return {
                webId,
                profile,
                name: profile ? userDisplayName(profile) : webId,
            };
        }),
        (item) => item.name,
    ),
);

async function follow(): Promise<void> {
    const webId = form.webId.trim();

    if (!webId || adding.value) {
        return;
    }

    error.value = null;

    let parsedUrl: URL;

    try {
        parsedUrl = new URL(webId);
    } catch {
        error.value = translate('discover.manageFollows.invalidWebId');

        return;
    }

    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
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

    adding.value = true;

    try {
        const profile = await Solid.getUserProfile(webId, { shallow: true }).catch(() => null);

        if (!profile) {
            error.value = translate('discover.manageFollows.profileNotFound');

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
        form.reset();
    } catch (err) {
        await Errors.report(err);
    } finally {
        adding.value = false;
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

let activeProfileLoads = 0;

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
</script>
