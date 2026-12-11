describe('CustomFoodFormComponent', () => {
  it.todo('emits the entered food on save', () => {
    // Act: "Food name" = "Homemade granola", "Calories (kcal)" 450, "Protein (g)" 10, "Sugar (g)" 20, "Fat (g)" 15, "Carbohydrates (g)" 60; click "Save food".
    // Assert: `save` emitted `{ name: 'Homemade granola', nutritionPer100g: { calories: 450, protein: 10, sugar: 20, fat: 15, carbs: 60, fiber: 0, sodium: 0, salt: 0, potassium: 0 } }`.
  });

  it.todo('disables save until name and required values are filled', () => {
    // Assert: "Save food" disabled initially; still disabled with name + kcal only; enabled once protein, sugar and fat are filled.
  });

  it.todo('emits cancel', () => {
    // Act: click "Cancel". Assert: `cancel` emitted.
  });
});
