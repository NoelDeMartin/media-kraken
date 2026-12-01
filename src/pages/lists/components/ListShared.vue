<template>
    <Page>
        <div class="flex-1">
            <SectionTitle :level="1">
                {{ list.name }}
                <template #actions>
                    <ListAuthor :list :fallback="foreign" sharing />
                </template>
            </SectionTitle>
            <Markdown
                v-if="list.description"
                :text="list.description"
                class="mt-2 max-w-none wrap-break-word text-gray-700 dark:text-gray-300"
            />
            <ListSharedItems class="mt-4" :list :foreign />
        </div>
        <SharingFooter />
    </Page>
</template>

<script setup lang="ts">
import type List from '@/models/List';

defineProps<{ list: List; foreign?: boolean }>();
</script>
