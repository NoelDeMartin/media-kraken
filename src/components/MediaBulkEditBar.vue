<template>
    <div class="mx-auto flex w-full flex-wrap items-center gap-x-4 gap-y-2">
        <div class="flex flex-wrap items-center gap-x-3 text-sm">
            <span class="font-medium">{{ $t('media.bulkEdit.selected', { count: selectedCount }) }}</span>
            <Button
                v-if="totalCount !== undefined && selectedCount < totalCount"
                variant="ghost"
                size="small"
                class="text-primary-600 dark:text-primary-400"
                @click="$emit('selectAll')"
            >
                {{ $t('media.bulkEdit.selectAll', { count: totalCount }) }}
            </Button>
            <Button
                v-if="selectedCount > 0"
                variant="ghost"
                size="small"
                class="text-primary-600 dark:text-primary-400"
                @click="$emit('clearSelection')"
            >
                {{ $t('media.bulkEdit.clearSelection') }}
            </Button>
        </div>
        <div class="flex-1" />
        <div class="flex flex-wrap items-center gap-2">
            <slot :disabled="selectedCount === 0" />
            <Button size="small" variant="ghost" @click="$emit('close')">
                {{ $t('media.bulkEdit.done') }}
            </Button>
        </div>
    </div>
</template>

<script setup lang="ts">
defineProps<{ selectedCount: number; totalCount?: number }>();
defineEmits<{ selectAll: []; clearSelection: []; close: [] }>();
defineSlots<{ default(props: { disabled: boolean }): unknown }>();
</script>
