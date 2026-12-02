<template>
    <section v-if="visibleFollowSuggestions.length > 0">
        <SectionTitle :menu="[{ label: $t('discover.dismiss'), click: () => dismiss() }]">
            {{ $t('discover.followSuggestions') }}
        </SectionTitle>
        <MediaGrid class="mt-4 gap-3" item-width="10rem">
            <article
                v-for="person of visibleFollowSuggestions"
                :key="person.webId"
                class="rounded-card bg-surface flex flex-col items-center gap-2.5 border border-slate-200 p-4 text-center shadow-sm dark:border-white/10"
            >
                <RouterLink
                    :to="{ name: 'profile', query: { webId: person.webId } }"
                    class="flex w-full flex-col items-center gap-2 hover:underline"
                >
                    <SolidAvatar :user="person" class="size-14 shrink-0" />
                    <span class="text-primary-text w-full truncate text-sm font-medium">
                        {{ userDisplayName(person) }}
                    </span>
                </RouterLink>
                <Button
                    size="small"
                    variant="secondary"
                    class="w-full"
                    :loading="pendingFollows.has(person.webId)"
                    @click="followSuggestion(person)"
                >
                    {{ $t('discover.follow') }}
                </Button>
            </article>
        </MediaGrid>
    </section>
</template>

<script setup lang="ts">
import { Errors } from '@aerogel/core';
import { Solid, userDisplayName } from '@aerogel/plugin-solid';
import type { SolidUserProfile } from '@noeldemartin/solid-utils';
import { computed, ref, shallowRef, watch } from 'vue';

import { useFollowing } from '@/lib/composables/useFollowing';
import Discovery from '@/services/Discovery';

let loadId = 0;
const followSuggestions = shallowRef<SolidUserProfile[]>([]);
const pendingFollows = ref(new Set<string>());
const { followees } = useFollowing();
const visibleFollowSuggestions = computed(() =>
    followSuggestions.value.filter((person) => !followees.value.includes(person.webId)),
);

async function loadFollowSuggestions(reset = false): Promise<void> {
    const currentLoadId = ++loadId;
    const isStale = () => currentLoadId !== loadId;

    if (reset) {
        followSuggestions.value = [];
    }

    if (!Solid.isLoggedIn()) {
        return;
    }

    try {
        const loadedFollowSuggestions = await Discovery.fetchFollowSuggestions();

        if (!isStale()) {
            followSuggestions.value = loadedFollowSuggestions;
        }
    } catch (error) {
        if (!isStale()) {
            await Errors.report(error);
        }
    }
}

async function followSuggestion(person: SolidUserProfile): Promise<void> {
    if (pendingFollows.value.has(person.webId)) {
        return;
    }

    pendingFollows.value = new Set(pendingFollows.value).add(person.webId);

    try {
        await Discovery.follow(person.webId);
    } catch (error) {
        await Errors.report(error);
    } finally {
        const next = new Set(pendingFollows.value);
        next.delete(person.webId);
        pendingFollows.value = next;
    }
}

function dismiss(): void {
    Discovery.dismissFollowSuggestions();
    followSuggestions.value = [];
}

watch(
    [() => Solid.user?.webId, () => Solid.isLoggedIn(), followees],
    ([webId, loggedIn], oldValues) => {
        const accountChanged = !oldValues || webId !== oldValues[0] || loggedIn !== oldValues[1];

        void loadFollowSuggestions(accountChanged);
    },
    { immediate: true },
);
</script>
