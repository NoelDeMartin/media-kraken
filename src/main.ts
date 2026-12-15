import { bootstrap } from '@aerogel/core';
import i18n from '@aerogel/plugin-i18n';

import '@/assets/css/main.css';
import components from '@/components/overrides';
import env from '@/lib/env';
import localFirst from '@/lib/local-first';
import solid from '@/lib/solid';
import routing from '@/pages';
import { services } from '@/services';

import App from './App.vue';

export default await bootstrap(App, {
    env,
    services,
    components,
    plugins: [i18n(), routing(), solid(), localFirst()],
});
