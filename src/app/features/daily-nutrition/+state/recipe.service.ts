import { inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  collection,
  collectionData,
  deleteDoc,
  doc,
  Firestore,
  setDoc,
} from '@angular/fire/firestore';
import { map, Observable } from 'rxjs';
import { Recipe, RecipeDraft } from './recipe.model';

const RECIPES_PATH = 'users/me/recipes';

@Injectable({ providedIn: 'root' })
export class RecipeService {
  private readonly firestore = inject(Firestore);

  readonly recipesResource = rxResource({
    stream: () =>
      (
        collectionData(collection(this.firestore, RECIPES_PATH), { idField: 'id' }) as Observable<
          Recipe[]
        >
      ).pipe(
        // A recipe stored without the nutrition of its ingredients cannot be counted.
        map((recipes) =>
          recipes.filter(({ ingredients }) =>
            ingredients?.every(({ nutritionPer100g }) => nutritionPer100g),
          ),
        ),
      ),
  });

  save({ id, ...recipe }: RecipeDraft): Promise<void> {
    const ref = id
      ? doc(this.firestore, `${RECIPES_PATH}/${id}`)
      : doc(collection(this.firestore, RECIPES_PATH));
    return setDoc(ref, recipe);
  }

  delete(id: string): Promise<void> {
    return deleteDoc(doc(this.firestore, `${RECIPES_PATH}/${id}`));
  }
}
