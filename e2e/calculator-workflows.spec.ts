import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('an athlete can configure a race carbohydrate target', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Race fuel calculator' })).toBeVisible();

  await page.getByLabel('Hours', { exact: true }).fill('4');
  await page.getByLabel('Minutes', { exact: true }).fill('15');
  await page.getByLabel('Carbs / h', { exact: true }).fill('90');

  await expect(page.getByText('0 g / 383 g', { exact: true })).toBeVisible();
  await expect(page.getByText('382.5 g remaining', { exact: true })).toBeVisible();
});

test('a user can configure both calculators without losing their settings', async ({ page }) => {
  await page.getByLabel('Hours', { exact: true }).fill('5');
  await page.getByRole('button', { name: 'Everyday nutrition' }).click();

  await expect(page.getByRole('heading', { name: 'Daily fuel calculator' })).toBeVisible();
  await page.getByLabel('BMR (kcal)', { exact: true }).fill('3000');
  await page.getByLabel('Body mass (kg)', { exact: true }).fill('80');

  await expect(page.getByText('0 kcal / 2,700 kcal', { exact: true })).toBeVisible();
  await expect(page.getByText('0 g / 335–410 g', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Race fuel' }).click();
  await expect(page.getByLabel('Hours', { exact: true })).toHaveValue('5');

  await page.getByRole('button', { name: 'Everyday nutrition' }).click();
  await expect(page.getByLabel('BMR (kcal)', { exact: true })).toHaveValue('3000');
  await expect(page.getByLabel('Body mass (kg)', { exact: true })).toHaveValue('80');
});

// Playwright has no test.todo: planned journeys are test.fixme (skipped, body kept as steps).
test.fixme('existing journeys run on seeded emulator data', async () => {
  // Arrange: `resetFirestore()`, `seedFoods(FIXTURE_FOODS)`, goto "/".
  // Assert: the two current tests pass unchanged.
});

test.fixme('a user creates a custom food and tracks it', async () => {
  // Act: "Everyday nutrition" → "New food" → fill → "Save food" → search "granola" → 100 g.
  // Assert: "450 kcal" visible in the calorie status; reload + search "granola" still finds it (persisted in emulator).
});

test.fixme('a user creates a recipe from two foods and tracks it', async () => {
  // Act: "New recipe" → "Porridge" → add Rolled oats 100 g + Banana 100 g → "Save recipe" → search "porridge" → 200 g.
  // Assert: calorie status shows the sum of both foods' kcal.
});

test.fixme('a user deletes a custom food', async () => {
  // Arrange: seeded custom food "Homemade granola".
  // Act: search "granola" → "Delete Homemade granola"; reload; search "granola".
  // Assert: no result.
});
