import { ModalStory, modalStoryParameters } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import QuickStartModal from './QuickStartModal.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Modals/QuickStartModal',
    component: QuickStartModal,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    render: () => <ModalStory component={QuickStartModal} />,
};

export const Default: Story = {};

export default meta;
