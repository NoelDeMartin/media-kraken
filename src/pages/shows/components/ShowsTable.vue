<template>
    <Table
        v-model:page="page"
        v-model:sort-by="sortBy"
        v-model:selected="selected"
        item-key="url"
        :loading
        :selectable
        :items-label="$t('shows.itemsName')"
    >
        <TableColumn v-if="!selectable" :header="$t('shows.table.actions')" class="w-0 p-1" header-class="sr-only">
            <template #default="{ item }">
                <ShowActionsMenu align="start" :show="item.show">
                    <Button variant="ghost" class="size-10" :title="$t('shows.openActionsMenu')">
                        <i-mdi-dots-vertical class="size-5" />
                        <span class="sr-only">{{ $t('shows.openActionsMenuFor', { show: item.name }) }}</span>
                    </Button>
                </ShowActionsMenu>
            </template>
        </TableColumn>
        <TableColumn :header="$t('shows.table.name')" field="name" sortable>
            <template #default="{ item: show }">
                <span class="flex min-w-40 items-center gap-1.5">
                    <Link class="text-normal min-h-0 text-base leading-snug" :to="show.route">
                        {{ show.name }}
                    </Link>
                    <Tooltip v-if="show.notes" :text="show.notes" markdown>
                        <button type="button" class="flex">
                            <i-material-symbols-description-rounded aria-hidden="true" class="text-muted-text size-4" />
                            <span class="sr-only">{{ $t('media.notes.hasNotes') }}</span>
                        </button>
                    </Tooltip>
                </span>
            </template>
        </TableColumn>
        <TableColumn :header="$t('shows.table.year')" field="releaseYear" sortable />
        <TableColumn :header="$t('shows.table.seasons')" field="numberOfSeasons" sortable>
            <template #default="{ item: show }">
                <span v-if="show.numberOfSeasons">{{ show.numberOfSeasons }}</span>
                <span v-else>-</span>
            </template>
        </TableColumn>
        <TableColumn :header="$t('shows.table.episodes')" field="numberOfEpisodes" sortable>
            <template #default="{ item: show }">
                <span v-if="show.numberOfEpisodes">{{ show.numberOfEpisodes }}</span>
                <span v-else>-</span>
            </template>
        </TableColumn>
        <TableColumn :header="$t('shows.table.genres')" field="genres" class="min-w-48" sortable />
        <TableColumn :header="$t('shows.table.countries')" field="countries" class="min-w-48" sortable />
        <TableColumn :header="$t('shows.table.languages')" field="languages" class="min-w-48" sortable />
        <TableColumn :header="$t('shows.table.status')" field="status" sortable>
            <template #default="{ item: show }">
                <ShowWatchingStatus :value="show.watchingStatus" />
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

import { renderShowTableItem, type ShowTableItem } from '@/lib/shows';
import Show from '@/models/Show';

const { shows, loading, selectable } = defineProps<{ shows: Show[]; loading?: boolean; selectable?: boolean }>();
const selected = defineModel<string[]>('selected', { default: () => [] });
const page = defineModel<number>('page', { default: 1 });
const sortBy = defineModel<SortedColumn<ShowTableItem>[]>('sortBy', { default: () => [] });
const renderedShows = computed(() => shows.map(renderShowTableItem));
const { Table, TableColumn } = useDataTable(renderedShows);
</script>
