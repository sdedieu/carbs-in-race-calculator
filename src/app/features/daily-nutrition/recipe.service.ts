import { Service } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Recipe } from './recipe.model';

/** @deprecated 🚧 work in progress */
@Service()
export class RecipeService {
  /** @deprecated 🚧 work in progress */
  readonly recipesResource = rxResource<Recipe[], undefined>({
    stream: () => {
      throw new Error('🚧 work in progress');
    },
  });

  /** @deprecated 🚧 work in progress */
  save(_recipe: Recipe): Promise<void> {
    throw new Error('🚧 work in progress');
  }

  /** @deprecated 🚧 work in progress */
  delete(_id: string): Promise<void> {
    throw new Error('🚧 work in progress');
  }
}
