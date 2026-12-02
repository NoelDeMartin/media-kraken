import { ModalStory, modalStoryParameters } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import type { ShowsFilter } from '@/lib/shows';
import { useSampleCollection } from '@/lib/storybook/composables/useSampleCollection';

import ShowsFilterModal from './ShowsFilterModal.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    filters: ShowsFilter | null;
};

const meta: Meta<StoryArgs> = {
    title: 'Modals/ShowsFilterModal',
    component: ShowsFilterModal,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    args: { filters: null },
    render: (args) => ({
        setup() {
            const collection = useSampleCollection();

            return () =>
                collection.value && (
                    <ModalStory
                        component={ShowsFilterModal}
                        props={{ shows: collection.value.shows, filters: args.filters }}
                    />
                );
        },
    }),
};

export const Default: Story = {};

export const WithFilters: Story = {
    args: {
        filters: {
            watchingStatus: 'watching',
            genres: ['tmdb:18'],
            creators: null,
            rating: [6, 10],
            withNotes: true,
        },
    },
};

export default meta;
