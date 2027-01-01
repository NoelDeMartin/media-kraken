<template>
    <div class="flex grow flex-col items-center justify-center px-6 py-12 text-center">
        <p class="text-primary-text text-lg font-semibold">
            {{ title }}
        </p>
        <p v-if="$slots.default" class="text-muted-text mt-1 max-w-md text-balance">
            <slot />
        </p>
        <div v-if="$slots.actions" class="mt-6 flex max-w-full flex-wrap justify-center gap-3">
            <slot name="actions" />
        </div>
    </div>
</template>

<script setup lang="ts">
defineProps<{ title: string }>();
</script>
