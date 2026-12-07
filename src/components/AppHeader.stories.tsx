import { Errors } from '@aerogel/core';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { screen, userEvent } from 'storybook/test';

import AppHeader from './AppHeader.vue';

type Story = StoryObj<typeof meta>;

const meta: Meta = {
    title: 'Organisms/AppHeader',
    component: AppHeader,
    parameters: { layout: 'fullscreen' },
};

async function openMobileMenu(): Promise<void> {
    await userEvent.click(await screen.findByRole('button', { name: /^Open menu/ }));
}

export const Default: Story = {};

export const WithErrors: Story = {
    beforeEach() {
        Errors.setState({
            logs: [
                { report: { title: 'Failed syncing movies' }, seen: false, date: new Date() },
                { report: { title: 'Failed loading show' }, seen: true, date: new Date() },
            ],
        });

        return () => Errors.setState({ logs: [] });
    },
};

export const MobileMenu: Story = {
    globals: { viewport: { value: 'mobile1', isRotated: false } },
    play: openMobileMenu,
};

export const MobileSearch: Story = {
    ...MobileMenu,
    async play() {
        await openMobileMenu();
        await userEvent.type(await screen.findByLabelText('Search movies and shows'), 'the');
    },
};

export const MobileMenuWithErrors: Story = {
    ...WithErrors,
    ...MobileMenu,
};

export default meta;
