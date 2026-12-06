<template>
    <section>
        <SectionTitle>
            <i-ph-users-three class="size-6" />
            {{ $t('discover.followingLists') }}
            <template #actions>
                <Button variant="ghost" :title="$t('discover.manageFollows.action')" @click="$ui.modal(FollowsModal)">
                    <i-ph-user-list class="size-5" />
                    <span class="sr-only">{{ $t('discover.manageFollows.action') }}</span>
                </Button>
            </template>
        </SectionTitle>
        <div
            v-if="(loading || (loadingSuggestions && followees.length === 0)) && followingLists.length === 0"
            class="flex items-center justify-center py-16"
        >
            <i-svg-spinners-3-dots-scale-middle class="text-primary-500 h-8 w-full" />
        </div>
        <EmptyState v-else-if="followees.length === 0" :title="$t('discover.noFollowing')" class="mt-4">
            {{
                suggestions.length > 0
                    ? $t('discover.noFollowingFriendsDescription')
                    : $t('discover.noFollowingDescription')
            }}
            <template #actions>
                <FollowSuggestionCard
                    v-for="person of suggestions"
                    :key="person.webId"
                    :web-id="person.webId"
                    :profile="person"
                    :loading="pendingFollows.has(person.webId)"
                    class="max-w-sm"
                    @follow="follow(person)"
                />
                <Button v-if="suggestions.length === 0" variant="secondary" @click="$ui.modal(FollowsModal)">
                    {{ $t('discover.findPeople') }}
                </Button>
            </template>
        </EmptyState>
        <EmptyState v-else-if="followingLists.length === 0" :title="$t('discover.noLists')" class="mt-4">
            {{ $t('discover.noListsDescription') }}
        </EmptyState>
        <MediaGrid v-else class="mt-4" item-width="16rem">
            <ListCard v-for="{ owner, list } of sortedFollowingLists" :key="list.url" :list :owner />
        </MediaGrid>
    </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import FollowsModal from '@/components/modals/FollowsModal.vue';
import { useFollowSuggestions } from '@/lib/composables/useFollowSuggestions';
import { sortByLocale } from '@/lib/media';
import { useFollowingLists } from '@/pages/discover/composables/useFollowingLists';

const { followingLists, followees, loading } = useFollowingLists();
const { suggestions, loading: loadingSuggestions, pendingFollows, follow } = useFollowSuggestions();
const sortedFollowingLists = computed(() => sortByLocale(followingLists.value, ({ list }) => list.name));
</script>
