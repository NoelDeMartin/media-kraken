<template>
    <Modal :title="$t('media.synchronizeAll')" wrapper-class="sm:max-w-md">
        <div v-if="loading" class="py-8 text-center">
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <Form v-else :form @submit="submit()">
            <p class="text-sm leading-relaxed text-gray-700 dark:text-gray-300">
                {{ summary }}
            </p>
            <div v-if="media.length > 0" class="mt-4">
                <Checkbox name="force" :label="$t('media.synchronizeModal.force')" />
                <p class="mt-1 pl-6 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                    {{ $t(`media.synchronizeModal.forceDescription.${type}`, { total: media.length }) }}
                </p>
            </div>
            <div class="mt-6 flex justify-end gap-2">
                <Button type="button" variant="secondary" @click="close()">
                    {{ $t('ui.cancel') }}
                </Button>
                <Button submit :disabled="!canSubmit">
                    {{ $t('media.synchronizeModal.submit') }}
                </Button>
            </div>
        </Form>
    </Modal>
</template>

<script setup lang="ts">
import { translate, UI, useForm, useModal } from '@aerogel/core';
import { isTruthy } from '@noeldemartin/utils';
import { computed, onMounted, ref, shallowRef } from 'vue';
import { z } from 'zod';

import SynchronizeMedia from '@/jobs/SynchronizeMedia';
import type { Media } from '@/lib/media';
import Catalog from '@/services/Catalog';

const { media, type } = defineProps<{
    media: Media[];
    type: 'movies' | 'shows';
}>();
const { close } = useModal();
const form = useForm({ force: z.boolean().default(false) });
const loading = ref(true);
const pending = shallowRef<Media[]>([]);
const itemsToSync = computed(() => (form.force ? media : pending.value));
const canSubmit = computed(() => !loading.value && itemsToSync.value.length > 0);
const summary = computed(() => {
    if (media.length === 0) {
        return translate(`media.synchronizeModal.empty.${type}`);
    }

    if (pending.value.length === 0) {
        return translate(`media.synchronizeModal.upToDate.${type}`, { total: media.length });
    }

    if (pending.value.length === 1) {
        return translate(`media.synchronizeModal.pendingOne.${type}`, { total: media.length });
    }

    return translate(`media.synchronizeModal.pending.${type}`, {
        count: pending.value.length,
        total: media.length,
    });
});

function submit() {
    if (!canSubmit.value) {
        return;
    }

    const items = itemsToSync.value;
    const force = form.force;

    close();

    UI.runJob(new SynchronizeMedia(items, { force }), {
        message: translate('media.synchronizing'),
    });
}

onMounted(async () => {
    try {
        const results = await Promise.all(media.map(async (item) => ((await Catalog.needsSync(item)) ? item : null)));

        pending.value = results.filter(isTruthy);
    } finally {
        loading.value = false;
    }
});
</script>
