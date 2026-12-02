import type { Meta, StoryObj } from '@storybook/vue3-vite';

import { getStatsSnapshot } from '@/lib/snapshot';
import { useSampleStatsSnapshot } from '@/lib/storybook/composables/useSampleStatsSnapshot';

import StatsMostWatched from './StatsMostWatched.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Organisms/StatsMostWatched',
    component: StatsMostWatched,
};

export const Default: Story = {
    render: () => ({
        setup() {
            const snapshot = useSampleStatsSnapshot();

            return () =>
                snapshot.value && (
                    <div class="flex max-w-4xl flex-col gap-4">
                        <StatsMostWatched snapshot={snapshot.value} />
                    </div>
                );
        },
    }),
};

export const Empty: Story = {
    render: () => (
        <div class="flex max-w-4xl flex-col gap-4">
            <StatsMostWatched snapshot={getStatsSnapshot([], [])} />
        </div>
    ),
};

export default meta;
