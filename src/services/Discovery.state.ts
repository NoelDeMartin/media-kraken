import { defineServiceState } from '@aerogel/core';

export default defineServiceState({
    name: 'discovery',
    persist: ['suggestionsDismissed'],
    initialState: () => ({
        suggestionsDismissed: false,
    }),
});
