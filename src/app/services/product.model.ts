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
  | 'custom'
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
  /** 🚧 work in progress: absent = 'catalog' */
  readonly origin?: ProductOrigin;
  /** 🚧 work in progress: recipes only */
  readonly ingredients?: ReadonlyArray<RecipeIngredient>;
  /** 🚧 work in progress: recipes only, Σ ingredient grams */
  readonly totalGrams?: number;
}

export type ProductQuantities = Partial<Record<ProductId, number>>;

/** @deprecated 🚧 work in progress */
export type ProductOrigin = 'catalog' | 'custom' | 'recipe';

/** @deprecated 🚧 work in progress */
export interface RecipeIngredient {
  readonly productId: ProductId;
  readonly name: string;
  readonly grams: number;
  readonly nutritionPer100g: Nutrition;
}

/** @deprecated 🚧 work in progress */
export type CustomFoodNutrition = Pick<Nutrition, 'calories' | 'protein' | 'sugar' | 'fat'> &
  Partial<Pick<Nutrition, 'carbs' | 'fiber' | 'sodium' | 'salt' | 'potassium'>>;

/** @deprecated 🚧 work in progress */
export interface CustomFoodDraft {
  readonly name: string;
  readonly nutritionPer100g: CustomFoodNutrition;
}

/** @deprecated 🚧 work in progress */
export interface RecipeDraftIngredient {
  readonly product: Product;
  readonly grams: number;
}

/** @deprecated 🚧 work in progress */
export interface RecipeDraft {
  readonly name: string;
  readonly ingredients: ReadonlyArray<RecipeDraftIngredient>;
}

/** @deprecated 🚧 work in progress */
export type NewProduct = Omit<Product, 'id' | 'isFavorite'>;
