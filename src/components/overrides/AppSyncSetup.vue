<template>
    <SyncSetup>
        <template #icon>
            <i-app-media-kraken-confused v-if="$localFirst.setupStatus === 'failed'" class="h-24 w-18" />
            <i-app-media-kraken
                v-else
                class="h-24 w-18"
                :class="{
                    'opacity-60 grayscale': ['offline', 'disconnected', 'paused'].includes($localFirst.setupStatus),
                }"
            />
        </template>
        <slot />
    </SyncSetup>
</template>

<script setup lang="ts">
import { SyncSetup } from '@aerogel/plugin-local-first';
</script>
