import { ModalStory, modalStoryParameters } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import MediaImportFromNetflixModal from './MediaImportFromNetflixModal.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Modals/MediaImportFromNetflixModal',
    component: MediaImportFromNetflixModal,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    render: () => <ModalStory component={MediaImportFromNetflixModal} />,
};

export const Default: Story = {};

export default meta;
