<template>
    <article
        class="rounded-card bg-surface relative isolate flex flex-col overflow-hidden border border-slate-200 shadow-sm dark:border-white/10"
    >
        <div
            class="grid aspect-2/1 grid-cols-4 gap-px bg-slate-100 max-sm:aspect-8/3 dark:bg-white/5"
            aria-hidden="true"
        >
            <MediaImage
                v-for="(media, index) of previews"
                :key="media.url ?? index"
                :url="media.posterUrl"
                class="size-full"
            />
            <div
                v-for="index of LIST_PREVIEWS - previews.length"
                :key="`placeholder-${index}`"
                class="size-full bg-slate-50 dark:bg-white/5"
            />
        </div>
        <ListCardVisibilityBadge v-if="showVisibility && list.hasUrl()" :list />
        <div class="flex items-center gap-2 px-3 py-2">
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2 class="text-primary-text truncate font-medium">
                    <RouterLink
                        :to="sharing ? list.shareRoute : list.route"
                        class="group focus-visible:ring-focus focus-visible:ring-offset-background after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2"
                    >
                        {{ list.name }}
                        <span
                            aria-hidden="true"
                            class="pointer-events-none absolute inset-0 bg-black/10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                        />
                    </RouterLink>
                </h2>
                <p class="text-xs text-gray-500 dark:text-gray-400">
                    {{ $t('lists.itemsCount', { count: list.itemUrls.length }) }}
                </p>
            </div>
            <RouterLink
                v-if="owner"
                :to="{
                    name: 'profile',
                    query: {
                        webId: owner.webId,
                        ...(sharing ? { sharing: 'true' } : {}),
                    },
                }"
                :title="ownerLabel"
                class="focus-visible:ring-focus relative z-10 shrink-0 rounded-full transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:outline-none"
            >
                <SolidAvatar :user="owner" aria-hidden="true" class="size-8" />
                <span class="sr-only">{{ ownerLabel }}</span>
            </RouterLink>
        </div>
    </article>
</template>

<script lang="ts">
export const LIST_PREVIEWS = 4;
</script>

<script setup lang="ts">
import { translate } from '@aerogel/core';
import { userDisplayName } from '@aerogel/plugin-solid';
import { computedModel } from '@aerogel/reactivity';
import type { SolidUserProfile } from '@noeldemartin/solid-utils';
import { isTruthy } from '@noeldemartin/utils';
import { computed } from 'vue';

import ListCardVisibilityBadge from '@/components/ListCardVisibilityBadge.vue';
import type List from '@/models/List';

const {
    list: listProp,
    owner,
    showVisibility,
    sharing,
} = defineProps<{
    list: List;
    owner?: SolidUserProfile;
    showVisibility?: boolean;
    sharing?: boolean;
}>();
const list = computedModel(() => listProp);
const ownerLabel = computed(() => owner && translate('lists.by', { name: userDisplayName(owner) }));
const previews = computed(() =>
    list.value.sortedItems
        .slice(0, LIST_PREVIEWS)
        .map((item) => item.media)
        .filter(isTruthy),
);
</script>
