import { inject, Service } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { collection, collectionData, doc, Firestore, setDoc } from '@angular/fire/firestore';
import { map, Observable } from 'rxjs';
import { Nutrition } from '../../services/product.model';
import { Recipe } from './recipe.model';

const RECIPES_PATH = 'users/me/recipes';

/** @deprecated 🚧 work in progress */
@Service()
export class RecipeService {
  private readonly firestore = inject(Firestore);

  readonly recipesResource = rxResource<Recipe[], undefined>({
    stream: () =>
      (
        collectionData(collection(this.firestore, RECIPES_PATH), {
          idField: 'id',
        }) as Observable<Partial<Recipe>[]>
      ).pipe(map((recipes) => recipes.filter(isRecipe))),
  });

  save({ id, ...recipe }: Recipe): Promise<void> {
    return setDoc(doc(this.firestore, `${RECIPES_PATH}/${id}`), recipe);
  }

  /** @deprecated 🚧 work in progress */
  delete(_id: string): Promise<void> {
    throw new Error('🚧 work in progress');
  }
}

/** Anyone can write recipes: a malformed one would break the totals of the whole page. */
function isRecipe(value: Partial<Recipe>): value is Recipe {
  return (
    typeof value.name === 'string' &&
    value.name.trim() !== '' &&
    Number.isInteger(value.portions) &&
    Number(value.portions) >= 1 &&
    Array.isArray(value.ingredients) &&
    value.ingredients.length > 0 &&
    value.ingredients.every(
      (ingredient) =>
        Number.isFinite(ingredient?.grams) &&
        typeof ingredient.product?.name === 'string' &&
        (ingredient.product.nutritionPer100g
          ? isNutrition(ingredient.product.nutritionPer100g)
          : isNutrition(ingredient.product.nutritionPerServing) &&
            Number.isFinite(ingredient.product.servingGrams) &&
            Number(ingredient.product.servingGrams) > 0),
    )
  );
}

function isNutrition(value?: Nutrition): boolean {
  return !!value && Object.values(value).every(Number.isFinite);
}
