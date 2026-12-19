import { input, press, see } from '@aerogel/playwright';
import { test } from '@e2e/lib/setup';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
});

test('Import movies and shows from IMDb', async ({ page }) => {
    await press(page, 'Import');
    await press(page, 'IMDb');
    await input(page, 'Urls').fill('https://www.imdb.com/title/tt0073195/\nhttps://www.imdb.com/title/tt0903747/');
    await press(page, 'Import');
    await see(page, 'Added 1 movie to watch later.');
    await see(page, 'Added 1 show to watch later.');

    await page.goto('/movies');
    await see(page, 'Jaws (Pending)');

    await page.goto('/shows');
    await see(page, 'Breaking Bad (Pending)');
});

test('Import movies and shows from Netflix', async ({ page }) => {
    await press(page, 'Import');
    await press(page, 'Netflix');
    await page.setInputFiles('input[type="file"]', 'e2e/fixtures/imports/netflix.csv');
    await see(page, 'Added 1 watched movie.');
    await see(page, 'Added 1 show as watching.');
    await see(page, 'Marked 1 episode as watched.');
    await see(page, 'Skipped 17 items.');
    await see(page, '15 items failed on import.');

    await page.goto('/movies');
    await see(page, 'Jaws (Watched)');

    await page.goto('/shows');
    await see(page, 'Breaking Bad (6 new episodes)');
});

test('Import movies and shows from CSV', async ({ page }) => {
    await press(page, 'Import');
    await press(page, 'Others');
    await page.setInputFiles('input[type="file"]', 'e2e/fixtures/imports/custom.csv');
    await see(page, 'Added 1 movie to watch later.');
    await see(page, 'Added 1 show to watch later.');

    await page.goto('/movies');
    await see(page, 'Jaws (Pending)');

    await page.goto('/shows');
    await see(page, 'Breaking Bad (Pending)');
});

test('Import movies and shows from IMDb exports', async ({ page }) => {
    await press(page, 'Import');
    await press(page, 'IMDb');
    await page.setInputFiles('input[type="file"]', 'e2e/fixtures/imports/imdb.csv');
    await see(page, 'Added 1 watched movie.');
    await see(page, 'Added 1 show to watch later.');

    await page.goto('/movies');
    await see(page, 'Jaws (Watched)');

    await page.goto('/shows');
    await see(page, 'Breaking Bad (Pending)');
});
