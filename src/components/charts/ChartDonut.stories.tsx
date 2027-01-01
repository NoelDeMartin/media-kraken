import type { Meta, StoryObj } from '@storybook/vue3-vite';

import ChartDonut from './ChartDonut.vue';

type Story = StoryObj<typeof meta>;

const meta = {
    title: 'Molecules/ChartDonut',
    component: ChartDonut,
    args: {
        label: 'Movies',
        slices: [
            { label: 'Watched', value: 11, color: 'var(--color-watched-500)' },
            { label: 'Dropped', value: 2, color: 'var(--color-muted-text)' },
            { label: 'Pending', value: 5, color: 'var(--color-pending-500)' },
        ],
    },
} satisfies Meta<typeof ChartDonut>;

export const Default: Story = {};

export const SingleSlice: Story = {
    args: { slices: [{ label: 'Watched', value: 3, color: 'var(--color-watched-500)' }] },
};

export const Empty: Story = {
    args: { slices: [{ label: 'Watched', value: 0, color: 'var(--color-watched-500)' }] },
};

export default meta;
