<template>
    <div :class="renderedClasses">
        <Teleport v-if="searching" defer :to="teleportInputTo" :disabled="!teleportInputTo">
            <div :class="renderedInputClasses">
                <input
                    ref="$inputRef"
                    type="text"
                    class="focus:border-b-focus absolute inset-0 border-x-0 border-t-0 border-b-2 border-b-gray-300 bg-transparent p-0 focus:ring-0 dark:border-b-white/20"
                    v-model="query"
                    :aria-label="renderedSearchingLabel"
                    :placeholder="renderedPlaceholder"
                    @blur="onBlur"
                />
                <span class="pointer-events-none opacity-0" aria-hidden="true">
                    {{ query || renderedPlaceholder }}
                </span>
            </div>
        </Teleport>
        <Button
            v-if="!searching || teleportInputTo"
            variant="ghost"
            :title="renderedLabel"
            class="px-1.5"
            :class="{ 'text-primary-accent': searching }"
            @mousedown="searching && $event.preventDefault()"
            @click="toggle()"
        >
            <i-mdi-magnify class="size-6" />
            <span class="sr-only">{{ renderedLabel }}</span>
        </Button>
    </div>
</template>

<script setup lang="ts">
import { classes, translate } from '@aerogel/core';
import { computed, nextTick, useTemplateRef, watch, type HTMLAttributes } from 'vue';

const { label, placeholder, searchingLabel, searchingClass, inputClass, teleportInputTo } = defineProps<{
    label?: string;
    placeholder?: string;
    searchingLabel?: string;
    searchingClass?: HTMLAttributes['class'];
    inputClass?: HTMLAttributes['class'];
    teleportInputTo?: HTMLElement | string | null;
}>();
const query = defineModel<string | null>();
const $input = useTemplateRef('$inputRef');
const searching = computed(() => query.value !== null);
const renderedClasses = computed(() => (searching.value ? searchingClass : ''));
const renderedInputClasses = computed(() => classes('relative h-8 min-w-3 overflow-hidden', inputClass));
const renderedLabel = computed(() => label ?? translate('ui.searchLabel'));
const renderedSearchingLabel = computed(() => searchingLabel ?? translate('ui.searchLabel'));
const renderedPlaceholder = computed(() => placeholder ?? translate('ui.searchPlaceholder'));

async function focus() {
    query.value ??= '';

    await nextTick();

    $input.value?.focus();
}

function toggle() {
    if (!searching.value) {
        query.value = '';

        return;
    }

    if (query.value === '') {
        query.value = null;

        return;
    }

    $input.value?.focus();
}

function onBlur() {
    if (query.value !== '') {
        return;
    }

    query.value = null;
}

watch(query, async (newValue, oldValue) => {
    if (oldValue !== null || newValue === null) {
        return;
    }

    await nextTick();

    $input.value?.focus();
});

defineExpose({ focus });
</script>
