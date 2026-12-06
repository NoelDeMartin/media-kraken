import { Button } from '@aerogel/core';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import EmptyState from './EmptyState.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    title: string;
    description: string;
    actions: boolean;
};

const meta: Meta<StoryArgs> = {
    title: 'Molecules/EmptyState',
    component: EmptyState,
    args: {
        title: 'Your movie collection is empty',
        description: "Search for movies you've watched or want to watch, or bring them over from another app.",
        actions: true,
    },
    render: (args) => (
        <EmptyState title={args.title}>
            {{
                default: () => args.description,
                actions: args.actions
                    ? () => [<Button>Add your first movie</Button>, <Button variant="secondary">Import</Button>]
                    : undefined,
            }}
        </EmptyState>
    ),
};

export const Default: Story = {};

export const WithoutActions: Story = { args: { actions: false } };

export default meta;
