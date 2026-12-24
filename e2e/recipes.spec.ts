import { test } from '@playwright/test';

test.describe('Recipes', () => {
  test.skip('a rider creates a recipe and finds it again after a reload', async () => {
    // - Arrange: no recipe; "Recipes (0)" and "No recipe yet." are shown.
    // - Act: click "+ New recipe", type "Overnight oats", search "oats", click "Add Rolled oats", set 80 g, search "yogurt", click "Add Greek yogurt", set 150 g, click "Save recipe".
    // - Assert: before saving, the name field had focus on opening and the summary showed "400 kcal" and "58.4 g carbs · 5.5 g sugar · 29 g protein · 6.1 g fat" per portion.
    // - Assert: after saving, "Recipes (1)" is shown, focus is on "Build your day", and the card reads "Recipe · 2 ingredients", "1 portion = 230 g" and "Per portion".
    // - Act: reload, open Everyday nutrition, then "Recipes (1)".
    // - Assert: "Overnight oats" is still listed.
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
