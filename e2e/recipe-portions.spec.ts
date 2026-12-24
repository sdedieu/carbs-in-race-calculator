import { expect, test } from '@playwright/test';
import { openEverydayNutrition, useFoods } from './firestore-emulator';
import { composeOvernightOats, GREEK_YOGURT, ROLLED_OATS } from './overnight-oats';

test.beforeEach(async ({ page }) => {
  await useFoods(page, [ROLLED_OATS, GREEK_YOGURT]);
  await openEverydayNutrition(page);
});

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
  await expect(form.getByRole('heading', { name: 'Per portion · 115 g' })).toBeVisible();

  await form.getByRole('button', { name: 'Remove Greek yogurt' }).click();
  await expect(per100g).toHaveText(['389 kcal', '66.3 g', '0.9 g', '10.6 g', '6.9 g', '16.9 g']);
  await expect(perPortion).toHaveText(['156 kcal', '26.5 g', '0.4 g', '4.2 g', '2.8 g', '6.8 g']);
  await expect(form.getByRole('heading', { name: 'Per portion · 40 g' })).toBeVisible();
});

test('no nutrition is shown while a weight or the portions are invalid', async ({ page }) => {
  const form = await composeOvernightOats(page);
  const oats = form.getByLabel('Rolled oats weight in grams');
  const yogurt = form.getByLabel('Greek yogurt weight in grams');
  const portions = form.getByLabel('Portions');
  const values = form.getByRole('definition');
  await expect(values).toHaveCount(12);

  for (const [field, invalid, valid] of [
    [oats, '', '80'],
    [oats, '5001', '80'],
    [yogurt, '-80', '150'],
    [portions, '', '1'],
    [portions, '1.5', '1'],
  ] as const) {
    await field.fill(invalid);
    await expect(values).toHaveCount(0);
    await expect(form.getByRole('heading', { name: /^Per portion/ })).toHaveCount(0);
    await field.fill(valid);
    await expect(values).toHaveCount(12);
  }
});

test('the nutrition is announced once the rider pauses', async ({ page }) => {
  const form = await composeOvernightOats(page);
  const announced = form.getByRole('status', { name: 'Recipe nutrition' });
  await expect(announced).toHaveText('174 kcal per 100 g. One portion: 230 g, 400 kcal.');

  // Every text the live region goes through while the rider types.
  const texts = await announced.evaluateHandle((region) => {
    const seen: string[] = [];
    new MutationObserver(() => seen.push(region.textContent.trim())).observe(region, {
      characterData: true,
      childList: true,
      subtree: true,
    });
    return seen;
  });
  await form.getByLabel('Portions').fill('');
  await form.getByLabel('Portions').pressSequentially('10', { delay: 100 });
  await expect(announced).toHaveText('174 kcal per 100 g. One portion: 23 g, 40 kcal.');
  expect(await texts.jsonValue()).toEqual(['174 kcal per 100 g. One portion: 23 g, 40 kcal.']);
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
