import { BrowserFake } from '@aerogel/core';
import { SolidFake } from '@aerogel/plugin-solid';
import { ModalStory, modalStoryParameters } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { watchEffect } from 'vue';

import ProfileShareModal from './ProfileShareModal.vue';

type Story = StoryObj<typeof meta>;

type StoryArgs = {
    supportsSharing: boolean;
};

const alice = SolidFake.fakeProfile('Alice');

const meta: Meta<StoryArgs> = {
    title: 'Modals/ProfileShareModal',
    component: ProfileShareModal,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    args: {
        supportsSharing: true,
    },
    beforeEach: () => {
        SolidFake.fakeState({ status: 'connected', user: alice, session: SolidFake.fakeSession(alice) });
    },
    render: (args) => ({
        setup() {
            watchEffect(() => BrowserFake.setState({ supportsSharing: args.supportsSharing }));

            return () => <ModalStory component={ProfileShareModal} />;
        },
    }),
};

export const Default: Story = {};

export const SharingUnsupported: Story = {
    args: { supportsSharing: false },
};

export default meta;
