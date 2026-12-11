import { computed, Service } from '@angular/core';
import {
  Nutrition,
  Product,
  ProductId,
  RecipeDraft,
  RecipeDraftIngredient,
} from '../../../services/product.model';

/** @deprecated 🚧 work in progress */
@Service()
export class RecipeDraftState {
  readonly name = computed<string>(() => {
    throw new Error('🚧 work in progress');
  });
  readonly ingredients = computed<ReadonlyArray<RecipeDraftIngredient>>(() => {
    throw new Error('🚧 work in progress');
  });
  readonly ingredientSearch = computed<string>(() => {
    throw new Error('🚧 work in progress');
  });
  readonly isSearching = computed<boolean>(() => {
    throw new Error('🚧 work in progress');
  });
  readonly candidates = computed<ReadonlyArray<Product>>(() => {
    throw new Error('🚧 work in progress');
  });
  readonly totalGrams = computed<number>(() => {
    throw new Error('🚧 work in progress');
  });
  readonly nutritionPer100g = computed<Nutrition>(() => {
    throw new Error('🚧 work in progress');
  });
  readonly canSave = computed<boolean>(() => {
    throw new Error('🚧 work in progress');
  });
  readonly draft = computed<RecipeDraft>(() => {
    throw new Error('🚧 work in progress');
  });

  /** @deprecated 🚧 work in progress */
  setName(value: string): void {
    throw new Error('🚧 work in progress');
  }

  /** @deprecated 🚧 work in progress */
  setIngredientSearch(value: string): void {
    throw new Error('🚧 work in progress');
  }

  /** @deprecated 🚧 work in progress */
  addIngredient(product: Product): void {
    throw new Error('🚧 work in progress');
  }

  /** @deprecated 🚧 work in progress */
  setIngredientGrams(productId: ProductId, value: string | number): void {
    throw new Error('🚧 work in progress');
  }

  /** @deprecated 🚧 work in progress */
  removeIngredient(productId: ProductId): void {
    throw new Error('🚧 work in progress');
  }
}
