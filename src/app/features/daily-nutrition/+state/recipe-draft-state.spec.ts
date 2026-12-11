describe('RecipeDraftState', () => {
  it.todo('lists ingredient candidates matching the search', () => {
    // Act: `setIngredientSearch('ban')`.
    // Assert: `candidates()` names = ["Banana"].
  });

  it.todo('adds an ingredient with 100 g by default and hides it from candidates', () => {
    // Act: `addIngredient(banana)`; `setIngredientSearch('ban')`.
    // Assert: `ingredients()` = [{ banana, 100 }]; `candidates()` empty; `totalGrams()` = 100.
  });

  it.todo('ignores adding the same ingredient twice', () => {
    // Act: `addIngredient(banana)` twice.
    // Assert: one ingredient.
  });

  it.todo('clamps ingredient grams between 0 and 5000', () => {
    // Act: `setIngredientGrams('banana', '9000')`, then `'-5'`.
    // Assert: 5000, then 0.
  });

  it.todo('removes an ingredient', () => {
    // Act: add banana and oats, `removeIngredient('banana')`.
    // Assert: only oats remains.
  });

  it.todo('can save only with a name and a positive ingredient', () => {
    // Assert: `canSave()` false initially; false with name only; true with name + banana 100 g; false when banana set to 0 g; false with blank name "  ".
  });

  it.todo('previews nutrition per 100 g', () => {
    // Arrange: banana 100 g, oats 100 g.
    // Assert: `nutritionPer100g().calories` = average of both per-100g calories.
  });
});
