<template>
    <div class="min-w-0 flex-1">
        <p class="text-muted-text truncate text-sm italic">
            {{ $t('lists.missingMedia') }}
        </p>
        <p v-if="mediaUrl" class="text-muted-text mt-0.5 truncate text-xs" :title="mediaUrl">
            {{ mediaUrl }}
        </p>
    </div>
</template>

<script setup lang="ts">
defineProps<{ mediaUrl?: string }>();
</script>
