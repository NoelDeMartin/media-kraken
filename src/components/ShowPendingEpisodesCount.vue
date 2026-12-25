<template>
    <span>
        <slot v-if="releasedCount === null" name="fallback-loading" />
        <template v-else>
            {{ langKey ? $t(langKey, { count: releasedCount }) : releasedCount }}
        </template>
    </span>
</template>

<script setup lang="ts">
import { useShowWatchProgress } from '@/lib/composables/useShowWatchProgress';
import type Show from '@/models/Show';

const { show } = defineProps<{ show: Show; langKey?: string }>();
const { releasedCount } = useShowWatchProgress(() => show);
</script>
