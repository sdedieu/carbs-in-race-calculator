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

async function addIngredient(page: Page, food: string, grams: string) {
  await search(page, food);
  await page.getByRole('button', { name: `Add ${food}`, exact: true }).click();
  await page.getByLabel(`${food} grams in recipe`).fill(grams);
}

/** 80 g rolled oats + 150 g greek yogurt: 230 g, 386 kcal, 54 g carbs. */
async function createOvernightOats(page: Page, portions = '1') {
  await page.getByRole('button', { name: 'New recipe' }).click();
  await page.getByLabel('Recipe name').fill('Overnight oats');
  await addIngredient(page, 'Rolled oats', '80');
  await addIngredient(page, 'Greek yogurt', '150');
  await page.getByLabel('Portions').fill(portions);
  await saveRecipe(page);
}

const saveRecipe = (page: Page) => page.getByRole('button', { name: 'Save recipe' }).click();

test('a rider adds a food to their day plan, then resets it', async ({ page }) => {
  await search(page, 'oats');
  await amountOf(page, 'Rolled oats').fill('80');
  await expectDayTotals(page, '296', '48');

  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(amountOf(page, 'Rolled oats')).toHaveValue('0');
  await expectDayTotals(page, '0', '0');
});

test('a recipe counts in the day plan as the sum of its ingredients', async ({ page }) => {
  await createOvernightOats(page);

  await expect(page.getByRole('button', { name: 'Favorite Overnight oats' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await amountOf(page, 'Overnight oats').fill('230');
  await expectDayTotals(page, '386', '54');
  await expect(page.getByText('25.4 g / 152 g', { exact: true })).toBeVisible();
  await expect(page.getByText('5.6 g / 76 g', { exact: true })).toBeVisible();
  await expect(page.getByText('6.8 g / 76 g', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(amountOf(page, 'Overnight oats')).toHaveValue('0');
  await expectDayTotals(page, '0', '0');
});

test('a recipe is kept after a reload and found by the food search', async ({ page }) => {
  await createOvernightOats(page);
  await expect(amountOf(page, 'Overnight oats')).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Everyday nutrition' }).click();
  await expect(amountOf(page, 'Overnight oats')).toBeVisible();

  await page.getByRole('button', { name: 'Favorite Overnight oats' }).click();
  await expect(amountOf(page, 'Overnight oats')).toBeHidden();
  await search(page, 'overnight');
  await expect(amountOf(page, 'Overnight oats')).toBeVisible();
});

test('one portion of a two-portion recipe counts as half of it', async ({ page }) => {
  await createOvernightOats(page, '2');

  await expect(page.getByText('1 portion = 115 g')).toBeVisible();
  await amountOf(page, 'Overnight oats').fill('115');
  await expectDayTotals(page, '193', '27');
});

test('the recipe form previews the nutrition per 100 g and per portion', async ({ page }) => {
  await page.getByRole('button', { name: 'New recipe' }).click();
  await addIngredient(page, 'Rolled oats', '80');
  await addIngredient(page, 'Greek yogurt', '150');
  await page.getByLabel('Portions').fill('2');

  await expect(page.getByRole('region', { name: 'Per 100 g' })).toContainText('168 kcal');
  await expect(page.getByRole('region', { name: 'Per portion' })).toContainText('193 kcal');

  await page.getByLabel('Rolled oats grams in recipe').fill('180');
  await expect(page.getByRole('region', { name: 'Per portion' })).toContainText('378 kcal');
});

for (const portions of ['0', '1.5', '101', '']) {
  test(`a recipe for "${portions}" portions is refused`, async ({ page }) => {
    await createOvernightOats(page, portions);

    await expect(page.getByRole('alert')).toHaveText(
      'Portions must be a whole number from 1 to 100.',
    );
    await expect(page.getByLabel('Portions')).toHaveAttribute('aria-invalid', 'true');
  });
}

test('an unnamed or empty recipe is refused', async ({ page }) => {
  await page.getByRole('button', { name: 'New recipe' }).click();
  await saveRecipe(page);

  await expect(page.getByRole('alert')).toHaveText([
    'Give the recipe a name.',
    'Add at least one ingredient.',
  ]);
  await expect(page.getByLabel('Recipe name')).toBeFocused();
});

test('a recipe named like another food is refused, whatever the case', async ({ page }) => {
  await page.getByRole('button', { name: 'New recipe' }).click();
  await addIngredient(page, 'Rolled oats', '80');
  await page.getByLabel('Recipe name').fill(' ENERGY gel ');
  await saveRecipe(page);

  await expect(page.getByRole('alert')).toHaveText('Another food already has this name.');
});

test('an ingredient weighs from 1 to 5000 g', async ({ page }) => {
  await page.getByRole('button', { name: 'New recipe' }).click();
  await page.getByLabel('Recipe name').fill('Overnight oats');

  for (const grams of ['0', '5001', '']) {
    await addIngredient(page, 'Rolled oats', grams);
    await saveRecipe(page);
    await expect(page.getByRole('alert')).toHaveText('Rolled oats must weigh 1 to 5000 g.');
  }
  await page.getByLabel('Rolled oats grams in recipe').fill('5000');
  await saveRecipe(page);
  await expect(amountOf(page, 'Overnight oats')).toBeVisible();
});

test('adding an ingredient twice leads back to its line', async ({ page }) => {
  await page.getByRole('button', { name: 'New recipe' }).click();
  await addIngredient(page, 'Rolled oats', '80');
  await page.getByRole('button', { name: 'Add Rolled oats' }).click();

  await expect(
    page.getByRole('list', { name: 'Recipe ingredients' }).getByRole('listitem'),
  ).toHaveCount(1);
  await expect(page.getByLabel('Rolled oats grams in recipe')).toHaveValue('80');
  await expect(page.getByLabel('Rolled oats grams in recipe')).toBeFocused();
});

test('only everyday foods that are not recipes can be ingredients', async ({ page }) => {
  await createOvernightOats(page);
  await page.getByRole('button', { name: 'New recipe' }).click();
  await search(page, 'e');

  const foodsToAdd = page.getByRole('list', { name: 'Foods to add' }).getByRole('button');
  await expect(foodsToAdd).toHaveText([/Greek yogurt/, /Rolled oats/]);
});

test('editing a recipe updates the day plan for the same amount', async ({ page }) => {
  await createOvernightOats(page, '2');
  await amountOf(page, 'Overnight oats').fill('230');

  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('Overnight oats');
  await expect(page.getByLabel('Portions')).toHaveValue('2');
  await expect(page.getByLabel('Greek yogurt grams in recipe')).toHaveValue('150');
  await page.getByLabel('Recipe name').fill('Big oats');
  await page.getByLabel('Rolled oats grams in recipe').fill('100');
  await saveRecipe(page);

  await expect(amountOf(page, 'Big oats')).toHaveValue('230');
  await expect(amountOf(page, 'Overnight oats')).toBeHidden();
  await expect(page.getByText('1 portion = 125 g')).toBeVisible();
  await expectDayTotals(page, '423', '60.7');
});

test('editing a recipe that is not a favorite updates it too', async ({ page }) => {
  await createOvernightOats(page);
  await search(page, 'overnight');
  await page.getByRole('button', { name: 'Favorite Overnight oats' }).click();
  await amountOf(page, 'Overnight oats').fill('230');

  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  await page.getByLabel('Rolled oats grams in recipe').fill('100');
  await saveRecipe(page);

  await expectDayTotals(page, '423', '60.7');
  await expect(page.getByRole('button', { name: 'Favorite Overnight oats' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});

test('deleting a recipe, once confirmed, removes it everywhere', async ({ page }) => {
  await createOvernightOats(page);
  await search(page, 'oats');
  await amountOf(page, 'Overnight oats').fill('230');
  await amountOf(page, 'Rolled oats').fill('100');
  await expectDayTotals(page, '756', '114');

  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Delete Overnight oats' }).click();
  await expect(amountOf(page, 'Overnight oats')).toHaveValue('230');

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete Overnight oats' }).click();
  await expect(amountOf(page, 'Overnight oats')).toBeHidden();
  await expect(amountOf(page, 'Rolled oats')).toBeVisible();
  await expectDayTotals(page, '370', '60');

  await page.reload();
  await page.getByRole('button', { name: 'Everyday nutrition' }).click();
  await search(page, 'oats');
  await expect(amountOf(page, 'Rolled oats')).toBeVisible();
  await expect(amountOf(page, 'Overnight oats')).toBeHidden();
});

test('foods of the catalogue can be neither edited nor deleted', async ({ page }) => {
  await search(page, 'oats');

  await expect(amountOf(page, 'Rolled oats')).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Edit|Delete)/ })).toHaveCount(0);
});

test('a weight can be typed key by key, with decimals', async ({ page }) => {
  await page.getByRole('button', { name: 'New recipe' }).click();
  await addIngredient(page, 'Rolled oats', '');
  await expect(page.getByRole('region', { name: 'Per 100 g' })).toBeHidden();

  await page.getByLabel('Rolled oats grams in recipe').pressSequentially('12.5');
  await expect(page.getByLabel('Rolled oats grams in recipe')).toHaveValue('12.5');
  await expect(page.getByRole('region', { name: 'Per portion' })).toContainText('46 kcal');
});

test('a removed ingredient no longer counts, and two recipes cannot share a name', async ({
  page,
}) => {
  await createOvernightOats(page);
  await page.getByRole('button', { name: 'New recipe' }).click();
  await addIngredient(page, 'Rolled oats', '80');
  await addIngredient(page, 'Greek yogurt', '150');
  await page.getByRole('button', { name: 'Remove Rolled oats' }).click();
  await expect(page.getByRole('region', { name: 'Per portion' })).toContainText('90 kcal');

  await page.getByLabel('Recipe name').fill('overnight OATS');
  await saveRecipe(page);
  await expect(page.getByRole('alert')).toHaveText('Another food already has this name.');
});
