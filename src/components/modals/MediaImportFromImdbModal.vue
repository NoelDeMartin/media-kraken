<template>
    <Modal :title="$t('import.imdb.title')" persistent>
        <p class="text-sm text-gray-600 dark:text-gray-400">
            {{ $t('import.imdb.description') }}
        </p>
        <Form :form @submit="submit">
            <TextArea
                name="urls"
                rows="8"
                class="mt-2"
                label-class="sr-only"
                :label="$t('import.imdb.urls')"
                :placeholder="$t('import.imdb.placeholder')"
            />
            <div class="mt-4 flex justify-end gap-2">
                <Button variant="secondary" @click="close()">
                    {{ $t('ui.cancel') }}
                </Button>
                <Button submit :disabled="!form.urls?.trim()">
                    {{ $t('import.imdb.submit') }}
                </Button>
            </div>
        </Form>
        <div class="mt-6 border-t border-slate-200 pt-4 dark:border-white/15">
            <Markdown :text="$t('import.imdb.exportDescription')" class="text-sm text-gray-600 dark:text-gray-400" />
            <FileUploadButton variant="secondary" class="mt-3" @upload="close({ file: $event })">
                {{ $t('import.imdb.upload') }}
            </FileUploadButton>
        </div>
    </Modal>
</template>

<script setup lang="ts">
import { useForm, useModal } from '@aerogel/core';
import { z } from 'zod';

import { extractImdbUrls } from '@/lib/imdb';

type Match = { imdbId: string; url: string };
type Result = { matches?: Match[]; file?: File };

defineEmits<{ close: [Result] }>();

const { close } = useModal<Result>();
const form = useForm({ urls: z.string() });

function submit() {
    close({ matches: extractImdbUrls(form.urls) });
}
</script>
