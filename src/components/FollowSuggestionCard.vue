<template>
    <div
        class="bg-surface flex w-full min-w-0 items-center gap-3 rounded-lg border border-gray-300 px-3 py-2.5 text-left dark:border-white/10"
    >
        <SolidAvatar v-if="profile" :user="profile" class="size-10 shrink-0" />
        <div
            v-else
            class="flex size-10 shrink-0 items-center justify-center rounded-full bg-gray-200 text-gray-400 dark:bg-white/10"
        >
            <i-ph-user class="size-5" />
        </div>
        <div class="min-w-0 flex-1">
            <span class="text-primary-text block truncate text-sm font-medium">
                {{ profile ? userDisplayName(profile) : webId }}
            </span>
            <span v-if="profile" class="block truncate text-xs text-gray-500 dark:text-gray-400">
                {{ webId }}
            </span>
        </div>
        <Button size="small" variant="secondary" :loading :disabled @click="$emit('follow')">
            {{ $t('discover.follow') }}
        </Button>
    </div>
</template>

<script setup lang="ts">
import { userDisplayName } from '@aerogel/plugin-solid';
import type { SolidUserProfile } from '@noeldemartin/solid-utils';

defineProps<{ webId: string; profile?: SolidUserProfile | null; loading?: boolean; disabled?: boolean }>();
defineEmits<{ follow: [] }>();
</script>
