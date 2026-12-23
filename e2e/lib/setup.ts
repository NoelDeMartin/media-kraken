import { test as baseTest, createPage as baseCreatePage, expect, type CreatePageOptions } from '@aerogel/playwright';
import type { Browser, BrowserContext, Page } from '@playwright/test';

import { traceBrowserContext, traceTest } from './telemetry';
import { interceptTMDBRequests } from './tmdb';

export async function createPage(source: Browser): Promise<Page>;
export async function createPage(source: BrowserContext | Page, options?: CreatePageOptions): Promise<Page>;
export async function createPage(source: Browser | BrowserContext | Page, options?: CreatePageOptions): Promise<Page> {
    const page = await ('context' in source || 'browser' in source
        ? baseCreatePage(source, options)
        : baseCreatePage(source));

    traceBrowserContext(page.context(), options?.isolated ? 'guest' : 'app');
    await interceptTMDBRequests(page);

    return page;
}

export const test = baseTest.extend<{ telemetry: void }>({
    telemetry: [({ context }, use, testInfo) => traceTest(testInfo, context, use), { auto: true }],
    page: async ({ page }, use) => {
        await interceptTMDBRequests(page);
        await use(page);
    },
});

export { expect };
