import { UI } from '@aerogel/core';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { expect, screen } from 'storybook/test';

import { fakeEpisodesSyncToast } from '@/lib/storybook/episodesSync';

import EpisodesSyncToast from './EpisodesSyncToast.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Molecules/EpisodesSyncToast',
    component: EpisodesSyncToast,
    tags: ['!autodocs'],
    parameters: { layout: 'fullscreen' },
    render: () => <div class="h-screen" />,
};

export const Running: Story = {
    beforeEach: () => fakeEpisodesSyncToast(),
};

export const Paused: Story = {
    beforeEach: () => fakeEpisodesSyncToast({ status: 'paused' }),
};

export const NewEpisodes: Story = {
    beforeEach: () => fakeEpisodesSyncToast({ status: 'completed' }),
};

export const WithoutOutdatedShows: Story = {
    beforeEach: () => fakeEpisodesSyncToast({ completed: 0, total: 0, updated: 0 }),
};

export const WithOtherToasts: Story = {
    ...Running,
    async play() {
        const progress = await screen.findByText('3 of 12 shows');

        UI.toast('Marked **The Matrix** as watched.');

        const message = await screen.findByText('The Matrix');

        await expect(message.getBoundingClientRect().bottom).toBeLessThan(progress.getBoundingClientRect().top);
    },
};

export const Mobile: Story = {
    ...WithOtherToasts,
    globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export default meta;
