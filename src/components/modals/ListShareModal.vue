<template>
    <Modal :title="$t('lists.share.title')" wrapper-class="sm:max-w-lg">
        <template v-if="!shareableList">
            <p class="text-muted-text text-sm">
                {{ $solid.hasLoggedIn() ? $t('lists.share.disconnected') : $t('lists.share.guest') }}
            </p>
            <div class="mt-4 flex justify-end gap-2">
                <Button variant="secondary" @click="close()">{{ $t('ui.cancel') }}</Button>
                <Button :disabled="$episodesSync.running" @click="connect()">
                    {{ $solid.hasLoggedIn() ? $t('lists.share.reconnect') : $t('lists.share.connect') }}
                </Button>
            </div>
        </template>
        <div v-else class="flex flex-col gap-4">
            <div
                v-if="error"
                role="alert"
                class="bg-danger-50 text-danger-700 dark:bg-danger-950/50 dark:text-danger-300 rounded-md p-3 text-sm"
            >
                <p>{{ $t(error.message) }}</p>
                <div class="mt-3 flex flex-wrap gap-2">
                    <Button variant="danger" @click="retry()">
                        {{ $t('lists.share.retry') }}
                    </Button>
                    <Button variant="secondary" @click="$errors.inspect(error.source)">
                        {{ $t('lists.share.errorDetails') }}
                    </Button>
                </div>
            </div>
            <div v-if="!visibility && !error" class="py-8 text-center">
                <LoadingIndicator :label="$t('lists.share.loading')" />
            </div>
            <RadioGroupRoot
                v-if="visibility"
                :model-value="visibility"
                :disabled="updating"
                :aria-label="$t('lists.share.visibility')"
                class="flex flex-col gap-2"
                @update:model-value="(value) => update(value as ListVisibility)"
            >
                <RadioGroupItem
                    v-for="(icon, option) of LIST_VISIBILITY_ICONS"
                    :key="option"
                    :value="option"
                    class="group data-[state=checked]:border-primary-500 data-[state=checked]:bg-primary-50 border-divider not-data-[state=checked]:enabled:hover:bg-hover flex cursor-pointer items-start gap-3 rounded-md border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <component
                        :is="icon"
                        class="group-data-[state=checked]:text-primary-accent text-muted-text mt-0.5 size-5 shrink-0"
                    />
                    <span class="min-w-0 flex-1">
                        <span class="text-primary-text block text-sm font-medium">
                            {{ $t(`lists.share.${option}`) }}
                        </span>
                        <span class="text-muted-text block text-sm">
                            {{ $t(`lists.share.${option}Description`) }}
                        </span>
                    </span>
                    <span class="text-primary-accent size-5 shrink-0 self-center">
                        <template v-if="updating && pendingVisibility === option">
                            <i-svg-spinners-90-ring-with-bg class="size-5 motion-reduce:hidden" />
                            <i-mdi-loading class="size-5 motion-safe:hidden" />
                        </template>
                        <RadioGroupIndicator v-else as-child>
                            <i-mdi-check class="size-5" />
                        </RadioGroupIndicator>
                    </span>
                </RadioGroupItem>
            </RadioGroupRoot>
            <div
                v-if="visibility && visibility !== 'private'"
                class="bg-surface-muted flex items-center gap-2 rounded-md p-1 pl-3"
            >
                <span class="text-secondary-text min-w-0 flex-1 truncate text-sm" :title="shareUrl">
                    {{ shareUrl }}
                </span>
                <div class="flex">
                    <ShareButton variant="ghost" :title="list.name" :url="shareUrl" />
                    <Button variant="ghost" :title="$t('lists.share.copyUrl')" @click="copyShareUrl()">
                        <i-ph-copy-bold class="size-4" />
                        <span class="sr-only">{{ $t('lists.share.copyUrl') }}</span>
                    </Button>
                </div>
            </div>
        </div>
    </Modal>
</template>

<script setup lang="ts">
import { copyToClipboard, translate, UI, useModal } from '@aerogel/core';
import { AccountLoginModal } from '@aerogel/plugin-local-first';
import { routeUrl } from '@aerogel/plugin-routing';
import { Solid } from '@aerogel/plugin-solid';
import { RadioGroupIndicator, RadioGroupItem, RadioGroupRoot } from 'reka-ui';
import type { ModelWithUrl } from 'soukai-bis';
import { computed, ref, watch } from 'vue';

import { LIST_VISIBILITY_ICONS } from '@/lib/icons';
import { canShareList, fetchListVisibility, updateListVisibility } from '@/lib/sharing';
import type { ListVisibility } from '@/lib/sharing';
import type List from '@/models/List';

const { list } = defineProps<{ list: List }>();
const { close } = useModal();
const shareableList = computed(() => (canShareList(list) ? list : null));
const visibility = ref<ListVisibility | null>(null);
const pendingVisibility = ref<ListVisibility | null>(null);
const updating = computed(() => !!pendingVisibility.value);
const shareUrl = computed(() => routeUrl(list.shareRoute).href);
const error = ref<{ message: string; source: unknown; retry(): Promise<void> } | null>(null);

async function connect() {
    await close();

    if (Solid.hasLoggedIn()) {
        await Solid.reconnect({ force: true });

        return;
    }

    await UI.modal(AccountLoginModal);
}

async function copyShareUrl() {
    if (await copyToClipboard(shareUrl.value)) {
        UI.toast(translate('lists.share.urlCopied'));
    }
}

async function retry() {
    const failedOperation = error.value?.retry;

    error.value = null;

    await failedOperation?.();
}

async function fetchVisibility() {
    if (!shareableList.value) {
        return;
    }

    try {
        visibility.value = await fetchListVisibility(shareableList.value);
    } catch (fetchError) {
        error.value = { message: 'lists.share.fetchError', source: fetchError, retry: fetchVisibility };
    }
}

async function ensureListOwner(targetList: ModelWithUrl<List>) {
    if (targetList.owner) {
        return;
    }

    await targetList.update({ owner: Solid.requireUser().webId });
}

async function update(newVisibility: ListVisibility) {
    const targetList = shareableList.value;

    if (!targetList || newVisibility === visibility.value) {
        return;
    }

    error.value = null;
    pendingVisibility.value = newVisibility;

    try {
        await ensureListOwner(targetList);
        await updateListVisibility(targetList, newVisibility);

        visibility.value = newVisibility;
    } catch (updateError) {
        error.value = {
            message: 'lists.share.updateError',
            source: updateError,
            retry: () => update(newVisibility),
        };
    } finally {
        pendingVisibility.value = null;
    }
}

watch(shareableList, () => fetchVisibility(), { immediate: true });
</script>
