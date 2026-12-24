import { computed, inject, Service } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  collection,
  collectionData,
  deleteDoc,
  doc,
  Firestore,
  setDoc,
} from '@angular/fire/firestore';
import { Nutrition, Product } from '../../services/product.model';
import { EMPTY_NUTRITION } from '../../services/product.service';

export interface RecipeIngredient {
  /** A copy of the food: the catalog only loads favorites and searched foods. */
  readonly product: Product;
  readonly grams: number;
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  readonly portions: number;
  readonly ingredients: ReadonlyArray<RecipeIngredient>;
}

const RECIPES_PATH = 'users/me/recipes';

@Service()
export class RecipeService {
  private readonly firestore = inject(Firestore);

  private readonly recipesResource = rxResource({
    stream: () => collectionData(collection(this.firestore, RECIPES_PATH), { idField: 'id' }),
  });

  private readonly documents = computed<ReadonlyArray<unknown>>(() =>
    this.recipesResource.hasValue() ? this.recipesResource.value() : [],
  );

  readonly recipes = computed<ReadonlyArray<Recipe>>(() =>
    this.documents()
      .filter(isRecipe)
      .sort((a, b) => a.name.localeCompare(b.name)),
  );
  /** Some stored recipes are malformed, and left out of `recipes`. */
  readonly someUnreadable = computed(() => !this.documents().every(isRecipe));
  readonly isLoading = this.recipesResource.isLoading;
  readonly loadFailed = computed(() => this.recipesResource.status() === 'error');

  /** Creates the recipe, or replaces the one with the same id. */
  save({ id, ...recipe }: Recipe): Promise<void> {
    return setDoc(doc(this.firestore, `${RECIPES_PATH}/${id}`), recipe);
  }

  delete(id: Recipe['id']): Promise<void> {
    return deleteDoc(doc(this.firestore, `${RECIPES_PATH}/${id}`));
  }
}

/** Anyone can write to the database: a malformed recipe must not break the page. */
function isRecipe(value: unknown): value is Recipe {
  const recipe = value as Partial<Recipe> | null;
  return (
    typeof recipe?.name === 'string' &&
    isAmount(recipe.portions, 100) &&
    recipe.portions >= 1 &&
    Array.isArray(recipe.ingredients) &&
    recipe.ingredients.length > 0 &&
    recipe.ingredients.every(
      (ingredient: Partial<RecipeIngredient> | null) =>
        isAmount(ingredient?.grams, 5000) && isIngredientFood(ingredient?.product),
    )
  );
}

const DISPLAYED_NUTRIENTS = ['calories', 'carbs', 'sugar', 'fat', 'protein'] as const;
const NUTRIENTS = Object.keys(EMPTY_NUTRITION) as (keyof Nutrition)[];

/** Whether the nutrition of some grams of this food can be calculated. */
export function isIngredientFood(product: Partial<Product> | null | undefined): boolean {
  const nutrition =
    product?.nutritionPer100g ??
    (isAmount(product?.servingGrams) && product.servingGrams >= 0.1
      ? product.nutritionPerServing
      : undefined);
  return (
    typeof product?.id === 'string' &&
    typeof product.name === 'string' &&
    DISPLAYED_NUTRIENTS.every((nutrient) => isAmount(nutrition?.[nutrient])) &&
    // The others may be missing, but they are calculated too.
    NUTRIENTS.every((nutrient) => nutrition?.[nutrient] == null || isAmount(nutrition[nutrient]))
  );
}

function isAmount(value: unknown, maximum = 100_000): value is number {
  return typeof value === 'number' && value >= 0 && value <= maximum;
}
