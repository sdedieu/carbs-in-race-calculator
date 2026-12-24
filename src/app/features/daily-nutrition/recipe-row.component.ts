import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Nutrition } from '../../services/product.model';
import { amountLabel, macrosLabel } from './recipe-labels';
import { Recipe } from './recipe.service';

const HOST_BINDINGS = { class: 'block min-w-0' };

@Component({
  selector: 'app-recipe-row',
  host: HOST_BINDINGS,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      class="grid h-full content-between gap-3 rounded-lg border bg-white p-4"
      [class]="
        portions() > 0 ? 'border-teal-700 ring-1 ring-teal-700 ring-inset' : 'border-stone-900/10'
      "
      data-test="recipe-row"
    >
      <div class="flex items-end justify-between gap-3">
        <div class="min-w-0">
          <h3 class="font-black wrap-break-word">{{ recipe().name }}</h3>
          <p class="text-xs font-extrabold tracking-wide text-emerald-700 uppercase">
            {{ ingredientsLabel() }}
          </p>
          <p class="text-sm font-semibold text-stone-500">{{ portionLabel() }}</p>
        </div>
        <label class="grid shrink-0 gap-1.5 text-sm font-bold text-stone-600">
          <span>Portions</span>
          <input
            #portionsInput
            class="min-h-11 w-18 rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-hidden focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
            type="number"
            min="0"
            max="100"
            step="0.5"
            [attr.aria-label]="recipe().name + ' portions'"
            [value]="portions()"
            (input)="portionsChange.emit(portionsInput.value)"
            (change)="portionsInput.value = portions().toString()"
          />
        </label>
      </div>

      <p
        class="rounded-md bg-stone-100 px-3 py-2 text-xs font-semibold text-stone-600"
        role="status"
        data-test="recipe-nutrition"
      >
        {{ nutritionLabel() }}
      </p>

      <div class="flex justify-end gap-2">
        <button
          class="min-h-10 rounded-lg px-3 text-sm font-black text-teal-700 hover:bg-teal-50"
          type="button"
          [attr.aria-label]="'Edit ' + recipe().name"
          (click)="editClicked.emit()"
        >
          Edit
        </button>
        <button
          class="min-h-10 rounded-lg px-3 text-sm font-black text-red-800 hover:bg-red-50"
          type="button"
          [attr.aria-label]="'Delete ' + recipe().name"
          (click)="deleteClicked.emit()"
        >
          Delete
        </button>
      </div>
    </article>
  `,
})
export class RecipeRowComponent {
  readonly recipe = input.required<Recipe>();
  readonly portions = input.required<number>();
  /** Nutrition of the logged portions, or of one portion when none is logged. */
  readonly nutrition = input.required<Nutrition>();
  readonly portionsChange = output<string>();
  readonly editClicked = output<void>();
  readonly deleteClicked = output<void>();

  protected readonly ingredientsLabel = computed(() => {
    const count = this.recipe().ingredients.length;
    return `Recipe · ${count} ingredient${count === 1 ? '' : 's'}`;
  });

  protected readonly portionLabel = computed(() => {
    const { portions, ingredients } = this.recipe();
    const grams = ingredients.reduce((total, ingredient) => total + ingredient.grams, 0);
    const portion = `1 portion = ${amountLabel(grams / portions, 'g')}`;
    return portions === 1 ? portion : `${portions} portions · ${portion}`;
  });

  protected readonly nutritionLabel = computed(() => {
    const nutrition = this.nutrition();
    const prefix = this.portions() > 0 ? 'Logged' : 'Per portion';
    return `${prefix}: ${amountLabel(nutrition.calories, 'kcal')} · ${macrosLabel(nutrition)}`;
  });
}
