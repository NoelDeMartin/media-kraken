import { dontSee, input, press, see } from '@aerogel/playwright';
import { expect, test } from '@e2e/lib/setup';

test.use({ viewport: { width: 390, height: 844 } });

test('Mobile navigation', async ({ page }) => {
    await page.goto('/');

    await press(page, 'Open menu');
    await see(page, 'My Collection');

    await page.keyboard.press('Escape');
    await dontSee(page, 'My Collection');
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();

    await press(page, 'Open menu');
    await press(page, 'Movies', { role: 'link' });

    await expect(page).toHaveURL(/\/movies$/);
    await dontSee(page, 'My Collection');

    await press(page, 'Open menu');
    await press(page, 'Movies', { role: 'link' });
    await dontSee(page, 'My Collection');

    await press(page, 'Add your first movie');
    await see(page, 'My Collection');
    await expect(input(page, 'Search movies and shows')).toBeFocused();

    await input(page, 'Search movies and shows').fill('matrix');
    await press(page, 'The Matrix');

    await see(page, 'Watch later');
    await dontSee(page, 'My Collection');

    await press(page, 'Watch later');
    await press(page, 'The Matrix');
    await expect(page).toHaveURL(/\/movies\/.+/);

    await press(page, 'Open menu');
    await input(page, 'Search movies and shows').fill('matrix');
    await press(page, 'The Matrix');
    await dontSee(page, 'My Collection');
});
