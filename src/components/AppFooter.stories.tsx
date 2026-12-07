import type { Meta, StoryObj } from '@storybook/vue3-vite';

import AppFooter from './AppFooter.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Organisms/AppFooter',
    component: AppFooter,
    parameters: { layout: 'fullscreen' },
};

export const Default: Story = {};

export default meta;
