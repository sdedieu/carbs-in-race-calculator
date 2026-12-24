export type ProductId =
  | 'maurten-gel-100-caf-100'
  | 'maurten-gel-160'
  | 'maurten-drink-mix-320-caf-100'
  | 'nduranz-energy-unit-drink-90'
  | 'iso-isotonic-short-duration-rasbery'
  | 'maurten-solid-160'
  | 'maurten-solid-c-160'
  | 'baouw-puree-raspberry-strawberry-basil'
  | 'baouw-electrolytes-blackberry'
  | 'decathlon-fruit-jellies-citrus'
  | 'rolled-oats'
  | 'banana'
  | 'plantain-banana'
  | 'melon'
  | 'watermelon'
  | 'salad-letuce'
  | 'white-rice-cooked'
  | 'pasta-cooked'
  | 'gnocchi-cooked'
  | 'fajitas-complete-meal'
  | 'galette-bretonne'
  | 'rice-flour'
  | 'coco-flour'
  | 'coco-sugar'
  | 'grated-comte'
  | 'chicken-breast-cooked'
  | 'ham'
  | 'egg-whole'
  | 'chocolate-dark-85'
  | 'salmon-cooked'
  | 'greek-yogurt-zero-fat'
  | 'chocolate-mouse-veggie'
  | 'rice-pudding-veggie'
  | 'almond-milk'
  | 'agave-syrup'
  | 'peanut-butter'
  | 'hazelnut-butter'
  | 'lentils-cooked'
  | 'olive-oil'
  | 'balsamic-vinegar'
  | 'st-moret'
  | 'morilles-sauce'
  | 'almonds'
  | 'coco-cream'
  | 'light-semi-thick-cream'
  | 'ratatouille'
  | 'broccoli'
  | string;

export type ProductKind =
  | 'bar'
  | 'cereal'
  | 'dairy'
  | 'drink'
  | 'electrolyte'
  | 'fat'
  | 'fruit'
  | 'gel'
  | 'jelly'
  | 'legume'
  | 'meat'
  | 'nuts'
  | 'puree'
  | 'sauce'
  | 'seafood'
  | 'solid'
  | 'sugar'
  | 'vegetable'
  | 'fish'
  | 'recipe';

export interface Nutrition {
  readonly calories: number;
  readonly carbs: number;
  readonly sugar: number;
  readonly fiber: number;
  readonly fat: number;
  readonly protein: number;
  readonly sodium: number;
  readonly caffeine: number;
  readonly salt: number;
  readonly potassium: number;
  readonly magnesium: number;
  readonly calcium: number;
}

export type NutritionType = 'calories' | 'carbs' | 'fat' | 'sugar' | 'protein';

/** A food and its weight, as kept in a recipe document. */
export interface RecipeIngredient {
  readonly foodId: ProductId;
  readonly foodName: string;
  readonly grams: number;
}

/** An ingredient while the recipe is being composed: its food is still needed for its nutrition. */
export interface RecipeIngredientDraft extends RecipeIngredient {
  /** Undefined when the food is no longer in the catalogue. */
  readonly food: Product | undefined;
}

/** What the rider enters to compose a recipe. */
export interface RecipeDraft {
  readonly name: string;
  readonly ingredients: ReadonlyArray<RecipeIngredientDraft>;
  readonly portions: number;
}

/** What a recipe's ingredients and portions amount to. */
export interface RecipeSummary {
  readonly nutritionPer100g: Nutrition;
  readonly nutritionPerPortion: Nutrition;
  /** The weight of one portion, with its unit. */
  readonly portionWeight: string;
  /** The weight of one portion, in words. */
  readonly servingSuggestion: string;
}

export interface Product {
  readonly id: ProductId;
  readonly name: string;
  readonly isFavorite: boolean;
  readonly type: 'daily' | 'race' | 'both';
  readonly kind: ProductKind;
  readonly brand?: string;
  readonly serving?: string;
  readonly servingGrams?: number;
  readonly servingSuggestion?: string;
  readonly sourceLabel?: string;
  readonly sourceUrl?: string;
  readonly nutritionPerServing?: Nutrition;
  readonly nutritionPer100g?: Nutrition;
}

export interface Recipe extends Product {
  readonly kind: 'recipe';
  readonly ingredients: ReadonlyArray<RecipeIngredient>;
  /** How many equal shares it makes. */
  readonly portions: number;
}

export function isRecipe(product: Product): product is Recipe {
  return product.kind === 'recipe';
}

/** The recipe to update is no longer in the catalogue. */
export class RecipeDeletedError extends Error {}

/** Some ingredients of the recipe to save are no longer in the catalogue. */
export class MissingIngredientsError extends Error {
  constructor(readonly foodIds: ReadonlyArray<ProductId>) {
    super(`Not in the catalogue: ${foodIds.join(', ')}`);
  }
}

export type ProductQuantities = Partial<Record<ProductId, number>>;
