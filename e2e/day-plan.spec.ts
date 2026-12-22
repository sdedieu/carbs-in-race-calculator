import { expect, test } from '@playwright/test';
import { openEverydayNutrition, useFoods } from './firestore-emulator';

test('a rider adds a food to their day plan in grams, then resets it', async ({ page }) => {
  await useFoods(page, [
    {
      id: 'rolled-oats',
      name: 'Rolled oats',
      kind: 'cereal',
      nutritionPer100g: { calories: 389, carbs: 66.3, sugar: 0.9, fat: 6.9, protein: 16.9 },
    },
    {
      id: 'greek-yogurt',
      name: 'Greek yogurt',
      kind: 'dairy',
      nutritionPer100g: { calories: 59, carbs: 3.6, sugar: 3.2, fat: 0.4, protein: 10.3 },
    },
  ]);
  await openEverydayNutrition(page);

  const goals = page.getByRole('region', { name: 'Daily macro goals' });
  const oatsAmount = page.getByLabel('Rolled oats amount in grams');

  await page.getByPlaceholder('Search food...').fill('oats');
  await expect(oatsAmount).toHaveValue('0');
  await expect(
    page.getByRole('list', { name: 'Everyday food library' }).getByRole('listitem'),
  ).toHaveCount(1);

  await oatsAmount.fill('200');

  await expect(page.getByText('778 kcal / 1,890 kcal', { exact: true })).toBeVisible();
  await expect(page.getByText('1,112 kcal to the target range', { exact: true })).toBeVisible();
  await expect(goals.getByText('33.8 g / 152 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('13.8 g / 76 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('1.8 g / 76 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('132.6 g / 149.5–202 g', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Reset', exact: true }).click();

  await expect(oatsAmount).toHaveValue('0');
  await expect(page.getByText('0 kcal / 1,890 kcal', { exact: true })).toBeVisible();
  await expect(goals.getByText('0 g / 152 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('0 g / 76 g', { exact: true })).toHaveCount(2); // fat and sugar
  await expect(goals.getByText('0 g / 149.5–202 g', { exact: true })).toBeVisible();
});
