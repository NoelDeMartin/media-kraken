<template>
    <Button v-if="$browser.supportsSharing" :title="$t('ui.share')" @click="$browser.share({ title, url })">
        <i-ph-share-network-bold class="size-4" />
        <span class="sr-only">{{ $t('ui.share') }}</span>
    </Button>
</template>

<script setup lang="ts">
const { title, url } = defineProps<{ title?: string; url: string }>();
</script>
