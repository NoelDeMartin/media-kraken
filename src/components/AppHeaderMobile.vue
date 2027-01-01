<template>
    <div :class="open ? 'bg-background px-edge fixed inset-0 z-10 flex flex-col pt-2' : 'w-full'">
        <div class="flex h-14 w-full shrink-0 items-center gap-2" @keydown.escape="close()">
            <div class="flex" :class="{ 'flex-1': !open }">
                <Button
                    ref="$menuButtonRef"
                    size="icon"
                    variant="ghost"
                    class="relative -ml-2.5"
                    aria-controls="mobile-menu"
                    :aria-expanded="open"
                    @click="open = !open"
                >
                    <i-ph-x v-if="open" class="size-6" />
                    <i-ph-list v-else class="size-6" />
                    <span class="sr-only">{{ open ? $t('app.nav.closeMenu') : $t('app.nav.menu') }}</span>
                    <span
                        v-if="!open && $errors.logs.length > 0"
                        class="ring-background bg-danger-500 absolute top-1.5 right-1.5 size-2.5 rounded-full ring-2"
                    >
                        <span class="sr-only">{{ $t('app.nav.errorLogs') }}</span>
                    </span>
                </Button>
            </div>
            <AppHeaderSearchOverlay v-if="open" class="flex-1" :autofocus="autofocusSearch" @close="close($event)" />
            <template v-else>
                <Link route="home">
                    <span class="sr-only">{{ $t('app.title') }}</span>
                    <i-app-media-kraken class="h-11 w-8" />
                </Link>
                <div class="flex flex-1 justify-end [&>button]:-mr-2.5">
                    <Account />
                </div>
            </template>
        </div>
        <nav
            v-if="open"
            id="mobile-menu"
            class="flex-1 overflow-y-auto pt-2"
            :aria-label="$t('app.nav.label')"
            @keydown.escape="close()"
        >
            <ul class="flex flex-col">
                <li>
                    <Link route="home" :class="homeLinkClass" @click="open = false">
                        <i-ph-house class="size-5" />
                        {{ $t('app.nav.home') }}
                    </Link>
                </li>
                <li>
                    <Link route="discover" :class="discoverLinkClass" @click="open = false">
                        <i-ph-compass class="size-5" />
                        {{ $t('app.nav.discover') }}
                    </Link>
                </li>
                <li>
                    <span :id="collectionLabelId" :class="collectionHeadingClass">
                        <i-bi-collection class="size-5" />
                        {{ $t('app.nav.collection') }}
                    </span>
                    <ul :aria-labelledby="collectionLabelId" class="border-divider ml-[1.125rem] border-l">
                        <li v-for="section of collectionSections" :key="section.route">
                            <Link :route="section.route" :class="section.class" @click="open = false">
                                {{ section.label }}
                            </Link>
                        </li>
                    </ul>
                </li>
                <li v-if="$errors.logs.length > 0">
                    <button type="button" :class="errorLogsButtonClass" @click="openErrorLogs()">
                        <i-ion-warning class="size-5" />
                        {{ $t('app.nav.errorLogs') }}
                        <span class="bg-danger-500 ml-auto min-w-5 rounded-full px-1.5 text-center text-xs text-white">
                            {{ $errors.logs.length }}
                        </span>
                    </button>
                </li>
            </ul>
        </nav>
    </div>
</template>

<script setup lang="ts">
import { ErrorLogsModal, UI, classes, translate, useEvent } from '@aerogel/core';
import { computed, nextTick, onUnmounted, ref, useId, useTemplateRef, watch } from 'vue';
import { useRoute } from 'vue-router';

const menuItemClass = 'text-primary-text hover:bg-hover flex h-11 items-center gap-3 rounded-md px-2';

const route = useRoute();
const collectionLabelId = useId();
const $menuButton = useTemplateRef('$menuButtonRef');
const open = ref(false);
const autofocusSearch = ref(false);
const homeLinkClass = computed(() => classes(menuItemClass, route.name === 'home' && 'font-bold'));
const discoverLinkClass = computed(() => classes(menuItemClass, route.name === 'discover' && 'font-bold'));
const collectionHeadingClass = computed(() => classes(menuItemClass, 'text-sm font-normal'));
const errorLogsButtonClass = computed(() => classes(menuItemClass, 'w-full text-left text-sm'));
const collectionSections = computed(() =>
    [
        { label: translate('app.nav.mobileMovies'), route: 'movies.index' },
        { label: translate('app.nav.mobileShows'), route: 'shows.index' },
        { label: translate('app.nav.mobileLists'), route: 'lists.index' },
        { label: translate('app.nav.stats'), route: 'stats.index' },
    ].map((section) => ({
        ...section,
        class: classes(menuItemClass, 'pl-5.5', route.name === section.route && 'font-bold'),
    })),
);

function openSearch() {
    autofocusSearch.value = true;
    open.value = true;
}

function setPageInert(inert: boolean) {
    document.body.style.overflow = inert ? 'hidden' : '';
    document.querySelectorAll<HTMLElement>('main, footer').forEach((element) => (element.inert = inert));
}

async function close({ refocusButton = true }: { refocusButton?: boolean } = {}) {
    if (!open.value) {
        return;
    }

    open.value = false;

    if (!refocusButton) {
        return;
    }

    await nextTick();

    $menuButton.value?.focus();
}

function openErrorLogs() {
    open.value = false;

    UI.modal(ErrorLogsModal);
}

useEvent('search:open', openSearch);

watch(open, (isOpen) => {
    setPageInert(isOpen);

    if (!isOpen) {
        autofocusSearch.value = false;
    }
});

onUnmounted(() => {
    if (!open.value) {
        return;
    }

    setPageInert(false);
});

watch(
    () => route.fullPath,
    () => (open.value = false),
);
</script>
