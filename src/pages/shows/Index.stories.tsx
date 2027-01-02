import { waitUntilStorySettled } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { screen, userEvent } from 'storybook/test';

import { waitUntilSampleCollectionSeeded } from '@/lib/storybook/collection';
import { fakeEpisodesSyncToast } from '@/lib/storybook/episodesSync';
import PageStory from '@/lib/storybook/PageStory.vue';

import ShowsIndex from './Index.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Pages/ShowsIndex',
    component: ShowsIndex,
    tags: ['!autodocs'],
    parameters: { layout: 'fullscreen' },
};

export const Grid: Story = {
    render: () => <PageStory route={{ name: 'shows.index' }} />,
};

export const Table: Story = {
    render: () => <PageStory route={{ name: 'shows.index', query: { view: 'table' } }} />,
};

export const Filtered: Story = {
    render: () => <PageStory route={{ name: 'shows.index', query: { watchingStatus: 'watching' } }} />,
};

export const NoResults: Story = {
    render: () => <PageStory route={{ name: 'shows.index', query: { q: 'not found' } }} />,
};

export const EmptyCollection: Story = {
    render: () => <PageStory route={{ name: 'shows.index' }} empty />,
};

export const ActionsMenu: Story = {
    ...Grid,
    async play() {
        await waitUntilSampleCollectionSeeded();
        await screen.findByRole('button', { name: 'Open actions menu' }, { timeout: 15000 });
        await waitUntilStorySettled();
        await userEvent.click(screen.getByRole('button', { name: 'Open actions menu' }));
    },
};

export const ActionsMenuSynchronizing: Story = {
    ...ActionsMenu,
    beforeEach: () => fakeEpisodesSyncToast(),
};

export default meta;
