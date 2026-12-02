import { defineServiceState } from '@aerogel/core';

export default defineServiceState({
    name: 'discovery',
    persist: ['followSuggestionsDismissed', 'dismissedRecommendations'],
    initialState: () => ({
        followSuggestionsDismissed: false,
        dismissedRecommendations: [] as string[],
    }),
});
