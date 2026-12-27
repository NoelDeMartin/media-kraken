import Aerogel from '@aerogel/vite';
import { fmt, lint } from '@noeldemartin/vite-plus-config';
import Workspace from 'vite-plugin-multi-root-workspace';
import { defineConfig } from 'vite-plus';

export default defineConfig({
    plugins: [
        Aerogel({
            baseUrl: 'https://media-kraken.noeldemartin.com',
            name: 'Media Kraken',
            description: 'Track your movies and shows, never miss a beat!',
            banner: { background: '#fed7d7' },
        }),
        Workspace(),
    ],
    optimizeDeps: { include: ['papaparse'] },
    fmt,
    lint: { extends: [lint] },
});
