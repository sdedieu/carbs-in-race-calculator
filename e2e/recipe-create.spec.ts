import { expect, test } from '@playwright/test';
import {
  findStored,
  holdFirestore,
  openEverydayNutrition,
  RECIPES,
  refuseRecipes,
  saveFood,
  setWritesAllowed,
  useFoods,
} from './firestore-emulator';
import {
  composeOvernightOats,
  createOvernightOats,
  GREEK_YOGURT,
  ROLLED_OATS,
} from './overnight-oats';

test.beforeEach(async ({ page }) => {
  await useFoods(page, [ROLLED_OATS, GREEK_YOGURT]);
  await openEverydayNutrition(page);
});

test.afterEach(() => setWritesAllowed(true));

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

  // Energy, carbs, sugar, fiber, fat, protein per 100 g, then the total for the 230 g
  const row = page.getByRole('listitem').filter({ has: recipeAmount });
  await expect(row.getByRole('definition')).toHaveText([
    '174 kcal',
    '25.4 g',
    '2.4 g',
    '3.7 g',
    '2.7 g',
    '12.6 g',
  ]);
  await expect(row.getByText('400 kcal', { exact: true })).toBeVisible();
  await expect(
    row.getByText('58.4 g carbs · 29 g protein · 6.1 g fat', { exact: true }),
  ).toBeVisible();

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

test('a recipe is stored with the recipes of the rider, not in the food catalogue', async ({
  page,
}) => {
  await createOvernightOats(page);

  await expect.poll(() => findStored('Overnight oats', RECIPES)).toHaveLength(1);
  expect(await findStored('Overnight oats')).toHaveLength(0);
});

test('foods are still found when Firestore refuses the recipes', async ({ page }) => {
  await refuseRecipes();
  await page.getByLabel('Search food').fill('oats');
  await page.getByLabel('Rolled oats amount in grams').fill('100');
  await expect(page.getByText('389 kcal / 1,890 kcal', { exact: true })).toBeVisible();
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
  await expect(form.getByLabel('Portions')).toBeFocused();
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

test('a new recipe uses the current catalogue values of a favorite ingredient', async ({
  page,
}) => {
  await page.getByLabel('Search food').fill('oats');
  const favorite = page.getByRole('button', { name: 'Favorite Rolled oats' });
  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');
  await saveFood({ ...ROLLED_OATS, nutritionPer100g: { calories: 500 } });

  await createOvernightOats(page);
  await page.getByLabel('Overnight oats amount in grams').fill('230');

  // 80 g of oats at 500 kcal + 150 g of yogurt at 59 kcal
  await expect(page.getByText('489 kcal / 1,890 kcal', { exact: true })).toBeVisible();
});

test('a recipe is saved as it was when the rider pressed Save', async ({ page }) => {
  const form = await composeOvernightOats(page);
  await form.getByLabel('Portions').fill('2');
  const release = await holdFirestore(page);
  await form.getByRole('button', { name: 'Save recipe' }).click();
  await form.getByLabel('Portions').fill('5');
  release();

  await expect(form).toBeHidden();
  await expect(page.getByText('One portion: 115 g', { exact: true })).toBeVisible();
});

test('a recipe being saved cannot be cancelled', async ({ page }) => {
  const form = await composeOvernightOats(page);
  const save = form.getByRole('button', { name: 'Save recipe' });
  const release = await holdFirestore(page);
  await save.click();

  await expect(form.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  await expect(save).toBeDisabled();
  await expect(save).toBeFocused();
  await form.getByRole('button', { name: 'Cancel' }).click({ force: true });
  await expect(form).toBeVisible();

  release();
  await expect(form).toBeHidden();
  await expect(page.getByLabel('Overnight oats amount in grams')).toBeVisible();
});

test('a save that fails says so, keeps the focus and can be tried again', async ({ page }) => {
  const form = await composeOvernightOats(page);
  await setWritesAllowed(false);
  const save = form.getByRole('button', { name: 'Save recipe' });
  await save.focus();
  await page.keyboard.press('Enter');

  const error = form.getByRole('alert').filter({ hasText: 'The recipe could not be saved.' });
  await expect(error).toBeVisible();
  await expect(save).toBeFocused();
  await expect(save).toBeEnabled();

  await setWritesAllowed(true);
  await page.keyboard.press('Enter');
  await expect(form).toBeHidden();
});

test('the foods found for a recipe are announced', async ({ page }) => {
  await page.getByRole('button', { name: 'New recipe' }).click();
  const form = page.getByRole('form', { name: 'New recipe' });
  const announced = form.getByRole('status', { name: 'Search results' });
  await expect(announced).toHaveText('');

  await form.getByLabel('Search food').fill('oats');
  await expect(announced).toHaveText('1 food to add.');

  const release = await holdFirestore(page);
  await form.getByLabel('Search food').fill('tofu');
  await expect(announced).toHaveText('Searching foods…');
  release();
  await expect(announced).toHaveText('No food found for “tofu”.');

  await form.getByLabel('Search food').fill('');
  await expect(announced).toHaveText('');
});
