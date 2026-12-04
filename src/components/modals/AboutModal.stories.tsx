import { ModalStory, modalStoryParameters } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import AboutModal from './AboutModal.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Modals/AboutModal',
    component: AboutModal,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    render: () => <ModalStory component={AboutModal} />,
};

export const Default: Story = {};

export default meta;
