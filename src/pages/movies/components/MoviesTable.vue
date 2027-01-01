<template>
    <Table
        v-model:page="page"
        v-model:sort-by="sortBy"
        v-model:selected="selected"
        item-key="url"
        :loading
        :selectable
        :items-label="$t('movies.itemsName')"
    >
        <TableColumn v-if="!selectable" :header="$t('movies.table.actions')" class="w-0 p-1" header-class="sr-only">
            <template #default="{ item }">
                <MovieActionsMenu align="start" :movie="item.movie">
                    <Button variant="ghost" class="size-10" :title="$t('movies.openActionsMenu')">
                        <i-mdi-dots-vertical class="size-5" />
                        <span class="sr-only">{{ $t('movies.openActionsMenuFor', { movie: item.title }) }}</span>
                    </Button>
                </MovieActionsMenu>
            </template>
        </TableColumn>
        <TableColumn :header="$t('movies.table.title')" field="title" sortable>
            <template #default="{ item: movie }">
                <span class="flex min-w-40 items-center gap-1.5">
                    <Link class="text-normal min-h-0 text-base leading-snug" :to="movie.route">
                        {{ movie.title }}
                    </Link>
                    <Tooltip v-if="movie.notes" :text="movie.notes" markdown>
                        <button type="button" class="flex">
                            <i-material-symbols-description-rounded aria-hidden="true" class="text-muted-text size-4" />
                            <span class="sr-only">{{ $t('media.notes.hasNotes') }}</span>
                        </button>
                    </Tooltip>
                </span>
            </template>
        </TableColumn>
        <TableColumn :header="$t('movies.table.year')" field="releaseYear" sortable />
        <TableColumn :header="$t('movies.table.duration')" field="runtimeMinutes" sortable>
            <template #default="{ item: movie }">
                <span v-if="movie.runtimeMinutes">{{ formatDuration({ minutes: movie.runtimeMinutes }) }}</span>
                <span v-else>-</span>
            </template>
        </TableColumn>
        <TableColumn :header="$t('movies.table.genres')" field="genres" class="min-w-48" sortable />
        <TableColumn :header="$t('movies.table.countries')" field="countries" class="min-w-48" sortable />
        <TableColumn :header="$t('movies.table.languages')" field="languages" class="min-w-48" sortable />
        <TableColumn :header="$t('movies.table.watched')" field="watchedAt" class="whitespace-nowrap" sortable>
            <template #default="{ item: movie }">
                <span v-if="movie.watchDates.length > 0" class="flex flex-col">
                    <span v-for="(date, index) in movie.watchDates" :key="index">
                        {{ date ? formatDate(date) : $t('movies.unknownWatchDate') }}
                    </span>
                </span>
                <span v-else>-</span>
            </template>
        </TableColumn>
        <TableColumn :header="$t('media.rating.label')" field="rating" sortable>
            <template #default="{ item }">
                <MediaRating v-if="item.rating !== null" :model-value="item.rating" size="sm" readonly />
                <span v-else>-</span>
            </template>
        </TableColumn>

        <template v-if="$slots.empty" #empty>
            <slot name="empty" />
        </template>
    </Table>
</template>

<script setup lang="ts">
import { useDataTable } from '@aerogel/core';
import type { SortedColumn } from '@aerogel/core';
import { computed } from 'vue';

import { formatDate, formatDuration } from '@/lib/formatting';
import { renderMovieTableItem, type MovieTableItem } from '@/lib/movies';
import Movie from '@/models/Movie';

const { movies, loading, selectable } = defineProps<{ movies: Movie[]; loading?: boolean; selectable?: boolean }>();
const selected = defineModel<string[]>('selected', { default: () => [] });
const page = defineModel<number>('page', { default: 1 });
const sortBy = defineModel<SortedColumn<MovieTableItem>[]>('sortBy', { default: () => [] });
const renderedMovies = computed(() => movies.map(renderMovieTableItem));
const { Table, TableColumn } = useDataTable(renderedMovies);
</script>
