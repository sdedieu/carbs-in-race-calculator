import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { CustomFoodDraft } from '../../services/product.model';

/** @deprecated 🚧 work in progress */
@Component({
  selector: 'app-custom-food-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p data-test="custom-food-form">🚧 work in progress</p>`,
})
export class CustomFoodFormComponent {
  readonly save = output<CustomFoodDraft>();
  readonly cancel = output<void>();
}
