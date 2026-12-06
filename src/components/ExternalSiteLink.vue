<template>
    <a :href="url" target="_blank" rel="noopener" :title="$t('ui.openIn', { domain: domain || url })">
        <component :is="icon.component" :class="icon.class" />
        <span class="sr-only">
            {{ domain || url }}
        </span>
    </a>
</template>

<script setup lang="ts">
import { urlParse } from '@noeldemartin/utils';
import { computed, type Component } from 'vue';
import IconImdb from '~icons/app/imdb';
import IconTmdb from '~icons/app/tmdb';
import IconWikidata from '~icons/app/wikidata';
import IconExternalLink from '~icons/mdi/open-in-new';

import { externalSite, type ExternalSite } from '@/lib/domains';

const SITE_ICONS: Record<ExternalSite, Component> = {
    tmdb: IconTmdb,
    imdb: IconImdb,
    wikidata: IconWikidata,
};

const { url } = defineProps<{ url: string }>();
const domain = computed(() => urlParse(url)?.domain?.replace(/^www\./, ''));
const icon = computed(() => {
    const site = externalSite(url);

    return site ? { component: SITE_ICONS[site], class: 'w-10 h-6' } : { component: IconExternalLink, class: 'size-6' };
});
</script>
