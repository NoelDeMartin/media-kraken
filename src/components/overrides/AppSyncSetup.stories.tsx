import { LocalFirstFake } from '@aerogel/plugin-local-first';
import { SolidFake } from '@aerogel/plugin-solid';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { SyncSetupStatuses, SyncStatuses } from 'soukai-bis';

import AppSyncSetup from './AppSyncSetup.vue';

type StoryArgs = { state: 'pending' | 'paused' | 'failed' };

type Story = StoryObj<typeof meta>;

const profile = SolidFake.fakeProfile('Alice');

const meta: Meta<StoryArgs> = {
    title: 'Organisms/AppSyncSetup',
    component: AppSyncSetup,
    parameters: { layout: 'fullscreen' },
    args: { state: 'pending' },
    argTypes: {
        state: { control: 'select', options: ['pending', 'paused', 'failed'] },
    },
    beforeEach: ({ args }) => {
        SolidFake.fakeState({ status: 'connected', user: profile, session: SolidFake.fakeSession(profile) });
        LocalFirstFake.setState({
            status: SyncStatuses.Online,
            syncSetupStatus: {
                pending: SyncSetupStatuses.Pending,
                paused: SyncSetupStatuses.Paused,
                failed: SyncSetupStatuses.Failed,
            }[args.state],
            setupPhase: args.state === 'pending' ? null : 'started',
            setupPaused: args.state === 'paused',
            setupDismissed: false,
            setupError: args.state === 'failed' ? new Error('Failed to connect to Solid POD.') : null,
        });
    },
    render: () => (
        <div class="flex min-h-screen flex-col">
            <AppSyncSetup />
        </div>
    ),
};

export const Pending: Story = {};

export const Paused: Story = {
    args: { state: 'paused' },
};

export const Failed: Story = {
    args: { state: 'failed' },
};

export default meta;
