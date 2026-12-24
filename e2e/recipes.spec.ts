import { expect, test } from '@playwright/test';
import { openEverydayNutrition, useFoods } from './firestore-emulator';

test('a rider saves a recipe, logs it, edits it and deletes it', async ({ page }) => {
  await useFoods(page, [
    {
      id: 'rolled-oats',
      name: 'Rolled oats',
      kind: 'cereal',
      nutritionPer100g: { calories: 367, carbs: 59, sugar: 1, fat: 7, protein: 13 },
    },
    {
      id: 'greek-yogurt',
      name: 'Greek yogurt',
      kind: 'dairy',
      nutritionPer100g: { calories: 116, carbs: 4, sugar: 4, fat: 8, protein: 6 },
    },
  ]);
  await openEverydayNutrition(page);
  const dailyCarbs = page.locator('[data-test="carbs-goal"]');

  await page.getByRole('button', { name: 'Recipes (0)' }).click();
  await page.getByRole('button', { name: '+ New recipe' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toBeFocused();
  await page.getByLabel('Name', { exact: true }).fill('Overnight oats');

  const save = page.getByRole('button', { name: 'Save recipe' });
  await save.click();
  await expect(page.getByRole('alert')).toHaveText(
    'Add at least one ingredient to save this recipe.',
  );
  await expect(save).toHaveAttribute('aria-disabled', 'true');

  await page.getByLabel('Add an ingredient').fill('oats');
  await page.getByRole('button', { name: 'Add Rolled oats' }).click();
  await expect(page.getByLabel('Rolled oats in grams')).toBeFocused();
  await page.getByLabel('Rolled oats in grams').fill('80');
  await page.getByLabel('Add an ingredient').fill('yogurt');
  await page.getByRole('button', { name: 'Add Greek yogurt' }).click();
  await page.getByLabel('Greek yogurt in grams').fill('150');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText('PER PORTION · 230 g')).toBeVisible();
  await expect(page.getByText('468 kcal', { exact: true })).toBeVisible();
  await save.click();
  await expect(page.getByRole('button', { name: 'Recipes (1)' })).toBeVisible();

  // 80 g of oats and 150 g of yogurt: 47.2 + 6 g of carbs. The foods are not loaded after a reload.
  await openEverydayNutrition(page);
  await page.getByRole('button', { name: 'Recipes (1)' }).click();
  const portions = page.getByLabel('Overnight oats portions');
  await portions.fill('1');
  await expect(dailyCarbs).toContainText('53.2 g');
  await portions.fill('');
  await portions.pressSequentially('1.5');
  await expect(dailyCarbs).toContainText('79.8 g');

  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(portions).toHaveValue('0');

  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  await page.getByLabel('Portions', { exact: true }).fill('2');
  await expect(page.getByText('Whole recipe: 468 kcal')).toBeVisible();
  await save.click();
  await portions.fill('1');
  await expect(dailyCarbs).toContainText('26.6 g');

  await page.getByPlaceholder('Search recipes…').fill('bolognese');
  await expect(page.getByText('No recipe matches your search.')).toBeVisible();
  await page.getByPlaceholder('Search recipes…').fill('oat');

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete Overnight oats' }).click();
  await expect(page.getByRole('button', { name: 'Recipes (0)' })).toBeVisible();
  await expect(dailyCarbs).not.toContainText('26.6 g');
});
