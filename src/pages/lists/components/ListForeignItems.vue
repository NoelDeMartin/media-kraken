<template>
    <EmptyState v-if="items.length === 0" :title="$t('lists.emptyReadonlyList')" class="mt-8">
        {{ $t('lists.emptyReadonlyListDescription') }}
    </EmptyState>
    <ol v-else class="-mx-4 [counter-reset:list-items] sm:-mx-5">
        <li
            v-for="item of displayItems"
            :key="item.model.url"
            class="before:text-primary-600 flex items-center gap-3 px-2 py-2 [counter-increment:list-items] before:-ml-2 before:w-7 before:shrink-0 before:text-right before:text-lg before:font-semibold before:tabular-nums before:content-[counter(list-items)'.'/''] sm:gap-4 sm:px-3"
        >
            <RouterLink
                v-if="item.resolvedMedia"
                :to="item.resolvedMedia.route"
                tabindex="-1"
                aria-hidden="true"
                class="shrink-0"
            >
                <ListItemPoster :url="item.resolvedMedia.posterUrl ?? item.media?.posterUrl" />
            </RouterLink>
            <button
                v-else-if="!loading && tmdbId(item)"
                type="button"
                tabindex="-1"
                aria-hidden="true"
                class="shrink-0 cursor-pointer"
                @click="viewDetails(item)"
            >
                <ListItemPoster :url="item.media?.posterUrl" />
            </button>
            <ListItemPoster v-else :url="item.media?.posterUrl" :missing="!item.media" />
            <div v-if="item.resolvedMedia || item.media" class="min-w-0 flex-1">
                <Link
                    v-if="item.resolvedMedia"
                    class="text-normal inline-block min-h-0 max-w-full truncate align-top leading-5 font-medium"
                    :to="item.resolvedMedia.route"
                >
                    {{ mediaDisplayName(item.resolvedMedia) }}
                </Link>
                <Link
                    v-else-if="!loading && tmdbId(item)"
                    class="text-normal inline-block min-h-0 max-w-full truncate align-top leading-5 font-medium"
                    @click="viewDetails(item)"
                >
                    {{ mediaDisplayName(item.media!) }}
                </Link>
                <span
                    v-else-if="item.media"
                    class="text-normal inline-block min-h-0 max-w-full truncate align-top leading-5 font-medium"
                >
                    {{ mediaDisplayName(item.media) }}
                </span>
                <ListItemMediaType
                    :movie="isInstanceOf(item.resolvedMedia ?? item.media, Movie)"
                    :release-year="item.resolvedMedia?.releaseYear ?? item.media?.releaseYear"
                />
                <MovieWatchingStatus
                    v-if="isInstanceOf(item.resolvedMedia, Movie)"
                    :value="item.resolvedMedia.watchingStatus"
                    class="mt-1 text-xs sm:hidden"
                />
                <ShowWatchingStatus
                    v-else-if="isInstanceOf(item.resolvedMedia, Show)"
                    :value="item.resolvedMedia.watchingStatus"
                    class="mt-1 text-xs sm:hidden"
                />
                <Button
                    v-else-if="!loading && tmdbId(item)"
                    size="small"
                    variant="secondary"
                    class="mt-1 sm:hidden"
                    @click="viewDetails(item)"
                >
                    <i-mdi-plus class="size-4" />
                    {{ $t('lists.addToCollection') }}
                </Button>
                <span v-else-if="!loading" class="mt-1 block text-xs text-gray-500 sm:hidden dark:text-gray-400">
                    {{ $t('lists.missingFromCollection') }}
                </span>
            </div>
            <ListItemMissingMedia v-else :media-url="item.model.mediaUrl" />
            <MovieWatchingStatus
                v-if="isInstanceOf(item.resolvedMedia, Movie)"
                :value="item.resolvedMedia.watchingStatus"
                class="hidden shrink-0 text-sm sm:flex"
            />
            <ShowWatchingStatus
                v-else-if="isInstanceOf(item.resolvedMedia, Show)"
                :value="item.resolvedMedia.watchingStatus"
                class="hidden shrink-0 text-sm sm:flex"
            />
            <Button
                v-else-if="!loading && tmdbId(item)"
                size="small"
                variant="secondary"
                class="hidden shrink-0 sm:flex"
                @click="viewDetails(item)"
            >
                <i-mdi-plus class="size-4" />
                {{ $t('lists.addToCollection') }}
            </Button>
            <span
                v-else-if="!loading && item.media"
                class="hidden shrink-0 text-sm text-gray-500 sm:inline dark:text-gray-400"
            >
                {{ $t('lists.missingFromCollection') }}
            </span>
        </li>
    </ol>
</template>

<script setup lang="ts">
import { UI } from '@aerogel/core';
import { isInstanceOf } from '@noeldemartin/utils';
import { computed } from 'vue';

import MoviePreviewModal from '@/components/modals/MoviePreviewModal.vue';
import ShowPreviewModal from '@/components/modals/ShowPreviewModal.vue';
import type { ResolvedListItem } from '@/lib/composables/useResolvedListItems';
import { mediaDisplayName } from '@/lib/media';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

const { items, loading } = defineProps<{ items: ResolvedListItem[]; loading?: boolean }>();

const displayItems = computed(() => (loading ? items.map((item) => ({ ...item, resolvedMedia: undefined })) : items));

function tmdbId(item: ResolvedListItem): number | null {
    return item.media?.tmdbId ?? null;
}

async function viewDetails({ media }: ResolvedListItem) {
    if (isInstanceOf(media, Movie)) {
        await UI.modal(MoviePreviewModal, { movie: media });

        return;
    }

    if (isInstanceOf(media, Show)) {
        await UI.modal(ShowPreviewModal, { show: media });
    }
}
</script>
