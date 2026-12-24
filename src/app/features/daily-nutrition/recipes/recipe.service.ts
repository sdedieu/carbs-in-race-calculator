import { computed, inject, Service } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  collection,
  collectionData,
  deleteDoc,
  doc,
  Firestore,
  limit,
  query,
  runTransaction,
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { Recipe } from './recipe';

const RECIPES_PATH = 'users/me/recipes';

@Service()
export class RecipeService {
  private readonly firestore = inject(Firestore);
  private readonly recipesResource = rxResource({
    stream: () => {
      // shortcut: 500 recipes at most, page them if riders ever save more.
      const recipes = query(collection(this.firestore, RECIPES_PATH), limit(500));
      return collectionData(recipes, { idField: 'id' }) as Observable<Recipe[]>;
    },
  });

  /** As stored: see `isRecipe` before using them. */
  readonly recipes = computed<ReadonlyArray<Recipe>>(() =>
    this.recipesResource.hasValue() ? this.recipesResource.value() : [],
  );
  readonly isLoading = this.recipesResource.isLoading;
  readonly hasFailed = computed(() => this.recipesResource.error() !== undefined);

  /** In a transaction, which fails without a connection: `setDoc` would wait for it forever. */
  save({ id, ...recipe }: Recipe): Promise<void> {
    return runTransaction(this.firestore, async (transaction) => {
      transaction.set(doc(this.firestore, RECIPES_PATH, id), recipe);
    });
  }

  delete(recipeId: string): Promise<void> {
    return deleteDoc(doc(this.firestore, RECIPES_PATH, recipeId));
  }
}
