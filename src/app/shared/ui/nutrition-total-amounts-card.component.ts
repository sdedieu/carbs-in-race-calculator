import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Nutrition } from '../../services/product.model';

@Component({
  selector: 'app-nutrition-total-amounts-card',
  host: {
    class: 'rounded-lg bg-stone-100 px-3 py-2',
  },
  template: `
    <span class="block text-xs font-extrabold text-stone-500 uppercase">Amount total</span>
    <strong class="block text-lg font-black">
      {{ caloriesLabel() }}
    </strong>
    <small class="font-bold text-stone-600">
      {{ nutritionLabels() }}
    </small>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NutritionTotalAmountsCardComponent {
  readonly total = input.required<Nutrition>();

  /** @deprecated 🚧 work in progress */
  readonly label = input('Amount total');

  readonly nutritionToDisplay = input.required<(keyof Nutrition)[]>();

  readonly caloriesLabel = computed(() => this.format(this.total().calories, 'kcal', 0));

  readonly nutritionLabels = computed(() =>
    this.nutritionToDisplay()
      .map((key) => `${this.format(this.total()[key], 'g', 1)} ${key}`)
      .join(' · '),
  );

  private format(value: number, unit: string, maximumFractionDigits: number): string {
    return `${new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value)} ${unit}`;
  }
}
