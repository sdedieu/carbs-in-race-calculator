import { expect, test } from '@playwright/test';
import { openEverydayNutrition, useFoods } from './firestore-emulator';

test.describe('Recipes', () => {
  test.beforeEach(async ({ page }) => {
    await useFoods(page, [
      {
        id: 'rolled-oats',
        name: 'Rolled oats',
        kind: 'cereal',
        nutritionPer100g: { calories: 389, carbs: 66.3, sugar: 0.9, protein: 16.9, fat: 6.9 },
      },
      {
        id: 'greek-yogurt',
        name: 'Greek yogurt',
        kind: 'dairy',
        nutritionPer100g: { calories: 59, carbs: 3.6, sugar: 3.2, protein: 10.3, fat: 0.4 },
      },
      {
        id: 'banana',
        name: 'Banana',
        kind: 'fruit',
        nutritionPer100g: { calories: 89, carbs: 22.8, sugar: 12.2, protein: 1.1, fat: 0.3 },
      },
    ]);
    await openEverydayNutrition(page);
    await page.getByRole('button', { name: 'Recipes (0)', exact: true }).click();
  });

  test.skip('a rider creates a recipe and finds it again after a reload', async ({ page }) => {
    // The hidden status line says it too: check the message on screen.
    await expect(
      page.getByText('No recipe yet.', { exact: true }).and(page.locator(':not([role="status"])')),
    ).toBeVisible();

    await page.getByRole('button', { name: '+ New recipe', exact: true }).click();
    const name = page.getByLabel('Name', { exact: true });
    await expect(name).toBeFocused();
    await name.fill('Overnight oats');

    const ingredientSearch = page.getByLabel('Add an ingredient', { exact: true });
    await ingredientSearch.fill('oats');
    await page.getByRole('button', { name: 'Add Rolled oats', exact: true }).click();
    await page.getByLabel('Rolled oats grams', { exact: true }).fill('80');
    await ingredientSearch.fill('yogurt');
    await page.getByRole('button', { name: 'Add Greek yogurt', exact: true }).click();
    await page.getByLabel('Greek yogurt grams', { exact: true }).fill('150');

    await expect(page.getByText('Per portion', { exact: true })).toBeVisible();
    await expect(page.getByText('400 kcal', { exact: true })).toBeVisible();
    await expect(
      page.getByText('58.4 g carbs · 5.5 g sugar · 29 g protein · 6.1 g fat', { exact: true }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Save recipe', exact: true }).click();

    const recipes = page.getByRole('button', { name: 'Recipes (1)', exact: true });
    await expect(recipes).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Build your day' })).toBeFocused();
    await expect(page.getByText('Recipe · 2 ingredients', { exact: true })).toBeVisible();
    await expect(page.getByText('1 portion = 230 g', { exact: true })).toBeVisible();
    await expect(page.getByText('Per portion', { exact: true })).toBeVisible();

    await openEverydayNutrition(page); // reloads the app
    await recipes.click();
    await expect(page.getByText('Overnight oats', { exact: true })).toBeVisible();
  });

  test.skip('a logged portion counts as if each ingredient had been added', async () => {
    // - Arrange: create Overnight oats, 1 portion.
    // - Act: set "Overnight oats portions" to 1.
    // - Assert: the card is headed "Logged"; the page shows "400 kcal / 1,890 kcal", "58.4 g / 149.5–202 g", "5.5 g / 76 g", "29 g / 152 g" and "6.1 g / 76 g".
    // - Act: click "Reset", open Foods, search each food, set 80 g of rolled oats and 150 g of greek yogurt.
    // - Assert: the page shows the same five values.
  });

  test.skip('one portion of a two-portion recipe counts for half of it', async () => {
    // - Arrange: create Overnight oats with 2 portions.
    // - Act: set its portions to 1.
    // - Assert: the card reads "2 portions · 1 portion = 115 g"; the page shows "200 kcal / 1,890 kcal", "29.2 g / 149.5–202 g", "2.8 g / 76 g", "14.5 g / 152 g" and "3.1 g / 76 g".
  });

  test.skip('Reset puts recipes and foods back to 0', async () => {
    // - Arrange: create Overnight oats; log 1 portion of it and 100 g of banana.
    // - Act: from the Foods view, click "Reset".
    // - Assert: the page shows "0 kcal / 1,890 kcal", and "Overnight oats portions" is 0 in the Recipes view.
  });

  test.skip('the same search field finds foods and recipes', async () => {
    // - Arrange: create Overnight oats and "Banana bread" (200 g banana); log 1 portion of Overnight oats.
    // - Act: from the Foods view, type "banana", then open the Recipes view.
    // - Assert: the field still holds "banana", only Banana bread is listed, "Recipes (2)" is shown, and the day still shows "400 kcal / 1,890 kcal".
    // - Act: type "pasta".
    // - Assert: "No recipe matches your search." is shown.
  });

  test.skip('a recipe without ingredient is refused', async () => {
    // - Arrange: click "+ New recipe", type "Energy balls", 12 portions.
    // - Act: click "Save recipe".
    // - Assert: "Add at least one ingredient to save this recipe." is shown and focus is on "Add an ingredient".
    // - Act: click "Cancel".
    // - Assert: "Recipes (0)" is shown.
  });

  test.skip('editing a logged recipe updates the day', async () => {
    // - Arrange: create Overnight oats, log 1 portion.
    // - Act: click "Edit Overnight oats", remove Greek yogurt, set 2 portions, check the summary, click "Save recipe".
    // - Assert: the title was "Edit recipe"; the summary showed "Per portion" with "156 kcal" and "Whole recipe" with "311 kcal".
    // - Assert: "Overnight oats portions" is still 1 and the page shows "156 kcal / 1,890 kcal".
  });

  test.skip('deleting a logged recipe asks first, then removes it from the day', async () => {
    // - Arrange: create Overnight oats, log 1 portion, click "Edit Overnight oats".
    // - Act: click "Delete recipe" and dismiss the confirmation.
    // - Assert: the editor is still open.
    // - Act: click "Delete recipe" and accept.
    // - Assert: "No recipe yet." and "0 kcal / 1,890 kcal" are shown.
  });
});
