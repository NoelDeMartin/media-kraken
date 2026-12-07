import { ModalStory, modalStoryParameters } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import MediaImportFromCustomModal from './MediaImportFromCustomModal.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Modals/MediaImportFromCustomModal',
    component: MediaImportFromCustomModal,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    render: () => <ModalStory component={MediaImportFromCustomModal} />,
};

export const Default: Story = {};

export default meta;
