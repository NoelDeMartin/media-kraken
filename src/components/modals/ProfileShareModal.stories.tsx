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
        SolidFake.setState({
            session: SolidFake.fakeSession(alice),
            previousSession: null,
        });
    },
    render: () => <ModalStory component={ProfileShareModal} />,
};

export const Default: Story = {};

export default meta;
