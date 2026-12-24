import { expect, test } from '@playwright/test';
import {
  deleteFood,
  openEverydayNutrition,
  RECIPES,
  saveFood,
  useFoods,
} from './firestore-emulator';
import { createOvernightOats, GREEK_YOGURT, ROLLED_OATS } from './overnight-oats';

test.beforeEach(async ({ page }) => {
  await useFoods(page, [ROLLED_OATS, GREEK_YOGURT]);
  await openEverydayNutrition(page);
  await createOvernightOats(page);
});

test('the day plan follows an edited recipe for the same amount', async ({ page }) => {
  const goals = page.getByRole('region', { name: 'Daily macro goals' });
  const recipeAmount = page.getByLabel('Overnight oats amount in grams');
  await recipeAmount.fill('230');
  await expect(page.getByText('400 kcal / 1,890 kcal', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  const form = page.getByRole('form', { name: 'Edit recipe' });
  await expect(form.getByLabel('Recipe name')).toHaveValue('Overnight oats');
  await expect(form.getByLabel('Greek yogurt weight in grams')).toHaveValue('150');
  await expect(form.getByLabel('Rolled oats weight in grams')).toHaveValue('80');
  await form.getByLabel('Rolled oats weight in grams').fill('100');
  await form.getByRole('button', { name: 'Save recipe' }).click();
  await expect(form).toBeHidden();

  // 230 g of a recipe that now weighs 250 g: 92 g of oats + 138 g of yogurt
  await expect(recipeAmount).toHaveValue('230');
  await expect(page.getByText('439 kcal / 1,890 kcal', { exact: true })).toBeVisible();
  await expect(goals.getByText('29.8 g / 152 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('6.9 g / 76 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('5.2 g / 76 g', { exact: true })).toBeVisible();
  await expect(goals.getByText('66 g / 149.5–202 g', { exact: true })).toBeVisible();
});

test('a recipe that is not a favorite is renamed and updated too', async ({ page }) => {
  await page.getByRole('button', { name: 'Favorite Overnight oats' }).click();
  await page.getByLabel('Search food').fill('overnight');
  await page.getByLabel('Overnight oats amount in grams').fill('230');

  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  const form = page.getByRole('form', { name: 'Edit recipe' });
  await form.getByLabel('Recipe name').fill('Bircher');
  await form.getByLabel('Rolled oats weight in grams').fill('100');
  await form.getByRole('button', { name: 'Save recipe' }).click();
  await expect(form).toBeHidden();

  await expect(page.getByLabel('Bircher amount in grams')).toHaveValue('230');
  await expect(page.getByLabel('Overnight oats amount in grams')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Favorite Bircher' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.getByText('439 kcal / 1,890 kcal', { exact: true })).toBeVisible();

  await page.getByLabel('Search food').fill('bircher');
  await expect(
    page.getByRole('list', { name: 'Everyday food library' }).getByRole('listitem'),
  ).toHaveCount(1);
  await expect(page.getByLabel('Bircher amount in grams')).toHaveValue('230');
});

test('saving a recipe again uses the current catalogue values of its ingredients', async ({
  page,
}) => {
  await page.getByLabel('Overnight oats amount in grams').fill('230');
  await saveFood({ ...ROLLED_OATS, nutritionPer100g: { calories: 500 } });
  await expect(page.getByText('400 kcal / 1,890 kcal', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  const form = page.getByRole('form', { name: 'Edit recipe' });
  await expect(form.getByLabel('Rolled oats weight in grams')).toHaveValue('80');
  await form.getByRole('button', { name: 'Save recipe' }).click();

  // 80 g of oats at 500 kcal + 150 g of yogurt at 59 kcal
  await expect(page.getByText('489 kcal / 1,890 kcal', { exact: true })).toBeVisible();
});

test('only recipes can be edited, and cancelling changes nothing', async ({ page }) => {
  await page.getByLabel('Search food').fill('oats');
  await expect(page.getByLabel('Rolled oats amount in grams')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Edit/ })).toHaveCount(1);

  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  const form = page.getByRole('form', { name: 'Edit recipe' });
  await form.getByLabel('Recipe name').fill('Bircher');
  await form.getByRole('button', { name: 'Cancel' }).click();

  await expect(page.getByLabel('Overnight oats amount in grams')).toBeVisible();
  await expect(page.getByLabel('Bircher amount in grams')).toBeHidden();
});

test('closing an edit returns the focus to the Edit button of the recipe', async ({ page }) => {
  const form = page.getByRole('form', { name: 'Edit recipe' });
  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  await form.getByLabel('Search food').fill('yogurt');
  await expect(form.getByRole('button', { name: 'Add Greek yogurt' })).toBeVisible();
  await form.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Edit Overnight oats' })).toBeFocused();

  // Renamed, the recipe moves up the library: its button must keep the focus.
  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  await form.getByLabel('Recipe name').fill('Bircher');
  await form.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('button', { name: 'Edit Bircher' })).toBeFocused();
});

test('a recipe deleted in the meantime is not saved again', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  const form = page.getByRole('form', { name: 'Edit recipe' });
  await expect(form.getByLabel('Rolled oats weight in grams')).toHaveValue('80');
  await deleteFood('Overnight oats', RECIPES);
  await form.getByRole('button', { name: 'Save recipe' }).click();

  await expect(
    form.getByRole('alert').filter({ hasText: 'This recipe was deleted' }),
  ).toBeVisible();
  await expect(form.getByRole('button', { name: 'Save recipe' })).toBeFocused();
});

test('an ingredient that left the catalogue is named and must be removed to save', async ({
  page,
}) => {
  await deleteFood('Greek yogurt');
  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  const form = page.getByRole('form', { name: 'Edit recipe' });
  const message = 'Greek yogurt is no longer in the catalogue. Remove it to save the recipe.';
  const remove = form.getByRole('button', { name: 'Remove Greek yogurt' });

  await expect(form.getByRole('alert').filter({ hasText: message })).toBeVisible();
  await expect(form.getByLabel('Rolled oats weight in grams')).toHaveValue('80');
  await form.getByRole('button', { name: 'Save recipe' }).click();
  await expect(remove).toBeFocused();
  await expect(remove).toHaveAccessibleDescription(message);

  await remove.click();
  await form.getByRole('button', { name: 'Save recipe' }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText('One portion: 80 g', { exact: true })).toBeVisible();
});

test('an ingredient that leaves the catalogue during the edit is refused too', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  const form = page.getByRole('form', { name: 'Edit recipe' });
  await expect(form.getByLabel('Greek yogurt weight in grams')).toHaveValue('150');
  await deleteFood('Greek yogurt');
  await form.getByRole('button', { name: 'Save recipe' }).click();

  await expect(
    form.getByRole('alert').filter({ hasText: 'Greek yogurt is no longer in the catalogue.' }),
  ).toBeVisible();
  await expect(form.getByRole('button', { name: 'Remove Greek yogurt' })).toBeFocused();
});
