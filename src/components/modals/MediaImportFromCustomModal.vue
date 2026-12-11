<template>
    <Modal
        :title="$t('import.custom.title')"
        :wrapper-class="detailsOpen ? 'sm:max-w-4xl' : 'sm:max-w-2xl'"
        fullscreen-on-mobile
    >
        <Markdown :text="$t('import.custom.description')" />
        <Details :label="$t('import.custom.formatDetails')" content-class="p-0" class="mt-2" @toggle="onDetailsToggle">
            <Markdown :text="$t('import.custom.csv.intro')" class="mt-3 text-sm text-slate-600 dark:text-gray-400" />
            <div
                role="tablist"
                class="mt-3 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-white/10 dark:bg-white/5"
            >
                <button
                    v-for="tab in tabs"
                    :key="tab"
                    type="button"
                    role="tab"
                    :aria-selected="activeTab === tab"
                    class="cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition"
                    :class="
                        activeTab === tab
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-white/15 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white'
                    "
                    @click="activeTab = tab"
                >
                    {{ $t(`import.custom.csv.tabs.${tab}`) }}
                </button>
            </div>
            <Markdown
                v-if="activeTab === 'episode'"
                :text="$t('import.custom.csv.episodeNote')"
                class="mt-3 text-sm text-slate-600 dark:text-gray-400"
            />
            <div class="mt-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
                <table class="w-full border-collapse text-sm">
                    <thead class="bg-slate-50 dark:bg-white/5">
                        <tr>
                            <th
                                class="border-r border-slate-200 px-3 py-2.5 text-left font-semibold text-slate-700 sm:px-4 sm:whitespace-nowrap dark:border-white/10 dark:text-gray-300"
                            >
                                {{ $t('import.custom.csv.column') }}
                            </th>
                            <th
                                class="border-r border-slate-200 px-3 py-2.5 text-left font-semibold text-slate-700 sm:w-56 sm:px-4 dark:border-white/10 dark:text-gray-300"
                            >
                                {{ $t('import.custom.csv.format') }}
                            </th>
                            <th class="px-3 py-2.5 text-left font-semibold text-slate-700 sm:px-4 dark:text-gray-300">
                                {{ $t('import.custom.csv.description') }}
                            </th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-white/10">
                        <tr v-for="column in columnsByType[activeTab]" :key="column">
                            <td
                                class="border-r border-slate-200 px-3 py-2.5 font-medium text-slate-700 sm:px-4 sm:whitespace-nowrap dark:border-white/10 dark:text-gray-300"
                            >
                                {{ $t(`import.custom.csv.columns.${column}`) }}
                            </td>
                            <td
                                class="border-r border-slate-200 px-3 py-2.5 font-medium text-slate-700 sm:px-4 dark:border-white/10 dark:text-gray-300"
                            >
                                {{ $t(`import.custom.csv.${activeTab}.${column}Format`) }}
                            </td>
                            <td class="px-3 py-2.5 text-slate-600 sm:px-4 dark:text-gray-400">
                                <Markdown :text="$t(`import.custom.csv.${activeTab}.${column}Description`)" inline />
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
            <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-white/15">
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
import { ref } from 'vue';

import type { ExternalMediaType } from '@/lib/parsers/MediaParser';

type Result = { file?: File };

defineEmits<{ close: [Result] }>();

const { close } = useModal<Result>();

const tabs: ExternalMediaType[] = ['movie', 'show', 'episode'];
const activeTab = ref<ExternalMediaType>('movie');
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
