<template>
    <Modal :title="$t('media.bulkEdit.changeStatus.title')">
        <Form :form @submit="close({ status: form.status })">
            <Select name="status" :label="$t('media.bulkEdit.changeStatus.label')" :options :render-option />
            <p class="mt-4 text-sm" role="status">
                {{ $t(`${type}.bulkEdit.statusChanges`, { count: changingMedia.length, total: media.length }) }}
            </p>
            <p v-if="watchedMoviesResetCount > 0" class="text-danger-700 dark:text-danger-400 mt-2 text-sm">
                {{ $t('movies.bulkEdit.resetWatchHistory', watchedMoviesResetCount) }}
            </p>
            <div class="mt-6 flex justify-end gap-2">
                <Button variant="secondary" @click="close()">
                    {{ $t('ui.cancel') }}
                </Button>
                <Button submit :disabled="changingMedia.length === 0">
                    {{ $t('media.bulkEdit.changeStatus.accept') }}
                </Button>
            </div>
        </Form>
    </Modal>
</template>

<script setup lang="ts">
import { translate, useForm, useModal } from '@aerogel/core';
import { objectKeys, required } from '@noeldemartin/utils';
import { computed } from 'vue';
import { z } from 'zod';

import type { Media } from '@/lib/media';
import Movie from '@/models/Movie';
import { SHOW_WATCHING_STATUSES } from '@/models/ShowWatching';
import { MOVIE_WATCHING_STATUSES } from '@/models/WatchAction';

const STATUSES = {
    movies: objectKeys(MOVIE_WATCHING_STATUSES),
    shows: objectKeys(SHOW_WATCHING_STATUSES),
};

type Result = { status: string };

const { type, media } = defineProps<{ type: 'movies' | 'shows'; media: Media[] }>();

defineEmits<{ close: [Result] }>();

const { close } = useModal<Result>();
const options = STATUSES[type];
const form = useForm({ status: z.string().default(required(options[0])) });
const changingMedia = computed(() => media.filter((item) => item.watchingStatus !== form.status));
const watchedMoviesResetCount = computed(() =>
    form.status === 'watched'
        ? 0
        : changingMedia.value.filter((item) => item instanceof Movie && item.watchCount > 0).length,
);

function renderOption(status: string): string {
    return translate(type === 'movies' ? `movies.${status}` : `shows.statuses.${status}`);
}
</script>
