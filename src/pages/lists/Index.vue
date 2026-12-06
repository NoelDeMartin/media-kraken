<template>
    <Page>
        <SectionTitle :level="1">
            {{ $t('lists.title') }} ({{ sortedLists.length }})
            <template #actions>
                <div class="flex items-center gap-2">
                    <Button
                        v-if="$solid.hasLoggedIn()"
                        variant="ghost"
                        :title="$t('profile.share.action')"
                        @click="$ui.modal(ProfileShareModal)"
                    >
                        <i-ph-share-network class="size-4" />
                        <span class="sr-only">{{ $t('profile.share.action') }}</span>
                    </Button>
                    <Button variant="secondary" @click="create()">
                        <i-mdi-plus class="size-4" />
                        {{ $t('lists.create.button') }}
                    </Button>
                </div>
            </template>
        </SectionTitle>
        <div v-if="loading" class="flex items-center justify-center py-16">
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <EmptyState v-else-if="sortedLists.length === 0" :title="$t('lists.empty')" class="mt-8">
            {{ $t('lists.emptyDescription') }}
            <template #actions>
                <Button @click="create()">
                    <i-mdi-plus class="size-4" />
                    {{ $t('lists.create.button') }}
                </Button>
            </template>
        </EmptyState>
        <MediaGrid v-else class="mt-4" item-width="16rem">
            <ListCard v-for="list of sortedLists" :key="list.url" :list :show-visibility="$solid.hasLoggedIn()" />
        </MediaGrid>
    </Page>
</template>

<script setup lang="ts">
import { translate, UI } from '@aerogel/core';
import { Router } from '@aerogel/plugin-routing';
import { useModels } from '@aerogel/reactivity';
import { computed } from 'vue';

import ListFormModal from '@/components/modals/ListFormModal.vue';
import ProfileShareModal from '@/components/modals/ProfileShareModal.vue';
import { sortByLocale } from '@/lib/media';
import List from '@/models/List';

const { models: lists, loading } = useModels(List);
const sortedLists = computed(() => sortByLocale(lists.value, (list) => list.name));

async function create() {
    const { list } = await UI.modal(ListFormModal);

    if (!list) {
        return;
    }

    UI.toast(translate('lists.created', { list: list.name }));

    await Router.push(list.route);
}
</script>
