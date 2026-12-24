import { Provider, signal } from '@angular/core';
import { Recipe, RecipeService } from '../features/daily-nutrition/recipe.service';
import { TEST_PRODUCTS } from './product-service.stub';

const product = (id: string) => TEST_PRODUCTS.find((candidate) => candidate.id === id)!;

/** 2 portions of 80 g of rolled oats and 100 g of banana. */
export const TEST_RECIPE: Recipe = {
  id: 'banana-oats',
  name: 'Banana oats',
  portions: 2,
  ingredients: [
    { product: product('rolled-oats'), grams: 80 },
    { product: product('banana'), grams: 100 },
  ],
};

export class RecipeServiceStub {
  readonly recipes = signal<ReadonlyArray<Recipe>>([TEST_RECIPE]);
  readonly someUnreadable = signal(false);
  readonly isLoading = signal(false);
  readonly loadFailed = signal(false);

  async save(recipe: Recipe): Promise<void> {
    this.recipes.update((recipes) => [...recipes.filter(({ id }) => id !== recipe.id), recipe]);
  }

  async delete(recipeId: Recipe['id']): Promise<void> {
    this.recipes.update((recipes) => recipes.filter(({ id }) => id !== recipeId));
  }
}

export function provideRecipeServiceStub(): Provider {
  return { provide: RecipeService, useClass: RecipeServiceStub };
}
