<template>
    <div v-if="owner || (loaded && fallback)" class="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <template v-if="owner">
            <RouterLink :to="profileRoute" tabindex="-1" aria-hidden="true" class="shrink-0">
                <SolidAvatar :user="owner" class="size-6" />
            </RouterLink>
            <i18n-t keypath="lists.createdBy" tag="span" scope="global">
                <template #name>
                    <RouterLink :to="profileRoute" class="hover:underline">
                        {{ userDisplayName(owner) }}
                    </RouterLink>
                </template>
            </i18n-t>
        </template>
        <template v-else>
            <i-ph-users-three class="size-4 shrink-0" />
            {{ $t('lists.createdBySomeoneElse') }}
        </template>
    </div>
</template>

<script setup lang="ts">
import { userDisplayName } from '@aerogel/plugin-solid';
import type { SolidUserProfile } from '@noeldemartin/solid-utils';
import { computed, ref, watch } from 'vue';

import { fetchListOwner } from '@/lib/sharing';
import type List from '@/models/List';

const { list, sharing } = defineProps<{ list: List; fallback?: boolean; sharing?: boolean }>();
const owner = ref<SolidUserProfile | null>(null);
const loaded = ref(false);
const profileRoute = computed(() => ({
    name: 'profile',
    query: {
        webId: owner.value?.webId,
        ...(sharing ? { sharing: 'true' } : {}),
    },
}));

watch(
    [() => list.owner, () => list.url],
    async (_, __, onCleanup) => {
        let cancelled = false;

        onCleanup(() => (cancelled = true));

        loaded.value = false;
        owner.value = null;

        const listOwner = await fetchListOwner(list);

        if (cancelled) {
            return;
        }

        owner.value = listOwner;
        loaded.value = true;
    },
    { immediate: true },
);
</script>
