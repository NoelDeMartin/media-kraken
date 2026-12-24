<template>
    <Page>
        <SectionTitle :level="1" :loading="updating" :menu="menuOptions">
            {{ list.name }} ({{ list.itemUrls.length }})
            <template #actions>
                <div class="flex items-center gap-2">
                    <Button variant="ghost" :title="$t('lists.share.action')" :disabled="updating" @click="share()">
                        <i-ph-share-network class="size-4" />
                        <span class="sr-only">{{ $t('lists.share.action') }}</span>
                    </Button>
                    <Button
                        variant="secondary"
                        :title="$t('lists.addItems.action')"
                        :disabled="updating"
                        @click="addItems()"
                    >
                        <i-mdi-plus class="size-4" />
                        <span class="sr-only sm:not-sr-only">{{ $t('lists.addItems.action') }}</span>
                    </Button>
                </div>
            </template>
        </SectionTitle>
        <Markdown
            v-if="list.description"
            :text="list.description"
            truncate
            class="mt-2 max-w-none wrap-break-word text-gray-700 dark:text-gray-300"
        />
        <ListPersonalItems
            class="mt-4"
            :list
            :disabled="updating"
            @move="(item, target) => runUpdate(list.moveItem(item, target))"
            @remove="(item) => runUpdate(list.removeItems([item]))"
            @add-items="addItems()"
        />
    </Page>
</template>

<script setup lang="ts">
import { translate, UI, useLoading } from '@aerogel/core';
import { LocalFirst } from '@aerogel/plugin-local-first';
import { Router } from '@aerogel/plugin-routing';
import { Solid } from '@aerogel/plugin-solid';
import { computed } from 'vue';
import IconEdit from '~icons/mdi/pencil';
import IconDelete from '~icons/ph/trash';

import ListFormModal from '@/components/modals/ListFormModal.vue';
import ListItemsAddModal from '@/components/modals/ListItemsAddModal.vue';
import ListShareModal from '@/components/modals/ListShareModal.vue';
import { canShareList, forgetListVisibility, unpublishList } from '@/lib/sharing';
import type List from '@/models/List';

const { list } = defineProps<{ list: List }>();
const { loading: updating, run: runUpdate } = useLoading();
const menuOptions = computed(() => [
    {
        label: translate('lists.edit.action'),
        icon: IconEdit,
        click: edit,
    },
    {
        label: translate('lists.delete.action'),
        icon: IconDelete,
        click: deleteList,
    },
]);

async function addItems() {
    await UI.modal(ListItemsAddModal, { list });
}

async function share() {
    await UI.modal(ListShareModal, { list });
}

async function edit() {
    await UI.modal(ListFormModal, { list });
}

async function deleteList() {
    if (
        !(await UI.confirm(translate('lists.delete.title'), translate('lists.delete.message'), {
            acceptVariant: 'danger',
            acceptText: translate('lists.delete.accept'),
        }))
    ) {
        return;
    }

    await runUpdate(async () => {
        await Solid.sessionRestored;

        if (canShareList(list) && (LocalFirst.online || LocalFirst.syncing)) {
            await unpublishList(list);
        }

        await list.delete();
        await forgetListVisibility(list);
    });

    await Router.push('/lists');

    UI.toast(translate('lists.delete.success', { list: list.name }));
}
</script>
