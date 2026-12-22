import { expect, Locator, Page, test } from '@playwright/test';
import { openEverydayNutrition, useFoods } from './firestore-emulator';

test.beforeEach(async ({ page }) => {
  await useFoods(page, [
    {
      id: 'rolled-oats',
      name: 'Rolled oats',
      kind: 'cereal',
      nutritionPer100g: {
        calories: 389,
        carbs: 66.3,
        sugar: 0.9,
        fiber: 10.6,
        fat: 6.9,
        protein: 16.9,
      },
    },
    {
      id: 'greek-yogurt',
      name: 'Greek yogurt',
      kind: 'dairy',
      nutritionPer100g: { calories: 59, carbs: 3.6, sugar: 3.2, fat: 0.4, protein: 10.3 },
    },
  ]);
  await openEverydayNutrition(page);
});

/** Opens the recipe form and fills it with 80 g of oats and 150 g of yogurt, without saving. */
async function composeOvernightOats(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'New recipe' }).click();
  const form = page.getByRole('form', { name: 'New recipe' });
  await form.getByLabel('Recipe name').fill('Overnight oats');

  for (const [search, food, grams] of [
    ['oats', 'Rolled oats', '80'],
    ['yogurt', 'Greek yogurt', '150'],
  ]) {
    await form.getByLabel('Search food').fill(search);
    await form.getByRole('button', { name: `Add ${food}` }).click();
    await form.getByLabel(`${food} weight in grams`).fill(grams);
  }
  return form;
}

test('a rider logs one portion of a recipe from its suggested weight', async ({ page }) => {
  const form = await composeOvernightOats(page);
  await form.getByLabel('Portions').fill('2');
  await form.getByRole('button', { name: 'Save recipe' }).click();

  await expect(page.getByText('One portion: 115 g', { exact: true })).toBeVisible();
  await page.getByLabel('Overnight oats amount in grams').fill('115');

  // Half of 80 g of oats + 150 g of yogurt
  const goals = page.getByRole('region', { name: 'Daily macro goals' });
  await expect(page.getByText('200 kcal / 1,890 kcal', { exact: true })).toBeVisible();
  await expect(goals.getByText('14.5 g / 152 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('3.1 g / 76 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('2.8 g / 76 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('29.2 g / 149.5–202 g', { exact: true })).toBeVisible();
});

test('portions are a whole number from 1 to 100', async ({ page }) => {
  const form = await composeOvernightOats(page);
  const portions = form.getByLabel('Portions');
  const message = 'Enter a whole number of portions from 1 to 100.';
  const error = form.getByRole('alert').filter({ hasText: message });

  for (const refused of ['0', '101', '1.5', '']) {
    await portions.fill(refused);
    await expect(error).toBeHidden();
    await form.getByRole('button', { name: 'Save recipe' }).click();
    await expect(error).toBeVisible();
    await expect(portions).toBeFocused();
    await expect(portions).toHaveAccessibleDescription(message);
  }

  await portions.fill('100');
  await expect(error).toBeHidden();
  await form.getByRole('button', { name: 'Save recipe' }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText('One portion: 2.3 g', { exact: true })).toBeVisible();
});

test('the nutrition per 100 g and per portion follows the recipe being composed', async ({
  page,
}) => {
  const form = await composeOvernightOats(page);
  // Energy, carbs, sugar, fiber, fat, protein
  const per100g = form.getByRole('region', { name: 'Per 100 g' }).getByRole('definition');
  const perPortion = form.getByRole('region', { name: 'Per portion' }).getByRole('definition');

  await expect(per100g).toHaveText(['174 kcal', '25.4 g', '2.4 g', '3.7 g', '2.7 g', '12.6 g']);
  await expect(perPortion).toHaveText(['400 kcal', '58.4 g', '5.5 g', '8.5 g', '6.1 g', '29 g']);

  await form.getByLabel('Portions').fill('2');
  await expect(per100g).toHaveText(['174 kcal', '25.4 g', '2.4 g', '3.7 g', '2.7 g', '12.6 g']);
  await expect(perPortion).toHaveText(['200 kcal', '29.2 g', '2.8 g', '4.2 g', '3.1 g', '14.5 g']);
  await expect(form.getByText('One portion: 115 g', { exact: true })).toBeVisible();

  await form.getByRole('button', { name: 'Remove Greek yogurt' }).click();
  await expect(per100g).toHaveText(['389 kcal', '66.3 g', '0.9 g', '10.6 g', '6.9 g', '16.9 g']);
  await expect(perPortion).toHaveText(['156 kcal', '26.5 g', '0.4 g', '4.2 g', '2.8 g', '6.8 g']);
  await expect(form.getByText('One portion: 40 g', { exact: true })).toBeVisible();
});

test('a recipe keeps its portions when it is edited, until the rider changes them', async ({
  page,
}) => {
  const newRecipe = await composeOvernightOats(page);
  await newRecipe.getByLabel('Portions').fill('2');
  await newRecipe.getByRole('button', { name: 'Save recipe' }).click();

  const form = page.getByRole('form', { name: 'Edit recipe' });
  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  await expect(form.getByLabel('Portions')).toHaveValue('2');
  await form.getByLabel('Rolled oats weight in grams').fill('100');
  await form.getByRole('button', { name: 'Save recipe' }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText('One portion: 125 g', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  await expect(form.getByLabel('Rolled oats weight in grams')).toHaveValue('100');
  await form.getByLabel('Portions').fill('5');
  await form.getByRole('button', { name: 'Save recipe' }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText('One portion: 50 g', { exact: true })).toBeVisible();
});
