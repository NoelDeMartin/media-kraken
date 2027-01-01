<template>
    <RadioGroupRoot v-model="model" orientation="horizontal" :class="renderedClasses">
        <RadioGroupItem
            v-for="option in options"
            :key="option.value"
            :value="option.value"
            class="hover:text-primary-text data-[state=checked]:bg-surface data-[state=checked]:text-primary-text text-muted-text flex-1 cursor-pointer rounded-sm px-3 py-1 text-center text-sm font-medium whitespace-nowrap transition-colors data-[state=checked]:shadow-sm"
        >
            {{ option.label }}
        </RadioGroupItem>
    </RadioGroupRoot>
</template>

<script setup lang="ts" generic="T extends string">
import { classes } from '@aerogel/core';
import { RadioGroupItem, RadioGroupRoot } from 'reka-ui';
import { computed } from 'vue';
import type { HTMLAttributes } from 'vue';

export interface SegmentedControlOption<T> {
    value: T;
    label: string;
}

const { options, class: rootClasses } = defineProps<{
    options: SegmentedControlOption<T>[];
    class?: HTMLAttributes['class'];
}>();

const model = defineModel<T>({ required: true });
const renderedClasses = computed(() => classes('flex items-center gap-1 rounded-md bg-surface-muted p-1', rootClasses));
</script>
