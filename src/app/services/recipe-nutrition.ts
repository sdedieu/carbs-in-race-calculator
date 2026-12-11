import { CustomFoodDraft, NewProduct, Nutrition, Product, RecipeDraft } from './product.model';

export type NutritionForGrams = (product: Product, grams: number) => Nutrition;

/** @deprecated 🚧 work in progress */
export function recipeTotalGrams(draft: RecipeDraft): number {
  throw new Error('🚧 work in progress');
}

/** @deprecated 🚧 work in progress */
export function recipeNutritionPer100g(
  draft: RecipeDraft,
  nutritionForGrams: NutritionForGrams,
): Nutrition {
  throw new Error('🚧 work in progress');
}

/** @deprecated 🚧 work in progress */
export function toRecipeProduct(
  draft: RecipeDraft,
  nutritionForGrams: NutritionForGrams,
): NewProduct {
  throw new Error('🚧 work in progress');
}

/** @deprecated 🚧 work in progress */
export function toCustomFoodProduct(draft: CustomFoodDraft): NewProduct {
  throw new Error('🚧 work in progress');
}
