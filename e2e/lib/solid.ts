import { authenticate, config, podUrl, solidUseAccount, solidUseNewAccount, webId } from '@aerogel/playwright';
import { expect } from '@playwright/test';

import { requiredFixture } from './fixtures';

export async function asBob<T>(operation: () => Promise<T>): Promise<T> {
    const previousAccount = { ...config() };

    try {
        await solidUseNewAccount({ name: 'Bob Marley' });

        return await operation();
    } finally {
        solidUseAccount(previousAccount);
    }
}

export async function solidMakePublic(path: string): Promise<void> {
    const fetch = await authenticate();
    const response = await fetch(`${podUrl(path)}.acl`, {
        method: 'PUT',
        headers: { 'Content-Type': 'text/turtle' },
        body: requiredFixture('/turtle/public-acl.ttl', { webId: webId(), documentUrl: podUrl(path) }),
    });

    expect(response.ok).toBe(true);
}
