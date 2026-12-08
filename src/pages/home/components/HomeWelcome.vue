<template>
    <div class="mx-auto flex max-w-prose flex-col gap-8">
        <PageTitle>{{ $t('welcome.title') }}</PageTitle>
        <Markdown lang-key="welcome.message" />
        <div class="mx-auto grid w-full max-w-80 grid-cols-2 gap-4">
            <Button variant="outline" class="aspect-square flex-col" @click="$ui.modal(QuickStartModal)">
                <i-fa7-solid-seedling class="size-6 md:size-8" />
                <span class="mt-1 font-medium md:text-lg">{{ $t('welcome.quickStart') }}</span>
            </Button>
            <Button
                v-if="!$solid.hasLoggedIn()"
                variant="outline"
                class="aspect-square flex-col"
                @click="$ui.modal(AccountLoginModal)"
            >
                <i-ic-baseline-log-in class="size-6 md:size-8" />
                <span class="mt-1 font-medium md:text-lg">{{ $t('welcome.login') }}</span>
            </Button>
            <Button variant="outline" route="discover" class="aspect-square flex-col">
                <i-mdi-compass-outline class="size-6 md:size-8" />
                <span class="mt-1 font-medium md:text-lg">{{ $t('welcome.discover') }}</span>
            </Button>
            <Button variant="outline" class="aspect-square flex-col" @click="$ui.modal(MediaImportModal)">
                <i-mdi-upload class="size-6 md:size-8" />
                <span class="mt-1 font-medium md:text-lg">{{ $t('welcome.import') }}</span>
            </Button>
        </div>
    </div>
</template>

<script setup lang="ts">
import { AccountLoginModal } from '@aerogel/plugin-local-first';

import MediaImportModal from '@/components/modals/MediaImportModal.vue';
import QuickStartModal from '@/components/modals/QuickStartModal.vue';
</script>
