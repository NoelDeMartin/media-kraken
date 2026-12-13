<template>
    <div
        class="bg-surface flex w-full min-w-0 items-center gap-3 rounded-lg border border-gray-300 px-3 py-2.5 text-left dark:border-white/10"
    >
        <RouterLink :to="profileRoute" tabindex="-1" aria-hidden="true" class="shrink-0" @click="$emit('open')">
            <SolidAvatar v-if="profile" :user="profile" class="size-10" />
            <div
                v-else
                class="flex size-10 items-center justify-center rounded-full bg-gray-200 text-gray-400 dark:bg-white/10"
            >
                <i-ph-user class="size-5" />
            </div>
        </RouterLink>
        <div class="min-w-0 flex-1">
            <RouterLink
                :to="profileRoute"
                class="text-primary-text block truncate text-sm font-medium hover:underline"
                @click="$emit('open')"
            >
                {{ profile ? userDisplayName(profile) : webId }}
            </RouterLink>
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
import { computed } from 'vue';

defineEmits<{ follow: []; open: [] }>();

const { webId } = defineProps<{
    webId: string;
    profile?: SolidUserProfile | null;
    loading?: boolean;
    disabled?: boolean;
}>();
const profileRoute = computed(() => ({ name: 'profile', query: { webId } }));
</script>
