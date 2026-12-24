import { expect, Locator, Page, test } from '@playwright/test';
import { openEverydayNutrition, useFoods } from './firestore-emulator';

test.beforeEach(async ({ page }) => {
  await useFoods(page, [
    { id: 'rolled-oats', name: 'Rolled oats', kind: 'cereal', nutritionPer100g: { calories: 389 } },
    { id: 'energy-gel', name: 'Oat gel', kind: 'gel', type: 'race', nutritionPer100g: {} },
    { id: 'oat-bar', name: 'Oat bar', kind: 'bar', type: 'both', nutritionPer100g: {} },
    { id: 'oat-balls', name: 'Oat balls', kind: 'recipe', nutritionPer100g: {} },
  ]);
  await openEverydayNutrition(page);
});

async function openRecipeForm(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'New recipe' }).click();
  return page.getByRole('form', { name: 'New recipe' });
}

async function addOats(form: Locator): Promise<void> {
  await form.getByLabel('Search food').fill('oat');
  await form.getByRole('button', { name: 'Add Rolled oats' }).click();
  // Adding a food moves the focus to its weight: typing elsewhere before that would end up there.
  await expect(form.getByLabel('Rolled oats weight in grams')).toBeFocused();
}

function save(form: Locator): Promise<void> {
  return form.getByRole('button', { name: 'Save recipe' }).click();
}

function alert(form: Locator, text: string): Locator {
  return form.getByRole('alert').filter({ hasText: text });
}

test('a recipe with no ingredient is refused', async ({ page }) => {
  const form = await openRecipeForm(page);
  await form.getByLabel('Recipe name').fill('Porridge');
  await save(form);

  const error = alert(form, 'Add at least one ingredient to save this recipe.');
  await expect(error).toBeVisible();
  await expect(form.getByText('No ingredient yet')).toBeVisible();
  await expect(form.getByRole('button', { name: 'Save recipe' })).toBeDisabled();
  await expect(form.getByRole('heading', { name: 'Ingredients' })).toBeFocused();

  await addOats(form);
  await expect(error).toBeHidden();
  await expect(form.getByText('No ingredient yet')).toBeHidden();
  await expect(form.getByText('389 kcal · 0 g carbs per 100 g')).toBeVisible();
  await save(form);
  await expect(form).toBeHidden();
  await expect(page.getByLabel('Porridge amount in grams')).toBeVisible();
});

test('a recipe with no name is refused', async ({ page }) => {
  const form = await openRecipeForm(page);
  await addOats(form);
  await form.getByLabel('Recipe name').fill('   ');
  await save(form);

  const error = alert(form, 'Give the recipe a name.');
  await expect(error).toBeVisible();
  await expect(form.getByLabel('Recipe name')).toBeFocused();
  await expect(form.getByLabel('Recipe name')).toHaveAccessibleDescription(
    'Give the recipe a name.',
  );

  await form.getByLabel('Recipe name').fill('Porridge');
  await expect(error).toBeHidden();
  await save(form);
  await expect(form).toBeHidden();
});

for (const [existing, name] of [
  ['an everyday food', 'rolled OATS'],
  ['a race-only food', 'oat gel'],
  ['a recipe', ' OAT BALLS '],
]) {
  test(`a recipe named like ${existing} is refused, ignoring case`, async ({ page }) => {
    const form = await openRecipeForm(page);
    await addOats(form);
    await form.getByLabel('Recipe name').fill(name);
    await save(form);

    const error = alert(form, 'This name is already used. Choose another one.');
    await expect(error).toBeVisible();
    await expect(form.getByLabel('Recipe name')).toBeFocused();

    await form.getByLabel('Recipe name').fill('Porridge');
    await expect(error).toBeHidden();
    await save(form);
    await expect(form).toBeHidden();
  });
}

test('an ingredient weighs 1 to 5000 g', async ({ page }) => {
  const form = await openRecipeForm(page);
  await form.getByLabel('Recipe name').fill('Porridge');
  await addOats(form);
  const weight = form.getByLabel('Rolled oats weight in grams');
  const error = alert(form, 'Enter a weight from 1 to 5000 g.');

  for (const grams of ['0', '', '-5', '5001']) {
    await weight.fill(grams);
    await expect(error).toBeHidden();
    await save(form);
    await expect(error).toBeVisible();
    await expect(weight).toBeFocused();
    await expect(weight).toHaveAccessibleDescription('Enter a weight from 1 to 5000 g.');
  }

  await weight.fill('5000');
  await save(form);
  await expect(form).toBeHidden();
});

test('adding a food twice keeps one line, ready to be updated', async ({ page }) => {
  const form = await openRecipeForm(page);
  await addOats(form);
  const weight = form.getByLabel('Rolled oats weight in grams');
  await weight.fill('80');
  await addOats(form);

  await expect(weight).toHaveCount(1);
  await expect(weight).toHaveValue('80');
  await expect(weight).toBeFocused();
});

test('only everyday foods that are not recipes are offered as ingredients', async ({ page }) => {
  const form = await openRecipeForm(page);
  await form.getByLabel('Search food').fill('oat');

  await expect(form.getByRole('list', { name: 'Foods to add' }).getByRole('listitem')).toHaveText([
    'Add Rolled oats',
    'Add Oat bar',
  ]);
});

test.describe('editing a recipe', () => {
  let form: Locator;

  test.beforeEach(async ({ page }) => {
    const newForm = await openRecipeForm(page);
    await newForm.getByLabel('Recipe name').fill('Porridge');
    await addOats(newForm);
    await save(newForm);
    await expect(newForm).toBeHidden();
    await page.getByRole('button', { name: 'Edit Porridge' }).click();
    form = page.getByRole('form', { name: 'Edit recipe' });
    await expect(form.getByLabel('Rolled oats weight in grams')).toHaveValue('100');
  });

  test('its own name is not a duplicate, another food name is', async ({ page }) => {
    const name = form.getByLabel('Recipe name');
    await name.fill('rolled oats');
    await save(form);
    await expect(alert(form, 'This name is already used. Choose another one.')).toBeVisible();
    await expect(name).toBeFocused();

    await name.fill('PORRIDGE');
    await save(form);
    await expect(form).toBeHidden();
    await expect(page.getByLabel('PORRIDGE amount in grams')).toBeVisible();
  });

  test('an empty name, a weight out of range and no ingredient are refused', async ({ page }) => {
    await form.getByLabel('Recipe name').fill('');
    await form.getByLabel('Rolled oats weight in grams').fill('5001');
    await save(form);
    await expect(alert(form, 'Give the recipe a name.')).toBeVisible();
    await expect(alert(form, 'Enter a weight from 1 to 5000 g.')).toBeVisible();

    await form.getByLabel('Recipe name').fill('Porridge');
    await form.getByRole('button', { name: 'Remove Rolled oats' }).click();
    await save(form);
    await expect(alert(form, 'Add at least one ingredient to save this recipe.')).toBeVisible();

    await form.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByLabel('Porridge amount in grams')).toBeVisible();
  });
});
