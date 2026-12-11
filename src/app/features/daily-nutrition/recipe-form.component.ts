import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { RecipeDraft } from '../../services/product.model';
import { RecipeDraftState } from './+state/recipe-draft-state';

/** @deprecated 🚧 work in progress */
@Component({
  selector: 'app-recipe-form',
  providers: [RecipeDraftState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p data-test="recipe-form">🚧 work in progress</p>`,
})
export class RecipeFormComponent {
  readonly save = output<RecipeDraft>();
  readonly cancel = output<void>();
}
