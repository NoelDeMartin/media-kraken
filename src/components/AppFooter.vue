<template>
    <footer v-if="sharing || $app.versionUrl" class="flex flex-col items-center gap-3 p-2.5">
        <Link v-if="sharing" :to="appRoute" class="inline-flex items-center gap-2 text-sm">
            <span>{{ $t('discover.useMediaKraken') }}</span>
            <i-app-media-kraken class="h-6 w-4.5 shrink-0" />
        </Link>
        <div
            v-else-if="$app.versionUrl"
            class="m-auto flex max-w-(--breakpoint-lg) flex-row items-center justify-center gap-2"
        >
            <Link size="small" @click="$ui.modal(AboutModal)">
                {{ $t('footer.aboutText') }}
            </Link>
            <span class="bg-links h-3 w-px" />
            <Link size="small" :href="$app.sourceUrl">
                {{ $t('footer.source') }}
            </Link>
            <span class="bg-links h-3 w-px" />
            <Link size="small" :href="$app.versionUrl">
                {{ $app.versionName }}
            </Link>
        </div>
    </footer>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import AboutModal from '@/components/modals/AboutModal.vue';

const route = useRoute();
const sharing = computed(() => route.query.sharing === 'true');
const appRoute = computed(() => {
    const { sharing: _, ...query } = route.query;

    return {
        path: route.path,
        query,
    };
});
</script>
