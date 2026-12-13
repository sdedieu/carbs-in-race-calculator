import {
  CustomFoodDraft,
  NewProduct,
  Nutrition,
  Product,
  RecipeDraft,
  RecipeIngredient,
} from './product.model';
import { EMPTY_NUTRITION } from './product.service';

export type NutritionForGrams = (product: Product, grams: number) => Nutrition;

export function recipeTotalGrams(draft: RecipeDraft): number {
  return draft.ingredients.reduce((total, { grams }) => total + Math.max(0, grams), 0);
}

/** Single pass over the ingredients: sums grams and nutrition together, then scales to 100 g. */
export function recipeNutritionPer100g(
  draft: RecipeDraft,
  nutritionForGrams: NutritionForGrams,
): Nutrition {
  const { totalGrams, total } = draft.ingredients.reduce(
    (sum, { product, grams }) => {
      const nutrition = nutritionForGrams(product, grams);
      sum.totalGrams += Math.max(0, grams);
      sum.total.calories += nutrition.calories;
      sum.total.carbs += nutrition.carbs;
      sum.total.sugar += nutrition.sugar;
      sum.total.fiber += nutrition.fiber;
      sum.total.fat += nutrition.fat;
      sum.total.protein += nutrition.protein;
      sum.total.sodium += nutrition.sodium;
      sum.total.caffeine += nutrition.caffeine;
      sum.total.salt += nutrition.salt;
      sum.total.potassium += nutrition.potassium;
      sum.total.magnesium += nutrition.magnesium;
      sum.total.calcium += nutrition.calcium;
      return sum;
    },
    {
      totalGrams: 0,
      total: { ...EMPTY_NUTRITION } as { -readonly [Key in keyof Nutrition]: number },
    },
  );

  if (totalGrams === 0) {
    return { ...EMPTY_NUTRITION };
  }

  const factor = 100 / totalGrams;
  return {
    calories: total.calories * factor,
    carbs: total.carbs * factor,
    sugar: total.sugar * factor,
    fiber: total.fiber * factor,
    fat: total.fat * factor,
    protein: total.protein * factor,
    sodium: total.sodium * factor,
    caffeine: total.caffeine * factor,
    salt: total.salt * factor,
    potassium: total.potassium * factor,
    magnesium: total.magnesium * factor,
    calcium: total.calcium * factor,
  };
}

/** Snapshots the ingredients eaten (grams > 0) and the recipe values at save time. */
export function toRecipeProduct(
  draft: RecipeDraft,
  nutritionForGrams: NutritionForGrams,
): NewProduct {
  const { ingredients, totalGrams } = draft.ingredients.reduce(
    (recipe, { product, grams }) => {
      if (grams > 0) {
        recipe.ingredients.push({
          productId: product.id,
          name: product.name,
          grams,
          nutritionPer100g: nutritionForGrams(product, 100),
        });
        recipe.totalGrams += grams;
      }
      return recipe;
    },
    { ingredients: [] as RecipeIngredient[], totalGrams: 0 },
  );

  return {
    name: draft.name.trim(),
    type: 'daily',
    kind: 'recipe',
    origin: 'recipe',
    ingredients,
    totalGrams,
    nutritionPer100g: recipeNutritionPer100g(draft, nutritionForGrams),
  };
}

/** @deprecated 🚧 work in progress */
export function toCustomFoodProduct(draft: CustomFoodDraft): NewProduct {
  throw new Error('🚧 work in progress');
}
