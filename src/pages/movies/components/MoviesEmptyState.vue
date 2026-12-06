<template>
    <EmptyState v-if="emptyCollection" :title="$t('movies.emptyCollection')" class="mt-8">
        {{ $t('movies.emptyCollectionDescription') }}
        <template #actions>
            <Button @click="$events.emit('search:open')">
                <i-mdi-plus class="size-4" />
                {{ $t('movies.emptyCollectionSearch') }}
            </Button>
            <Button variant="secondary" @click="$ui.modal(MediaImportModal)">
                <i-mdi-upload class="size-4" />
                {{ $t('movies.emptyCollectionImport') }}
            </Button>
        </template>
    </EmptyState>
    <EmptyState v-else :title="$t('movies.noResults')" class="mt-8">
        {{ $t('movies.noResultsDescription') }}
        <template #actions>
            <Button variant="secondary" @click="$emit('clearFilters')">
                {{ $t('movies.clearFilters') }}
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
