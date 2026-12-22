import { expect, Page, test } from '@playwright/test';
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

async function createOvernightOats(page: Page): Promise<void> {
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

  await form.getByRole('button', { name: 'Save recipe' }).click();
  await expect(form).toBeHidden();
}

test('a rider creates a recipe and adds it to their day plan like any food', async ({ page }) => {
  await createOvernightOats(page);

  const goals = page.getByRole('region', { name: 'Daily macro goals' });
  const recipeAmount = page.getByLabel('Overnight oats amount in grams');
  await recipeAmount.fill('230');

  // 80 g of oats + 150 g of yogurt
  await expect(page.getByText('400 kcal / 1,890 kcal', { exact: true })).toBeVisible();
  await expect(goals.getByText('29 g / 152 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('6.1 g / 76 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('5.5 g / 76 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('58.4 g / 149.5–202 g', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Reset', exact: true }).click();

  await expect(recipeAmount).toHaveValue('0');
  await expect(page.getByText('0 kcal / 1,890 kcal', { exact: true })).toBeVisible();
});

test('a new recipe is a favorite, found by the food search and kept after a reload', async ({
  page,
}) => {
  await createOvernightOats(page);
  await page.reload();
  await page.getByRole('button', { name: 'Everyday nutrition' }).click();

  const library = page.getByRole('list', { name: 'Everyday food library' });
  await expect(library.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByLabel('Overnight oats amount in grams')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Favorite Overnight oats' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.getByLabel('Search food').fill('yogurt');
  await expect(page.getByLabel('Greek yogurt amount in grams')).toBeVisible();
  await expect(page.getByLabel('Overnight oats amount in grams')).toBeHidden();

  await page.getByLabel('Search food').fill('overnight');
  await expect(page.getByLabel('Overnight oats amount in grams')).toBeVisible();
  await expect(library.getByRole('listitem')).toHaveCount(1);
});

test('a rider composes a recipe with the keyboard only', async ({ page }) => {
  const newRecipe = page.getByRole('button', { name: 'New recipe' });
  const form = page.getByRole('form', { name: 'New recipe' });
  const oatsWeight = form.getByLabel('Rolled oats weight in grams');

  await newRecipe.focus();
  await page.keyboard.press('Enter');
  await expect(form.getByLabel('Recipe name')).toBeFocused();
  await page.keyboard.type('Porridge');

  await page.keyboard.press('Tab');
  await expect(form.getByLabel('Search food')).toBeFocused();
  await page.keyboard.type('oats');
  await expect(form.getByRole('button', { name: 'Add Rolled oats' })).toBeVisible();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(oatsWeight).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(form.getByRole('button', { name: 'Remove Rolled oats' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(oatsWeight).toBeHidden();
  await expect(form.getByRole('heading', { name: 'Ingredients' })).toBeFocused();

  await form.getByRole('button', { name: 'Add Rolled oats' }).focus();
  await page.keyboard.press('Enter');
  await expect(oatsWeight).toBeFocused();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('50');
  await page.keyboard.press('Enter');

  await expect(form).toBeHidden();
  await expect(newRecipe).toBeFocused();
  await expect(page.getByLabel('Porridge amount in grams')).toBeVisible();
});
