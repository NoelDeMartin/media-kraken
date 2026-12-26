import { UI } from '@aerogel/core';

import EpisodesSyncToast from '@/components/EpisodesSyncToast.vue';
import EpisodesSync from '@/services/EpisodesSync';
import type { EpisodesSyncProgress } from '@/services/EpisodesSync.state';

export function fakeEpisodesSync(progress: Partial<EpisodesSyncProgress> = {}): () => void {
    EpisodesSync.setState({ progress: { status: 'running', completed: 3, total: 12, updated: 2, ...progress } });

    return () => EpisodesSync.setState({ progress: null });
}

export function fakeEpisodesSyncToast(progress: Partial<EpisodesSyncProgress> = {}): () => void {
    const reset = fakeEpisodesSync(progress);

    UI.toast('', { component: EpisodesSyncToast });

    return () => {
        reset();
        UI.setState({ toasts: [] });
    };
}
