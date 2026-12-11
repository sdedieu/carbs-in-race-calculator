describe('recipe-nutrition', () => {
  it.todo('computes per-100g nutrition from ingredient grams', () => {
    // Arrange: draft with Rolled oats 100 g and Banana 100 g (stub catalog values).
    // Act: `recipeNutritionPer100g(draft, calculateNutritionForGrams)`.
    // Assert: calories = (oats kcal per 100 g + banana kcal per 100 g) / 2.
  });

  it.todo('sums ingredient grams as the recipe total weight', () => {
    // Arrange: oats 80 g, banana 120 g.
    // Act: `recipeTotalGrams(draft)`.
    // Assert: 200.
  });

  it.todo('returns empty nutrition when total weight is 0', () => {
    // Arrange: one ingredient at 0 g.
    // Assert: `recipeNutritionPer100g` equals `EMPTY_NUTRITION`.
  });

  it.todo('builds a recipe product with ingredient snapshots', () => {
    // Arrange: name "  Porridge ", oats 80 g, banana 120 g, rice 0 g.
    // Act: `toRecipeProduct(draft, calculateNutritionForGrams)`.
    // Assert: name "Porridge", `type 'daily'`, `kind 'recipe'`, `origin 'recipe'`, two ingredients `{ productId, name, grams, nutritionPer100g }` (rice dropped), `totalGrams` 200, `nutritionPer100g` filled.
  });

  it.todo('accepts a recipe as an ingredient', () => {
    // Arrange: an existing recipe product (nutritionPer100g calories 200) 100 g + banana 100 g.
    // Assert: per-100g calories = (200 + 89) / 2.
  });

  it.todo('builds a custom food product with optional values defaulting to 0', () => {
    // Act: `toCustomFoodProduct({ name: ' Homemade granola ', nutritionPer100g: { calories: 450, protein: 10, sugar: 20, fat: 15 } })`.
    // Assert: name "Homemade granola", `type 'daily'`, `kind 'custom'`, `origin 'custom'`, `nutritionPer100g` = `{ ...EMPTY_NUTRITION, calories: 450, protein: 10, sugar: 20, fat: 15, carbs: 0, fiber: 0 }`.
  });
});
