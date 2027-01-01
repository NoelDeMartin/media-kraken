import { comboboxSelect, createModel, dontSee, input, press, see } from '@aerogel/playwright';
import { expect, test } from '@e2e/lib/setup';

test.beforeEach(async ({ page }) => {
    await page.goto('/movies');
});

test('Add movies from search', async ({ page }) => {
    await see(page, 'Press "s" to start searching');
    await page.keyboard.press('s');
    await input(page, 'Search movies and shows').fill('matrix');
    await press(page, 'The Matrix');
    await press(page, 'Watch later');
    await see(page, 'Added The Matrix to your collection.');
});

test('Add watched movies from search', async ({ page }) => {
    await press(page, 'Press "s" to start searching');
    await input(page, 'Search movies and shows').fill('matrix');
    await press(page, 'The Matrix');
    await press(page, 'Watched');
    await see(page, 'Added The Matrix to your collection.');
    await see(page, 'The Matrix (Watched)');
});

test('Mark movies as watched from collection', async ({ page }) => {
    await createModel(page, 'Movie', { title: 'The Matrix' });
    await press(page, 'Mark The Matrix as watched');
    await see(page, 'Marked The Matrix as watched.');
    await see(page, 'The Matrix (Watched)');
});

test('Mark movies as watched from details page', async ({ page }) => {
    await createModel(page, 'Movie', { title: 'The Matrix' });
    await press(page, 'The Matrix');
    await press(page, 'Open actions menu');
    await press(page, 'Mark as watched');
    await see(page, 'Marked The Matrix as watched.');
    await see(page, 'Watched');
});

test('Rate movies', async ({ page }) => {
    await createModel(page, 'Movie', { title: 'The Matrix' });
    await press(page, 'The Matrix');
    await dontSee(page, 'Rate 3.5 out of 5');

    await press(page, 'Open actions menu');
    await press(page, 'Mark as watched');
    await press(page, 'Rate 3.5 out of 5');
    await expect(page.getByRole('radio', { name: 'Rate 3.5 out of 5' })).toBeChecked();

    await page.goto('/movies?view=table');
    await see(page, 'Rated 3.5 out of 5', { srOnly: true });

    await page.goto('/movies?view=table&rating=8-10');
    await see(page, 'Movies (0)');

    await page.goto('/movies?view=table&rating=6-8');
    await see(page, 'Movies (1)');
});

test('Filter movies by title', async ({ page }) => {
    await createModel(page, 'Movie', { title: 'The Matrix' });
    await createModel(page, 'Movie', { title: 'Inception' });
    await see(page, 'Movies (2)');

    await press(page, 'Filter movies by title');
    await input(page, 'Movies filter').fill('matr');
    await see(page, 'Movies (1)');
    await see(page, 'The Matrix (Pending)');
    await dontSee(page, 'Inception');
    await expect(page).toHaveURL(/\/movies\?q=matr$/);

    await page.reload();
    await see(page, 'Movies (1)');
    await dontSee(page, 'Inception');
});

test('Filter movies with advanced filters', async ({ page }) => {
    await createModel(page, 'Movie', { title: 'The Matrix' });
    await createModel(page, 'Movie', { title: 'Inception' });
    await press(page, 'Mark The Matrix as watched');
    await see(page, 'The Matrix (Watched)');
    await see(page, 'Movies (2)');

    await press(page, 'Advanced movie filters');
    await comboboxSelect(page, 'Watch status', 'Watched');
    await press(page, 'Apply');
    await see(page, 'Movies (1)');
    await see(page, 'The Matrix (Watched)');
    await dontSee(page, 'Inception');
    await expect(page).toHaveURL(/\/movies\?watchingStatus=watched$/);

    await page.goto('/movies?watchingStatus=pending');
    await see(page, 'Movies (1)');
    await see(page, 'Inception');
    await dontSee(page, 'The Matrix');
});

test('Paginate movies table', async ({ page }) => {
    for (let index = 1; index <= 11; index++) {
        await createModel(page, 'Movie', { title: `Movie ${index}` });
    }

    await see(page, 'Movies (11)');
    await press(page, 'View as list');
    await see(page, 'Showing 1 to 10 of 11 movies');
    await expect(page).toHaveURL(/\/movies\?view=table$/);

    await press(page, '2', { role: 'button', exact: true });
    await see(page, 'Showing 11 to 11 of 11 movies');
    await expect(page).toHaveURL(/\/movies\?view=table&page=2$/);

    await page.reload();
    await see(page, 'Showing 11 to 11 of 11 movies');

    await press(page, 'Filter movies by title');
    await input(page, 'Movies filter').fill('movie 1');
    await see(page, 'Movies (3)');
    await see(page, 'Movie 10');
    await expect(page).toHaveURL(/\/movies\?view=table&q=movie(\+|%20)1$/);
});

test('Identify a movie', async ({ page }) => {
    await createModel(page, 'Movie', { title: 'The Matrix' });
    await press(page, 'The Matrix');
    await press(page, 'Open actions menu');
    await press(page, 'Identify');
    await press(page, 'Update with The Matrix');
    await see(page, 'The Matrix (1999)');
});

test('Delete movies', async ({ page }) => {
    await createModel(page, 'Movie', { title: 'Inception' });
    await press(page, 'Inception');
    await press(page, 'Open actions menu');
    await press(page, 'Delete');
    await press(page, 'Delete', { role: 'button' });
    await see(page, 'Deleted Inception.');
    await see(page, 'Movies (0)');
});

test('Bulk change movie status', async ({ page }) => {
    await createModel(page, 'Movie', { title: 'The Matrix' });
    await createModel(page, 'Movie', { title: 'Inception' });
    await press(page, 'Mark The Matrix as watched');
    await see(page, 'The Matrix (Watched)');

    await press(page, 'Open actions menu');
    await press(page, 'Bulk edit');
    await page.getByRole('checkbox', { name: 'Select all in this page' }).check();
    await see(page, '2 selected');

    await press(page, 'Change status');
    await see(page, '1 of 2 selected movies will change its status.');
    await comboboxSelect(page, 'New status', 'Pending');
    await see(page, 'This will reset the watch history of 1 movie.');
    await page.getByRole('dialog').getByRole('button', { name: 'Change status' }).click();

    await see(page, 'Updated 1 movie.');
    await see(page, '0 selected');
    await press(page, 'View as grid');
    await see(page, 'The Matrix (Pending)');
    await see(page, 'Inception (Pending)');
});

test('Bulk delete movies', async ({ page }) => {
    await createModel(page, 'Movie', { title: 'The Matrix' });
    await createModel(page, 'Movie', { title: 'Inception' });

    await press(page, 'Open actions menu');
    await press(page, 'Bulk edit');
    await page.getByRole('checkbox', { name: 'Select all in this page' }).check();
    await see(page, '2 selected');

    await press(page, 'Delete');
    await see(page, 'Are you sure that you want to delete 2 movies? This action cannot be undone.');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();

    await see(page, 'Deleted 2 movies.');
    await see(page, 'Movies (0)');
});
