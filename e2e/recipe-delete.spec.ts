import { expect, Page, test } from '@playwright/test';
import { openEverydayNutrition, useFoods, waitForStoredFavorite } from './firestore-emulator';

test.beforeEach(async ({ page }) => {
  await useFoods(page, [
    {
      id: 'rolled-oats',
      name: 'Rolled oats',
      kind: 'cereal',
      nutritionPer100g: { calories: 389, carbs: 66.3 },
    },
    {
      id: 'overnight-oats',
      name: 'Overnight oats',
      kind: 'recipe',
      nutritionPer100g: { calories: 200, carbs: 30 },
    },
  ]);
  await openEverydayNutrition(page);
  await page.getByLabel('Search food').fill('oats');
  await page.getByLabel('Rolled oats amount in grams').fill('100');
});

const recipeAmount = (page: Page) => page.getByLabel('Overnight oats amount in grams');
const deleteRecipe = (page: Page) => page.getByRole('button', { name: 'Delete Overnight oats' });

test('a deleted recipe leaves the day plan, the favorites and the food search', async ({
  page,
}) => {
  const favorite = page.getByRole('button', { name: 'Favorite Overnight oats' });
  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');
  await waitForStoredFavorite('overnight-oats');
  await page.reload();
  await page.getByRole('button', { name: 'Everyday nutrition' }).click();
  await recipeAmount(page).fill('150');
  await expect(page.getByText('300 kcal / 1,890 kcal', { exact: true })).toBeVisible();

  page.once('dialog', (dialog) => dialog.accept());
  await deleteRecipe(page).click();

  await expect(recipeAmount(page)).toBeHidden();
  await expect(page.getByText('0 kcal / 1,890 kcal', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New recipe' })).toBeFocused();

  await page.getByLabel('Search food').fill('oats');
  await expect(page.getByLabel('Rolled oats amount in grams')).toBeVisible();
  await expect(recipeAmount(page)).toBeHidden();
});

test('a deleted recipe that is not a favorite leaves the day plan and the food search', async ({
  page,
}) => {
  await recipeAmount(page).fill('150');
  await expect(page.getByText('689 kcal / 1,890 kcal', { exact: true })).toBeVisible();

  page.once('dialog', (dialog) => dialog.accept());
  await deleteRecipe(page).click();

  await expect(recipeAmount(page)).toBeHidden();
  await expect(page.getByText('389 kcal / 1,890 kcal', { exact: true })).toBeVisible();

  await page.getByLabel('Search food').fill('rolled');
  await expect(page.getByRole('list', { name: 'Everyday food library' })).toHaveText(/Rolled Oats/);
  await page.getByLabel('Search food').fill('oats');
  await expect(page.getByLabel('Rolled oats amount in grams')).toHaveValue('100');
  await expect(recipeAmount(page)).toBeHidden();
});

test('only recipes can be deleted, and cancelling the confirmation keeps the recipe', async ({
  page,
}) => {
  await recipeAmount(page).fill('150');
  await expect(page.getByRole('button', { name: /^Delete/ })).toHaveCount(1);

  let question = '';
  page.once('dialog', (dialog) => {
    question = dialog.message();
    return dialog.dismiss();
  });
  await deleteRecipe(page).click();

  expect(question).toContain('Overnight oats');
  await expect(recipeAmount(page)).toHaveValue('150');
  await expect(page.getByText('689 kcal / 1,890 kcal', { exact: true })).toBeVisible();
});
