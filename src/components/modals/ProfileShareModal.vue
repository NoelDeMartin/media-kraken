<template>
    <Modal :title="$t('profile.share.title')" wrapper-class="sm:max-w-lg">
        <ProfileCard v-if="profile" :user="profile">
            <template #action>
                <Button
                    variant="ghost"
                    class="py-2 hover:bg-gray-200 dark:hover:bg-white/10"
                    :title="$t('profile.edit.action')"
                    @click="$solid.editProfile()"
                >
                    <i-mdi-pencil class="size-5" />
                    <span class="sr-only">{{ $t('profile.edit.action') }}</span>
                </Button>
            </template>
        </ProfileCard>
        <p :class="{ 'mt-4': profile }" class="text-sm text-gray-600 dark:text-gray-400">
            {{ $t('profile.share.description') }}
        </p>
        <div class="mt-3 flex items-center gap-2 rounded-md bg-gray-100 p-1 pl-3 dark:bg-white/10">
            <span class="min-w-0 flex-1 truncate text-sm text-gray-700 dark:text-gray-300" :title="shareUrl">
                {{ shareUrl }}
            </span>
            <div class="flex">
                <ShareButton variant="ghost" :title="profile?.name" :url="shareUrl" />
                <Button variant="ghost" :title="$t('profile.share.copyUrl')" @click="copyShareUrl()">
                    <i-ph-copy-bold class="size-4" />
                    <span class="sr-only">{{ $t('profile.share.copyUrl') }}</span>
                </Button>
            </div>
        </div>
    </Modal>
</template>

<script setup lang="ts">
import { copyToClipboard, translate, UI } from '@aerogel/core';
import { routeUrl } from '@aerogel/plugin-routing';
import { ProfileCard, Solid } from '@aerogel/plugin-solid';
import { computed } from 'vue';

const profile = computed(() => Solid.user);
const shareUrl = computed(
    () =>
        routeUrl({
            name: 'profile',
            query: profile.value ? { webId: profile.value.webId, sharing: 'true' } : { sharing: 'true' },
        }).href,
);

async function copyShareUrl() {
    if (await copyToClipboard(shareUrl.value)) {
        UI.toast(translate('profile.share.urlCopied'));
    }
}
</script>
