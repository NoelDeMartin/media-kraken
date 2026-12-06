<template>
    <div
        class="flex flex-col items-center rounded-xl border-2 border-dashed border-gray-300 px-6 text-center dark:border-white/10"
        :class="compact ? 'py-8' : 'py-12'"
    >
        <p class="text-primary-text text-lg font-semibold">
            {{ title }}
        </p>
        <p v-if="$slots.default" class="mt-1 max-w-md text-balance text-gray-600 dark:text-gray-400">
            <slot />
        </p>
        <div v-if="$slots.actions" class="mt-6 flex flex-wrap justify-center gap-3">
            <slot name="actions" />
        </div>
    </div>
</template>

<script setup lang="ts">
defineProps<{ title: string; compact?: boolean }>();
</script>
