import Aerogel from '@aerogel/vite';
import { fmt, lint } from '@noeldemartin/vite-plus-config';
import Workspace from 'vite-plugin-multi-root-workspace';
import { defineConfig } from 'vite-plus';

export default defineConfig({
    plugins: [Aerogel({ baseUrl: 'https://media-kraken.noeldemartin.com', name: 'Media Kraken' }), Workspace()],
    optimizeDeps: { include: ['papaparse'] },
    fmt,
    lint: { extends: [lint] },
});
