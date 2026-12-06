<template>
    <EmptyState v-if="emptyCollection" :title="$t('shows.emptyCollection')" class="mt-8">
        {{ $t('shows.emptyCollectionDescription') }}
        <template #actions>
            <Button @click="$events.emit('search:open')">
                <i-mdi-plus class="size-4" />
                {{ $t('shows.emptyCollectionSearch') }}
            </Button>
            <Button variant="secondary" @click="$ui.modal(MediaImportModal)">
                <i-mdi-upload class="size-4" />
                {{ $t('shows.emptyCollectionImport') }}
            </Button>
        </template>
    </EmptyState>
    <EmptyState v-else :title="$t('shows.noResults')" class="mt-8">
        {{ $t('shows.noResultsDescription') }}
        <template #actions>
            <Button variant="secondary" @click="$emit('clearFilters')">
                {{ $t('shows.clearFilters') }}
            </Button>
        </template>
    </EmptyState>
</template>

<script setup lang="ts">
import { Button } from '@aerogel/core';

import MediaImportModal from '@/components/modals/MediaImportModal.vue';

defineEmits<{ clearFilters: [] }>();
defineProps<{ emptyCollection: boolean }>();
</script>
