import { TestBed } from '@angular/core/testing';
import { provideProductServiceStub, TEST_PRODUCTS } from '../testing/product-service.stub';
import { Product } from './product.model';
import { ProductService } from './product.service';
import { recipeNutritionPer100g, recipeTotalGrams } from './recipe-nutrition';

describe('recipe-nutrition', () => {
  const product = (id: string): Product => TEST_PRODUCTS.find((item) => item.id === id)!;

  const nutritionForGrams = () => {
    TestBed.configureTestingModule({ providers: [provideProductServiceStub()] });
    const service = TestBed.inject(ProductService);
    return (item: Product, grams: number) => service.calculateNutritionForGrams(item, grams);
  };

  it('computes per-100g nutrition from ingredient grams', () => {
    const oats = product('rolled-oats');
    const banana = product('banana');
    const draft = {
      name: 'Porridge',
      ingredients: [
        { product: oats, grams: 100 },
        { product: banana, grams: 100 },
      ],
    };

    const nutrition = recipeNutritionPer100g(draft, nutritionForGrams());

    expect(nutrition.calories).toBeCloseTo(
      (oats.nutritionPer100g!.calories + banana.nutritionPer100g!.calories) / 2,
    );
  });

  it('sums ingredient grams as the recipe total weight', () => {
    const draft = {
      name: 'Porridge',
      ingredients: [
        { product: product('rolled-oats'), grams: 80 },
        { product: product('banana'), grams: 120 },
      ],
    };

    const totalGrams = recipeTotalGrams(draft);

    expect(totalGrams).toBe(200);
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
