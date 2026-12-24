import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  debounced,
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
import {
  isRecipe,
  MissingIngredientsError,
  Nutrition,
  Product,
  ProductId,
  Recipe,
  RecipeDeletedError,
  RecipeDraft,
  RecipeIngredientDraft,
} from '../../services/product.model';
import { DailyNutritionState } from './+state/daily-nutrition-state';
import { NutritionValuesComponent } from '../../shared/ui/nutrition-values';
import { FoodSearchComponent } from './food-search.component';

const DEFAULT_INGREDIENT_GRAMS = 100;
/** How long the rider must pause for the nutrition to be announced. */
const ANNOUNCEMENT_DELAY_MS = 1000;

const formatWhole = (value: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);

// A field that is empty or holds no number is NaN, hence invalid.
const isValidWeight = (grams: number) => grams >= 1 && grams <= 5000;
const isValidPortions = (portions: number) =>
  Number.isInteger(portions) && portions >= 1 && portions <= 100;

/** Why the last save was refused, by field at fault. */
interface RecipeErrors {
  readonly name?: string;
  readonly ingredients?: string;
  /** Ingredients whose weight is out of range. */
  readonly weights?: ReadonlyArray<ProductId>;
  readonly portions?: string;
}

@Component({
  selector: 'app-recipe-form',
  imports: [FoodSearchComponent, NutritionValuesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="grid max-w-2xl gap-4"
      aria-labelledby="recipe-form-title"
      novalidate
      (submit)="save($event)"
    >
      <div>
        <p
          id="recipe-form-title"
          class="mb-2 text-xs font-extrabold tracking-widest text-teal-700 uppercase"
        >
          {{ recipe() ? 'Edit recipe' : 'New recipe' }}
        </p>
        <h2 class="text-2xl font-black">{{ recipe()?.name ?? 'Create a recipe' }}</h2>
      </div>

      <div class="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
        <label class="grid gap-2 text-sm font-bold text-stone-600">
          <span>Name</span>
          <input
            #nameInput
            aria-label="Recipe name"
            class="min-h-11 w-full rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
            type="text"
            autocomplete="off"
            required
            [attr.aria-invalid]="errors().name ? true : null"
            [attr.aria-describedby]="errors().name ? 'recipe-name-error' : null"
            [value]="name()"
            (input)="setName(nameInput.value)"
          />
        </label>
        <label class="grid gap-2 text-sm font-bold text-stone-600">
          <span>Portions</span>
          <input
            #portionsInput
            class="min-h-11 w-full rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
            type="number"
            min="1"
            max="100"
            step="1"
            required
            [attr.aria-invalid]="errors().portions ? true : null"
            [attr.aria-describedby]="errors().portions ? 'recipe-portions-error' : null"
            [attr.value]="portions()"
            (input)="setPortions(portionsInput.valueAsNumber)"
          />
        </label>
      </div>
      @if (errors().name; as error) {
        <p id="recipe-name-error" class="font-bold text-red-700" role="alert">{{ error }}</p>
      }

      @if (errors().portions; as error) {
        <p id="recipe-portions-error" class="font-bold text-red-700" role="alert">{{ error }}</p>
      }

      <section class="grid gap-3" aria-labelledby="recipe-ingredients-title">
        <h3
          #ingredientsTitle
          id="recipe-ingredients-title"
          class="text-base font-black"
          tabindex="-1"
          [attr.aria-describedby]="errors().ingredients ? 'recipe-ingredients-error' : null"
        >
          Ingredients
        </h3>

        <!-- Number fields bind the value attribute: the property would erase a half-typed number. -->
        <ul class="grid gap-2" aria-labelledby="recipe-ingredients-title">
          @for (ingredient of ingredients(); track ingredient.foodId) {
            <li
              class="flex flex-wrap items-center gap-3 rounded-lg border border-stone-900/10 bg-white p-3"
            >
              <div class="min-w-0 flex-1 basis-32">
                <span class="block font-black">{{ ingredient.foodName }}</span>
                @if (ingredient.food; as food) {
                  <small class="block text-xs font-semibold text-stone-500">{{
                    per100g(food)
                  }}</small>
                }
              </div>
              <div class="relative">
                <input
                  #gramsInput
                  class="min-h-11 w-24 rounded-lg border border-stone-900/20 bg-white pr-8 pl-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
                  type="number"
                  min="1"
                  max="5000"
                  step="any"
                  required
                  [attr.aria-label]="ingredient.foodName + ' weight in grams'"
                  [attr.aria-invalid]="errors().weights?.includes(ingredient.foodId) ? true : null"
                  [attr.aria-describedby]="
                    errors().weights?.includes(ingredient.foodId)
                      ? 'recipe-weight-error-' + $index
                      : null
                  "
                  [attr.value]="ingredient.grams"
                  (input)="setGrams($index, gramsInput.valueAsNumber)"
                />
                <span
                  aria-hidden="true"
                  class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm font-bold text-stone-500"
                  >g</span
                >
              </div>
              <button
                #removeButton
                class="size-11 rounded-lg border border-stone-900/15 bg-white text-xl font-black text-stone-900 hover:border-teal-700/45 hover:bg-teal-50"
                type="button"
                [attr.aria-label]="'Remove ' + ingredient.foodName"
                [attr.aria-describedby]="
                  ingredient.food ? null : 'recipe-missing-ingredient-' + $index
                "
                (click)="removeIngredient($index)"
              >
                <span aria-hidden="true">×</span>
              </button>
              @if (!ingredient.food) {
                <p
                  [id]="'recipe-missing-ingredient-' + $index"
                  class="w-full font-bold text-red-700"
                  role="alert"
                >
                  {{ ingredient.foodName }} is no longer in the catalogue. Remove it to save the
                  recipe.
                </p>
              }
              @if (errors().weights?.includes(ingredient.foodId)) {
                <p
                  [id]="'recipe-weight-error-' + $index"
                  class="w-full font-bold text-red-700"
                  role="alert"
                >
                  Enter a weight from 1 to 5000 g.
                </p>
              }
            </li>
          }
        </ul>

        @if (!ingredients().length && !awaitingIngredients()) {
          <div class="rounded-lg border border-dashed border-stone-900/25 p-4 text-center">
            <p class="font-black text-stone-700">No ingredient yet</p>
            <p class="text-sm font-semibold text-stone-500">Search a food to add it in grams.</p>
          </div>
        }

        <!-- Enter in the search field must not submit the recipe. -->
        <app-food-search
          placeholder="+ Add an ingredient…"
          (keydown.enter)="$event.preventDefault()"
        />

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
        <p class="text-sm font-semibold text-stone-600" role="status" aria-label="Search results">
          {{ searchStatus() }}
        </p>
        @if (errors().ingredients; as error) {
          <p
            id="recipe-ingredients-error"
            class="rounded-lg border border-red-700/30 bg-red-50 px-3 py-2 text-sm font-bold text-red-800"
            role="alert"
          >
            {{ error }}
          </p>
        }
      </section>

      @if (summary(); as summary) {
        <section
          class="grid gap-1 rounded-lg border border-teal-800/15 bg-teal-50 p-4"
          aria-labelledby="recipe-per-portion-title"
        >
          <h3
            id="recipe-per-portion-title"
            class="text-xs font-extrabold tracking-widest text-teal-700"
          >
            <span class="uppercase">Per portion</span> · {{ summary.portionWeight }}
          </h3>
          <app-nutrition-values layout="headline" [nutrition]="summary.nutritionPerPortion" />
        </section>
        <section
          class="grid gap-2 rounded-lg bg-stone-100 p-4"
          aria-labelledby="recipe-per-100g-title"
        >
          <h3
            id="recipe-per-100g-title"
            class="text-xs font-extrabold tracking-widest text-stone-600"
          >
            <span class="uppercase">Per</span> 100 g
          </h3>
          <app-nutrition-values [nutrition]="summary.nutritionPer100g" />
        </section>
      }

      <p class="sr-only" role="status" aria-label="Recipe nutrition">
        {{ announcedSummary.value() }}
      </p>

      <p class="font-bold text-red-700" role="alert">
        @if (savedIngredients.error()) {
          The ingredients of this recipe could not be loaded. Close the form and try again.
        }
        {{ saveError() }}
      </p>

      <!-- aria-disabled rather than disabled, which would drop the focus during a save. -->
      <div class="grid grid-cols-2 gap-3">
        <button
          class="min-h-11 rounded-lg border border-stone-900/15 bg-white px-4 font-black text-stone-900 hover:border-teal-700/45 hover:bg-teal-50 aria-disabled:bg-stone-200 aria-disabled:text-stone-600"
          type="button"
          [attr.aria-disabled]="saving()"
          (click)="cancel()"
        >
          Cancel
        </button>
        <button
          class="min-h-11 rounded-lg bg-teal-700 px-4 font-black text-white hover:bg-teal-800 aria-disabled:bg-stone-200 aria-disabled:text-stone-600"
          type="submit"
          [attr.aria-disabled]="saving() || awaitingIngredients() || !!errors().ingredients"
        >
          Save recipe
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
  private readonly portionsInput =
    viewChild.required<ElementRef<HTMLInputElement>>('portionsInput');
  private readonly gramsInputs = viewChildren<ElementRef<HTMLInputElement>>('gramsInput');
  private readonly removeButtons = viewChildren<ElementRef<HTMLElement>>('removeButton');

  /** The recipe to edit; none to create one. */
  readonly recipe = input<Recipe>();

  /** The rider saved or cancelled. */
  readonly closed = output<void>();

  protected readonly savedIngredients = resource({
    params: () => this.recipe(),
    loader: ({ params: recipe }) => this.state.loadRecipeIngredients(recipe),
  });
  /** Until the saved ingredients are there, they would overwrite any added earlier. */
  protected readonly awaitingIngredients = computed(
    () => !!this.recipe() && !this.savedIngredients.hasValue(),
  );
  /** A recipe is never an ingredient of another recipe. */
  protected readonly foods = computed(() =>
    this.awaitingIngredients()
      ? []
      : this.state.filteredProducts().filter((food) => !isRecipe(food)),
  );
  protected readonly searchStatus = computed(() => {
    const search = this.state.searchSignal().trim();
    if (!search || this.awaitingIngredients()) return '';
    const isPending =
      this.state.isLoading() ||
      this.state.searchLowerCase() !== this.state.searchSignal().toLocaleLowerCase();
    if (isPending) return 'Searching foods…';
    const count = this.foods().length;
    if (!count) return `No food found for “${search}”.`;
    return count === 1 ? '1 food to add.' : `${count} foods to add.`;
  });
  protected readonly name = linkedSignal(() => this.recipe()?.name ?? '');
  protected readonly ingredients = linkedSignal<ReadonlyArray<RecipeIngredientDraft>>(() =>
    this.savedIngredients.hasValue() ? this.savedIngredients.value() : [],
  );
  protected readonly portions = linkedSignal(() => this.recipe()?.portions ?? 1);
  private readonly draft = computed<RecipeDraft>(() => ({
    name: this.name().trim(),
    ingredients: this.ingredients(),
    portions: this.portions(),
  }));
  /** Undefined while the recipe has no ingredient, or one of its values is invalid. */
  protected readonly summary = computed(() => {
    const draft = this.draft();
    return draft.ingredients.length &&
      draft.ingredients.every(({ food, grams }) => food && isValidWeight(grams)) &&
      isValidPortions(draft.portions)
      ? this.state.summarizeRecipe(draft)
      : undefined;
  });
  /** The gist of the summary, for screen readers, once the rider stops changing it. */
  protected readonly announcedSummary = debounced(() => {
    const summary = this.summary();
    if (!summary) return '';
    const { nutritionPer100g, nutritionPerPortion, servingSuggestion } = summary;
    const kcal = ({ calories }: Nutrition) => `${formatWhole(calories)} kcal`;
    return `${kcal(nutritionPer100g)} per 100 g. ${servingSuggestion}, ${kcal(nutritionPerPortion)}.`;
  }, ANNOUNCEMENT_DELAY_MS);
  protected readonly errors = signal<RecipeErrors>({});
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');

  constructor() {
    afterNextRender(() => this.nameInput().nativeElement.focus());
  }

  protected per100g(food: Product): string {
    const { calories, carbs } = this.state.nutritionPer100g(food);
    return `${formatWhole(calories)} kcal · ${formatWhole(carbs)} g carbs per 100 g`;
  }

  protected setName(name: string): void {
    this.name.set(name);
    this.clearError('name');
  }

  protected addIngredient(food: Product): void {
    this.clearError('ingredients');
    // An ingredient already there keeps its weight, focused for the rider to update it.
    const index = this.ingredients().findIndex((ingredient) => ingredient.foodId === food.id);
    if (index < 0) {
      this.ingredients.update((ingredients) => [
        ...ingredients,
        { foodId: food.id, foodName: food.name, grams: DEFAULT_INGREDIENT_GRAMS, food },
      ]);
    }
    this.focusAfterRender(() => this.gramsInputs().at(index));
  }

  protected setGrams(index: number, grams: number): void {
    this.clearWeightError(index);
    this.ingredients.update((ingredients) =>
      ingredients.map((ingredient, i) => (i === index ? { ...ingredient, grams } : ingredient)),
    );
  }

  protected setPortions(portions: number): void {
    this.clearError('portions');
    this.portions.set(portions);
  }

  protected removeIngredient(index: number): void {
    this.clearWeightError(index);
    this.ingredients.update((ingredients) => ingredients.filter((_, i) => i !== index));
    this.ingredientsTitle().nativeElement.focus();
  }

  protected cancel(): void {
    // Closing would not stop the save.
    if (!this.saving()) this.closed.emit();
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving() || this.awaitingIngredients()) return;
    // Taken once: the rider can still type while the recipe is being saved.
    const draft = this.draft();
    const { name, ingredients, portions } = draft;

    const errors: RecipeErrors = {
      name: name ? undefined : 'Give the recipe a name.',
      ingredients: ingredients.length
        ? undefined
        : 'Add at least one ingredient to save this recipe.',
      weights: ingredients.filter(({ grams }) => !isValidWeight(grams)).map(({ foodId }) => foodId),
      portions: isValidPortions(portions)
        ? undefined
        : 'Enter a whole number of portions from 1 to 100.',
    };
    const isIngredientMissing = ingredients.some(({ food }) => !food);
    this.errors.set(errors);
    this.saveError.set('');
    if (
      errors.name ||
      errors.ingredients ||
      isIngredientMissing ||
      errors.weights?.length ||
      errors.portions
    ) {
      this.focusAfterRender(() => {
        if (errors.name) return this.nameInput();
        if (errors.ingredients) return this.ingredientsTitle();
        if (isIngredientMissing) return this.missingIngredientButton();
        if (errors.weights?.length) {
          return this.gramsInputs()[ingredients.findIndex(({ grams }) => !isValidWeight(grams))];
        }
        return this.portionsInput();
      });
      return;
    }

    this.saving.set(true);
    try {
      const recipe = this.recipe();
      if (await this.state.isFoodNameTaken(name, recipe?.id)) {
        this.errors.set({ name: 'This name is already used. Choose another one.' });
        this.focusAfterRender(() => this.nameInput());
        return;
      }
      await (recipe ? this.state.updateRecipe(recipe, draft) : this.state.createRecipe(draft));
      this.closed.emit();
    } catch (error) {
      if (error instanceof MissingIngredientsError) {
        this.ingredients.update((ingredients) =>
          ingredients.map((ingredient) =>
            error.foodIds.includes(ingredient.foodId)
              ? { ...ingredient, food: undefined }
              : ingredient,
          ),
        );
        this.focusAfterRender(() => this.missingIngredientButton());
      } else {
        this.saveError.set(
          error instanceof RecipeDeletedError
            ? 'This recipe was deleted, so it cannot be saved. Cancel, then create it again if you still need it.'
            : 'The recipe could not be saved. Please try again.',
        );
      }
    } finally {
      this.saving.set(false);
    }
  }

  private missingIngredientButton(): ElementRef<HTMLElement> | undefined {
    return this.removeButtons()[this.ingredients().findIndex(({ food }) => !food)];
  }

  private clearWeightError(index: number): void {
    const id = this.ingredients()[index].foodId;
    this.errors.update((errors) => ({
      ...errors,
      weights: errors.weights?.filter((weightId) => weightId !== id),
    }));
  }

  private clearError(field: keyof RecipeErrors): void {
    this.errors.update((errors) => ({ ...errors, [field]: undefined }));
  }

  private focusAfterRender(target: () => ElementRef<HTMLElement> | undefined): void {
    afterNextRender(() => target()?.nativeElement.focus(), { injector: this.injector });
  }
}
