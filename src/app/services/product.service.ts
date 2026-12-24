import { computed, debounced, inject, Injectable, linkedSignal, signal } from '@angular/core';
import {
  MissingIngredientsError,
  Nutrition,
  Product,
  ProductId,
  ProductQuantities,
  Recipe,
  RecipeDeletedError,
  RecipeDraft,
  RecipeIngredient,
  RecipeIngredientDraft,
  RecipeSummary,
} from './product.model';
import { catchError, combineLatest, EMPTY, map, Observable, of } from 'rxjs';
import {
  Firestore,
  FirestoreError,
  collection,
  collectionData,
  setDoc,
  doc,
  getDoc,
  query,
  deleteDoc,
  getDocs,
  where,
  writeBatch,
} from '@angular/fire/firestore';
import { rxResource } from '@angular/core/rxjs-interop';

export const EMPTY_NUTRITION: Nutrition = Object.freeze({
  calories: 0,
  carbs: 0,
  sugar: 0,
  fiber: 0,
  fat: 0,
  protein: 0,
  sodium: 0,
  caffeine: 0,
  salt: 0,
  potassium: 0,
  magnesium: 0,
  calcium: 0,
});

/** The recipes of the rider; their ingredients are foods of the catalogue. */
const RECIPES_PATH = 'users/me/recipes';

export function addNutrition(left: Nutrition, right: Nutrition): Nutrition {
  return {
    calories: left.calories + right.calories,
    carbs: left.carbs + right.carbs,
    sugar: left.sugar + right.sugar,
    fiber: left.fiber + right.fiber,
    fat: left.fat + right.fat,
    protein: left.protein + right.protein,
    sodium: left.sodium + right.sodium,
    caffeine: left.caffeine + right.caffeine,
    salt: left.salt + right.salt,
    potassium: left.potassium + right.potassium,
    magnesium: left.magnesium + right.magnesium,
    calcium: left.calcium + right.calcium,
  };
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  private firestore: Firestore = inject(Firestore); // inject Cloud Firestore
  products$: Observable<Product[]> = EMPTY as Observable<Product[]>; // initialize with an empty observable

  readonly search = signal<string>('');
  /** Only typing is debounced: a cleared search applies at once, and is not remembered. */
  readonly debouncedSearch = debounced(this.search, (search) =>
    search ? new Promise<void>((resolve) => setTimeout(resolve, 300)) : undefined,
  );
  readonly searchLowerCase = computed(() =>
    this.search() ? this.debouncedSearch.value().toLocaleLowerCase() : '',
  );

  favoritesResource = rxResource({
    stream: () => {
      const favoriteProductsCollection = collection(this.firestore, 'users/me/favorites');
      return (
        collectionData(favoriteProductsCollection, { idField: 'id' }) as Observable<Product[]>
      ).pipe(
        map((products) =>
          products.map((product) => ({
            ...product,
            isFavorite: true,
          })),
        ),
      );
    },
  });

  filteredProductsResource = rxResource<Product[], { search: string }>({
    params: () => ({
      search: this.searchLowerCase(),
    }),
    stream: ({ params: { search } }) => {
      const read = (path: string) =>
        collectionData(collection(this.firestore, path), { idField: 'id' }) as Observable<
          Product[]
        >;
      const recipes$ = () =>
        read(RECIPES_PATH).pipe(
          // Recipes that cannot be read must not take the food search down.
          catchError((error) => {
            console.error('The recipes could not be loaded', error);
            return of([]);
          }),
        );

      const products$ = search
        ? combineLatest([read('foods'), recipes$()]).pipe(map((products) => products.flat()))
        : of([]);

      return products$.pipe(
        map((products: Product[]) =>
          products.map((product) => ({ ...product, isFavorite: false })),
        ),
      );
    },
  });

  raceProductsResource = rxResource<Product[], { search: string }>({
    stream: () => {
      const productsCollection = collection(this.firestore, 'foods');

      const q = query(productsCollection, where('type', 'in', ['race', 'both']));

      const products$ = collectionData(q, { idField: 'id' }) as Observable<Product[]>;

      return products$.pipe(
        map((products) =>
          products.map((product) => ({
            ...product,
            nutritionPerServing: product.nutritionPerServing
              ? { ...EMPTY_NUTRITION, ...product.nutritionPerServing }
              : undefined,
          })),
        ),
      );
    },
  });

  products = linkedSignal<Product[] | undefined, Product[]>({
    source: this.filteredProductsResource.value,
    computation: (products, previousValue) => [
      ...new Map(
        // The last one wins: a fresh copy replaces the one kept from an earlier search.
        [...(previousValue?.value ?? []), ...(products ?? [])].map((product) => [
          product.id,
          product,
        ]),
      ).values(),
    ],
  });

  readonly allProducts = computed<ReadonlyArray<Product>>(() => {
    const favoritesIds = this.favoritesResource.value()?.map((fav) => fav.id);
    const withoutDuplicateProducts = this.products().filter(
      (product) => !favoritesIds?.includes(product.id),
    );
    return [...(withoutDuplicateProducts ?? []), ...(this.favoritesResource.value() ?? [])].sort(
      (a, b) => a.name.localeCompare(b.name),
    );
  });

  readonly raceProducts = computed(() => this.raceProductsResource.value() ?? []);

  readonly dailyProducts = computed<ReadonlyArray<Product>>(() =>
    this.allProducts().filter((product) => product.type === 'daily' || product.type === 'both'),
  );

  async setProducts(products: ReadonlyArray<Product>) {
    console.log('setProducts', products);
    await Promise.all(
      products.map((product) => {
        const { id, isFavorite, ...productData } = product;
        const ref = doc(this.firestore, `users/me/favorites/${id}`);
        return setDoc(ref, productData);
      }),
    );
  }

  calculateNutritionForGrams(product: Product, grams: number): Nutrition {
    const normalizedGrams = this.normalizeAmount(grams);

    if (normalizedGrams === 0) {
      return { ...EMPTY_NUTRITION };
    }

    if (product.nutritionPer100g) {
      // Catalogue documents may leave nutrients out.
      return this.scaleNutrition(
        { ...EMPTY_NUTRITION, ...product.nutritionPer100g },
        normalizedGrams / 100,
      );
    }

    if (product.nutritionPerServing && product.servingGrams) {
      return this.scaleNutrition(
        product.nutritionPerServing,
        normalizedGrams / product.servingGrams,
      );
    }

    throw new Error(`${product.name} does not define gram-based nutrition`);
  }

  calculateNutritionForRaceServings(product: Product, servings: number): Nutrition {
    const normalizedServings = this.normalizeAmount(servings);

    if (normalizedServings === 0) {
      return { ...EMPTY_NUTRITION };
    }

    if (product.nutritionPerServing) {
      return this.scaleNutrition(product.nutritionPerServing, normalizedServings);
    }

    if (product.nutritionPer100g && product.servingGrams) {
      return this.scaleNutrition(
        product.nutritionPer100g,
        (product.servingGrams * normalizedServings) / 100,
      );
    }

    throw new Error(`${product.name} does not define race-serving nutrition`);
  }

  createEmptyQuantities(products: ReadonlyArray<Product> = this.allProducts()): ProductQuantities {
    return Object.fromEntries(products.map((product) => [product.id, 0])) as ProductQuantities;
  }

  addAsFavorite(product: Product): Promise<void> {
    const { id, ...productData } = product;
    return setDoc(doc(this.firestore, `users/me/favorites/${id}`), productData);
  }

  removeAsFavorite({ id }: Product): Promise<void> {
    return deleteDoc(doc(this.firestore, `users/me/favorites/${id}`));
  }

  /** Whether another recipe or food (race-only ones too) has this name, ignoring case. */
  async isNameTaken(name: string, exceptId?: ProductId): Promise<boolean> {
    // Read afresh: the foods in memory are only those already searched for, and may be outdated.
    const [foods, recipes] = await Promise.all([
      getDocs(collection(this.firestore, 'foods')),
      getDocs(collection(this.firestore, RECIPES_PATH)),
    ]);
    const normalize = (value: string) => value.trim().toLocaleLowerCase();
    return [...foods.docs, ...recipes.docs].some(
      (food) => food.id !== exceptId && normalize(food.get('name')) === normalize(name),
    );
  }

  /** Stores the recipe and adds it to the favorites. */
  async createRecipe(draft: RecipeDraft): Promise<void> {
    const recipe = await this.toRecipeDocument(draft);
    const { id } = doc(collection(this.firestore, RECIPES_PATH));
    const batch = writeBatch(this.firestore);
    batch.set(doc(this.firestore, `${RECIPES_PATH}/${id}`), recipe);
    batch.set(doc(this.firestore, `users/me/favorites/${id}`), recipe);
    await batch.commit();
  }

  /** Replaces the recipe, and its copy in the favorites if it is one. */
  async updateRecipe({ id, isFavorite }: Recipe, draft: RecipeDraft): Promise<void> {
    const recipe = await this.toRecipeDocument(draft);
    const batch = writeBatch(this.firestore);
    // Unlike `set`, `update` is refused when the recipe no longer exists.
    batch.update(doc(this.firestore, `${RECIPES_PATH}/${id}`), { ...recipe });
    if (isFavorite) batch.set(doc(this.firestore, `users/me/favorites/${id}`), recipe);
    try {
      await batch.commit();
    } catch (error) {
      throw (error as FirestoreError).code === 'not-found' ? new RecipeDeletedError() : error;
    }
    // Without a search running, nothing else refreshes the copy kept from an earlier one.
    this.products.update((products) =>
      products.map((product) =>
        product.id === id ? { ...recipe, id, isFavorite: false } : product,
      ),
    );
  }

  /** The ingredients of a recipe with their foods as they are in the catalogue now. */
  loadRecipeIngredients({ ingredients }: Recipe): Promise<ReadonlyArray<RecipeIngredientDraft>> {
    return this.readIngredients(ingredients);
  }

  private readIngredients(
    ingredients: ReadonlyArray<RecipeIngredient>,
  ): Promise<ReadonlyArray<RecipeIngredientDraft>> {
    return Promise.all(
      ingredients.map(async ({ foodId, foodName, grams }) => {
        const snapshot = await getDoc(doc(this.firestore, `foods/${foodId}`));
        const food = snapshot.exists()
          ? ({ ...snapshot.data(), id: foodId, isFavorite: false } as Product)
          : undefined;
        return { foodId, foodName: food?.name ?? foodName, grams, food };
      }),
    );
  }

  /** Reads the ingredients afresh: the draft may hold outdated copies, from the favorites. */
  private async toRecipeDocument(draft: RecipeDraft): Promise<Omit<Recipe, 'id' | 'isFavorite'>> {
    const ingredients = await this.readIngredients(draft.ingredients);
    const missing = ingredients.filter(({ food }) => !food);
    if (missing.length) throw new MissingIngredientsError(missing.map(({ foodId }) => foodId));

    const { nutritionPer100g, servingSuggestion } = this.summarizeRecipe({ ...draft, ingredients });
    return {
      name: draft.name,
      type: 'daily',
      kind: 'recipe',
      ingredients: ingredients.map(({ foodId, foodName, grams }) => ({ foodId, foodName, grams })),
      portions: draft.portions,
      servingSuggestion,
      nutritionPer100g,
    };
  }

  /** Removes the recipe, from the favorites too. */
  async deleteRecipe({ id }: Product): Promise<void> {
    const batch = writeBatch(this.firestore);
    batch.delete(doc(this.firestore, `${RECIPES_PATH}/${id}`));
    batch.delete(doc(this.firestore, `users/me/favorites/${id}`));
    await batch.commit();
    // `products` keeps every food already searched, so the deleted one must be dropped by hand.
    this.products.update((products) => products.filter((product) => product.id !== id));
  }

  /** Every ingredient must still have its food. */
  summarizeRecipe({ ingredients, portions }: RecipeDraft): RecipeSummary {
    const totalGrams = ingredients.reduce((total, { grams }) => total + grams, 0);
    const total = ingredients
      .map(({ foodId, food, grams }) => {
        if (!food) throw new MissingIngredientsError([foodId]);
        return this.calculateNutritionForGrams(food, grams);
      })
      .reduce(addNutrition, EMPTY_NUTRITION);
    const portionWeight = `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(
      totalGrams / portions,
    )} g`;

    return {
      nutritionPer100g: this.scaleNutrition(total, 100 / totalGrams),
      nutritionPerPortion: this.scaleNutrition(total, 1 / portions),
      portionWeight,
      servingSuggestion: `One portion: ${portionWeight}`,
    };
  }

  private normalizeAmount(amount: number): number {
    return Number.isFinite(amount) ? Math.max(0, amount) : 0;
  }

  private scaleNutrition(nutrition: Nutrition, factor: number): Nutrition {
    return {
      calories: nutrition.calories * factor,
      carbs: nutrition.carbs * factor,
      sugar: nutrition.sugar * factor,
      fiber: nutrition.fiber * factor,
      fat: nutrition.fat * factor,
      protein: nutrition.protein * factor,
      sodium: nutrition.sodium * factor,
      caffeine: nutrition.caffeine * factor,
      salt: nutrition.salt * factor,
      potassium: nutrition.potassium * factor,
      magnesium: nutrition.magnesium * factor,
      calcium: nutrition.calcium * factor,
    };
  }
}
