import { TestBed } from '@angular/core/testing';
import { provideProductServiceStub, TEST_PRODUCTS } from '../testing/product-service.stub';
import { Product } from './product.model';
import { EMPTY_NUTRITION, ProductService } from './product.service';
import { recipeNutritionPer100g, recipeTotalGrams, toRecipeProduct } from './recipe-nutrition';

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

  it('returns empty nutrition when total weight is 0', () => {
    const draft = {
      name: 'Porridge',
      ingredients: [{ product: product('banana'), grams: 0 }],
    };

    expect(recipeNutritionPer100g(draft, nutritionForGrams())).toEqual(EMPTY_NUTRITION);
  });

  it('builds a recipe product with ingredient snapshots', () => {
    const oats = product('rolled-oats');
    const banana = product('banana');
    const draft = {
      name: '  Porridge ',
      ingredients: [
        { product: oats, grams: 80 },
        { product: banana, grams: 120 },
        { product: product('olive-oil'), grams: 0 },
      ],
    };

    const recipe = toRecipeProduct(draft, nutritionForGrams());

    expect(recipe).toMatchObject({
      name: 'Porridge',
      type: 'daily',
      kind: 'recipe',
      origin: 'recipe',
      totalGrams: 200,
    });
    expect(recipe.ingredients).toEqual([
      {
        productId: 'rolled-oats',
        name: 'Rolled oats',
        grams: 80,
        nutritionPer100g: oats.nutritionPer100g,
      },
      {
        productId: 'banana',
        name: 'Banana',
        grams: 120,
        nutritionPer100g: banana.nutritionPer100g,
      },
    ]);
    expect(recipe.nutritionPer100g?.calories).toBeCloseTo((80 * 389 + 120 * 89) / 200);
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
