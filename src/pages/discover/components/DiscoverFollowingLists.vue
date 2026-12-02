<template>
    <section>
        <SectionTitle>
            <i-ph-users-three class="size-6" />
            {{ $t('discover.followingLists') }}
            <template #actions>
                <Button
                    variant="secondary"
                    size="small"
                    :title="$t('discover.manageFollows.action')"
                    @click="$ui.modal(FollowsModal)"
                >
                    <i-ph-users class="size-4" />
                    <span class="sr-only sm:not-sr-only">{{ $t('discover.manageFollows.action') }}</span>
                </Button>
            </template>
        </SectionTitle>
        <div v-if="loading && followingLists.length === 0" class="flex items-center justify-center py-16">
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <p v-else-if="followingLists.length === 0" class="mt-8 text-center text-gray-600 dark:text-gray-400">
            {{ followees.length === 0 ? $t('discover.noFollowing') : $t('discover.noLists') }}
        </p>
        <MediaGrid v-else class="mt-4" item-width="16rem">
            <ListCard v-for="{ owner, list } of sortedFollowingLists" :key="list.url" :list :owner />
        </MediaGrid>
    </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import FollowsModal from '@/components/modals/FollowsModal.vue';
import { sortByLocale } from '@/lib/media';
import { useFollowingLists } from '@/pages/discover/composables/useFollowingLists';

const { followingLists, followees, loading } = useFollowingLists();
const sortedFollowingLists = computed(() => sortByLocale(followingLists.value, ({ list }) => list.name));
</script>
