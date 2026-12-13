<template>
    <Page>
        <SectionTitle :level="1" class="flex-wrap gap-x-2 gap-y-1" :loading>
            {{ list.name }}
            <template #actions>
                <ListAuthor :list fallback />
            </template>
        </SectionTitle>
        <Markdown
            v-if="list.description"
            :text="list.description"
            truncate
            class="mt-2 max-w-none wrap-break-word text-gray-700 dark:text-gray-300"
        />
        <ListForeignItems class="mt-4" :items :loading />
    </Page>
</template>

<script setup lang="ts">
import { useResolvedListItems } from '@/lib/composables/useResolvedListItems';
import type List from '@/models/List';

const { list } = defineProps<{ list: List }>();
const { items, loading } = useResolvedListItems(() => list, { foreign: true });
</script>
