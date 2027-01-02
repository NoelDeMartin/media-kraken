import { UI } from '@aerogel/core';
import { LocalFirstFake } from '@aerogel/plugin-local-first';
import { SolidFake } from '@aerogel/plugin-solid';
import { waitUntilStorySettled } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { SyncStatuses } from 'soukai-bis';
import { screen, userEvent } from 'storybook/test';

import { waitUntilSampleCollectionSeeded } from '@/lib/storybook/collection';
import { fakeEpisodesSync, fakeEpisodesSyncToast } from '@/lib/storybook/episodesSync';
import PageStory from '@/lib/storybook/PageStory.vue';
import Movie from '@/models/Movie';

import Home from './Index.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Pages/Home',
    component: Home,
    tags: ['!autodocs'],
    parameters: { layout: 'fullscreen' },
};

export const Default: Story = {
    render: () => <PageStory route={{ name: 'home' }} />,
};

export const SynchronizingNewEpisodes: Story = {
    ...Default,
    beforeEach: () => fakeEpisodesSyncToast(),
};

export const SynchronizingNewEpisodesSignedIn: Story = {
    ...Default,
    beforeEach: () => {
        const alice = SolidFake.fakeProfile('Alice');

        SolidFake.fakeState({ status: 'connected', user: alice, session: SolidFake.fakeSession(alice) });
        LocalFirstFake.setState({ status: SyncStatuses.Online, setupPhase: 'completed' });

        const reset = fakeEpisodesSync();

        return async () => {
            reset();

            await UI.closeAllModals();
        };
    },
    async play() {
        await waitUntilSampleCollectionSeeded();
        await screen.findByRole('button', { name: 'Open account' }, { timeout: 15000 });
        await waitUntilStorySettled();
        await userEvent.click(screen.getByRole('button', { name: 'Open account' }));
        await userEvent.click(await screen.findByText('Advanced options'));
    },
};

export const WelcomeGuest: Story = {
    beforeEach: () => {
        SolidFake.fakeState({ status: 'loggedOut', error: null });
    },
    render: () => <PageStory route={{ name: 'home' }} empty />,
};

export const WelcomeLoggedIn: Story = {
    beforeEach: () => {
        const alice = SolidFake.fakeProfile('Alice');

        SolidFake.fakeState({ status: 'connected', user: alice, session: SolidFake.fakeSession(alice) });
    },
    render: () => <PageStory route={{ name: 'home' }} empty />,
};

export const CaughtUp: Story = {
    render: () => (
        <PageStory
            empty
            route={async () => {
                const movie = await Movie.create({ title: 'The Matrix' });

                await movie.updateWatchingStatus('watched');

                return { name: 'home' };
            }}
        />
    ),
};

export default meta;
