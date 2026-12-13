<template>
    <div class="mx-auto flex w-full flex-col items-center gap-y-2.5 sm:flex-row sm:flex-wrap sm:gap-x-3 sm:gap-y-2">
        <div class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm sm:justify-start">
            <span class="font-medium tabular-nums">
                {{ $t('media.bulkEdit.selected', { count: selectedCount }) }}
            </span>
            <Button
                v-if="totalCount !== undefined && selectedCount < totalCount"
                variant="ghost"
                size="small"
                class="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                @click="$emit('selectAll')"
            >
                {{ $t('media.bulkEdit.selectAll', { count: totalCount }) }}
            </Button>
            <Button
                v-if="selectedCount > 0"
                variant="ghost"
                size="small"
                class="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                @click="$emit('clearSelection')"
            >
                {{ $t('media.bulkEdit.clearSelection') }}
            </Button>
        </div>
        <div class="hidden sm:block sm:flex-1" />
        <div
            class="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end"
        >
            <slot :disabled="selectedCount === 0" />
            <Button size="small" variant="secondary" class="bg-surface px-2.5 py-1.5 sm:hidden" @click="$emit('close')">
                {{ $t('media.bulkEdit.done') }}
            </Button>
            <Button
                size="icon"
                variant="ghost"
                class="hidden p-1.5 text-gray-500 hover:text-gray-900 sm:flex dark:text-gray-400 dark:hover:text-white"
                :title="$t('media.bulkEdit.done')"
                @click="$emit('close')"
            >
                <i-ph-x class="size-4" />
                <span class="sr-only">{{ $t('media.bulkEdit.done') }}</span>
            </Button>
        </div>
    </div>
</template>

<script setup lang="ts">
defineProps<{ selectedCount: number; totalCount?: number }>();
defineEmits<{ selectAll: []; clearSelection: []; close: [] }>();
defineSlots<{ default(props: { disabled: boolean }): unknown }>();
</script>
