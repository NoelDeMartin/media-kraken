<template>
    <Page>
        <PageTitle>{{ $t('discover.title') }}</PageTitle>
        <div v-if="!$solid.hasLoggedIn()" class="mt-6 flex flex-col items-center gap-4 py-8 text-center">
            <p class="text-gray-600 dark:text-gray-400">{{ $t('discover.guest') }}</p>
            <Button @click="connect()">{{ $t('discover.connect') }}</Button>
        </div>
        <div
            v-else-if="!$solid.isLoggedIn() && !$solid.loginOngoing"
            class="mt-6 flex flex-col items-center gap-4 py-8 text-center"
        >
            <p class="text-gray-600 dark:text-gray-400">{{ $t('discover.disconnected') }}</p>
            <Button @click="$solid.reconnect()">{{ $t('discover.reconnect') }}</Button>
        </div>
        <div v-else class="mt-6 flex flex-col gap-10">
            <DiscoverSuggestions />
            <DiscoverFollowingLists />
        </div>
    </Page>
</template>

<script setup lang="ts">
import { UI } from '@aerogel/core';
import { AccountLoginModal } from '@aerogel/plugin-local-first';

async function connect(): Promise<void> {
    await UI.modal(AccountLoginModal);
}
</script>
