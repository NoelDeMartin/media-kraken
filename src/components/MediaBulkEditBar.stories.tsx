import { Button } from '@aerogel/core';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import IconSwap from '~icons/ph/swap';
import IconTrash from '~icons/ph/trash';

import MediaBulkEditBar from './MediaBulkEditBar.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    selectedCount: number;
    totalCount?: number;
};

const meta: Meta<StoryArgs> = {
    title: 'Molecules/MediaBulkEditBar',
    component: MediaBulkEditBar,
    args: {
        selectedCount: 3,
        totalCount: 18,
    },
    render: (args) => (
        <div class="rounded-md border border-gray-200 p-4 dark:border-white/10">
            <MediaBulkEditBar selectedCount={args.selectedCount} totalCount={args.totalCount}>
                {{
                    default: ({ disabled }: { disabled: boolean }) => (
                        <>
                            <Button size="small" variant="outline" class="px-2.5 py-1.5" disabled={disabled}>
                                <IconSwap class="size-4" />
                                Change status
                            </Button>
                            <Button size="small" variant="outline" class="px-2.5 py-1.5" disabled={disabled}>
                                <IconTrash class="size-4" />
                                Delete
                            </Button>
                        </>
                    ),
                }}
            </MediaBulkEditBar>
        </div>
    ),
};

export const Default: Story = {};

export const NoneSelected: Story = {
    args: { selectedCount: 0 },
};

export const AllSelected: Story = {
    args: { selectedCount: 18, totalCount: 18 },
};

export default meta;
