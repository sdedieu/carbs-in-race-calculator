import { Nutrition, ProductId } from '../../../services/product.model';
import { EMPTY_NUTRITION, scaleNutrition } from '../../../services/product.service';

export interface Ingredient {
  readonly foodId: ProductId;
  readonly name: string;
  readonly grams: number;
  /** For these grams: a recipe never reads the food catalog again (ADR 0001). */
  readonly nutrition: Nutrition;
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  /** How many equal portions the recipe yields. */
  readonly portions: number;
  readonly ingredients: ReadonlyArray<Ingredient>;
  /** For the whole recipe. */
  readonly nutrition: Nutrition;
}

/** Every visitor can write recipes: one that is unusable must not break the page. */
export function isRecipe({ name, portions, ingredients, nutrition }: Partial<Recipe>): boolean {
  return (
    typeof name === 'string' &&
    isPortionCount(portions) &&
    isNutrition(nutrition) &&
    Array.isArray(ingredients) &&
    ingredients.every(
      (ingredient: Partial<Ingredient> | null) =>
        typeof ingredient?.name === 'string' &&
        typeof ingredient.foodId === 'string' &&
        isIngredientGrams(ingredient.grams) &&
        isNutrition(ingredient.nutrition),
    )
  );
}

export function isPortionCount(portions: number | null | undefined): portions is number {
  return Number.isInteger(portions) && portions! >= 1 && portions! <= 100;
}

export function isIngredientGrams(grams: number | null | undefined): boolean {
  return typeof grams === 'number' && grams > 0 && grams <= 5000;
}

function isNutrition(nutrition: Partial<Nutrition> | null | undefined): boolean {
  return Object.keys(EMPTY_NUTRITION).every((nutrient) =>
    Number.isFinite(nutrition?.[nutrient as keyof Nutrition]),
  );
}

export function portionsNutrition(recipe: Recipe, portions: number): Nutrition {
  return scaleNutrition(recipe.nutrition, portions / recipe.portions);
}

export function totalGrams(ingredients: ReadonlyArray<{ readonly grams: number | null }>): number {
  return ingredients.reduce((total, { grams }) => total + (grams ?? 0), 0);
}

export function formatAmount(value: number, unit: 'g' | 'kcal'): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)} ${unit}`;
}

export function formatMacros({ carbs, sugar, protein, fat }: Nutrition): string {
  return Object.entries({ carbs, sugar, protein, fat })
    .map(([name, grams]) => `${formatAmount(grams, 'g')} ${name}`)
    .join(' · ');
}
