import { ModalStory, modalStoryParameters } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import type { Media } from '@/lib/media';
import { useSampleCollection } from '@/lib/storybook/composables/useSampleCollection';
import Movie from '@/models/Movie';
import Show from '@/models/Show';

import MediaSynchronizeModal from './MediaSynchronizeModal.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    type: 'movies' | 'shows';
    pendingCount: number;
    empty?: boolean;
};

function createPendingMedia(type: 'movies' | 'shows', count: number): Media[] {
    return Array.from({ length: count }, (_, index) =>
        type === 'movies'
            ? new Movie({ title: `Unsynced Movie ${index + 1}` })
            : new Show({ name: `Unsynced Show ${index + 1}` }),
    );
}

const meta: Meta<StoryArgs> = {
    title: 'Modals/MediaSynchronizeModal',
    component: MediaSynchronizeModal,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    args: { type: 'movies', pendingCount: 0, empty: false },
    render: (args) => ({
        setup() {
            const collection = useSampleCollection();

            return () => {
                if (!collection.value) {
                    return null;
                }

                const baseMedia = args.empty ? [] : collection.value[args.type];
                const media: Media[] = [...baseMedia, ...createPendingMedia(args.type, args.pendingCount)];

                return <ModalStory component={MediaSynchronizeModal} props={{ media, type: args.type }} />;
            };
        },
    }),
};

export const UpToDate: Story = {};

export const Pending: Story = {
    args: { pendingCount: 3 },
};

export const PendingSingle: Story = {
    args: { pendingCount: 1 },
};

export const Shows: Story = {
    args: { type: 'shows', pendingCount: 2 },
};

export const Empty: Story = {
    args: { empty: true },
};

export default meta;
