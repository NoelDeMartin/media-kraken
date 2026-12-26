import { comboboxSelect, createModel, dontSee, input, press, see } from '@aerogel/playwright';
import { expect, test } from '@e2e/lib/setup';
import { seedShow } from '@e2e/lib/shows';

test.beforeEach(async ({ page }) => {
    await page.goto('/shows');
});

test('Add shows from search', async ({ page }) => {
    await press(page, 'Press "s" to start searching');
    await input(page, 'Search movies and shows').fill('breaking bad');
    await press(page, 'Breaking Bad');
    await comboboxSelect(page, 'Status', 'Watching');
    await press(page, 'Add to collection');
    await see(page, 'Added Breaking Bad to your collection.');
    await press(page, 'Breaking Bad');
    await see(page, 'Watching (7 new episodes)');
});

test('View show details', async ({ page }) => {
    await seedShow(page);

    await page.goto('/shows/breaking-bad-2008');
    await see(page, 'Seasons');
    await see(page, 'Season 1');
    await see(page, '0/7 episodes watched');
    await see(page, 'Pilot');
});

test('Change watching status from details page', async ({ page }) => {
    await seedShow(page);

    await page.goto('/shows/breaking-bad-2008');
    await press(page, 'Open actions menu');
    await press(page, 'Complete');
    await see(page, 'completed');
    await dontSee(page, 'Watching');
    await see(page, 'Completed');
});

test('Synchronize new episodes', async ({ page }) => {
    const show = await createModel(page, 'Show', {
        name: 'Breaking Bad',
        externalUrls: ['https://www.themoviedb.org/tv/1396'],
    });

    await show.updateWatchingStatus('watching');
    await page.goto('/shows');
    await see(page, 'Shows (1)');
    await dontSee(page, 'Synchronizing new episodes...');

    await press(page, 'Open actions menu', { role: 'button' });
    await press(page, 'Synchronize new episodes');
    await see(page, 'Found new episodes in 1 show.');

    await press(page, 'Open actions menu', { role: 'button' });
    await press(page, 'Synchronize new episodes');
    await see(page, 'Synchronizing new episodes...');
    await dontSee(page, 'Synchronizing new episodes...');

    await page.goto('/shows/breaking-bad');
    await see(page, '0/7 episodes watched');
});

test('Mark episodes as watched from home', async ({ page }) => {
    await seedShow(page);

    await page.goto('/');
    await see(page, '1x1 Pilot');
    await press(page, 'Mark episode as watched');
    await see(page, "1x2 Cat's in the Bag...");

    await page.goto('/shows/breaking-bad-2008');
    await see(page, '1/7 episodes watched');
});

test('View show metadata', async ({ page }) => {
    await seedShow(page);

    await page.goto('/shows/breaking-bad-2008');
    await see(page, 'Created by');
    await see(page, 'Vince Gilligan');
    await see(page, 'Top Cast');
    await see(page, 'Bryan Cranston');
    await see(page, '1 season');
    await see(page, '7 episodes');
});

test('Filter shows by name', async ({ page }) => {
    await createModel(page, 'Show', { name: 'Breaking Bad' });
    await createModel(page, 'Show', { name: 'The Wire' });
    await see(page, 'Shows (2)');

    await press(page, 'Filter shows by name');
    await input(page, 'Shows filter').fill('break');
    await see(page, 'Shows (1)');
    await see(page, 'Breaking Bad (Pending)');
    await dontSee(page, 'The Wire');
});

test('Filter shows with advanced filters', async ({ page }) => {
    await seedShow(page);
    await createModel(page, 'Show', { name: 'The Wire' });
    await see(page, 'Shows (2)');

    await press(page, 'Advanced show filters');
    await comboboxSelect(page, 'Watching status', 'Watching');
    await press(page, 'Apply');
    await see(page, 'Shows (1)');
    await see(page, 'Breaking Bad');
    await dontSee(page, 'The Wire');
    await expect(page).toHaveURL(/\/shows\?watchingStatus=watching$/);

    await page.goto('/shows?q=wire');
    await see(page, 'Shows (1)');
    await see(page, 'The Wire');
    await dontSee(page, 'Breaking Bad');
});

test('Identify a show', async ({ page }) => {
    await createModel(page, 'Show', { name: 'Breaking Bad' });
    await press(page, 'Breaking Bad');
    await press(page, 'Open actions menu');
    await press(page, 'Identify');
    await press(page, 'Identify with Breaking Bad');
    await see(page, 'Breaking Bad (2008)');
    await see(page, 'Vince Gilligan');
});

test('Delete shows', async ({ page }) => {
    await createModel(page, 'Show', { name: 'The Wire' });
    await press(page, 'The Wire');
    await press(page, 'Open actions menu');
    await press(page, 'Delete');
    await press(page, 'Delete', { role: 'button' });
    await see(page, 'Deleted The Wire.');
    await see(page, 'Shows (0)');
});

test('Batch edit episodes status', async ({ page }) => {
    await seedShow(page);

    await page.goto('/shows/breaking-bad-2008');
    await page.locator('[aria-labelledby="seasons"]').getByRole('button', { name: 'Open actions menu' }).click();
    await press(page, 'Batch edit episodes');

    await page.getByRole('checkbox', { name: 'Select Pilot' }).click();
    await page.getByRole('checkbox', { name: "Select ...And the Bag's in the River" }).click({ modifiers: ['Shift'] });
    await see(page, '3 selected');
    await expect(page.getByRole('button', { name: 'Clear watched' })).toBeDisabled();

    await press(page, 'Mark as watched');
    await see(page, 'Marked 3 episodes as watched.');
    await see(page, '3/7 episodes watched');

    await page.getByRole('checkbox', { name: 'Select all episodes in Season 1' }).click();
    await see(page, '7 selected');
    await see(page, 'Gray Matter');

    await press(page, 'Clear watched');
    await see(page, 'Are you sure you want to clear the watch history of 3 episodes? This action cannot be undone.');
    await page.getByRole('dialog').getByRole('button', { name: 'Clear' }).click();

    await see(page, 'Cleared watch history for 3 episodes.');
    await see(page, '0/7 episodes watched');
});
