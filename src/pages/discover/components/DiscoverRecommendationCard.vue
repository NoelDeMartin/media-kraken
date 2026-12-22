<template>
    <article
        class="group/card rounded-card bg-surface relative isolate aspect-2/3 border border-slate-200 shadow-sm dark:border-white/10"
    >
        <MediaImage :url="recommendation.posterUrl" class="rounded-card size-full" />
        <h3>
            <RouterLink
                v-if="pendingRoute"
                :to="pendingRoute"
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
        <span v-if="pendingRoute" class="pointer-events-none absolute -top-1 -right-3.5 z-10 drop-shadow-sm">
            <i-app-bookmark class="size-12 text-blue-200" aria-hidden="true" />
            <i-mdi-clock-outline
                class="absolute top-1/2 left-1/2 size-5 -translate-x-1/2 -translate-y-1/2 text-blue-600"
                aria-hidden="true"
            />
        </span>
        <div v-if="recommendation.badges.length > 0" class="pointer-events-none absolute bottom-2 left-2 z-10">
            <div
                class="pointer-events-auto inline-flex items-center gap-0.5 rounded-full bg-black/65 p-0.5 shadow-sm backdrop-blur-md"
            >
                <Tooltip v-for="badge in recommendation.badges" :key="badge.source.name" :text="badge.reason">
                    <button
                        type="button"
                        class="focus-visible:ring-focus flex size-6 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
                        :class="[badge.source.badgeClass, { 'cursor-pointer': !Browser.supportsHover }]"
                    >
                        <component :is="badge.source.icon" class="size-3.5" aria-hidden="true" />
                        <span class="sr-only">{{ badge.reason }}</span>
                    </button>
                </Tooltip>
            </div>
        </div>
    </article>
</template>

<script setup lang="ts">
import { Browser, UI } from '@aerogel/core';
import { computed } from 'vue';

import MoviePreviewModal from '@/components/modals/MoviePreviewModal.vue';
import ShowPreviewModal from '@/components/modals/ShowPreviewModal.vue';
import type { MediaPreview } from '@/lib/previews';
import type { Recommendation } from '@/lib/recommendations';
import Discovery from '@/services/Discovery';

const { recommendation } = defineProps<{ recommendation: Recommendation }>();

const pendingRoute = computed(() => recommendation.pendingMedia?.route ?? recommendation.pendingRoute);
const canOpenPreview = computed(() => !pendingRoute.value && recommendation.tmdbId !== null);

function openPreview(): void {
    if (recommendation.tmdbId === null) {
        return;
    }

    const preview: MediaPreview = {
        kind: 'preview',
        tmdbId: recommendation.tmdbId,
        title: recommendation.title,
        posterUrl: recommendation.posterUrl,
        releaseYear: recommendation.releaseYear,
        overview: recommendation.overview,
    };

    if (recommendation.mediaType === 'movie') {
        void UI.modal(MoviePreviewModal, { movie: preview });

        return;
    }

    void UI.modal(ShowPreviewModal, { show: preview });
}

function dismiss(): void {
    Discovery.dismissRecommendation(recommendation.id);
}
</script>
