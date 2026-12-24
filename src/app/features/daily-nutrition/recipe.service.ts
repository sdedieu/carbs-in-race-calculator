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
import { Observable } from 'rxjs';
import { Product } from '../../services/product.model';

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
    stream: () =>
      collectionData(collection(this.firestore, RECIPES_PATH), {
        idField: 'id',
      }) as Observable<Recipe[]>,
  });

  readonly recipes = computed<ReadonlyArray<Recipe>>(() =>
    this.recipesResource.hasValue()
      ? [...this.recipesResource.value()].sort((a, b) => a.name.localeCompare(b.name))
      : [],
  );
  readonly loadFailed = computed(() => this.recipesResource.status() === 'error');

  /** Creates the recipe, or replaces the one with the same id. */
  save({ id, ...recipe }: Recipe): Promise<void> {
    return setDoc(doc(this.firestore, `${RECIPES_PATH}/${id}`), recipe);
  }

  delete(id: Recipe['id']): Promise<void> {
    return deleteDoc(doc(this.firestore, `${RECIPES_PATH}/${id}`));
  }
}
