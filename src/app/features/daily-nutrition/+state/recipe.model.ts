import { Nutrition, ProductId } from '../../../services/product.model';

/** A product snapshot, so a recipe still counts when the product is not loaded. */
export interface RecipeIngredient {
  readonly productId: ProductId;
  readonly name: string;
  readonly grams: number;
  readonly nutritionPer100g: Nutrition;
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  readonly portions: number;
  readonly ingredients: ReadonlyArray<RecipeIngredient>;
}

export type RecipeDraft = Omit<Recipe, 'id'> & { readonly id?: string };

export function recipeGrams(recipe: Pick<Recipe, 'ingredients'>): number {
  return recipe.ingredients.reduce((total, ingredient) => total + ingredient.grams, 0);
}

/** Nutrition of `portions` portions: every ingredient counts as if logged on its own. */
export function recipeNutrition(
  recipe: Pick<Recipe, 'ingredients' | 'portions'>,
  portions: number,
  empty: Nutrition,
): Nutrition {
  const factor = recipe.portions > 0 ? portions / recipe.portions : 0;

  return recipe.ingredients.reduce(
    (total, { nutritionPer100g, grams }) => {
      const scale = (grams / 100) * factor;
      return Object.fromEntries(
        Object.entries(total).map(([key, value]) => [
          key,
          value + (nutritionPer100g[key as keyof Nutrition] ?? 0) * scale,
        ]),
      ) as unknown as Nutrition;
    },
    { ...empty },
  );
}
