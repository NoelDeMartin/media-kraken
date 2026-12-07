import { CloudFake } from '@aerogel/plugin-local-first';
import { SolidFake } from '@aerogel/plugin-solid';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import type { SyncJob } from 'soukai-bis';

import AppCloudSetup from './AppCloudSetup.vue';

type SetupStoryState =
    | 'pending'
    | 'running'
    | 'reconnecting'
    | 'disconnected'
    | 'stopped'
    | 'offline'
    | 'failed'
    | 'completed';

type StoryArgs = {
    state: SetupStoryState;
    progress: number | null;
    errorMessage: string;
};

type Story = StoryObj<typeof meta>;

const profile = SolidFake.fakeProfile('Alice');

function createFakeSyncJob(progress: number): SyncJob {
    return {
        progress,
        listeners: {
            add: () => () => {},
        },
    } as unknown as SyncJob;
}

const meta: Meta<StoryArgs> = {
    title: 'Organisms/AppCloudSetup',
    component: AppCloudSetup,
    parameters: { layout: 'fullscreen' },
    args: {
        state: 'pending',
        progress: null,
        errorMessage: 'Failed to connect to Solid POD.',
    },
    argTypes: {
        state: {
            control: 'select',
            options: [
                'pending',
                'running',
                'reconnecting',
                'disconnected',
                'stopped',
                'offline',
                'failed',
                'completed',
            ],
        },
        progress: {
            control: { type: 'range', min: 0, max: 1, step: 0.05 },
        },
        errorMessage: { control: 'text' },
    },
    beforeEach: ({ args }) => {
        const session = SolidFake.fakeSession(profile);

        SolidFake.setState({
            loginOngoing: args.state === 'reconnecting',
            session: args.state === 'disconnected' ? null : session,
            previousSession:
                args.state === 'disconnected'
                    ? {
                          profile,
                          loginUrl: profile.webId,
                          authenticator: 'inrupt',
                          error: null,
                      }
                    : null,
        });

        CloudFake.setState({
            status:
                args.state === 'disconnected'
                    ? 'disconnected'
                    : args.state === 'offline'
                      ? 'offline'
                      : args.state === 'running'
                        ? 'syncing'
                        : 'online',
            setupState: args.state === 'completed' ? 'completed' : null,
            setupOngoing: !['pending', 'completed'].includes(args.state),
            setupStopped: args.state === 'stopped',
            setupDismissed: false,
            setupRunning: args.state === 'running',
            setupError: args.state === 'failed' ? new Error(args.errorMessage || 'Setup failed') : null,
            syncError: null,
            syncJob: args.state === 'running' && args.progress !== null ? createFakeSyncJob(args.progress) : null,
        });
    },
    render: () => (
        <div class="flex min-h-screen flex-col">
            <AppCloudSetup>
                <div class="grid grow place-items-center p-8 text-gray-500">
                    Setup complete — application content is visible.
                </div>
            </AppCloudSetup>
        </div>
    ),
};

export const Pending: Story = {};

export const Running: Story = {
    args: { state: 'running' },
};

export const RunningWithProgress: Story = {
    args: { state: 'running', progress: 0.45 },
};

export const Reconnecting: Story = {
    args: { state: 'reconnecting' },
};

export const Disconnected: Story = {
    args: { state: 'disconnected' },
};

export const Stopped: Story = {
    args: { state: 'stopped' },
};

export const Offline: Story = {
    args: { state: 'offline' },
};

export const Failed: Story = {
    args: { state: 'failed' },
};

export const Completed: Story = {
    args: { state: 'completed' },
};

export default meta;
