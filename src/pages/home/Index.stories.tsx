import { SolidFake } from '@aerogel/plugin-solid';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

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
