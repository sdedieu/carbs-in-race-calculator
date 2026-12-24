import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Nutrition } from '../../services/product.model';
import { Recipe } from './recipe.model';

/** @deprecated 🚧 work in progress */
@Component({
  selector: 'app-recipe-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `🚧 work in progress`,
})
export class RecipeRowComponent {
  readonly recipe = input.required<Recipe>();
  readonly portions = input.required<number>();
  readonly nutrition = input.required<Nutrition>();
  readonly portionsChange = output<string>();
  readonly editClicked = output<void>();
}
