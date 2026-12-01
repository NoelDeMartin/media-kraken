<template>
    <footer class="mt-12 flex items-center justify-center text-sm text-gray-500 dark:text-gray-400">
        <Link :to="appRoute" class="inline-flex items-center gap-2">
            <span>{{ $t('discover.useMediaKraken') }}</span>
            <i-app-media-kraken class="h-6 w-4.5 shrink-0" />
        </Link>
    </footer>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const appRoute = computed(() => {
    const { sharing: _, ...query } = route.query;

    return {
        path: route.path,
        query,
    };
});
</script>
