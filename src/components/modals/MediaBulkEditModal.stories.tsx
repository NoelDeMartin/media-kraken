import { ModalStory, modalStoryParameters, waitUntilStorySettled } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { screen, userEvent } from 'storybook/test';

import { sampleMovie, sampleShow, waitUntilSampleCollectionSeeded } from '@/lib/storybook/collection';
import { useSampleCollection } from '@/lib/storybook/composables/useSampleCollection';

import MediaBulkEditModal from './MediaBulkEditModal.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    type: 'movies' | 'shows';
    titles: string[];
};

const meta: Meta<StoryArgs> = {
    title: 'Modals/MediaBulkEditModal',
    component: MediaBulkEditModal,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    args: {
        type: 'movies',
        titles: ['The Substance', 'All That Jazz', 'The Testament of Dr. Mabuse'],
    },
    render: (args) => ({
        setup() {
            const collection = useSampleCollection();

            return () => {
                if (!collection.value) {
                    return null;
                }

                const media =
                    args.type === 'movies'
                        ? args.titles.map((title) => sampleMovie(collection.value!, title))
                        : args.titles.map((title) => sampleShow(collection.value!, title));

                return <ModalStory component={MediaBulkEditModal} props={{ type: args.type, media }} />;
            };
        },
    }),
};

export const Movies: Story = {};

export const MoviesResetWatchHistory: Story = {
    args: {
        type: 'movies',
        titles: ['The Substance', 'The Tale of The Princess Kaguya', 'All That Jazz'],
    },
    play: async () => {
        await waitUntilSampleCollectionSeeded();
        await waitUntilStorySettled();
        await userEvent.click(screen.getByRole('combobox'));
        await userEvent.click(await screen.findByRole('option', { name: 'Pending' }));
    },
};

export const Shows: Story = {
    args: {
        type: 'shows',
        titles: ['Severance', 'Freaks and Geeks', 'Twin Peaks'],
    },
};

export default meta;
