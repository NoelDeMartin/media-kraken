<template>
    <Button ref="$triggerRef" @click="searching = true" variant="ghost" class="text-primary-text/50 gap-2 font-normal">
        <i-ph-magnifying-glass class="size-5" />
        <span>{{ $t('app.nav.search') }}</span>
    </Button>
    <Transition
        enter-active-class="transition-opacity duration-200 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition-opacity duration-150 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
    >
        <AppHeaderSearchOverlay v-if="searching" @close="closeSearch($event)" />
    </Transition>
</template>

<script setup lang="ts">
import { useKeyboardShortcut } from '@aerogel/core';
import { nextTick, ref, useTemplateRef, watch } from 'vue';

let refocusButton = false;
const $triggerRef = useTemplateRef('$triggerRef');
const searching = ref(false);

function closeSearch(options: { refocusButton: boolean }) {
    if (!searching.value) {
        return;
    }

    refocusButton = options.refocusButton;
    searching.value = false;
}

useKeyboardShortcut('s', () => (searching.value = true));

watch(searching, async () => {
    await nextTick();

    if (!searching.value && refocusButton) {
        $triggerRef.value?.focus();
    }
});
</script>
