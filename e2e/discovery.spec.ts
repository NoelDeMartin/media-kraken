import {
    interceptRequests,
    localFirstLogin,
    podUrl,
    press,
    see,
    solidCreateDocument,
    solidUpdateDocument,
    solidUseNewAccount,
    waitSync,
    webId,
} from '@aerogel/playwright';
import { requiredFixture } from '@e2e/lib/fixtures';
import { test, expect } from '@e2e/lib/setup';
import { asBob, solidMakePublic } from '@e2e/lib/solid';

test.beforeEach(async ({ page }) => {
    await solidUseNewAccount();
    await page.goto('/');
});

test('Discover lists from followed users', async ({ page }) => {
    // Populate PODs & Log in
    const bob = await asBob(async () => {
        await solidUpdateDocument(
            '/profile/card',
            requiredFixture('/sparql/declare-public-type-index.sparql', {
                webId: webId(),
                publicTypeIndex: podUrl('/settings/publicTypeIndex'),
            }),
        );
        await solidCreateDocument(
            '/settings/publicTypeIndex',
            requiredFixture('/turtle/discovery-public-type-index.ttl'),
        );
        await solidCreateDocument('/lists/favorites', requiredFixture('/turtle/favorites-list.ttl'));
        await solidCreateDocument('/lists/groceries', requiredFixture('/turtle/empty-list.ttl', { name: 'Groceries' }));
        await solidMakePublic('/settings/publicTypeIndex');
        await solidMakePublic('/lists/favorites');
        await solidMakePublic('/lists/groceries');

        return { webId: webId(), listUrl: podUrl('/lists/favorites#it') };
    });
    await solidUpdateDocument(
        '/profile/card',
        requiredFixture('/sparql/add-friend.sparql', { webId: webId(), friend: bob.webId }),
    );
    await solidUpdateDocument(
        '/profile/card',
        requiredFixture('/sparql/declare-preferences-file.sparql', {
            preferencesFile: podUrl('/settings/preferences'),
        }),
    );
    await solidCreateDocument('/settings/preferences', requiredFixture('/turtle/preferences.ttl'));
    await solidCreateDocument('/settings/privateTypeIndex', requiredFixture('/turtle/type-index.ttl'));
    await solidCreateDocument('/lists/favorites', requiredFixture('/turtle/empty-list.ttl', { name: 'My favorites' }));
    await localFirstLogin(page);
    await press(page, 'My Lists');
    await see(page, 'My favorites');

    // Discover & follow suggestion
    await press(page, 'Discover');
    await see(page, 'Lists by people you follow');
    await see(page, "You're not following anyone yet.");
    await see(page, 'Want to follow their suggestions?');
    await see(page, 'Bob Marley');
    await press(page, 'Follow');
    await expect(page.getByText('Want to follow their suggestions?')).toHaveCount(0);
    await see(page, 'Favorites');
    await expect(page.getByText('1 item')).toBeVisible();
    await expect(page.getByText('Groceries')).toHaveCount(0);

    // Foreign view
    await press(page, 'Favorites');
    await see(page, 'Favorites');
    await see(page, 'The Substance');
    await see(page, 'Created by Bob Marley');
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add items' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Open actions for/ })).toHaveCount(0);

    const foreignUrl = new URL(page.url());

    expect(foreignUrl.pathname).toEqual('/lists/favorites');
    expect(foreignUrl.searchParams.get('url')).toEqual(bob.listUrl);
    expect(foreignUrl.searchParams.has('sharing')).toBe(false);

    // Profile view (via ListFooter link) & unfollow
    await press(page, 'Bob Marley');
    await see(page, 'Bob Marley');
    await see(page, 'Favorites');
    await press(page, 'Following');
    await see(page, 'Unfollow Bob Marley?');
    await press(page, 'Unfollow');
    await expect(page.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();

    // Dismiss suggestions
    await press(page, 'Discover');
    await see(page, 'Want to follow their suggestions?');
    await see(page, 'Bob Marley');
    await press(page, 'Open actions menu');
    await press(page, 'Dismiss');
    await expect(page.getByText('Want to follow their suggestions?')).toHaveCount(0);
    await see(page, "You're not following anyone yet.");

    // Own list with the same slug
    await page.goto('/lists/favorites');
    await see(page, 'My favorites (0)');
    await expect(page.getByRole('button', { name: 'Add items' })).toBeVisible();
    await expect(page.getByText('Created by Bob Marley')).toHaveCount(0);

    // Guest view (shared list & shared profile)
    const guestPage = await page.context().browser()!.newPage();

    await guestPage.goto(
        new URL(`/lists/favorites?url=${encodeURIComponent(bob.listUrl)}&sharing=true`, page.url()).href,
    );
    await see(guestPage, 'The Substance');
    await see(guestPage, 'Created by Bob Marley');
    await expect(guestPage.getByRole('heading', { name: 'Favorites', exact: true })).toBeVisible();
    await expect(guestPage.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0);

    await guestPage.goto(new URL(`/profile?webId=${encodeURIComponent(bob.webId)}&sharing=true`, page.url()).href);
    await see(guestPage, 'Bob Marley');
    await see(guestPage, 'Favorites');
    await expect(guestPage.getByRole('button', { name: 'Follow', exact: true })).toBeDisabled();
    await expect(guestPage.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0);
    await guestPage.close();
});

test('Follow users and sync follow actions', async ({ page }) => {
    // Populate Bob's POD with a public list
    const bob = await asBob(async () => {
        await solidUpdateDocument(
            '/profile/card',
            requiredFixture('/sparql/declare-public-type-index.sparql', {
                webId: webId(),
                publicTypeIndex: podUrl('/settings/publicTypeIndex'),
            }),
        );
        await solidCreateDocument(
            '/settings/publicTypeIndex',
            requiredFixture('/turtle/discovery-public-type-index.ttl'),
        );
        await solidCreateDocument('/lists/favorites', requiredFixture('/turtle/favorites-list.ttl'));
        await solidMakePublic('/settings/publicTypeIndex');
        await solidMakePublic('/lists/favorites');

        return { webId: webId() };
    });

    const registerContainer = interceptRequests(page, 'PATCH', podUrl('/settings/privateTypeIndex'));
    const followActionRequests = interceptRequests(page, 'PATCH', podUrl('/following/*'));

    // Log in and follow Bob from his profile page
    await localFirstLogin(page);
    await page.goto(`/profile?webId=${encodeURIComponent(bob.webId)}`);
    await waitSync(page);
    await see(page, 'Bob Marley');
    await press(page, 'Follow');
    await expect(page.getByRole('button', { name: 'Following', exact: true })).toBeVisible();
    await waitSync(page);

    expect(registerContainer.all).toHaveLength(1);
    expect(registerContainer.nth(1)?.body).toEqualSparql(
        requiredFixture('/sparql/register-container.sparql', {
            forClass: 'https://schema.org/FollowAction',
            container: podUrl('/following/'),
        }),
    );
    expect(followActionRequests.all).toHaveLength(1);
    expect(followActionRequests.nth(1)?.body).toEqualSparql(
        requiredFixture('/sparql/create-follow-action.sparql', { followee: bob.webId }),
    );

    // See Bob's public lists in Discover
    await press(page, 'Discover');
    await see(page, 'Lists by people you follow');
    await see(page, 'Favorites');
    await expect(page.getByText('1 item')).toBeVisible();
});

test('Share lists', async ({ page }) => {
    const listUrl = podUrl('/lists/favorites');
    const visibility = (name: string) => page.getByRole('radio', { name: new RegExp(`^${name}`) });
    const publicTypeIndex = async () => {
        const response = await fetch(podUrl('/settings/publicTypeIndex'), {
            headers: { Accept: 'application/n-triples' },
        });

        return response.ok ? await response.text() : '';
    };
    const publicList = async () => {
        const response = await fetch(listUrl, { headers: { Accept: 'application/n-triples' } });

        return response.ok ? await response.text() : '';
    };

    // Populate POD & Log in
    await solidUpdateDocument(
        '/profile/card',
        requiredFixture('/sparql/declare-preferences-file.sparql', {
            preferencesFile: podUrl('/settings/preferences'),
        }),
    );
    await solidCreateDocument('/settings/preferences', requiredFixture('/turtle/preferences.ttl'));
    await solidCreateDocument('/settings/privateTypeIndex', requiredFixture('/turtle/type-index.ttl'));
    await solidCreateDocument('/movies/the-substance-2024', requiredFixture('/turtle/the-substance-2024.ttl'));
    await solidCreateDocument('/lists/favorites', requiredFixture('/turtle/favorites-list.ttl'));
    await localFirstLogin(page);
    await press(page, 'My Lists');
    await press(page, 'Favorites');
    await see(page, 'The Substance');

    expect((await fetch(listUrl)).status).toEqual(401);

    // Unlisted
    await press(page, 'Share');
    await expect(visibility('Private')).toBeChecked();
    await visibility('Unlisted').click();
    await expect(visibility('Unlisted')).toBeChecked();

    expect((await fetch(listUrl)).status).toEqual(200);
    expect(await publicTypeIndex()).not.toContain(listUrl);
    expect(await publicList()).toEqualTurtle(
        requiredFixture('/turtle/public-favorites-list.ttl', { podUrl: podUrl() }),
    );

    // Public
    await visibility('Public').click();
    await expect(visibility('Public')).toBeChecked();

    expect((await fetch(listUrl)).status).toEqual(200);
    expect(await publicTypeIndex()).toEqualTurtle(
        requiredFixture('/turtle/public-type-index.ttl', { podUrl: podUrl(), listSlug: 'favorites' }),
    );

    await page.keyboard.press('Escape');
    await press(page, 'My Lists');
    await see(page, 'Public');
    await press(page, 'Favorites');
    await press(page, 'Share');
    await expect(visibility('Public')).toBeChecked();

    // Private
    await visibility('Private').click();
    await expect(visibility('Private')).toBeChecked();

    expect((await fetch(listUrl)).status).toEqual(401);
    expect(await publicTypeIndex()).not.toContain(listUrl);

    // Delete
    await visibility('Public').click();
    await expect(visibility('Public')).toBeChecked();
    await page.keyboard.press('Escape');
    await press(page, 'Open actions menu');
    await press(page, 'Delete');
    await press(page, 'Delete', { role: 'button' });
    await see(page, 'Favorites has been deleted.');

    expect(await publicTypeIndex()).not.toContain(listUrl);
});
