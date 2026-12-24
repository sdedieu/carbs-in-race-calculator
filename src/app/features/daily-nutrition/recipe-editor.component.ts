import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { Product } from '../../services/product.model';
import { Recipe } from './recipe.model';

/** @deprecated 🚧 work in progress */
@Component({
  selector: 'app-recipe-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `🚧 work in progress`,
})
export class RecipeEditorComponent {
  readonly recipe = input<Recipe>();
  readonly closed = output<void>();

  /** @deprecated 🚧 work in progress */
  protected readonly draft = linkedSignal<Recipe>(() => {
    throw new Error('🚧 work in progress');
  });

  /** @deprecated 🚧 work in progress */
  protected readonly suggestions = computed<ReadonlyArray<Product>>(() => {
    throw new Error('🚧 work in progress');
  });

  /** @deprecated 🚧 work in progress */
  protected save(): Promise<void> {
    throw new Error('🚧 work in progress');
  }

  /** @deprecated 🚧 work in progress */
  protected deleteRecipe(): Promise<void> {
    throw new Error('🚧 work in progress');
  }
}
