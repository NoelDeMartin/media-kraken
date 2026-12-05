<template>
    <div v-if="emptyCollection" class="mt-8 text-center text-gray-600 dark:text-gray-400">
        <i18n-t keypath="movies.emptyCollection" tag="span" scope="global">
            <template #search>
                <Link @click="$events.emit('search:open')">
                    {{ $t('movies.emptyCollectionSearch') }}
                </Link>
            </template>
        </i18n-t>
    </div>
    <div v-else class="mt-8 flex flex-col items-center gap-3 text-center text-gray-600 dark:text-gray-400">
        {{ $t('movies.noResults') }}

        <Button variant="secondary" @click="$emit('clearFilters')">
            {{ $t('movies.clearFilters') }}
        </Button>
    </div>
</template>

<script setup lang="ts">
import { Button, Link } from '@aerogel/core';

defineEmits<{ clearFilters: [] }>();
defineProps<{ emptyCollection: boolean }>();
</script>
