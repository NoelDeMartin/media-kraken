import { test as baseTest, createPage as baseCreatePage, expect, type CreatePageOptions } from '@aerogel/playwright';
import type { Browser, BrowserContext, Page } from '@playwright/test';

import { interceptTMDBRequests } from './tmdb';

export async function createPage(source: Browser): Promise<Page>;
export async function createPage(source: BrowserContext | Page, options?: CreatePageOptions): Promise<Page>;
export async function createPage(source: Browser | BrowserContext | Page, options?: CreatePageOptions): Promise<Page> {
    const page = await ('context' in source || 'browser' in source
        ? baseCreatePage(source, options)
        : baseCreatePage(source));

    await interceptTMDBRequests(page);

    return page;
}

export const test = baseTest.extend({
    page: async ({ page }, use) => {
        await interceptTMDBRequests(page);
        await use(page);
    },
});

export { expect };
