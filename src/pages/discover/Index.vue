<template>
    <Page>
        <PageTitle class="sr-only">{{ $t('discover.title') }}</PageTitle>
        <div class="flex flex-col gap-10">
            <DiscoverFollowSuggestions />
            <DiscoverFollowingLists />
            <DiscoverRecommendations />
        </div>
    </Page>
</template>

<script setup lang="ts">
import { provideFollowingLists } from '@/pages/discover/composables/useFollowingLists';

provideFollowingLists();
</script>
