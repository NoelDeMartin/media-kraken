import { SettingsModal } from '@aerogel/core';
import { SolidFake } from '@aerogel/plugin-solid';
import { ModalStory, modalStoryParameters } from '@aerogel/storybook';
import type { Meta, StoryObj } from '@storybook/vue3-vite';

import EpisodesSync from '@/services/EpisodesSync';

import StartupEpisodesSyncSetting from './StartupEpisodesSyncSetting.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Molecules/StartupEpisodesSyncSetting',
    component: StartupEpisodesSyncSetting,
    tags: ['!autodocs'],
    parameters: modalStoryParameters,
    beforeEach: () => {
        SolidFake.fakeState({ status: 'loggedOut', error: null });

        return () => EpisodesSync.setState({ runOnStartup: true });
    },
    render: () => <ModalStory component={SettingsModal} />,
};

export const Enabled: Story = {};

export const Disabled: Story = {
    beforeEach: () => EpisodesSync.setState({ runOnStartup: false }),
};

export default meta;
