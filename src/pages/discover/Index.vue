<template>
    <Page>
        <PageTitle>{{ $t('discover.title') }}</PageTitle>
        <div class="mt-6 flex flex-col gap-10">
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
