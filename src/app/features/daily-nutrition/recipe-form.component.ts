import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  resource,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { Product, RecipeIngredientDraft } from '../../services/product.model';
import { DailyNutritionState } from './+state/daily-nutrition-state';
import { NutritionValuesComponent } from '../../shared/ui/nutrition-values';
import { FoodSearchComponent } from './food-search.component';

const DEFAULT_INGREDIENT_GRAMS = 100;

@Component({
  selector: 'app-recipe-form',
  imports: [FoodSearchComponent, NutritionValuesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="grid gap-5 rounded-lg border border-stone-900/10 bg-white p-4"
      aria-labelledby="recipe-form-title"
      (submit)="save($event)"
    >
      <h3 id="recipe-form-title" class="text-xl font-black">
        {{ recipe() ? 'Edit recipe' : 'New recipe' }}
      </h3>

      <label class="grid max-w-md gap-2 text-sm font-bold text-stone-600">
        <span>Recipe name</span>
        <input
          #nameInput
          class="min-h-11 rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
          type="text"
          autocomplete="off"
          required
          [value]="name()"
          (input)="name.set(nameInput.value)"
        />
      </label>

      <section class="grid gap-3" aria-labelledby="recipe-ingredients-title">
        <h4
          #ingredientsTitle
          id="recipe-ingredients-title"
          class="text-base font-black"
          tabindex="-1"
        >
          Ingredients
        </h4>

        <ul class="grid gap-2" aria-labelledby="recipe-ingredients-title">
          @for (ingredient of ingredients(); track $index) {
            <li class="flex flex-wrap items-center gap-3">
              <span class="min-w-40 font-bold">{{ ingredient.food.name }}</span>
              <input
                #gramsInput
                class="min-h-11 w-28 rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
                type="number"
                min="1"
                max="5000"
                step="any"
                required
                [attr.aria-label]="ingredient.food.name + ' weight in grams'"
                [value]="ingredient.grams"
                (input)="setGrams($index, gramsInput.valueAsNumber)"
              />
              <span aria-hidden="true">g</span>
              <button
                class="min-h-11 rounded-lg border border-stone-900/15 bg-white px-3 font-bold text-stone-900 hover:border-teal-700/45 hover:bg-teal-50"
                type="button"
                [attr.aria-label]="'Remove ' + ingredient.food.name"
                (click)="removeIngredient($index)"
              >
                Remove
              </button>
            </li>
          }
        </ul>

        <!-- Enter in the search field must not submit the recipe. -->
        <app-food-search (keydown.enter)="$event.preventDefault()" />

        <ul class="flex flex-wrap gap-2" aria-label="Foods to add">
          @for (food of foods(); track food.id) {
            <li>
              <button
                class="min-h-11 rounded-lg border border-stone-900/15 bg-white px-3 font-bold text-stone-900 hover:border-teal-700/45 hover:bg-teal-50"
                type="button"
                (click)="addIngredient(food)"
              >
                Add {{ food.name }}
              </button>
            </li>
          }
        </ul>
      </section>

      <label class="grid w-fit gap-2 text-sm font-bold text-stone-600">
        <span>Portions</span>
        <input
          #portionsInput
          class="min-h-11 w-28 rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
          type="number"
          min="1"
          max="100"
          step="1"
          required
          [value]="portions()"
          (input)="setPortions(portionsInput.valueAsNumber)"
        />
      </label>

      @if (summary(); as summary) {
        <div class="grid gap-4 lg:grid-cols-2">
          <section class="grid gap-2" aria-labelledby="recipe-per-100g-title">
            <h4 id="recipe-per-100g-title" class="text-base font-black">Per 100 g</h4>
            <app-nutrition-values [nutrition]="summary.nutritionPer100g" />
          </section>
          <section class="grid gap-2" aria-labelledby="recipe-per-portion-title">
            <h4 id="recipe-per-portion-title" class="text-base font-black">Per portion</h4>
            <app-nutrition-values [nutrition]="summary.nutritionPerPortion" />
          </section>
        </div>
        <p class="text-sm font-semibold text-stone-600">{{ summary.servingSuggestion }}</p>
      }

      <p class="font-bold text-red-700" role="alert">
        @if (savedIngredients.error()) {
          The ingredients of this recipe could not be loaded. Close the form and try again.
        }
        @if (saveFailed()) {
          The recipe could not be saved. Please try again.
        }
      </p>

      <div class="flex flex-wrap gap-3">
        <button
          class="min-h-11 rounded-lg bg-teal-700 px-4 font-black text-white hover:bg-teal-800 disabled:bg-stone-200 disabled:text-stone-600"
          type="submit"
          [disabled]="saving() || !ingredients().length"
        >
          Save recipe
        </button>
        <button
          class="min-h-11 rounded-lg border border-stone-900/15 bg-white px-4 font-black text-stone-900 hover:border-teal-700/45 hover:bg-teal-50"
          type="button"
          (click)="closed.emit()"
        >
          Cancel
        </button>
      </div>
    </form>
  `,
})
export class RecipeFormComponent {
  private readonly state = inject(DailyNutritionState);
  private readonly injector = inject(Injector);
  private readonly nameInput = viewChild.required<ElementRef<HTMLElement>>('nameInput');
  private readonly ingredientsTitle =
    viewChild.required<ElementRef<HTMLElement>>('ingredientsTitle');

  private readonly gramsInputs = viewChildren<ElementRef<HTMLElement>>('gramsInput');

  /** The recipe to edit; none to create one. */
  readonly recipe = input<Product>();

  /** The rider saved or cancelled. */
  readonly closed = output<void>();

  protected readonly savedIngredients = resource({
    params: () => this.recipe(),
    loader: ({ params: recipe }) => this.state.loadRecipeIngredients(recipe),
  });
  /** None until the saved ingredients are there: they would overwrite an ingredient added earlier. */
  protected readonly foods = computed(() =>
    this.recipe() && !this.savedIngredients.hasValue() ? [] : this.state.filteredProducts(),
  );
  protected readonly name = linkedSignal(() => this.recipe()?.name ?? '');
  protected readonly ingredients = linkedSignal<ReadonlyArray<RecipeIngredientDraft>>(() =>
    this.savedIngredients.hasValue() ? this.savedIngredients.value() : [],
  );
  protected readonly portions = linkedSignal(() => this.recipe()?.portions ?? 1);
  /** Undefined while the weights or the portions being typed cannot be divided. */
  protected readonly summary = computed(() =>
    this.portions() >= 1 && this.ingredients().some(({ grams }) => grams > 0)
      ? this.state.summarizeRecipe(this.ingredients(), this.portions())
      : undefined,
  );
  protected readonly saving = signal(false);
  protected readonly saveFailed = signal(false);

  constructor() {
    afterNextRender(() => this.nameInput().nativeElement.focus());
  }

  protected addIngredient(food: Product): void {
    this.ingredients.update((ingredients) => [
      ...ingredients,
      { food, grams: DEFAULT_INGREDIENT_GRAMS },
    ]);
    afterNextRender(() => this.gramsInputs().at(-1)?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected setGrams(index: number, grams: number): void {
    // An emptied field is NaN: the browser's own validation refuses it on save.
    if (Number.isNaN(grams)) return;
    this.ingredients.update((ingredients) =>
      ingredients.map((ingredient, i) => (i === index ? { ...ingredient, grams } : ingredient)),
    );
  }

  protected setPortions(portions: number): void {
    // As for grams, an emptied field is refused by the browser on save.
    if (!Number.isNaN(portions)) this.portions.set(portions);
  }

  protected removeIngredient(index: number): void {
    this.ingredients.update((ingredients) => ingredients.filter((_, i) => i !== index));
    this.ingredientsTitle().nativeElement.focus();
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const name = this.name().trim();
    if (!name || this.saving()) return;

    this.saving.set(true);
    this.saveFailed.set(false);
    try {
      const recipe = this.recipe();
      await (recipe
        ? this.state.updateRecipe(recipe, name, this.ingredients(), this.portions())
        : this.state.createRecipe(name, this.ingredients(), this.portions()));
      this.closed.emit();
    } catch {
      this.saveFailed.set(true);
    } finally {
      this.saving.set(false);
    }
  }
}
