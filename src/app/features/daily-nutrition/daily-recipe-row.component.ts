import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Nutrition } from '../../services/product.model';
import { NutritionTotalAmountsCardComponent } from '../../shared/ui/nutrition-total-amounts-card.component';
import { NutritionValuesComponent } from '../../shared/ui/nutrition-values';
import { Recipe, recipeGrams } from './+state/recipe.model';

const BUTTON_CLASSES =
  'min-h-10 rounded-lg border border-stone-900/15 bg-white px-3 text-sm font-black text-stone-900 hover:border-teal-700/45 hover:bg-teal-50';

@Component({
  selector: 'app-daily-recipe-row',
  imports: [NutritionValuesComponent, NutritionTotalAmountsCardComponent],
  host: { class: 'block min-w-0' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      class="grid min-w-0 gap-4 rounded-lg border bg-white p-4 lg:grid-cols-[minmax(180px,1.25fr)_minmax(330px,2fr)_minmax(120px,0.7fr)_minmax(190px,1fr)] lg:items-center"
      [class]="portions() > 0 ? 'border-teal-700 border-2' : 'border-stone-900/10'"
      data-test="daily-recipe-row"
      [attr.data-recipe-id]="recipe().id"
    >
      <div class="min-w-0">
        <strong class="block text-base font-black">{{ recipe().name }}</strong>
        <span class="text-xs font-extrabold tracking-wide text-emerald-700 uppercase">
          Recipe · {{ recipe().ingredients.length }}
          {{ recipe().ingredients.length === 1 ? 'ingredient' : 'ingredients' }}
        </span>
        <small class="mt-1 block text-sm font-semibold text-stone-500">{{ portionLabel() }}</small>
        <div class="mt-2 flex gap-2">
          <button
            type="button"
            [class]="buttonClasses"
            [attr.aria-label]="'Edit ' + recipe().name"
            (click)="edit.emit()"
          >
            Edit
          </button>
          <button
            type="button"
            [class]="buttonClasses"
            [attr.aria-label]="'Delete ' + recipe().name"
            (click)="remove.emit()"
          >
            Delete
          </button>
        </div>
      </div>

      <div>
        <span class="mb-1 block text-xs font-extrabold text-stone-500 uppercase">Per portion</span>
        <app-nutrition-values [nutrition]="perPortion()" />
      </div>

      <label class="grid gap-2 text-sm font-bold text-stone-600">
        <span>Portions</span>
        <input
          class="min-h-11 w-full rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
          type="number"
          min="0"
          max="100"
          step="0.5"
          [attr.aria-label]="recipe().name + ' portions'"
          [value]="portions()"
          (input)="portionsChange.emit($any($event.target).value)"
        />
      </label>

      <app-nutrition-total-amounts-card
        [total]="total()"
        [nutritionToDisplay]="['carbs', 'protein', 'fat']"
      />
    </article>
  `,
})
export class DailyRecipeRowComponent {
  readonly recipe = input.required<Recipe>();
  readonly portions = input.required<number>();
  readonly perPortion = input.required<Nutrition>();
  readonly total = input.required<Nutrition>();
  readonly portionsChange = output<string>();
  readonly edit = output<void>();
  readonly remove = output<void>();

  protected readonly buttonClasses = BUTTON_CLASSES;

  protected readonly portionLabel = computed(() => {
    const { portions } = this.recipe();
    const grams = Math.round(recipeGrams(this.recipe()) / portions);
    return portions === 1
      ? `1 portion = ${grams} g`
      : `${portions} portions · 1 portion = ${grams} g`;
  });
}
