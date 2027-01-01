<template>
    <Modal
        :title="$t('import.custom.title')"
        :wrapper-class="detailsOpen ? 'sm:max-w-4xl' : 'sm:max-w-2xl'"
        fullscreen-on-mobile
    >
        <Markdown :text="$t('import.custom.description')" />
        <Details :label="$t('import.custom.formatDetails')" content-class="p-0" class="mt-2" @toggle="onDetailsToggle">
            <Markdown :text="$t('import.custom.csv.intro')" class="text-muted-text mt-3 text-sm" />
            <SegmentedControl
                v-model="mediaType"
                :options="mediaTypeOptions"
                :aria-label="$t('import.custom.formatDetails')"
                class="mt-3 w-full sm:w-fit"
            />
            <Markdown
                v-if="mediaType === 'episode'"
                :text="$t('import.custom.csv.episodeNote')"
                class="text-muted-text mt-3 text-sm"
            />
            <div class="border-divider mt-3 overflow-x-auto rounded-lg border">
                <table class="w-full border-collapse text-sm">
                    <thead class="bg-surface-muted">
                        <tr>
                            <th
                                class="border-divider text-secondary-text border-r px-3 py-2.5 text-left font-semibold sm:px-4 sm:whitespace-nowrap"
                            >
                                {{ $t('import.custom.csv.column') }}
                            </th>
                            <th
                                class="border-divider text-secondary-text border-r px-3 py-2.5 text-left font-semibold sm:w-56 sm:px-4"
                            >
                                {{ $t('import.custom.csv.format') }}
                            </th>
                            <th class="text-secondary-text px-3 py-2.5 text-left font-semibold sm:px-4">
                                {{ $t('import.custom.csv.description') }}
                            </th>
                        </tr>
                    </thead>
                    <tbody class="divide-divider divide-y">
                        <tr v-for="column in columnsByType[mediaType]" :key="column">
                            <td
                                class="border-divider text-secondary-text border-r px-3 py-2.5 font-medium sm:px-4 sm:whitespace-nowrap"
                            >
                                {{ $t(`import.custom.csv.columns.${column}`) }}
                            </td>
                            <td class="border-divider text-secondary-text border-r px-3 py-2.5 font-medium sm:px-4">
                                {{ $t(`import.custom.csv.${mediaType}.${column}Format`) }}
                            </td>
                            <td class="text-muted-text px-3 py-2.5 sm:px-4">
                                <Markdown :text="$t(`import.custom.csv.${mediaType}.${column}Description`)" inline />
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </Details>
        <Markdown :text="$t('import.custom.aiInstructions')" class="mt-4" />
        <Button variant="secondary" class="mt-4" @click="copyAIInstructions()">
            <i-ph-copy-bold class="size-4" />
            <span>{{ $t('import.custom.aiInstructionsCopy') }}</span>
        </Button>
        <template #footer>
            <div class="border-divider flex justify-end gap-2 border-t pt-4">
                <Button variant="secondary" @click="close()">
                    {{ $t('ui.cancel') }}
                </Button>
                <FileUploadButton @upload="close({ file: $event })">
                    {{ $t('import.custom.upload') }}
                </FileUploadButton>
            </div>
        </template>
    </Modal>
</template>

<script setup lang="ts">
import { copyToClipboard, translate, UI, useModal } from '@aerogel/core';
import { computed, ref } from 'vue';

import type { ExternalMediaType } from '@/lib/parsers/MediaParser';

type Result = { file?: File };

defineEmits<{ close: [Result] }>();

const { close } = useModal<Result>();

const mediaType = ref<ExternalMediaType>('movie');
const mediaTypeOptions = computed(() => [
    { value: 'movie' as const, label: translate('import.custom.csv.tabs.movie') },
    { value: 'show' as const, label: translate('import.custom.csv.tabs.show') },
    { value: 'episode' as const, label: translate('import.custom.csv.tabs.episode') },
]);
const detailsOpen = ref(false);

const columnsByType: Record<ExternalMediaType, string[]> = {
    movie: ['type', 'name', 'imdb', 'tmdb', 'wikidata', 'status', 'date', 'rating'],
    show: ['type', 'name', 'imdb', 'tmdb', 'wikidata', 'status', 'rating'],
    episode: ['type', 'showName', 'showImdb', 'showTmdb', 'showWikidata', 'season', 'number', 'name', 'date'],
};

function onDetailsToggle(event: Event) {
    detailsOpen.value = (event.target as HTMLDetailsElement).open;
}

async function copyAIInstructions() {
    if (await copyToClipboard(translate('import.custom.aiInstructionsContent'))) {
        UI.toast(translate('import.custom.aiInstructionsCopied'));
    }
}
</script>
