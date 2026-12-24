import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { Product } from '../../services/product.model';
import { NutritionValuesComponent } from '../../shared/ui/nutrition-values';
import { DailyNutritionState } from './+state/daily-nutrition-state';
import { Recipe, RecipeDraft, RecipeIngredient, recipeGrams } from './+state/recipe.model';

const INPUT_CLASSES =
  'min-h-11 w-full rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15';
const BUTTON_CLASSES =
  'min-h-10 rounded-lg border border-stone-900/15 bg-white px-4 font-black text-stone-900 hover:border-teal-700/45 hover:bg-teal-50';
const MAX_SUGGESTIONS = 30;

@Component({
  selector: 'app-recipe-form',
  imports: [NutritionValuesComponent],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="grid gap-4" data-test="recipe-form" (submit)="submit($event)">
      <div>
        <p class="mb-2 text-xs font-extrabold tracking-widest text-teal-700 uppercase">
          {{ recipe() ? 'Edit recipe' : 'New recipe' }}
        </p>
        <h3 class="text-xl font-black">
          {{ recipe() ? 'Edit ' + recipe()!.name : 'Create a recipe' }}
        </h3>
      </div>

      <div class="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <label class="grid gap-2 text-sm font-bold text-stone-600">
          <span>Recipe name</span>
          <input
            [class]="inputClasses"
            type="text"
            [value]="name()"
            (input)="name.set($any($event.target).value)"
          />
        </label>
        <label class="grid gap-2 text-sm font-bold text-stone-600">
          <span>Portions</span>
          <input
            [class]="inputClasses"
            type="number"
            min="1"
            max="100"
            step="1"
            [value]="portions()"
            (input)="portions.set(+$any($event.target).value)"
          />
        </label>
      </div>

      <fieldset class="grid gap-3">
        <legend class="mb-2 text-base font-black">Ingredients</legend>

        @for (ingredient of ingredients(); track ingredient.productId; let index = $index) {
          <div
            class="flex items-center gap-3 rounded-lg border border-stone-900/10 bg-white p-3"
            data-test="recipe-ingredient"
          >
            <div class="min-w-0 flex-1">
              <strong class="block font-black">{{ ingredient.name }}</strong>
              <small class="font-semibold text-stone-500">
                {{ format(ingredient.nutritionPer100g.calories) }} kcal ·
                {{ format(ingredient.nutritionPer100g.carbs) }} g carbs per 100 g
              </small>
            </div>
            <label class="flex items-center gap-1 text-sm font-bold text-stone-500">
              <input
                [class]="inputClasses + ' w-24'"
                type="number"
                min="0"
                max="5000"
                step="1"
                [attr.aria-label]="ingredient.name + ' grams in recipe'"
                [value]="ingredient.grams"
                (input)="setGrams(index, $any($event.target).value)"
              />
              g
            </label>
            <button
              type="button"
              [class]="buttonClasses"
              [attr.aria-label]="'Remove ' + ingredient.name"
              (click)="removeIngredient(index)"
            >
              ×
            </button>
          </div>
        } @empty {
          <p
            class="rounded-lg border border-dashed border-stone-900/20 p-4 text-center text-sm font-semibold text-stone-500"
          >
            No ingredient yet. Search a food to add it in grams.
          </p>
        }

        <label class="grid gap-2 text-sm font-bold text-stone-600">
          <span>Add an ingredient</span>
          <input
            [class]="inputClasses"
            type="search"
            placeholder="Search food..."
            [value]="state.searchSignal()"
            (input)="state.setSearchTerm($any($event.target).value)"
          />
        </label>
        @if (suggestions().length) {
          <ul class="grid max-h-80 gap-2 overflow-y-auto p-1" aria-label="Matching foods">
            @for (product of suggestions(); track product.id) {
              <li>
                <button
                  type="button"
                  class="w-full rounded-lg border border-stone-900/10 bg-white px-3 py-2 text-left font-bold hover:border-teal-700/45 hover:bg-teal-50"
                  [attr.aria-label]="'Add ' + product.name"
                  (click)="addIngredient(product)"
                >
                  + {{ product.name }}
                </button>
              </li>
            }
          </ul>
        }
      </fieldset>

      @if (ingredients().length) {
        <section
          class="grid gap-2 rounded-lg border border-teal-800/15 bg-teal-50 p-4"
          data-test="recipe-nutrition"
          aria-label="Nutrition per portion"
        >
          <span class="text-xs font-extrabold tracking-widest text-teal-700 uppercase">
            Per portion · {{ format(portionGrams()) }} g
          </span>
          <app-nutrition-values [nutrition]="perPortion()" />
        </section>
      }

      @if (error()) {
        <p
          class="rounded-lg border border-red-600/30 bg-red-50 px-3 py-2 text-sm font-bold text-red-800"
          role="alert"
        >
          {{ error() }}
        </p>
      }

      <div class="flex gap-3">
        <button type="button" [class]="buttonClasses + ' flex-1'" (click)="cancelled.emit()">
          Cancel
        </button>
        <button
          type="submit"
          class="min-h-10 flex-1 rounded-lg bg-teal-700 px-4 font-black text-white hover:bg-teal-800 disabled:bg-stone-200 disabled:text-stone-400"
          [disabled]="!!error()"
        >
          Save recipe
        </button>
      </div>
    </form>
  `,
})
export class RecipeFormComponent {
  protected readonly state = inject(DailyNutritionState);

  readonly recipe = input<Recipe>();
  readonly saved = output<RecipeDraft>();
  readonly cancelled = output<void>();

  // Local draft, reset whenever another recipe is edited.
  protected readonly name = linkedSignal(() => this.recipe()?.name ?? '');
  protected readonly portions = linkedSignal(() => this.recipe()?.portions ?? 1);
  protected readonly ingredients = linkedSignal<ReadonlyArray<RecipeIngredient>>(
    () => this.recipe()?.ingredients ?? [],
  );

  protected readonly inputClasses = INPUT_CLASSES;
  protected readonly buttonClasses = BUTTON_CLASSES;

  protected readonly suggestions = computed(() => {
    if (!this.state.searchLowerCase()) return [];
    const used = new Set(this.ingredients().map((ingredient) => ingredient.productId));
    return this.state
      .filteredProducts()
      .filter((product) => !used.has(product.id))
      .slice(0, MAX_SUGGESTIONS);
  });

  private readonly draft = computed(() => ({
    name: this.name(),
    portions: Math.max(1, this.portions() || 1),
    ingredients: this.ingredients(),
  }));

  protected readonly perPortion = computed(() =>
    this.state.recipeNutritionPerPortion(this.draft()),
  );
  protected readonly portionGrams = computed(
    () => recipeGrams(this.draft()) / this.draft().portions,
  );

  protected readonly error = computed(() => {
    if (!this.ingredients().length) return 'Add at least one ingredient to save this recipe.';
    if (!this.name().trim()) return 'Give the recipe a name.';
    return '';
  });

  protected addIngredient(product: Product): void {
    const grams = product.servingGrams ?? 100;
    this.ingredients.update((ingredients) => [
      ...ingredients,
      this.state.createIngredient(product, grams),
    ]);
    this.state.setSearchTerm('');
  }

  protected setGrams(index: number, value: string): void {
    this.ingredients.update((ingredients) =>
      ingredients.map((ingredient, i) =>
        i === index
          ? { ...ingredient, grams: Math.min(5000, Math.max(0, +value || 0)) }
          : ingredient,
      ),
    );
  }

  protected removeIngredient(index: number): void {
    this.ingredients.update((ingredients) => ingredients.filter((_, i) => i !== index));
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.error()) return;
    this.saved.emit({ ...this.draft(), id: this.recipe()?.id });
  }

  protected format(value: number): string {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);
  }
}
