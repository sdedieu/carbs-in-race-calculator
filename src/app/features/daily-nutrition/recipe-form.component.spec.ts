describe('RecipeFormComponent', () => {
  it.todo('builds a recipe from searched ingredients', () => {
    // Act: "Recipe name" = "Porridge"; "Search ingredient" = "oat"; click "Add Rolled oats"; "Rolled oats grams in recipe" = 80; search "ban"; click "Add Banana"; "Banana grams in recipe" = 120; click "Save recipe".
    // Assert: `save` emitted with name "Porridge" and ingredients [oats 80 g, banana 120 g].
  });

  it.todo('shows a live per-100g preview', () => {
    // Act: add Banana (100 g).
    // Assert: preview contains "89 kcal" and "Total 100 g".
  });

  it.todo('removes an ingredient', () => {
    // Act: add Banana, click "Remove Banana".
    // Assert: no "Banana grams in recipe" input; "Save recipe" disabled.
  });
});
