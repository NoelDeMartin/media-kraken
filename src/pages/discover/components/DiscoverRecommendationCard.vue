<template>
    <article
        class="group/card rounded-card bg-surface relative isolate aspect-2/3 border border-slate-200 shadow-sm dark:border-white/10"
    >
        <MediaImage :url="recommendation.posterUrl" class="rounded-card size-full" />
        <h3>
            <RouterLink
                v-if="recommendation.pendingMedia"
                :to="recommendation.pendingMedia.route"
                :title="recommendation.title"
                class="group focus-visible:ring-focus focus-visible:ring-offset-background rounded-card absolute inset-0 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
                <div
                    class="rounded-card absolute inset-0 bg-black/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                <span class="sr-only">
                    {{ recommendation.title }} ({{ $t('discover.recommendations.inWatchlist') }})
                </span>
            </RouterLink>
            <button
                v-else-if="canOpenPreview"
                type="button"
                :title="recommendation.title"
                class="group focus-visible:ring-focus focus-visible:ring-offset-background rounded-card absolute inset-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                @click="openPreview()"
            >
                <div
                    class="rounded-card absolute inset-0 bg-black/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                <span class="sr-only">{{ recommendation.title }}</span>
            </button>
            <span v-else class="sr-only">{{ recommendation.title }}</span>
        </h3>
        <button
            type="button"
            :title="$t('discover.recommendations.dismiss')"
            class="focus-visible:ring-focus hover:bg-primary-600/90 absolute top-2 left-2 z-20 inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/65 px-2 py-1 text-[11px] font-medium text-white/95 ring-1 ring-white/15 backdrop-blur-md transition-all duration-200 hover:text-white focus-visible:ring-2 focus-visible:outline-none [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within/card:opacity-100 [@media(hover:hover)]:group-hover/card:opacity-100"
            @click.stop="dismiss()"
        >
            <i-ph-eye-slash class="size-3.5 shrink-0" aria-hidden="true" />
            <span aria-hidden="true">{{ $t('discover.recommendations.hide') }}</span>
            <span class="sr-only">{{ $t('discover.recommendations.dismiss') }}: {{ recommendation.title }}</span>
        </button>
        <span
            v-if="recommendation.pendingMedia"
            class="pointer-events-none absolute -top-1 -right-3.5 z-10 drop-shadow-sm"
        >
            <i-app-bookmark class="size-12 text-blue-200" aria-hidden="true" />
            <i-mdi-clock-outline
                class="absolute top-1/2 left-1/2 size-5 -translate-x-1/2 -translate-y-1/2 text-blue-600"
                aria-hidden="true"
            />
        </span>
        <TooltipProvider v-if="recommendation.badges.length > 0" :delay-duration="150">
            <div class="pointer-events-none absolute bottom-2 left-2 z-10">
                <div
                    class="pointer-events-auto inline-flex items-center gap-0.5 rounded-full bg-black/65 p-0.5 shadow-sm backdrop-blur-md"
                >
                    <component :is="badgeDetails.Root" v-for="badge in recommendation.badges" :key="badge.source.name">
                        <component :is="badgeDetails.Trigger" as-child>
                            <button
                                type="button"
                                class="focus-visible:ring-focus flex size-6 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
                                :class="[badge.source.badgeClass, { 'cursor-pointer': !Browser.supportsHover }]"
                            >
                                <component :is="badge.source.icon" class="size-3.5" aria-hidden="true" />
                                <span class="sr-only">{{ badge.reason }}</span>
                            </button>
                        </component>
                        <component :is="badgeDetails.Portal">
                            <component
                                :is="badgeDetails.Content"
                                side="top"
                                :side-offset="8"
                                :collision-padding="8"
                                class="z-50 max-w-56 rounded-md bg-gray-900 px-2.5 py-1.5 text-xs leading-snug text-white shadow-md focus:outline-none dark:bg-gray-800"
                            >
                                {{ badge.reason }}
                                <component :is="badgeDetails.Arrow" class="fill-gray-900 dark:fill-gray-800" />
                            </component>
                        </component>
                    </component>
                </div>
            </div>
        </TooltipProvider>
    </article>
</template>

<script setup lang="ts">
import { Browser, UI } from '@aerogel/core';
import {
    PopoverArrow,
    PopoverContent,
    PopoverPortal,
    PopoverRoot,
    PopoverTrigger,
    TooltipArrow,
    TooltipContent,
    TooltipPortal,
    TooltipProvider,
    TooltipRoot,
    TooltipTrigger,
} from 'reka-ui';
import { computed } from 'vue';

import MoviePreviewModal from '@/components/modals/MoviePreviewModal.vue';
import ShowPreviewModal from '@/components/modals/ShowPreviewModal.vue';
import type { Recommendation } from '@/lib/recommendations';
import type Movie from '@/models/Movie';
import type Show from '@/models/Show';
import Discovery from '@/services/Discovery';
import type { TMDBMovie, TMDBShow } from '@/services/TMDB';

const { recommendation } = defineProps<{ recommendation: Recommendation }>();

const badgeDetails = computed(() =>
    Browser.supportsHover
        ? {
              Root: TooltipRoot,
              Trigger: TooltipTrigger,
              Portal: TooltipPortal,
              Content: TooltipContent,
              Arrow: TooltipArrow,
          }
        : {
              Root: PopoverRoot,
              Trigger: PopoverTrigger,
              Portal: PopoverPortal,
              Content: PopoverContent,
              Arrow: PopoverArrow,
          },
);

const canOpenPreview = computed(
    () =>
        !recommendation.pendingMedia &&
        Boolean(recommendation.tmdbMedia || (recommendation.listMedia && recommendation.tmdbId !== null)),
);

function openPreview(): void {
    const media = recommendation.tmdbMedia ?? recommendation.listMedia;

    if (!media) {
        return;
    }

    if (recommendation.mediaType === 'movie') {
        void UI.modal(MoviePreviewModal, { movie: media as TMDBMovie | Movie });

        return;
    }

    void UI.modal(ShowPreviewModal, { show: media as TMDBShow | Show });
}

function dismiss(): void {
    Discovery.dismissRecommendation(recommendation.id);
}
</script>
