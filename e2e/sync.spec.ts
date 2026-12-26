import {
    input,
    interceptRequests,
    podUrl,
    press,
    localFirstLogin,
    solidUseNewAccount,
    waitSync,
    solidCreateDocument,
    see,
    solidUpdateDocument,
    dontSee,
} from '@aerogel/playwright';
import { requiredFixture } from '@e2e/lib/fixtures';
import { test, expect } from '@e2e/lib/setup';
import { seedShow } from '@e2e/lib/shows';

test.beforeEach(async ({ page }) => {
    await solidUseNewAccount();
    await page.goto('/');
});

test('Import a movie from tmdb', async ({ page }) => {
    const createDocument = interceptRequests(page, 'PATCH', podUrl('/movies/*'));
    const registerContainer = interceptRequests(page, 'PATCH', podUrl('/settings/privateTypeIndex'));
    const createPreferencesFile = interceptRequests(page, 'PUT', podUrl('/settings/preferences'));
    const updatePreferencesFile = interceptRequests(page, 'PATCH', podUrl('/settings/preferences'));
    const updateProfile = interceptRequests(page, 'PATCH', podUrl('/profile/card'));
    const createPrivateTypeIndex = interceptRequests(page, 'PUT', podUrl('/settings/privateTypeIndex'));
    const createPublicTypeIndex = interceptRequests(page, 'PUT', podUrl('/settings/publicTypeIndex'));

    await localFirstLogin(page);
    await press(page, 'Press "s" to start searching');
    await input(page, 'Search movies and shows').fill('matrix');
    await press(page, 'The Matrix');
    await press(page, 'Watched');
    await waitSync(page);

    // Assert Registrations
    expect(createPreferencesFile.all).toHaveLength(1);
    expect(updateProfile.all).toHaveLength(1);
    expect(updateProfile.nth(1)?.body).toEqualSparql(
        requiredFixture('/sparql/declare-preferences-file.sparql', {
            preferencesFile: podUrl('/settings/preferences'),
        }),
    );
    expect(updatePreferencesFile.all).toHaveLength(1);
    expect(updatePreferencesFile.nth(1)?.body).toEqualSparql(
        requiredFixture('/sparql/declare-private-type-index.sparql', {
            webId: podUrl('/profile/card#me'),
            privateTypeIndex: podUrl('/settings/privateTypeIndex'),
        }),
    );
    expect(createPrivateTypeIndex.all).toHaveLength(1);
    expect(createPrivateTypeIndex.nth(1)?.body).toEqualTurtle(requiredFixture('/turtle/private-type-index.ttl'));
    expect(registerContainer.all).toHaveLength(1);
    expect(registerContainer.nth(1)?.body).toEqualSparql(
        requiredFixture('/sparql/register-container.sparql', {
            forClass: 'https://schema.org/Movie',
            container: podUrl('/movies/'),
        }),
    );
    expect(createPublicTypeIndex.all).toHaveLength(0);

    // Assert Movie
    expect(createDocument.all).toHaveLength(1);
    expect(createDocument.nth(1)?.url).toEqual(podUrl('/movies/the-matrix-1999'));
    expect(createDocument.nth(1)?.body).toEqualSparql(
        requiredFixture('/sparql/create-watched-movie.sparql', {
            name: 'The Matrix',
        }),
    );
});

test('Import a show from tmdb', async ({ page }) => {
    const createDocument = interceptRequests(page, 'PATCH', podUrl('/shows/*'));

    await localFirstLogin(page);
    await seedShow(page);
    await waitSync(page);

    const seasonUrl = podUrl('/shows/breaking-bad-2008/season-1');
    const episodeUrls = [1, 2, 3, 4, 5, 6, 7].map((number) => `${seasonUrl}/episode-${number}`);
    const documentUrls = createDocument.all.map((request) => request.url);

    expect(Array.from(new Set(documentUrls)).sort()).toEqual([
        podUrl('/shows/breaking-bad-2008/index'),
        ...episodeUrls,
    ]);
    expect(createDocument.first(`${seasonUrl}/episode-1`)?.body).toContain('Pilot');
});

test('Delete movies', async ({ page }) => {
    await localFirstLogin(page);
    await press(page, 'Press "s" to start searching');
    await input(page, 'Search movies and shows').fill('matrix');
    await press(page, 'The Matrix');
    await press(page, 'Watched');
    await waitSync(page);

    const deleteDocument = interceptRequests(page, 'DELETE', podUrl('/movies/*'));
    const updateDocument = interceptRequests(page, 'PATCH', podUrl('/movies/*'));

    await press(page, 'My Movies');
    await press(page, 'The Matrix');
    await press(page, 'Open actions menu');
    await press(page, 'Delete');
    await press(page, 'Delete', { role: 'button' });
    await see(page, 'Deleted The Matrix.');
    await waitSync(page);

    expect(deleteDocument.all).toHaveLength(0);
    expect(updateDocument.all).toHaveLength(1);
    expect(updateDocument.nth(1)?.url).toEqual(podUrl('/movies/the-matrix-1999'));
    expect(updateDocument.nth(1)?.body).toEqualSparql(
        requiredFixture('/sparql/delete-movie.sparql', {
            name: 'The Matrix',
            genres: [28, 878],
            countries: ['Q30'],
            languages: ['en'],
        }),
    );
});

test('Pull in existing movies & updates', async ({ page }) => {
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
    await localFirstLogin(page);

    // See movies
    await press(page, 'My Movies');
    await see(page, 'The Substance');

    // Prepare updates
    await solidUpdateDocument('/movies/the-substance-2024', requiredFixture('/sparql/watch-movie.sparql'));

    // Pull updates
    await press(page, 'Open account');
    await press(page, 'Synchronize', { role: 'button' });
    await waitSync(page);

    await see(page, 'The Substance (Watched)');
});

test('Create lists', async ({ page }) => {
    const listRequests = interceptRequests(page, 'PATCH', podUrl('/lists/*'));
    const registerContainer = interceptRequests(page, 'PATCH', podUrl('/settings/privateTypeIndex'));

    // Import movie
    await localFirstLogin(page);
    await press(page, 'Press "s" to start searching');
    await input(page, 'Search movies and shows').fill('matrix');
    await press(page, 'The Matrix');
    await press(page, 'Watched');
    await waitSync(page);

    // Create list
    await press(page, 'My Lists');
    await press(page, 'New list');
    await input(page, 'Name').fill('Favorites');
    await press(page, 'Create', { role: 'button' });
    await waitSync(page);

    expect(registerContainer.all).toHaveLength(2);
    expect(registerContainer.nth(2)?.body).toContain('<https://schema.org/ItemList>');
    expect(registerContainer.nth(2)?.body).toContain(podUrl('/lists/'));
    expect(listRequests.all).toHaveLength(1);
    expect(listRequests.nth(1)?.url).toEqual(podUrl('/lists/favorites'));
    expect(listRequests.nth(1)?.body).toEqualSparql(
        requiredFixture('/sparql/create-list.sparql', { name: 'Favorites', owner: podUrl('/profile/card#me') }),
    );

    // Add items
    await press(page, 'Add items');
    await press(page, 'Add The Matrix');
    await page.keyboard.press('Escape');
    await waitSync(page);

    expect(listRequests.all).toHaveLength(2);
    expect(listRequests.nth(2)?.url).toEqual(podUrl('/lists/favorites'));
    expect(listRequests.nth(2)?.body).toEqualSparql(
        requiredFixture('/sparql/add-list-item.sparql', {
            name: 'Favorites',
            owner: podUrl('/profile/card#me'),
            mediaUrl: podUrl('/movies/the-matrix-1999#it'),
            mediaName: 'The Matrix',
            mediaImage: 'https://image.tmdb.org/t/p/w500/dXNAPwY7VrqMAo51EKhhCJfaGb5.jpg',
            mediaTmdbUrl: 'https://www.themoviedb.org/movie/603',
            mediaImdbUrl: 'https://www.imdb.com/title/tt0133093/',
        }),
    );
});

test('Upload lists created before logging in', async ({ page }) => {
    const createList = interceptRequests(page, 'PUT', podUrl('/lists/*'));
    const patchList = interceptRequests(page, 'PATCH', podUrl('/lists/*'));

    // Create list offline
    await press(page, 'Press "s" to start searching');
    await input(page, 'Search movies and shows').fill('matrix');
    await press(page, 'The Matrix');
    await press(page, 'Watched');
    await press(page, 'My Lists');
    await press(page, 'New list');
    await input(page, 'Name').fill('Favorites');
    await press(page, 'Create', { role: 'button' });
    await press(page, 'Add items');
    await press(page, 'Add The Matrix');
    await page.keyboard.press('Escape');

    // Log in
    await localFirstLogin(page, { waitSync: false });
    await press(page, 'Back up now');
    await see(page, 'Syncing your collection');
    await dontSee(page, 'Syncing your collection');

    const requests = [...createList.all, ...patchList.all];

    expect(requests.map((request) => request?.url)).toContain(podUrl('/lists/favorites'));
    expect(requests.map((request) => request?.body).join('\n')).toContain(podUrl('/movies/the-matrix-1999#it'));

    await press(page, 'My Lists');
    await see(page, 'Favorites');
    await see(page, '1 item');
    await press(page, 'Favorites');
    await see(page, 'The Matrix');
});

test('Pull in existing lists & updates', async ({ page }) => {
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

    // See lists
    await press(page, 'My Lists');
    await see(page, 'Favorites');
    await see(page, '1 item');
    await press(page, 'Favorites');
    await see(page, 'The Substance');

    // Prepare updates
    await solidUpdateDocument('/lists/favorites', requiredFixture('/sparql/rename-list.sparql'));

    // Pull updates
    await press(page, 'Open account');
    await press(page, 'Synchronize', { role: 'button' });
    await waitSync(page);
    await page.keyboard.press('Escape');

    await see(page, 'All-time favorites (1)');
    await press(page, 'My Lists');
    await see(page, 'All-time favorites');
});
