<template>
    <Modal :title="$t('import.title')">
        <p class="text-sm leading-relaxed text-gray-700 dark:text-gray-300">
            {{ $t('import.description') }}
        </p>
        <div class="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <button
                v-for="(source, key) in sources"
                :key
                type="button"
                class="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border border-slate-300 p-2 shadow-xs transition hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/5"
                @click="importFrom(key)"
            >
                <component :is="source.icon" class="size-16" />
                <span class="mt-2 font-semibold text-slate-700 dark:text-gray-300">
                    {{ $t(`import.${key}.name`) }}
                </span>
            </button>
        </div>
    </Modal>
</template>

<script setup lang="ts">
import { translate, UI, useModal } from '@aerogel/core';
import { isDevelopment, isTesting } from '@noeldemartin/utils';
import IconImdb from '~icons/app/imdb';
import IconCustom from '~icons/material-symbols-light/code-xml';
import IconNetflix from '~icons/selfhst/netflix';

import ImportMedia from '@/jobs/ImportMedia';
import type { MediaType } from '@/lib/media';
import CustomParser from '@/lib/parsers/CustomParser';
import ImdbParser from '@/lib/parsers/ImdbParser';
import type { ExternalMedia } from '@/lib/parsers/MediaParser';
import NetflixParser from '@/lib/parsers/NetflixParser';

import MediaImportFromCustomModal from './MediaImportFromCustomModal.vue';
import MediaImportFromImdbModal from './MediaImportFromImdbModal.vue';
import MediaImportFromNetflixModal from './MediaImportFromNetflixModal.vue';
import MediaImportResultModal from './MediaImportResultModal.vue';

type MediaSource = keyof typeof sources;

const { defaultType } = defineProps<{ defaultType?: MediaType }>();
const { close } = useModal();
const sources = {
    imdb: { icon: IconImdb, modal: MediaImportFromImdbModal },
    netflix: { icon: IconNetflix, modal: MediaImportFromNetflixModal },
    custom: { icon: IconCustom, modal: MediaImportFromCustomModal },
};

async function importFrom(source: MediaSource) {
    close();

    const { file, ...result } = await UI.modal(sources[source].modal);
    const matches = 'matches' in result ? result.matches : undefined;

    if (file) {
        const data = await parseFileContents(file, source);

        if (data) {
            await processData(data);
        }

        return;
    }

    if (!matches) {
        return;
    }

    if (matches.length === 0) {
        UI.toast(translate('import.imdb.noMatches'));

        return;
    }

    await processData(matches.map((match) => ({ imdbId: match.imdbId, raw: match.url })));
}

async function parseFileContents(file: File, source: MediaSource): Promise<ExternalMedia[] | undefined> {
    const data = await parseRawFileContents(file);

    if (!data) {
        return;
    }

    switch (source) {
        case 'imdb':
            return ImdbParser.parse(data);
        case 'netflix':
            return NetflixParser.parse(data);
        case 'custom':
            return CustomParser.parse(data, { defaultType });
    }
}
async function parseRawFileContents(file: File): Promise<object[] | undefined> {
    try {
        const { parseCSV } = await import('@/lib/csv');

        return await parseCSV(file);
    } catch (error) {
        if (isDevelopment() || isTesting('e2e')) {
            // oxlint-disable-next-line no-console
            console.error(error);
        }

        UI.alert(translate('import.invalidFileTitle'), translate('import.invalidFileDescription'));
    }
}

async function processData(data: ExternalMedia[]) {
    if (data.length === 0) {
        return;
    }

    const result = await UI.runJob(new ImportMedia(data), {
        message: translate('import.importing'),
    });

    await UI.modal(MediaImportResultModal, { result });
}
</script>
