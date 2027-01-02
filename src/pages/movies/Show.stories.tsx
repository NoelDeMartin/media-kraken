import { waitUntilStorySettled } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { screen, userEvent } from 'storybook/test';

import { sampleMovie, type SampleCollection, waitUntilSampleCollectionSeeded } from '@/lib/storybook/collection';
import PageStory from '@/lib/storybook/PageStory.vue';
import Movie from '@/models/Movie';

import MoviesShow from './Show.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Pages/MoviesShow',
    component: MoviesShow,
    tags: ['!autodocs'],
    parameters: { layout: 'fullscreen' },
};

function movieRoute(title: string) {
    return (collection: SampleCollection) => sampleMovie(collection, title).route;
}

async function openActionsMenu(): Promise<void> {
    await waitUntilSampleCollectionSeeded();
    await waitUntilStorySettled();
    await userEvent.click(screen.getByRole('button', { name: 'Open actions menu' }));
}

export const Watched: Story = {
    render: () => <PageStory route={movieRoute('The Substance')} />,
};

export const Rewatched: Story = {
    render: () => <PageStory route={movieRoute('The Tale of The Princess Kaguya')} />,
};

export const RewatchedActions: Story = {
    ...Rewatched,
    play: openActionsMenu,
};

export const ResetWatchHistoryConfirmation: Story = {
    ...Rewatched,
    async play() {
        await openActionsMenu();
        await userEvent.click(await screen.findByRole('menuitem', { name: 'Drop' }));
    },
};

export const Pending: Story = {
    render: () => <PageStory route={movieRoute('All That Jazz')} />,
};

export const Dropped: Story = {
    render: () => <PageStory route={movieRoute('The Testament of Dr. Mabuse')} />,
};

export const WithoutMetadata: Story = {
    render: () => (
        <PageStory route={async () => (await Movie.create({ title: "Grandma's home videos" })).route} empty />
    ),
};

export const NotFound: Story = {
    render: () => <PageStory route={{ name: 'movies.show', params: { movie: 'not-found' } }} empty />,
};

export default meta;
