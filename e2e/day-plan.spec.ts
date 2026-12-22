import { expect, Page, test } from '@playwright/test';
import { seedFoods } from './seed-foods';

// Every test replaces the catalogue of the shared emulator, so they run one after another.
test.describe.configure({ mode: 'default' });

test.beforeEach(async ({ page }) => {
  await seedFoods(page, [
    {
      id: 'rolled-oats',
      name: 'Rolled oats',
      nutritionPer100g: { calories: 370, carbs: 60, sugar: 1, protein: 13, fat: 7 },
    },
    {
      id: 'greek-yogurt',
      name: 'Greek yogurt',
      nutritionPer100g: { calories: 60, carbs: 4, sugar: 4, protein: 10 },
    },
    {
      id: 'energy-gel',
      name: 'Energy gel',
      type: 'race',
      nutritionPer100g: { calories: 250, carbs: 62 },
    },
  ]);
  await page.goto('/');
  await page.getByRole('button', { name: 'Everyday nutrition' }).click();
});

const search = (page: Page, term: string) => page.getByRole('searchbox').fill(term);
const amountOf = (page: Page, food: string) => page.getByLabel(`${food} amount in grams`);

async function expectDayTotals(page: Page, calories: string, carbs: string) {
  await expect(page.getByText(`${calories} kcal / 1,890 kcal`, { exact: true })).toBeVisible();
  await expect(page.getByText(`${carbs} g / 149.5–202 g`, { exact: true })).toBeVisible();
}

test('a rider adds a food to their day plan, then resets it', async ({ page }) => {
  await search(page, 'oats');
  await amountOf(page, 'Rolled oats').fill('80');
  await expectDayTotals(page, '296', '48');

  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(amountOf(page, 'Rolled oats')).toHaveValue('0');
  await expectDayTotals(page, '0', '0');
});
