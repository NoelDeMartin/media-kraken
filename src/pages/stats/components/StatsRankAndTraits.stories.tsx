import type { Meta, StoryObj } from '@storybook/vue3-vite';

import { getStatsSnapshot } from '@/lib/snapshot';
import { useSampleStatsSnapshot } from '@/lib/storybook/composables/useSampleStatsSnapshot';

import StatsRankAndTraits from './StatsRankAndTraits.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Organisms/StatsRankAndTraits',
    component: StatsRankAndTraits,
};

export const Default: Story = {
    render: () => ({
        setup() {
            const snapshot = useSampleStatsSnapshot();

            return () =>
                snapshot.value && (
                    <div class="flex max-w-4xl flex-col gap-4">
                        <StatsRankAndTraits snapshot={snapshot.value} />
                    </div>
                );
        },
    }),
};

export const Empty: Story = {
    render: () => (
        <div class="flex max-w-4xl flex-col gap-4">
            <StatsRankAndTraits snapshot={getStatsSnapshot([], [])} />
        </div>
    ),
};

export const Ranked: Story = {
    render: () => ({
        setup() {
            const snapshot = useSampleStatsSnapshot();

            return () => {
                const value = snapshot.value;
                const counts = value && {
                    ...value.counts,
                    movies: { ...value.counts.movies, watched: value.counts.movies.watched * 20 },
                };

                return (
                    value &&
                    counts && (
                        <div class="max-w-4xl">
                            <StatsRankAndTraits snapshot={{ ...value, counts }} />
                        </div>
                    )
                );
            };
        },
    }),
};

export default meta;
