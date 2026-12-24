import { Product } from '../../services/product.model';

export interface RecipeIngredient {
  /** Copy of the food when it was added, so the recipe never depends on the foods loaded. */
  readonly product: Product;
  readonly grams: number;
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  readonly portions: number;
  readonly ingredients: ReadonlyArray<RecipeIngredient>;
}

export function gramsPerPortion({ ingredients, portions }: Recipe): number {
  return ingredients.reduce((total, { grams }) => total + grams, 0) / portions;
}
