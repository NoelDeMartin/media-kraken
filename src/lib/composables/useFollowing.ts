import { useModels } from '@aerogel/reactivity';
import { arrayUnique } from '@noeldemartin/utils';
import { computed } from 'vue';
import type { ComputedRef, Ref } from 'vue';

import FollowAction from '@/models/FollowAction';
import Discovery from '@/services/Discovery';

export interface UseFollowingReturn {
    followees: ComputedRef<string[]>;
    isFollowing: (webId: string) => boolean;
    loading: Ref<boolean>;
}

export function useFollowing(): UseFollowingReturn {
    const { models: actions, loading } = useModels(FollowAction);
    const followees = computed(() =>
        arrayUnique(actions.value.filter((action) => Discovery.isMediaFollow(action)).map((action) => action.followee)),
    );

    return {
        followees,
        loading,
        isFollowing: (webId: string) => followees.value.includes(webId),
    };
}
