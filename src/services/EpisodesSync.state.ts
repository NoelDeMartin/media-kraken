import { defineServiceState } from '@aerogel/core';
import { isTesting } from '@noeldemartin/utils';

export type EpisodesSyncProgress = {
    status: 'running' | 'paused' | 'completed';
    completed: number;
    total: number;
    updated: number;
};

export default defineServiceState({
    name: 'episodesSync',
    persist: ['runOnStartup'],
    initialState: () => ({
        progress: null as EpisodesSyncProgress | null,
        runOnStartup: !isTesting('e2e'),
    }),
    computed: {
        running: ({ progress }) => progress?.status === 'running',
    },
});
