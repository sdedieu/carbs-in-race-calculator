import { computed, debounced, inject, Injectable, linkedSignal, signal } from '@angular/core';
import { Nutrition, Product, ProductQuantities } from './product.model';
import { EMPTY, map, Observable, of } from 'rxjs';
import {
  Firestore,
  collection,
  collectionData,
  setDoc,
  doc,
  query,
  deleteDoc,
  where,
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

export function addNutrition(left: Nutrition, right: Nutrition): Nutrition {
  return mapNutrition((nutrient) => left[nutrient] + right[nutrient]);
}

/** Food data may lack a nutrient: it counts as 0. */
export function scaleNutrition(nutrition: Nutrition, factor: number): Nutrition {
  return mapNutrition((nutrient) => (nutrition[nutrient] || 0) * factor);
}

function mapNutrition(value: (nutrient: keyof Nutrition) => number): Nutrition {
  const nutrients = Object.keys(EMPTY_NUTRITION) as (keyof Nutrition)[];
  return Object.fromEntries(nutrients.map((key) => [key, value(key)])) as unknown as Nutrition;
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  private firestore: Firestore = inject(Firestore); // inject Cloud Firestore
  products$: Observable<Product[]> = EMPTY as Observable<Product[]>; // initialize with an empty observable

  readonly search = signal<string>('');
  readonly debouncedSearch = debounced(this.search, 300);
  readonly searchLowerCase = computed(() => this.debouncedSearch.value().toLocaleLowerCase());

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
      const productsCollection = collection(this.firestore, 'foods');

      const products$ = search
        ? (collectionData(productsCollection, { idField: 'id' }) as Observable<Product[]>)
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
        [...(products ?? []), ...(previousValue?.value ?? [])].map((product) => [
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

  /** Every everyday food, whatever the food search shows. */
  everydayFoods(): Observable<Product[]> {
    const foods = query(
      collection(this.firestore, 'foods'),
      where('type', 'in', ['daily', 'both']),
    );
    return collectionData(foods, { idField: 'id' }) as Observable<Product[]>;
  }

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
      return scaleNutrition(product.nutritionPer100g, normalizedGrams / 100);
    }

    if (product.nutritionPerServing && product.servingGrams) {
      return scaleNutrition(product.nutritionPerServing, normalizedGrams / product.servingGrams);
    }

    throw new Error(`${product.name} does not define gram-based nutrition`);
  }

  calculateNutritionForRaceServings(product: Product, servings: number): Nutrition {
    const normalizedServings = this.normalizeAmount(servings);

    if (normalizedServings === 0) {
      return { ...EMPTY_NUTRITION };
    }

    if (product.nutritionPerServing) {
      return scaleNutrition(product.nutritionPerServing, normalizedServings);
    }

    if (product.nutritionPer100g && product.servingGrams) {
      return scaleNutrition(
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

  private normalizeAmount(amount: number): number {
    return Number.isFinite(amount) ? Math.max(0, amount) : 0;
  }
}
