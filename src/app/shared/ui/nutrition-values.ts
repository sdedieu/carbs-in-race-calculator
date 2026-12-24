import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Nutrition } from '../../services/product.model';

const LAYOUTS = {
  grid: {
    list: 'grid min-w-0 grid-cols-3 gap-x-3 gap-y-2 text-sm sm:grid-cols-6',
    item: '',
    label: 'font-bold text-stone-500',
    amount: 'font-black',
  },
  headline: {
    list: 'flex flex-wrap gap-x-1 text-sm font-semibold text-teal-900',
    // The row is reversed to read "53 g carbs": `after` draws the dot that comes before it.
    item: "group flex flex-row-reverse justify-end gap-1 first:w-full nth-[n+3]:after:content-['·']",
    label: 'lowercase group-first:sr-only',
    amount: 'group-first:text-2xl group-first:font-black',
  },
} as const;

@Component({
  selector: 'app-nutrition-values',
  host: {
    class: 'block min-w-0',
    '[attr.data-test]': '"per-100g-values"',
  },
  template: `
    <dl [class]="classes().list">
      @for (value of values(); track value.label) {
        <div [class]="classes().item">
          <dt [class]="classes().label">{{ value.label }}</dt>
          <dd [class]="classes().amount">{{ value.amount }}</dd>
        </div>
      }
    </dl>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NutritionValuesComponent {
  readonly nutrition = input.required<Nutrition>();

  /** `headline` puts the energy forward and the rest on one line. */
  readonly layout = input<keyof typeof LAYOUTS>('grid');

  protected readonly classes = computed(() => LAYOUTS[this.layout()]);
  protected readonly values = computed(() => {
    const nutrition = this.nutrition();

    return [
      { label: 'Energy', amount: this.format(nutrition.calories, 'kcal', 0) },
      { label: 'Carbs', amount: this.format(nutrition.carbs, 'g', 1) },
      { label: 'Sugar', amount: this.format(nutrition.sugar, 'g', 1) },
      { label: 'Fiber', amount: this.format(nutrition.fiber, 'g', 1) },
      { label: 'Fat', amount: this.format(nutrition.fat, 'g', 1) },
      { label: 'Protein', amount: this.format(nutrition.protein, 'g', 1) },
    ];
  });

  private format(value: number, unit: string, maximumFractionDigits: number): string {
    return `${new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value)} ${unit}`;
  }
}
