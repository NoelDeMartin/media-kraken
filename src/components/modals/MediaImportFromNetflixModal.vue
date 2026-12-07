<template>
    <Modal :title="$t('import.netflix.title')">
        <Markdown :text="$t('import.netflix.description')" />
        <div class="mt-4 flex justify-end gap-2">
            <Button variant="secondary" @click="close()">
                {{ $t('ui.cancel') }}
            </Button>
            <FileUploadButton @upload="close({ file: $event })">
                {{ $t('import.netflix.upload') }}
            </FileUploadButton>
        </div>
    </Modal>
</template>

<script setup lang="ts">
import { useModal } from '@aerogel/core';

type Result = { file?: File };

defineEmits<{ close: [Result] }>();

const { close } = useModal<Result>();
</script>
