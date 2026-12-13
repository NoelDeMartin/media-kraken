<template>
    <Page>
        <SectionTitle :level="1" class="flex-wrap gap-x-2 gap-y-1">
            {{ list.name }}
            <template #actions>
                <ListAuthor :list :fallback="foreign" sharing />
            </template>
        </SectionTitle>
        <Markdown
            v-if="list.description"
            :text="list.description"
            truncate
            class="mt-2 max-w-none wrap-break-word text-gray-700 dark:text-gray-300"
        />
        <ListSharedItems class="mt-4" :list :foreign />
    </Page>
</template>

<script setup lang="ts">
import type List from '@/models/List';

defineProps<{ list: List; foreign?: boolean }>();
</script>
