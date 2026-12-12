import type { Meta, StoryObj } from '@storybook/vue3-vite';

import { useSampleCollection } from '@/lib/storybook/composables/useSampleCollection';

import HomeMovies from './HomeMovies.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta<typeof HomeMovies> = {
    title: 'Organisms/HomeMovies',
    component: HomeMovies,
};

export const Default: Story = {
    render: () => ({
        setup() {
            const collection = useSampleCollection();

            return () => collection.value && <HomeMovies />;
        },
    }),
};

export default meta;
