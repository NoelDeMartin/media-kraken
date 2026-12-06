import { defineServiceState } from '@aerogel/core';

export default defineServiceState({
    name: 'discovery',
    persist: ['dismissedRecommendations'],
    initialState: () => ({
        dismissedRecommendations: [] as string[],
    }),
});
