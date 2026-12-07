<template>
    <Button v-bind="$attrs" @click="$input?.click()">
        <slot />
    </Button>
    <input ref="input" type="file" class="hidden" :accept @change="upload" />
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue';

defineOptions({ inheritAttrs: false });

const { accept = '.csv, text/csv' } = defineProps<{ accept?: string }>();
const emit = defineEmits<{ upload: [File] }>();
const $input = useTemplateRef('input');

function upload() {
    const file = $input.value?.files?.[0];

    if (file) {
        emit('upload', file);
    }
}
</script>
