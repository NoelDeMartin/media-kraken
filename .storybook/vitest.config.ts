import { fileURLToPath } from 'node:url';

import { storybookTests } from '@aerogel/storybook/vitest';
import { defineConfig, mergeConfig } from 'vite-plus';

import viteConfig from '../vite.config';

export default mergeConfig(
    viteConfig,
    defineConfig({
        root: fileURLToPath(new URL('..', import.meta.url)),
        test: { ...storybookTests(import.meta.dirname), retry: 1 },
    }),
);
