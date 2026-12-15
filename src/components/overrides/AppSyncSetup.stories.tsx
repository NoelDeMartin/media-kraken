import { LocalFirstFake } from '@aerogel/plugin-local-first';
import { SolidFake } from '@aerogel/plugin-solid';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { SyncSetupStatuses, SyncStatuses } from 'soukai-bis';
import type { SyncJob, SyncSetupPhase, SyncSetupStatus, SyncStatus } from 'soukai-bis';

import AppSyncSetup from './AppSyncSetup.vue';

type SetupStoryState =
    | 'pending'
    | 'running'
    | 'reconnecting'
    | 'disconnected'
    | 'paused'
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

const STATE_PRESETS: Record<
    SetupStoryState,
    { status: SyncStatus; syncSetupStatus: SyncSetupStatus; setupPhase: SyncSetupPhase | null }
> = {
    pending: {
        status: SyncStatuses.Online,
        syncSetupStatus: SyncSetupStatuses.Pending,
        setupPhase: null,
    },
    running: {
        status: SyncStatuses.Syncing,
        syncSetupStatus: SyncSetupStatuses.Syncing,
        setupPhase: 'started',
    },
    reconnecting: {
        status: SyncStatuses.Online,
        syncSetupStatus: SyncSetupStatuses.Disconnected,
        setupPhase: 'started',
    },
    disconnected: {
        status: SyncStatuses.Disconnected,
        syncSetupStatus: SyncSetupStatuses.Disconnected,
        setupPhase: 'started',
    },
    paused: {
        status: SyncStatuses.Online,
        syncSetupStatus: SyncSetupStatuses.Paused,
        setupPhase: 'started',
    },
    offline: {
        status: SyncStatuses.Offline,
        syncSetupStatus: SyncSetupStatuses.Offline,
        setupPhase: 'started',
    },
    failed: {
        status: SyncStatuses.Online,
        syncSetupStatus: SyncSetupStatuses.Failed,
        setupPhase: 'started',
    },
    completed: {
        status: SyncStatuses.Online,
        syncSetupStatus: SyncSetupStatuses.Completed,
        setupPhase: 'completed',
    },
};

function createFakeSyncJob(progress: number): SyncJob {
    return {
        progress,
        listeners: {
            add: () => () => {},
        },
    } as unknown as SyncJob;
}

const meta: Meta<StoryArgs> = {
    title: 'Organisms/AppSyncSetup',
    component: AppSyncSetup,
    parameters: { layout: 'fullscreen' },
    args: {
        state: 'pending',
        progress: null,
        errorMessage: 'Failed to connect to Solid POD.',
    },
    argTypes: {
        state: {
            control: 'select',
            options: Object.keys(STATE_PRESETS),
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

        LocalFirstFake.setState({
            ...STATE_PRESETS[args.state],
            setupPaused: args.state === 'paused',
            setupDismissed: false,
            setupRunning: args.state === 'running',
            setupError: args.state === 'failed' ? new Error(args.errorMessage || 'Setup failed') : null,
            syncError: null,
            syncJob: args.state === 'running' && args.progress !== null ? createFakeSyncJob(args.progress) : null,
        });
    },
    render: () => (
        <div class="flex min-h-screen flex-col">
            <AppSyncSetup>
                <div class="grid grow place-items-center p-8 text-gray-500">
                    Setup complete — application content is visible.
                </div>
            </AppSyncSetup>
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

export const Paused: Story = {
    args: { state: 'paused' },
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
