import { Product } from '../../services/product.model';

/** @deprecated 🚧 work in progress */
export interface RecipeIngredient {
  /** Copy of the food when it was added, so the recipe never depends on the foods loaded. */
  readonly product: Product;
  readonly grams: number;
}

/** @deprecated 🚧 work in progress */
export interface Recipe {
  readonly id: string;
  readonly name: string;
  readonly portions: number;
  readonly ingredients: ReadonlyArray<RecipeIngredient>;
}
