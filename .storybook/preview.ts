import { LocalFirstFake } from '@aerogel/plugin-local-first';
import { SolidFake } from '@aerogel/plugin-solid';
import { preview, setup } from '@aerogel/storybook';
import a11y from '@storybook/addon-a11y';
import docs from '@storybook/addon-docs';
import { definePreview } from '@storybook/vue3-vite';
import { SyncSetupStatuses, SyncStatuses } from 'soukai-bis';
import { sb } from 'storybook/test';

import { registerFakes } from '@/lib/stubs/fakes';
import app from '@/main';
import MediaKraken from '@/services/MediaKraken';

import './main.css';

sb.mock(import('../src/lib/composables/useFollowing.ts'), { spy: true });
sb.mock(import('../src/lib/composables/useResolvedListItems.ts'), { spy: true });
sb.mock(import('../src/lib/sharing.ts'), { spy: true });

registerFakes();
setup(app);

export default definePreview({
    ...preview,
    addons: [docs(), a11y()],
    tags: ['autodocs'],
    beforeEach: () => {
        MediaKraken.setState({ acknowledgedBeta: true });
        SolidFake.setState({ loginOngoing: false, session: null, previousSession: null, profiles: {} });
        LocalFirstFake.setState({
            status: SyncStatuses.Disconnected,
            setupPhase: null,
            syncSetupStatus: SyncSetupStatuses.Pending,
            setupPaused: false,
            setupDismissed: false,
            setupRunning: false,
            setupError: null,
            syncError: null,
            syncJob: null,
        });
    },
    parameters: {
        ...preview.parameters,
        options: {
            storySort: {
                order: ['Foundations', 'Atoms', 'Molecules', 'Organisms', 'Modals', 'Pages'],
            },
        },
    },
});
