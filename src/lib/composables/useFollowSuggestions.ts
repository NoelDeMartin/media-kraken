import { Errors } from '@aerogel/core';
import { Solid } from '@aerogel/plugin-solid';
import type { SolidUserProfile } from '@noeldemartin/solid-utils';
import { computed, ref, shallowRef, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';

import { useFollowing } from '@/lib/composables/useFollowing';
import Discovery from '@/services/Discovery';

export interface FollowSuggestionsState {
    suggestions: ComputedRef<SolidUserProfile[]>;
    loading: Ref<boolean>;
    pendingFollows: Ref<Set<string>>;
    follow(person: SolidUserProfile): Promise<void>;
}

export function useFollowSuggestions(): FollowSuggestionsState {
    let loadId = 0;
    const followSuggestions = shallowRef<SolidUserProfile[]>([]);
    const loading = ref(false);
    const pendingFollows = ref(new Set<string>());
    const { followees } = useFollowing();
    const suggestions = computed(() =>
        followSuggestions.value.filter((person) => !followees.value.includes(person.webId)),
    );

    async function load(reset: boolean): Promise<void> {
        const currentLoadId = ++loadId;
        const isStale = () => currentLoadId !== loadId;

        if (reset) {
            followSuggestions.value = [];
        }

        if (!Solid.isLoggedIn()) {
            loading.value = false;

            return;
        }

        loading.value = true;

        try {
            const loadedFollowSuggestions = await Discovery.fetchFollowSuggestions();

            if (!isStale()) {
                followSuggestions.value = loadedFollowSuggestions;
            }
        } catch (error) {
            if (!isStale()) {
                await Errors.report(error);
            }
        } finally {
            if (!isStale()) {
                loading.value = false;
            }
        }
    }

    async function follow(person: SolidUserProfile): Promise<void> {
        if (pendingFollows.value.has(person.webId)) {
            return;
        }

        pendingFollows.value = new Set(pendingFollows.value).add(person.webId);

        try {
            await Discovery.follow(person.webId);
        } catch (error) {
            await Errors.report(error);
        } finally {
            const next = new Set(pendingFollows.value);
            next.delete(person.webId);
            pendingFollows.value = next;
        }
    }

    watch(
        [() => Solid.user?.webId, () => Solid.isLoggedIn(), followees],
        ([webId, loggedIn], oldValues) => {
            const accountChanged = !oldValues || webId !== oldValues[0] || loggedIn !== oldValues[1];

            void load(accountChanged);
        },
        { immediate: true },
    );

    return { suggestions, loading, pendingFollows, follow };
}
