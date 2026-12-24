import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Nutrition } from '../../services/product.model';
import { NutritionTotalAmountsCardComponent } from '../../shared/ui/nutrition-total-amounts-card.component';
import { gramsPerPortion, Recipe } from './recipe.model';

const HOST_BINDINGS = { class: 'block min-w-0' };

/** @deprecated 🚧 work in progress */
@Component({
  selector: 'app-recipe-row',
  imports: [DecimalPipe, NutritionTotalAmountsCardComponent],
  host: HOST_BINDINGS,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="grid gap-4 rounded-lg border border-stone-900/10 bg-white p-4">
      <div>
        <strong class="block text-base font-black">{{ recipe().name }}</strong>
        <span class="text-xs font-extrabold tracking-wide text-emerald-800 uppercase">
          Recipe · {{ recipe().ingredients.length }}
          {{ recipe().ingredients.length === 1 ? 'ingredient' : 'ingredients' }}
        </span>
        <small class="mt-1 block text-sm font-semibold text-stone-600">
          @if (recipe().portions > 1) {
            {{ recipe().portions }} portions ·
          }
          1 portion = {{ portionGrams() | number: '1.0-1' }} g
        </small>
      </div>

      <app-nutrition-total-amounts-card
        label="Per portion"
        [total]="nutrition()"
        [nutritionToDisplay]="['carbs', 'sugar', 'protein', 'fat']"
      />
    </article>
  `,
})
export class RecipeRowComponent {
  readonly recipe = input.required<Recipe>();
  readonly portions = input.required<number>();
  readonly nutrition = input.required<Nutrition>();
  readonly portionsChange = output<string>();
  readonly editClicked = output<void>();

  protected readonly portionGrams = computed(() => gramsPerPortion(this.recipe()));
}
