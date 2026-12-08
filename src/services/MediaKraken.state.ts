import { defineServiceState } from '@aerogel/core';

export default defineServiceState({
    name: 'mediaKraken',
    persist: ['acknowledgedBeta'],
    initialState: () => ({
        acknowledgedBeta: false,
    }),
});
