import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  applyEach,
  form,
  FormField,
  FormRoot,
  max,
  maxLength,
  min,
  minLength,
  required,
  validate,
} from '@angular/forms/signals';
import { Product } from '../../services/product.model';
import { DailyNutritionState } from './+state/daily-nutrition-state';
import { amountLabel, macrosLabel } from './recipe-labels';
import { isIngredientFood, Recipe } from './recipe.service';

/** What is being typed: a number is null while its field is empty. */
interface RecipeDraft {
  name: string;
  portions: number | null;
  ingredients: { product: Product; grams: number | null }[];
}

const DEFAULT_GRAMS = 100;
const MAXIMUM_GRAMS = 5000;
const MAXIMUM_FOUND_PRODUCTS = 50;
const PORTIONS_ERROR = 'Portions must be a whole number from 1 to 100.';
const GRAMS_ERROR = 'Enter more than 0 g, up to 5,000 g.';

@Component({
  selector: 'app-recipe-form',
  imports: [FormField, FormRoot],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="grid gap-3.5 rounded-lg border border-stone-900/10 bg-white/90 p-4 shadow-xl shadow-stone-900/5 lg:p-5"
      aria-labelledby="recipe-form-title"
      [formRoot]="recipeForm"
    >
      <div>
        <p class="mb-1.5 text-xs font-extrabold tracking-widest text-teal-700 uppercase">
          {{ recipe() ? 'Your recipe' : 'New recipe' }}
        </p>
        <h2 id="recipe-form-title" class="text-2xl font-black">
          {{ recipe() ? 'Edit recipe' : 'Create a recipe' }}
        </h2>
      </div>

      <div class="grid grid-cols-[1fr_6rem] gap-3">
        <label class="grid content-start gap-2 text-sm font-bold text-stone-600">
          <span>Name</span>
          <input
            class="min-h-11 w-full min-w-0 rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-hidden focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15 aria-invalid:border-red-800"
            type="text"
            autocomplete="off"
            aria-required="true"
            aria-describedby="recipe-name-error"
            [attr.aria-invalid]="nameError() ? true : null"
            [formField]="recipeForm.name"
          />
        </label>
        <label class="grid content-start gap-2 text-sm font-bold text-stone-600">
          <span>Portions</span>
          <input
            class="min-h-11 w-full min-w-0 rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-hidden focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15 aria-invalid:border-red-800"
            type="number"
            aria-describedby="recipe-portions-error"
            [attr.aria-invalid]="portionsError() ? true : null"
            [formField]="recipeForm.portions"
          />
        </label>
      </div>
      @if (nameError(); as error) {
        <p id="recipe-name-error" role="alert" class="text-sm font-bold text-red-800">
          {{ error }}
        </p>
      }
      @if (portionsError(); as error) {
        <p id="recipe-portions-error" role="alert" class="text-sm font-bold text-red-800">
          {{ error }}
        </p>
      }

      <h3 class="font-black">Ingredients</h3>
      @if (draft().ingredients.length) {
        <ul class="grid gap-3.5" aria-label="Ingredients">
          @for (
            ingredient of draft().ingredients;
            track ingredient.product.id;
            let index = $index
          ) {
            <li
              class="flex flex-wrap items-center gap-3 rounded-lg border border-stone-900/10 bg-white p-3"
            >
              <div class="min-w-32 flex-1">
                <strong class="block font-black wrap-break-word">{{
                  ingredient.product.name
                }}</strong>
                <span class="text-xs font-semibold text-stone-500">{{
                  per100gLabel(ingredient.product)
                }}</span>
              </div>
              <div class="relative">
                <input
                  class="min-h-10 w-22 rounded-lg border border-stone-900/20 bg-white pr-7 pl-3 text-base font-extrabold text-stone-900 outline-hidden focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15 aria-invalid:border-red-800"
                  type="number"
                  [attr.aria-label]="ingredient.product.name + ' in grams'"
                  [attr.aria-invalid]="gramsErrors()[index] ? true : null"
                  [attr.aria-describedby]="'recipe-grams-error-' + index"
                  [formField]="recipeForm.ingredients[index].grams"
                />
                <span
                  class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm font-bold text-stone-500"
                  aria-hidden="true"
                  >g</span
                >
              </div>
              <button
                class="size-10 rounded-lg border border-stone-900/15 bg-white font-black text-stone-600 hover:border-teal-700/45 hover:bg-teal-50"
                type="button"
                [attr.aria-label]="'Remove ' + ingredient.product.name"
                (click)="removeIngredient(ingredient.product.id)"
              >
                <span aria-hidden="true">×</span>
              </button>
              @if (gramsErrors()[index]; as error) {
                <p
                  class="w-full text-sm font-bold text-red-800"
                  role="alert"
                  [id]="'recipe-grams-error-' + index"
                >
                  {{ error }}
                </p>
              }
            </li>
          }
        </ul>
      } @else {
        <div class="rounded-lg border border-dashed border-stone-900/20 p-5 text-center">
          <p class="text-sm font-extrabold text-stone-600">No ingredient yet</p>
          <p class="mt-1 text-sm font-semibold text-stone-500">Search a food to add it in grams.</p>
        </div>
      }

      <div>
        <input
          #searchInput
          class="min-h-11 w-full rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-hidden placeholder:text-stone-500 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15 aria-invalid:border-red-800"
          type="search"
          aria-label="Add an ingredient"
          aria-describedby="recipe-ingredients-error"
          [attr.aria-invalid]="ingredientsError() ? true : null"
          placeholder="+ Add an ingredient…"
          [value]="state.searchSignal()"
          (input)="state.setSearchTerm(searchInput.value)"
          (keydown.enter)="$event.preventDefault()"
        />
        <p class="text-sm font-semibold text-stone-500" role="status">{{ searchStatus() }}</p>
        @if (shownProducts().length) {
          <ul
            class="mt-2 max-h-72 overflow-y-auto rounded-lg border border-stone-900/10 bg-white"
            aria-label="Foods found"
          >
            @for (found of shownProducts(); track found.product.id) {
              <li>
                <button
                  class="relative w-full px-3 py-2 text-left hover:bg-teal-50 focus-visible:bg-teal-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-700"
                  type="button"
                  (click)="addIngredient(found.product)"
                >
                  <span class="block font-extrabold"
                    ><span class="sr-only">Add </span>{{ found.product.name }}</span
                  >
                  <span class="text-xs font-semibold text-stone-500">{{ found.nutrition }}</span>
                </button>
              </li>
            }
          </ul>
        }
      </div>

      <p class="sr-only" role="status">
        @if (nutrition(); as nutrition) {
          Per portion: {{ nutrition.portionCalories }}, {{ nutrition.portionMacros }}
        }
      </p>
      @if (nutrition(); as nutrition) {
        <div
          class="rounded-lg border border-teal-800/15 bg-teal-50 px-4 py-3 text-teal-950"
          data-test="recipe-form-nutrition"
        >
          <p class="text-xs font-extrabold tracking-widest text-teal-700">
            PER PORTION · {{ nutrition.portionWeight }}
          </p>
          <p class="mt-1 text-2xl font-black">{{ nutrition.portionCalories }}</p>
          <p class="mt-1 text-sm font-semibold">{{ nutrition.portionMacros }}</p>
          @if (nutrition.total; as total) {
            <p class="mt-2 border-t border-teal-800/15 pt-2 text-sm font-semibold">
              Whole recipe: {{ total }}
            </p>
          }
        </div>
      }

      @if (ingredientsError(); as error) {
        <p
          id="recipe-ingredients-error"
          class="rounded-lg border border-red-500/30 bg-red-50 px-3 py-2.5 text-sm font-bold text-red-800"
          role="alert"
        >
          {{ error }}
        </p>
      }
      @if (saveFailed()) {
        <p
          class="rounded-lg border border-red-500/30 bg-red-50 px-3 py-2.5 text-sm font-bold text-red-800"
          role="alert"
        >
          The recipe could not be saved. Please try again.
        </p>
      }

      <p class="sr-only" role="status">{{ recipeForm().submitting() ? 'Saving…' : '' }}</p>
      <div class="grid grid-cols-2 gap-3">
        <button
          class="min-h-10 rounded-lg border border-stone-900/15 bg-white px-4 text-sm font-black text-stone-900 hover:border-teal-700/45 hover:bg-teal-50"
          type="button"
          (click)="cancelled.emit()"
        >
          Cancel
        </button>
        <!-- aria-disabled keeps the button reachable: pressing it again leads back to the error. -->
        <button
          class="min-h-10 rounded-lg bg-teal-700 px-4 text-sm font-black text-white hover:bg-teal-800 aria-disabled:bg-stone-200 aria-disabled:text-stone-600"
          type="submit"
          [attr.aria-disabled]="saveRefused() || recipeForm().submitting() ? true : null"
        >
          {{ recipeForm().submitting() ? 'Saving…' : 'Save recipe' }}
        </button>
      </div>
    </form>
  `,
})
export class RecipeFormComponent {
  /** The recipe to edit; none to create one. */
  readonly recipe = input<Recipe>();
  readonly saved = output<void>();
  readonly cancelled = output<void>();

  protected readonly state = inject(DailyNutritionState);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly draft = linkedSignal<RecipeDraft>(() => {
    const { name, portions, ingredients } = this.recipe() ?? {
      name: '',
      portions: 1,
      ingredients: [],
    };
    return { name, portions, ingredients: ingredients.map((ingredient) => ({ ...ingredient })) };
  });

  protected readonly recipeForm = form(
    this.draft,
    (path) => {
      validate(path.name, ({ value }) =>
        value().trim() ? undefined : { kind: 'required', message: 'Give the recipe a name.' },
      );
      maxLength(path.name, 100, { message: 'Keep the name to 100 characters or fewer.' });
      const portions = { message: PORTIONS_ERROR };
      required(path.portions, portions);
      min(path.portions, 1, portions);
      max(path.portions, 100, portions);
      validate(path.portions, ({ value }) =>
        Number.isInteger(value()) ? undefined : { kind: 'integer', message: PORTIONS_ERROR },
      );
      minLength(path.ingredients, 1, {
        message: 'Add at least one ingredient to save this recipe.',
      });
      applyEach(path.ingredients, (ingredient) => {
        validate(ingredient.grams, ({ value }) => {
          const grams = value() ?? 0;
          return grams > 0 && grams <= MAXIMUM_GRAMS
            ? undefined
            : { kind: 'grams', message: GRAMS_ERROR };
        });
      });
    },
    {
      submission: {
        action: () => this.save(),
        onInvalid: () => this.showErrors(),
      },
    },
  );

  protected readonly saveFailed = signal(false);

  /** Errors wait for a first refused save: shown on blur, they would move the pressed button. */
  private readonly saveAttempted = signal(false);

  protected readonly nameError = computed(() => this.shownError(this.recipeForm.name()));
  protected readonly portionsError = computed(() =>
    this.shownError(this.recipeForm.portions(), PORTIONS_ERROR),
  );
  protected readonly ingredientsError = computed(() =>
    this.shownError(this.recipeForm.ingredients()),
  );
  protected readonly gramsErrors = computed(() =>
    this.draft().ingredients.map((_, index) =>
      this.shownError(this.recipeForm.ingredients[index].grams(), GRAMS_ERROR),
    ),
  );
  protected readonly saveRefused = computed(
    () => this.saveAttempted() && this.recipeForm().invalid(),
  );

  private readonly isSearching = computed(
    () =>
      this.state.isLoading() ||
      this.state.searchSignal().toLocaleLowerCase() !== this.state.searchLowerCase(),
  );

  private readonly foundProducts = computed<ReadonlyArray<Product>>(() => {
    if (!this.state.searchSignal().trim() || this.isSearching()) return [];
    const added = new Set(this.draft().ingredients.map(({ product }) => product.id));
    return this.state
      .filteredProducts()
      .filter((product) => !added.has(product.id) && isIngredientFood(product));
  });

  protected readonly shownProducts = computed(() =>
    this.foundProducts()
      .slice(0, MAXIMUM_FOUND_PRODUCTS)
      .map((product) => ({ product, nutrition: this.per100gLabel(product) })),
  );

  protected readonly searchStatus = computed(() => {
    if (!this.state.searchSignal().trim()) return '';
    if (this.isSearching()) return 'Searching…';
    const count = this.foundProducts().length;
    if (count > MAXIMUM_FOUND_PRODUCTS)
      return `First ${MAXIMUM_FOUND_PRODUCTS} of ${count} foods found`;
    return count ? `${count} food${count === 1 ? '' : 's'} found` : 'No other food found';
  });

  protected readonly nutrition = computed(() => {
    const recipe = this.toRecipe();
    if (!recipe.ingredients.length || this.recipeForm.portions().invalid()) return undefined;

    const grams = recipe.ingredients.reduce((total, ingredient) => total + ingredient.grams, 0);
    const portion = this.state.recipeNutrition(recipe, 1);
    const total = this.state.recipeNutrition(recipe, recipe.portions);
    return {
      portionWeight: amountLabel(grams / recipe.portions, 'g'),
      portionCalories: amountLabel(portion.calories, 'kcal'),
      portionMacros: macrosLabel(portion),
      total:
        recipe.portions === 1
          ? ''
          : `${amountLabel(total.calories, 'kcal')} · ${macrosLabel(total)}`,
    };
  });

  constructor() {
    afterNextRender(() => this.recipeForm.name().focusBoundControl());
  }

  protected per100gLabel(product: Product): string {
    const { calories, carbs } = this.state.nutritionPer100g(product);
    return `${amountLabel(calories, 'kcal')} · ${amountLabel(carbs, 'g')} carbs per 100 g`;
  }

  protected addIngredient(product: Product): void {
    this.draft.update((draft) => ({
      ...draft,
      ingredients: [...draft.ingredients, { product, grams: DEFAULT_GRAMS }],
    }));
    this.state.setSearchTerm('');
    // The pressed button is gone: go on with the amount of the new ingredient.
    afterNextRender(
      () =>
        this.recipeForm.ingredients[this.draft().ingredients.length - 1]
          .grams()
          .focusBoundControl(),
      { injector: this.injector },
    );
  }

  protected removeIngredient(productId: Product['id']): void {
    this.draft.update((draft) => ({
      ...draft,
      ingredients: draft.ingredients.filter(({ product }) => product.id !== productId),
    }));
    this.searchInput().nativeElement.focus();
  }

  private showErrors(): void {
    this.saveAttempted.set(true);
    // Once the errors are in the page, so that the focused field is read with its error.
    afterNextRender(
      () => {
        const [error] = this.recipeForm().errorSummary();
        if (error?.kind === 'minLength') this.searchInput().nativeElement.focus();
        else error?.fieldTree().focusBoundControl();
      },
      { injector: this.injector },
    );
  }

  /** `fallback` is for what the browser cannot read as a number: that error has no message. */
  private shownError(
    field: { errors(): ReadonlyArray<{ readonly message?: string }> },
    fallback = '',
  ): string {
    const [error] = this.saveAttempted() ? field.errors() : [];
    return error ? (error.message ?? fallback) : '';
  }

  private async save(): Promise<undefined> {
    this.saveFailed.set(false);
    try {
      await this.state.saveRecipe({
        id: this.recipe()?.id ?? crypto.randomUUID(),
        ...this.toRecipe(),
      });
      // Cancelled while saving: there is no form left to close.
      if (!this.destroyRef.destroyed) this.saved.emit();
    } catch (error) {
      console.error(error);
      this.saveFailed.set(true);
    }
  }

  private toRecipe(): Omit<Recipe, 'id'> {
    const { name, portions, ingredients } = this.draft();
    return {
      name: name.trim(),
      portions: portions ?? 0,
      ingredients: ingredients.map(({ product, grams }) => ({ product, grams: grams ?? 0 })),
    };
  }
}
