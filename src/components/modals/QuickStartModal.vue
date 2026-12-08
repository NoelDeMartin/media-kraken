<template>
    <Modal :title="$t('quickStart.title')">
        <Form :form @submit="seed()">
            <Markdown
                class="text-sm leading-relaxed text-gray-700 dark:text-gray-300"
                :text="$t('quickStart.description')"
            />
            <div class="mt-4 flex flex-col gap-2">
                <Checkbox name="movies" :label="$t('quickStart.movies')" />
                <Checkbox name="shows" :label="$t('quickStart.shows')" />
            </div>
            <Button submit variant="outline" class="mt-4 w-full" :disabled="!canSubmit">
                {{ $t('quickStart.submit') }}
            </Button>
        </Form>
    </Modal>
</template>

<script setup lang="ts">
import { translate, UI, useForm, useModal } from '@aerogel/core';
import { parseDate } from '@noeldemartin/utils';
import { computed } from 'vue';
import { z } from 'zod';

import SeedCollection, { type SeedCollectionItem } from '@/jobs/SeedCollection';

const { close } = useModal();
const form = useForm({
    movies: z.boolean().default(true),
    shows: z.boolean().default(true),
});
const canSubmit = computed(() => form.movies || form.shows);

async function seed() {
    if (!canSubmit.value) {
        return;
    }

    const includeMovies = form.movies;
    const includeShows = form.shows;

    close();

    const items: SeedCollectionItem[] = [];

    if (includeMovies) {
        const { default: moviesJson } = await import('@/assets/data/imdb-top-100-rated-movies.json');

        items.push(
            ...moviesJson.map((json) => ({
                type: 'movie' as const,
                attributes: {
                    ...json,
                    releaseDate: parseDate(json.releaseDate) ?? undefined,
                },
            })),
        );
    }

    if (includeShows) {
        const { default: showsJson } = await import('@/assets/data/imdb-top-10-rated-shows.json');

        items.push(
            ...showsJson.map((json) => ({
                type: 'show' as const,
                attributes: {
                    ...json,
                    startDate: parseDate(json.startDate) ?? undefined,
                },
            })),
        );
    }

    await UI.runJob(new SeedCollection(items), { message: translate('quickStart.seeding') });
}
</script>
