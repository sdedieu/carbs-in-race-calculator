import { expect, Locator, Page } from '@playwright/test';
import type { SeedFood } from './firestore-emulator';

export const ROLLED_OATS: SeedFood = {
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
};
export const GREEK_YOGURT: SeedFood = {
  id: 'greek-yogurt',
  name: 'Greek yogurt',
  kind: 'dairy',
  nutritionPer100g: { calories: 59, carbs: 3.6, sugar: 3.2, fat: 0.4, protein: 10.3 },
};

/** Opens the recipe form and fills it with 80 g of oats and 150 g of yogurt, without saving. */
export async function composeOvernightOats(page: Page): Promise<Locator> {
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

export async function createOvernightOats(page: Page): Promise<void> {
  const form = await composeOvernightOats(page);
  await form.getByRole('button', { name: 'Save recipe' }).click();
  await expect(form).toBeHidden();
}
