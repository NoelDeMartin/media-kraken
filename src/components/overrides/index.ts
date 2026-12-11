import type { UIComponents } from '@aerogel/core';

import AppCloudSetup from './AppCloudSetup.vue';
import AppStartupCrash from './AppStartupCrash.vue';

export default {
    'cloud-setup': AppCloudSetup,
    'startup-crash': AppStartupCrash,
} satisfies Partial<UIComponents>;
