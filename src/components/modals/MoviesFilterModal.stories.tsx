import { ModalStory, modalStoryParameters } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import type { MoviesFilter } from '@/lib/movies';
import { useSampleCollection } from '@/lib/storybook/composables/useSampleCollection';

import MoviesFilterModal from './MoviesFilterModal.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    filters: MoviesFilter | null;
};

const meta: Meta<StoryArgs> = {
    title: 'Modals/MoviesFilterModal',
    component: MoviesFilterModal,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    args: { filters: null },
    render: (args) => ({
        setup() {
            const collection = useSampleCollection();

            return () =>
                collection.value && (
                    <ModalStory
                        component={MoviesFilterModal}
                        props={{ movies: collection.value.movies, filters: args.filters }}
                    />
                );
        },
    }),
};

export const Default: Story = {};

export const WithFilters: Story = {
    args: {
        filters: {
            watchingStatus: 'watched',
            genres: ['tmdb:18'],
            directors: null,
            rating: [6, 10],
            withNotes: true,
        },
    },
};

export default meta;
