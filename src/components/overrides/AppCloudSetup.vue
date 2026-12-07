<template>
    <CloudSetup>
        <template #icon>
            <i-app-media-kraken-confused v-if="$cloud.setupStatus === 'failed'" class="h-24 w-18" />
            <i-app-media-kraken
                v-else
                class="h-24 w-18"
                :class="{
                    'opacity-60 grayscale': ['offline', 'disconnected', 'stopped'].includes($cloud.setupStatus),
                }"
            />
        </template>
        <slot />
    </CloudSetup>
</template>

<script setup lang="ts">
import { CloudSetup } from '@aerogel/plugin-local-first';
</script>
