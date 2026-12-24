import { expect, test } from '@playwright/test';
import { openEverydayNutrition, useFoods } from './firestore-emulator';

test('a rider saves a recipe, logs it by portions, edits it, then deletes it', async ({ page }) => {
  await useFoods(page, [
    {
      id: 'rolled-oats',
      name: 'Rolled oats',
      kind: 'cereal',
      nutritionPer100g: { calories: 367, carbs: 59, sugar: 1, protein: 13, fat: 7 },
    },
    {
      id: 'greek-yogurt',
      name: 'Greek yogurt',
      kind: 'dairy',
      nutritionPer100g: { calories: 116, carbs: 4, sugar: 4, protein: 6.4, fat: 8 },
    },
    { id: 'oat-gel', name: 'Oat gel', kind: 'gel', type: 'race', nutritionPer100g: {} },
  ]);
  await openEverydayNutrition(page);
  const recipe = page.getByRole('listitem').filter({ hasText: 'Overnight oats' });
  const portions = page.getByLabel('Portions of Overnight oats');
  const goals = page.getByRole('region', { name: 'Daily macro goals' });

  // Create
  await page.getByRole('button', { name: 'Recipes (0)' }).click();
  await expect(page.getByText('No recipe yet')).toBeVisible();
  await page.getByRole('button', { name: '+ New recipe' }).click();
  await expect(page.getByLabel('Name')).toBeFocused();
  await page.keyboard.type('Overnight oats');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'Add at least one ingredient to save this recipe.',
  );

  await page.getByLabel('Add an ingredient').fill('oat');
  await expect(page.getByText('1 food found')).toBeVisible();
  await page.getByRole('button', { name: 'Rolled oats' }).click();
  await expect(page.getByLabel('Rolled oats amount in grams')).toBeFocused();
  await page.keyboard.type('80');
  await page.getByLabel('Add an ingredient').fill('yogurt');
  await page.getByRole('button', { name: 'Greek yogurt' }).click();
  await expect(page.getByLabel('Greek yogurt amount in grams')).toBeFocused();
  await page.keyboard.type('150');
  await expect(page.getByRole('region', { name: 'Recipe nutrition' })).toContainText('468 kcal');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('button', { name: '+ New recipe' })).toBeFocused();

  // Saved: still there after a reload, with foods no longer loaded
  await page.reload();
  await openEverydayNutrition(page);
  await page.getByRole('button', { name: 'Recipes (1)' }).click();
  await expect(recipe).toContainText('Recipe · 2 ingredients');
  await expect(recipe).toContainText(
    'Per portion: 468 kcal · 53 g carbs · 7 g sugar · 20 g protein · 18 g fat',
  );

  // Log: 80 g of oats and 150 g of yogurt for one portion
  await portions.fill('1');
  await expect(goals.getByText('53.2 g / 149.5–202 g', { exact: true })).toBeVisible();
  await expect(recipe).toContainText('Logged: 468 kcal');
  await portions.selectText();
  await portions.pressSequentially('1.5');
  await expect(portions).toHaveValue('1.5');
  await expect(goals.getByText('79.8 g / 149.5–202 g', { exact: true })).toBeVisible();

  // Edit
  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  await page.getByLabel('Rolled oats amount in grams').fill('100');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(portions).toHaveValue('1.5');
  await expect(goals.getByText('97.5 g / 149.5–202 g', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Overnight oats' })).toBeFocused();

  // Reset
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(portions).toHaveValue('0');
  await expect(goals.getByText('0 g / 149.5–202 g', { exact: true })).toBeVisible();
  await portions.fill('1');

  // Delete
  const confirmation = page.getByRole('dialog', { name: 'Delete Overnight oats' });
  await page.getByRole('button', { name: 'Delete Overnight oats' }).click();
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(recipe).toBeVisible();
  await page.getByRole('button', { name: 'Delete Overnight oats' }).click();
  await confirmation.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No recipe yet')).toBeVisible();
  await expect(goals.getByText('0 g / 149.5–202 g', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '+ New recipe' })).toBeFocused();
});

test('a rider without a connection keeps their recipe and saves it later', async ({
  page,
  context,
}) => {
  test.slow(); // Firestore tries several times before giving up.
  await useFoods(page, [
    { id: 'banana', name: 'Banana', kind: 'fruit', nutritionPer100g: { calories: 89 } },
  ]);
  await openEverydayNutrition(page);
  await page.getByRole('button', { name: 'Recipes (0)' }).click();
  await page.getByRole('button', { name: '+ New recipe' }).click();
  await page.getByLabel('Name').fill('Snack');
  await page.getByLabel('Add an ingredient').fill('banana');
  await page.getByRole('button', { name: 'Banana' }).click();
  await page.getByLabel('Banana amount in grams').fill('120');

  await context.setOffline(true);
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('alert')).toHaveText('This recipe could not be saved. Try again.', {
    timeout: 45_000,
  });
  await expect(page.getByLabel('Name')).toHaveValue('Snack');

  await context.setOffline(false);
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('button', { name: 'Recipes (1)' })).toBeVisible({ timeout: 30_000 });
});
