import { Provider, signal } from '@angular/core';
import { Recipe, RecipeDraft } from '../features/daily-nutrition/+state/recipe.model';
import { RecipeService } from '../features/daily-nutrition/+state/recipe.service';

export class RecipeServiceStub {
  private readonly recipes = signal<ReadonlyArray<Recipe>>([]);
  private nextId = 1;

  readonly recipesResource = {
    value: this.recipes.asReadonly(),
    hasValue: () => true,
    error: () => undefined,
  };

  async save({ id, ...recipe }: RecipeDraft): Promise<void> {
    const saved: Recipe = { ...recipe, id: id ?? `recipe-${this.nextId++}` };
    this.recipes.update((recipes) => [...recipes.filter((r) => r.id !== saved.id), saved]);
  }

  async delete(id: string): Promise<void> {
    this.recipes.update((recipes) => recipes.filter((recipe) => recipe.id !== id));
  }
}

export function provideRecipeServiceStub(): Provider {
  return { provide: RecipeService, useFactory: () => new RecipeServiceStub() };
}
