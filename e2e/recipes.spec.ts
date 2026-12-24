import { APIRequestContext, expect, Page, test } from '@playwright/test';

// Runs against the Firestore emulator started by playwright.config.ts.
const EMULATOR = 'http://127.0.0.1:8080';
const DATABASE = `projects/demo-carbs-e2e/databases/(default)`;
const OWNER = { Authorization: 'Bearer owner' };

const NUTRIENTS = [
  'calories',
  'carbs',
  'sugar',
  'fiber',
  'fat',
  'protein',
  'sodium',
  'caffeine',
  'salt',
  'potassium',
  'magnesium',
  'calcium',
] as const;

const FOODS = [
  {
    id: 'rolled-oats',
    name: 'Rolled oats',
    type: 'daily',
    kind: 'cereal',
    nutritionPer100g: { calories: 389, carbs: 66.3, sugar: 0.9, fat: 6.9, protein: 16.9 },
  },
  {
    id: 'banana',
    name: 'Banana',
    type: 'both',
    kind: 'fruit',
    nutritionPer100g: { calories: 89, carbs: 22.8, sugar: 12.2, fat: 0.3, protein: 1.1 },
  },
];

test.describe.configure({ mode: 'serial' }); // the tests share the emulator database

async function setRecipesAllowed(request: APIRequestContext, allowed: boolean): Promise<void> {
  const content = `
    rules_version = '2';
    service cloud.firestore {
      match /databases/{database}/documents {
        match /foods/{food} { allow read, write; }
        match /users/me/favorites/{favorite} { allow read, write; }
        match /users/me/recipes/{recipe} { allow read, write: if ${allowed}; }
      }
    }`;
  const response = await request.put(
    `${EMULATOR}/emulator/v1/projects/demo-carbs-e2e:securityRules`,
    {
      data: { rules: { files: [{ name: 'firestore.rules', content }] } },
    },
  );
  expect(response.ok()).toBe(true);
}

test.beforeEach(async ({ page, request }) => {
  await setRecipesAllowed(request, true);
  await request.delete(`${EMULATOR}/emulator/v1/${DATABASE}/documents`);
  for (const { id, name, type, kind, nutritionPer100g } of FOODS) {
    const nutrition = Object.fromEntries(
      NUTRIENTS.map((key) => [
        key,
        { doubleValue: (nutritionPer100g as Record<string, number>)[key] ?? 0 },
      ]),
    );
    const response = await request.post(`${EMULATOR}/v1/${DATABASE}/documents/foods`, {
      params: { documentId: id },
      headers: OWNER,
      data: {
        fields: {
          name: { stringValue: name },
          type: { stringValue: type },
          kind: { stringValue: kind },
          nutritionPer100g: { mapValue: { fields: nutrition } },
        },
      },
    });
    expect(response.ok()).toBe(true);
  }

  await page.addInitScript(() => localStorage.setItem('firestoreEmulator', 'true'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Everyday nutrition' }).click();
  await page.getByRole('button', { name: /^Recipes/ }).click();
});

async function createRecipe(
  page: Page,
  name: string,
  portions: number,
  ingredients: ReadonlyArray<[food: string, grams: number]>,
) {
  await page.getByRole('button', { name: '+ New recipe' }).click();
  await page.getByLabel('Recipe name').fill(name);
  await page.getByLabel('Portions', { exact: true }).fill(String(portions));
  for (const [food, grams] of ingredients) {
    await page.getByLabel('Add an ingredient').fill(food.slice(0, 3).toLowerCase());
    await page.getByRole('button', { name: `Add ${food}` }).click();
    await page.getByLabel(`${food} grams in recipe`).fill(String(grams));
  }
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByLabel(`${name} portions`)).toBeVisible();
}

const calorieStatus = (page: Page) => page.locator('[data-test="daily-calorie-status"]');
const carbsGoal = (page: Page) => page.locator('[data-test="carbs-goal"]');

test('a logged recipe counts as the sum of its ingredients', async ({ page }) => {
  await createRecipe(page, 'Overnight oats', 1, [
    ['Rolled oats', 80],
    ['Banana', 150],
  ]);

  await page.getByLabel('Overnight oats portions').fill('1');

  // 80 g oats (311.2 kcal, 53.04 g carbs) + 150 g banana (133.5 kcal, 34.2 g carbs)
  await expect(calorieStatus(page)).toContainText('445 kcal / 1,890 kcal');
  await expect(carbsGoal(page)).toContainText('87.2 g');
});

test('a recipe stored without the nutrition of its ingredients is left out', async ({
  page,
  request,
}) => {
  const ingredient = { foodId: { stringValue: 'banana' }, grams: { integerValue: '100' } };
  const response = await request.post(`${EMULATOR}/v1/${DATABASE}/documents/users/me/recipes`, {
    headers: OWNER,
    data: {
      fields: {
        name: { stringValue: 'Smoothie' },
        portions: { integerValue: '1' },
        ingredients: { arrayValue: { values: [{ mapValue: { fields: ingredient } }] } },
      },
    },
  });
  expect(response.ok()).toBe(true);

  await createRecipe(page, 'Overnight oats', 1, [['Rolled oats', 100]]);
  await page.getByLabel('Overnight oats portions').fill('1');

  await expect(calorieStatus(page)).toContainText('389 kcal / 1,890 kcal');
  await expect(page.getByText('Smoothie')).toBeHidden();
});

test('a plain food is suggested before the dishes that contain it', async ({ page, request }) => {
  const dishes = Array.from({ length: 40 }, (_, index) => `Cake with eggs ${index}`);
  await Promise.all(
    [...dishes, 'Egg, raw'].map((name) =>
      request.post(`${EMULATOR}/v1/${DATABASE}/documents/foods`, {
        headers: OWNER,
        data: { fields: { name: { stringValue: name }, type: { stringValue: 'daily' } } },
      }),
    ),
  );
  await page.getByRole('button', { name: '+ New recipe' }).click();
  await page.getByLabel('Add an ingredient').fill('eggs');

  const suggestions = page.getByRole('list', { name: 'Matching foods' }).getByRole('listitem');
  await expect(suggestions.first()).toHaveText('+ Egg, raw');
  await expect(suggestions).toHaveCount(30);
});

test('one portion of a two-portion recipe counts as half of it', async ({ page }) => {
  await createRecipe(page, 'Overnight oats', 2, [
    ['Rolled oats', 80],
    ['Banana', 150],
  ]);

  await page.getByLabel('Overnight oats portions').fill('1');

  await expect(calorieStatus(page)).toContainText('222 kcal / 1,890 kcal');
});

test('a recipe without ingredient cannot be saved', async ({ page }) => {
  await page.getByRole('button', { name: '+ New recipe' }).click();
  await page.getByLabel('Recipe name').fill('Energy balls');

  await expect(page.getByRole('alert')).toHaveText(
    'Add at least one ingredient to save this recipe.',
  );
  await expect(page.getByRole('button', { name: 'Save recipe' })).toBeDisabled();

  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('No recipe yet.', { exact: false })).toBeVisible();
});

test('reset puts logged recipe portions back to 0', async ({ page }) => {
  await createRecipe(page, 'Overnight oats', 1, [['Rolled oats', 80]]);
  await page.getByLabel('Overnight oats portions').fill('2');
  await expect(calorieStatus(page)).toContainText('622 kcal');

  await page.getByRole('button', { name: 'Reset' }).click();

  await expect(page.getByLabel('Overnight oats portions')).toHaveValue('0');
  await expect(calorieStatus(page)).toContainText('0 kcal / 1,890 kcal');
});

test('a user can search, edit and delete recipes', async ({ page }) => {
  await createRecipe(page, 'Overnight oats', 1, [['Rolled oats', 80]]);
  await createRecipe(page, 'Banana smoothie', 1, [['Banana', 200]]);

  await page.getByLabel('Search recipes').fill('smoo');
  await expect(page.getByLabel('Banana smoothie portions')).toBeVisible();
  await expect(page.getByLabel('Overnight oats portions')).toBeHidden();
  await page.getByLabel('Search recipes').fill('');

  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  await page.getByLabel('Recipe name').fill('Big oats');
  await page.getByLabel('Rolled oats grams in recipe').fill('100');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await page.getByLabel('Big oats portions').fill('1');
  await expect(calorieStatus(page)).toContainText('389 kcal');

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete Big oats' }).click();

  await expect(page.getByLabel('Big oats portions')).toBeHidden();
  await expect(calorieStatus(page)).toContainText('0 kcal / 1,890 kcal');
});

test('the page stays usable when Firestore refuses to read the recipes', async ({
  page,
  request,
}) => {
  await setRecipesAllowed(request, false);
  await page.reload();
  await page.getByRole('button', { name: 'Everyday nutrition' }).click();
  await page.getByRole('button', { name: /^Recipes/ }).click();

  await expect(page.getByRole('alert')).toHaveText(
    'Your recipes could not be loaded. Reload the page to try again.',
  );
  await expect(page.getByText('No recipe yet.', { exact: false })).toBeHidden();
  await expect(page.getByRole('button', { name: '+ New recipe' })).toBeVisible();

  await page.getByRole('button', { name: 'Foods', exact: true }).click();
  await page.getByLabel('Search food').fill('oats');
  await page.getByLabel('Rolled oats amount in grams').fill('100');
  await expect(calorieStatus(page)).toContainText('389 kcal / 1,890 kcal');
});

test('a refused save or delete is reported and loses nothing', async ({ page, request }) => {
  await createRecipe(page, 'Overnight oats', 1, [['Rolled oats', 80]]);
  await setRecipesAllowed(request, false);

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete Overnight oats' }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'The recipe could not be deleted. Please try again.',
  );

  await page.getByRole('button', { name: 'Edit Overnight oats' }).click();
  await expect(page.getByRole('alert')).toBeHidden();
  await page.getByLabel('Recipe name').fill('Big oats');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'The recipe could not be saved. Please try again.',
  );
  await expect(page.getByLabel('Recipe name')).toHaveValue('Big oats');
});
