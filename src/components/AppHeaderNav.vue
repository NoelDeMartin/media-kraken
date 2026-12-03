<template>
    <nav class="flex items-center gap-3" :aria-label="$t('app.nav.label')">
        <Link
            route="discover"
            class="text-primary-text flex items-center gap-1"
            :class="{ 'font-bold': $route.name === 'discover' }"
        >
            <i-ph-compass class="size-5" />
            <span>{{ $t('app.nav.discover') }}</span>
        </Link>

        <div class="isolate flex items-center gap-1">
            <i-bi-collection class="z-10 size-4" />
            <NavMenu id="my-collection-menu" :label="$t('app.nav.collection')" :sections />
        </div>
    </nav>
</template>

<script setup lang="ts">
import { translate, useKeyboardShortcut } from '@aerogel/core';
import { Router } from '@aerogel/plugin-routing';

const sections = [
    { label: translate('app.nav.movies'), route: 'movies.index' },
    { label: translate('app.nav.shows'), route: 'shows.index' },
    { label: translate('app.nav.lists'), route: 'lists.index' },
    { label: translate('app.nav.stats'), route: 'stats.index' },
];

useKeyboardShortcut('h', () => Router.push({ name: 'home' }));
useKeyboardShortcut('d', () => Router.push({ name: 'discover' }));
useKeyboardShortcut('m', () => Router.push({ name: 'movies.index' }));
useKeyboardShortcut('t', () => Router.push({ name: 'shows.index' }));
useKeyboardShortcut('l', () => Router.push({ name: 'lists.index' }));
</script>
