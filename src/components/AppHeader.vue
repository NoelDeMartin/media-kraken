<template>
    <header
        v-if="showHeader"
        class="max-w-screen-content px-edge relative isolate z-10 mx-auto flex w-full items-center justify-between gap-2"
        :class="$ui.mobile ? 'pt-2' : 'pt-8'"
    >
        <AppHeaderMobile v-if="$ui.mobile" />
        <template v-else>
            <Link route="home" class="text-2xl font-semibold tracking-tight">
                <span class="sr-only">{{ $t('app.title') }}</span>
                <i-app-media-kraken class="h-16 w-12" />
            </Link>
            <AppHeaderSearch />
            <div class="grow" />
            <AppHeaderNav />
            <ErrorLogs />
            <Account />
        </template>
    </header>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const showHeader = computed(() => {
    if (route.matched.length === 0) {
        return false;
    }

    return !route.meta.showHeader || route.meta.showHeader(route);
});
</script>
