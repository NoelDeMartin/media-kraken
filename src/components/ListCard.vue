<template>
    <article
        class="rounded-card bg-surface border-divider relative isolate flex flex-col overflow-hidden border shadow-sm"
    >
        <div class="bg-surface-muted grid aspect-2/1 grid-cols-4 gap-px max-sm:aspect-8/3" aria-hidden="true">
            <MediaImage
                v-for="(media, index) of previews"
                :key="media.url ?? index"
                :url="media.posterUrl"
                class="size-full"
            />
            <div
                v-for="index of LIST_PREVIEWS - previews.length"
                :key="`placeholder-${index}`"
                class="bg-surface/50 size-full"
            />
        </div>
        <ListCardVisibilityBadge v-if="showVisibility && list.hasUrl()" :list />
        <div class="flex items-center gap-2 px-3 py-2">
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2 class="text-primary-text truncate font-medium">
                    <RouterLink
                        :to="sharing ? list.shareRoute : list.route"
                        class="group focus-visible:ring-focus focus-visible:ring-offset-background after:absolute after:inset-0 focus-visible:outline-hidden focus-visible:after:ring-2"
                    >
                        {{ list.name }}
                        <span
                            aria-hidden="true"
                            class="pointer-events-none absolute inset-0 bg-black/10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                        />
                    </RouterLink>
                </h2>
                <p class="text-muted-text text-xs">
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
                class="focus-visible:ring-focus relative z-10 shrink-0 rounded-full transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:outline-hidden"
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
import type { SolidUserProfile } from '@noeldemartin/solid-utils';
import { isTruthy } from '@noeldemartin/utils';
import { computed } from 'vue';

import ListCardVisibilityBadge from '@/components/ListCardVisibilityBadge.vue';
import type List from '@/models/List';

const { list, owner, showVisibility, sharing } = defineProps<{
    list: List;
    owner?: SolidUserProfile;
    showVisibility?: boolean;
    sharing?: boolean;
}>();
const ownerLabel = computed(() => owner && translate('lists.by', { name: userDisplayName(owner) }));
const previews = computed(() =>
    list.sortedItems
        .slice(0, LIST_PREVIEWS)
        .map((item) => item.media)
        .filter(isTruthy),
);
</script>
