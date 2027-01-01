<template>
    <div
        v-if="missing"
        class="border-divider bg-surface-muted flex aspect-2/3 w-12 shrink-0 items-center justify-center rounded border border-dashed text-gray-400"
        aria-hidden="true"
    >
        <i-ph-link-break class="size-5" />
    </div>
    <MediaImage v-else :url class="bg-surface-muted relative aspect-2/3 w-12 shrink-0 rounded shadow-sm" />
</template>

<script setup lang="ts">
import type { Nullable } from '@noeldemartin/utils';

defineProps<{ url?: Nullable<string>; missing?: boolean }>();
</script>
