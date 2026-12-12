import type { Meta, StoryObj } from '@storybook/vue3-vite';

import ShowMoreButton from './ShowMoreButton.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    label: string;
};

const meta: Meta<StoryArgs> = {
    title: 'Atoms/ShowMoreButton',
    component: ShowMoreButton,
    args: {
        label: 'Show more',
    },
    render: (args) => <ShowMoreButton>{args.label}</ShowMoreButton>,
};

export const Default: Story = {};

export const WithRemaining: Story = {
    args: {
        label: 'Show more (13 left)',
    },
};

export default meta;
