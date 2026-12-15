import type { UIComponents } from '@aerogel/core';

import AppStartupCrash from './AppStartupCrash.vue';
import AppSyncSetup from './AppSyncSetup.vue';

export default {
    'startup-crash': AppStartupCrash,
    'sync-setup': AppSyncSetup,
} satisfies Partial<UIComponents>;
