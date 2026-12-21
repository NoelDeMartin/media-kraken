import { SolidFake } from '@aerogel/plugin-solid';
import { ModalStory, modalStoryParameters } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import ProfileShareModal from './ProfileShareModal.vue';

type Story = StoryObj<typeof meta>;

const alice = SolidFake.fakeProfile('Alice');

const meta: Meta = {
    title: 'Modals/ProfileShareModal',
    component: ProfileShareModal,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    beforeEach: () => {
        SolidFake.fakeState({ status: 'connected', user: alice, session: SolidFake.fakeSession(alice) });
    },
    render: () => <ModalStory component={ProfileShareModal} />,
};

export const Default: Story = {};

export default meta;
