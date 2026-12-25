<template>
    <Page>
        <article class="flex flex-col gap-6 sm:flex-row">
            <MediaImage
                :url="movie.posterUrl"
                class="aspect-2/3 w-48 shrink-0 self-center rounded shadow sm:w-64 sm:self-auto"
            />
            <div class="flex flex-1 flex-col">
                <div class="flex items-center justify-between gap-2">
                    <PageTitle>
                        {{ movie.title }}
                        <span v-if="movie.releaseYear" class="text-lg font-medium"> ({{ movie.releaseYear }}) </span>
                    </PageTitle>
                    <MovieActionsMenu :movie align="end" @before-delete="Router.push('/movies')">
                        <Button size="icon" variant="ghost" :title="$t('movies.openActionsMenu')" class="-mr-4">
                            <i-mdi-dots-vertical class="size-5" />
                            <span class="sr-only">{{ $t('movies.openActionsMenu') }}</span>
                        </Button>
                    </MovieActionsMenu>
                </div>
                <div class="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-gray-600 dark:text-gray-400">
                    <Tooltip :text="watchingStatusTitle" content-class="whitespace-pre-line">
                        <span
                            class="flex items-center gap-1 lowercase"
                            :tabindex="watchingStatusTitle ? 0 : undefined"
                            :class="{
                                'text-green-700 dark:text-green-400': movie.watchingStatus === 'watched',
                                'text-blue-700 dark:text-blue-400': movie.watchingStatus === 'pending',
                                'text-gray-700 dark:text-gray-300': movie.watchingStatus === 'dropped',
                                'focus-visible:ring-focus rounded focus-visible:ring-2 focus-visible:outline-none':
                                    watchingStatusTitle,
                                'cursor-pointer': watchingStatusTitle && !Browser.supportsHover,
                            }"
                        >
                            <i-material-symbols-check v-if="movie.watchingStatus === 'watched'" class="size-4" />
                            <i-ph-archive-fill v-else-if="movie.watchingStatus === 'dropped'" class="size-4" />
                            <i-mdi-clock-outline v-else class="size-4" />
                            {{
                                movie.watchingStatus === 'pending'
                                    ? $t('movies.watchLater')
                                    : movie.watchCount > 1
                                      ? $t('movies.watchedTimes', { count: movie.watchCount })
                                      : $t(`movies.${movie.watchingStatus}`)
                            }}
                        </span>
                    </Tooltip>
                    <template v-if="movie.runtimeMinutes">
                        <span aria-hidden="true">·</span>
                        <span>{{ formatDuration({ minutes: movie.runtimeMinutes }) }}</span>
                    </template>
                    <template v-if="movie.watchingStatus !== 'pending' || movie.rating !== null">
                        <span aria-hidden="true">·</span>
                        <MediaRating
                            :model-value="movie.rating"
                            class="-ml-0.5"
                            @update:model-value="(rating) => movie.updateRating(rating)"
                        />
                    </template>
                </div>
                <p v-if="movie.description" class="mt-4 leading-relaxed text-gray-700 dark:text-gray-300">
                    {{ movie.description }}
                </p>
                <div class="min-h-6 flex-1" />

                <div class="flex flex-wrap items-end gap-6">
                    <dl
                        v-if="movie.directors?.length || details.length > 0"
                        class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm"
                        :aria-label="$t('movies.details.title')"
                    >
                        <template v-if="movie.directors?.length">
                            <dt class="text-primary-text font-medium">
                                {{ $t('movies.details.directedBy') }}
                            </dt>
                            <dd class="text-gray-700 dark:text-gray-300">
                                <template v-for="(director, index) in movie.directors" :key="director.url">
                                    <MaybeLink
                                        :href="director.tmdbUrl"
                                        target="_blank"
                                        rel="noopener"
                                        class="focus-visible:ring-focus rounded focus-visible:ring-2 focus-visible:outline-none"
                                        :class="director.tmdbUrl ? 'hover:underline' : ''"
                                    >
                                        {{ director.name }}
                                    </MaybeLink>
                                    <template v-if="index < movie.directors.length - 1">, </template>
                                </template>
                            </dd>
                        </template>
                        <template v-for="detail in details" :key="detail.label">
                            <dt class="text-primary-text font-medium">{{ detail.label }}</dt>
                            <dd class="text-gray-700 dark:text-gray-300">{{ detail.value }}</dd>
                        </template>
                    </dl>
                    <ul :aria-label="$t('movies.externalSites')" class="ml-auto flex items-center gap-2">
                        <li v-for="(url, index) in externalUrls" :key="index">
                            <ExternalSiteLink :url />
                        </li>
                    </ul>
                </div>
            </div>
        </article>
        <section v-if="movie.notes" class="mt-10" aria-labelledby="notes">
            <SectionTitle id="notes">{{ $t('media.notes.title') }}</SectionTitle>
            <Markdown :text="movie.notes" class="mt-4 max-w-none wrap-break-word text-gray-700 dark:text-gray-300" />
        </section>
        <section v-if="cast.length" class="mt-10" aria-labelledby="cast">
            <SectionTitle id="cast">{{ $t('movies.details.topCast') }}</SectionTitle>
            <ul class="mt-4 grid grid-cols-3 gap-4 md:grid-cols-6">
                <li v-for="role in cast" :key="role.url">
                    <PersonCard :person="role.actor" :characters="role.characterNames" />
                </li>
            </ul>
        </section>
    </Page>
</template>

<script setup lang="ts">
import { Browser, translate } from '@aerogel/core';
import { Router } from '@aerogel/plugin-routing';
import { useModel } from '@aerogel/reactivity';
import type { ModelWithUrl } from 'soukai-bis';
import { computed } from 'vue';

import { sortExternalUrls } from '@/lib/domains';
import { formatDate, formatDuration, formatCountries, formatGenres, formatLanguages } from '@/lib/formatting';
import Movie from '@/models/Movie';
import type PerformanceRole from '@/models/PerformanceRole';
import type Person from '@/models/Person';

const { movie } = defineProps<{ movie: ModelWithUrl<Movie> }>();

useModel(() => movie, {
    load: ['cast.actor', 'directors', 'note', 'review.rating', 'watchActions'],
});

const externalUrls = computed(() => sortExternalUrls(movie.externalUrls));
const watchingStatusTitle = computed(() => {
    if (movie.watchCount > 1) {
        const dates = movie.watches.map((watch) =>
            watch.endTime ? formatDate(watch.endTime) : translate('movies.unknownWatchDate'),
        );

        return [translate('movies.watchedOnDates'), ...dates].join('\n');
    }

    if (movie.watchedAt) {
        return translate('movies.watchedAt', { date: formatDate(movie.watchedAt) });
    }

    if (movie.droppedAt) {
        return translate('movies.droppedAt', { date: formatDate(movie.droppedAt) });
    }

    return undefined;
});

const cast = computed(() =>
    (movie.cast ?? []).filter((role): role is PerformanceRole & { actor: Person } => !!role.actor),
);

const details = computed(() => {
    return [
        {
            label: translate('movies.details.genres'),
            value: formatGenres(movie.genreKeys),
        },
        {
            label: translate('movies.details.countries'),
            value: formatCountries(movie.countryCodes),
        },
        {
            label: translate('movies.details.languages'),
            value: formatLanguages(movie.languages),
        },
    ].filter((detail) => detail.value);
});
</script>
