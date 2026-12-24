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
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { applyEach, form, FormField, submit, validate } from '@angular/forms/signals';
import { Nutrition, Product, ProductId } from '../../../services/product.model';
import {
  addNutrition,
  EMPTY_NUTRITION,
  ProductService,
  scaleNutrition,
} from '../../../services/product.service';
import { searchByName } from '../+state/search-by-name';
import {
  formatAmount,
  formatMacros,
  isIngredientGrams,
  isPortionCount,
  Recipe,
  totalGrams,
} from './recipe';
import { RecipeService } from './recipe.service';

interface IngredientDraft {
  readonly foodId: ProductId;
  readonly name: string;
  readonly grams: number | null;
  /** Kept while the amount is cleared and typed again. */
  readonly per100g: Nutrition;
}

interface RecipeDraft {
  readonly name: string;
  readonly portions: number | null;
  readonly ingredients: IngredientDraft[];
}

const MAX_FOODS_SHOWN = 20;

@Component({
  selector: 'app-recipe-form',
  imports: [FormField],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="grid gap-4 rounded-lg border border-stone-900/10 bg-white/90 p-4 shadow-xl shadow-stone-900/5 lg:p-5"
      aria-labelledby="recipe-form-title"
      novalidate
      (submit)="$event.preventDefault(); save()"
    >
      <div>
        <p class="mb-2 text-xs font-extrabold tracking-widest text-teal-700 uppercase">
          {{ recipe() ? 'Recipe' : 'New recipe' }}
        </p>
        <h2 id="recipe-form-title" class="text-2xl font-black">
          {{ recipe() ? 'Edit recipe' : 'Create a recipe' }}
        </h2>
      </div>

      <div class="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
        <label class="grid gap-2 text-sm font-bold text-stone-600">
          <span>Name</span>
          <input
            type="text"
            [class]="inputClasses"
            [formField]="form.name"
            [attr.aria-invalid]="refused() && form.name().invalid()"
          />
        </label>
        <label class="grid gap-2 text-sm font-bold text-stone-600">
          <span>Portions</span>
          <input
            type="number"
            [class]="inputClasses"
            [formField]="form.portions"
            [attr.aria-invalid]="refused() && form.portions().invalid()"
          />
        </label>
      </div>

      <h3 class="font-black">Ingredients</h3>
      <ul class="grid gap-3 empty:hidden" role="list" aria-label="Ingredients">
        @for (ingredient of form.ingredients; track ingredient().value().foodId) {
          @let food = ingredient().value();
          <li
            class="flex items-center gap-3 rounded-lg border border-stone-900/10 bg-white px-3 py-2"
          >
            <div class="min-w-0 flex-1">
              <strong class="block text-sm font-black wrap-anywhere">{{ food.name }}</strong>
              <small class="text-xs font-semibold text-stone-500">{{ per100gLabel(food) }}</small>
            </div>
            <div class="relative w-22 shrink-0">
              <input
                type="number"
                step="any"
                [class]="inputClasses + ' pr-7'"
                [formField]="ingredient.grams"
                [attr.aria-label]="food.name + ' amount in grams'"
                [attr.aria-invalid]="refused() && ingredient.grams().invalid()"
              />
              <span
                class="pointer-events-none absolute top-3 right-3 font-bold text-stone-500"
                aria-hidden="true"
                >g</span
              >
            </div>
            <button
              type="button"
              class="size-10 shrink-0 rounded-lg border border-stone-900/15 bg-white text-xl font-black hover:border-teal-700/45 hover:bg-teal-50"
              [attr.aria-label]="'Remove ' + food.name"
              (click)="remove(food.foodId)"
            >
              ×
            </button>
          </li>
        }
      </ul>
      @if (!form.ingredients.length) {
        <div class="rounded-lg border border-dashed border-stone-900/25 p-4 text-center">
          <p class="font-black text-stone-600">No ingredient yet</p>
          <p class="text-sm font-semibold text-stone-500">Search a food to add it in grams.</p>
        </div>
      }

      <div class="grid gap-2">
        <input
          #foodSearch
          type="search"
          placeholder="+ Add an ingredient…"
          aria-label="Add an ingredient"
          [class]="inputClasses"
          [value]="search()"
          (input)="search.set($any($event.target).value)"
          (keydown.enter)="$event.preventDefault()"
        />
        <p
          class="text-sm font-semibold text-stone-600 empty:absolute"
          role="status"
          [textContent]="searchStatus()"
        ></p>
        <ul class="grid gap-1 empty:hidden" role="list" aria-label="Foods to add">
          @for (food of foundFoods(); track food.id) {
            <li>
              <button
                type="button"
                class="min-h-10 w-full rounded-lg px-3 text-left font-bold hover:bg-teal-50"
                (click)="add(food)"
              >
                {{ food.name }}
              </button>
            </li>
          }
        </ul>
      </div>

      @if (summary(); as summary) {
        <section
          class="rounded-lg border border-teal-700/20 bg-teal-50 p-4 font-bold text-teal-950"
          aria-label="Recipe nutrition"
        >
          <p class="text-xs font-extrabold tracking-widest text-teal-700 uppercase">
            Per portion · <span class="normal-case">{{ summary.grams }}</span>
          </p>
          <p class="text-2xl font-black">{{ summary.calories }}</p>
          <p class="text-sm">{{ summary.macros }}</p>
          @if (summary.wholeRecipe) {
            <p class="mt-2 text-sm">Whole recipe: {{ summary.wholeRecipe }}</p>
          }
        </section>
      }

      <div>
        <span class="sr-only" role="status">{{ form().submitting() ? 'Saving…' : '' }}</span>
        <div role="alert">
          @if (messages().length) {
            <div
              class="mb-4 grid gap-1 rounded-lg border border-red-500/30 bg-red-50 px-3 py-2 text-sm font-bold text-red-800"
            >
              @for (message of messages(); track $index) {
                <p>{{ message }}</p>
              }
            </div>
          }
        </div>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            class="min-h-10 rounded-lg border border-stone-900/15 bg-white px-4 font-black hover:border-teal-700/45 hover:bg-teal-50 disabled:opacity-50"
            [disabled]="form().submitting()"
            (click)="closed.emit()"
          >
            Cancel
          </button>
          <button
            type="submit"
            class="min-h-10 rounded-lg bg-teal-700 px-4 font-black text-white hover:bg-teal-800"
          >
            {{ form().submitting() ? 'Saving…' : 'Save recipe' }}
          </button>
        </div>
      </div>
    </form>
  `,
})
export class RecipeFormComponent {
  private readonly productService = inject(ProductService);
  private readonly recipeService = inject(RecipeService);
  private readonly injector = inject(Injector);
  private readonly foodSearch = viewChild.required<ElementRef<HTMLElement>>('foodSearch');

  /** The recipe to edit; a new one is created without it. */
  readonly recipe = input<Recipe>();
  readonly closed = output<void>();

  protected readonly inputClasses =
    'min-h-11 w-full rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none placeholder:text-stone-600 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15 aria-invalid:not-focus:border-red-800';

  // One id per opened form: saving again after a failure never creates a second recipe.
  private readonly recipeId = computed(() => this.recipe()?.id ?? crypto.randomUUID());
  private readonly draft = linkedSignal<RecipeDraft>(() => toDraft(this.recipe()));
  protected readonly form = form(this.draft, (recipe) => {
    validate(recipe.name, ({ value }) =>
      value().trim() ? undefined : { kind: 'name', message: 'Name this recipe to save it.' },
    );
    validate(recipe.portions, ({ value }) =>
      isPortionCount(value())
        ? undefined
        : { kind: 'portions', message: 'Portions must be a whole number from 1 to 100.' },
    );
    validate(recipe.ingredients, ({ value }) =>
      value().length
        ? undefined
        : { kind: 'ingredients', message: 'Add at least one ingredient to save this recipe.' },
    );
    applyEach(recipe.ingredients, (ingredient) =>
      validate(ingredient.grams, ({ value, valueOf }) =>
        isIngredientGrams(value())
          ? undefined
          : {
              kind: 'grams',
              message: `Enter an amount for ${valueOf(ingredient.name)}, up to 5,000 g.`,
            },
      ),
    );
  });

  protected readonly refused = signal(false);
  private readonly saveFailed = signal(false);
  protected readonly messages = computed(() => [
    ...(this.refused()
      ? this.form()
          .errorSummary()
          .map(({ message }) => message ?? 'Portions and amounts must be numbers.')
      : []),
    ...(this.saveFailed() ? ['This recipe could not be saved. Try again.'] : []),
  ]);

  protected readonly search = signal('');
  /** From the first search on, so that the catalog is read once per form at most. */
  private readonly needsFoods = linkedSignal<string, true | undefined>({
    source: this.search,
    computation: (search, previous) => previous?.value ?? (search.trim() ? true : undefined),
  });
  private readonly foodsResource = rxResource({
    params: this.needsFoods,
    stream: () => this.productService.everydayFoods(),
  });
  protected readonly foundFoods = computed(() => {
    if (!this.search().trim()) return [];
    // Favorites stay available when the catalog does not load.
    const catalog = this.foodsResource.hasValue() ? this.foodsResource.value() : [];
    const foods = new Map(
      [...catalog, ...this.productService.dailyProducts()].map((food) => [food.id, food]),
    );
    return searchByName([...foods.values()], this.search()).slice(0, MAX_FOODS_SHOWN);
  });
  protected readonly searchStatus = computed(() => {
    const { length } = this.foundFoods();
    if (!this.search().trim()) return '';
    if (length === MAX_FOODS_SHOWN) return `First ${length} foods shown, keep typing to narrow`;
    if (length) return `${length} ${length === 1 ? 'food' : 'foods'} found`;
    if (this.foodsResource.error()) return 'Foods could not be loaded.';
    return this.foodsResource.isLoading() ? 'Searching…' : 'No food found';
  });

  private readonly nutrition = computed(() =>
    this.draft().ingredients.map(ingredientNutrition).reduce(addNutrition, EMPTY_NUTRITION),
  );
  protected readonly summary = computed(() => {
    const { portions, ingredients } = this.draft();
    if (!ingredients.length || !isPortionCount(portions)) return undefined;

    const nutrition = this.nutrition();
    const perPortion = scaleNutrition(nutrition, 1 / portions);
    return {
      grams: formatAmount(totalGrams(ingredients) / portions, 'g'),
      calories: formatAmount(perPortion.calories, 'kcal'),
      macros: formatMacros(perPortion),
      wholeRecipe:
        portions > 1 && `${formatAmount(nutrition.calories, 'kcal')} · ${formatMacros(nutrition)}`,
    };
  });

  constructor() {
    afterNextRender(() => this.form.name().focusBoundControl());
  }

  protected per100gLabel({ per100g }: IngredientDraft): string {
    return `${formatAmount(per100g.calories, 'kcal')} · ${formatAmount(per100g.carbs, 'g')} carbs per 100 g`;
  }

  protected add(food: Product): void {
    const { ingredients } = this.draft();
    const index = ingredients.findIndex(({ foodId }) => foodId === food.id);

    if (index < 0) {
      const { id: foodId, name } = food;
      const per100g = this.productService.calculateNutritionForGrams(food, 100);
      this.refused.set(false);
      this.form.ingredients().value.set([...ingredients, { foodId, name, grams: null, per100g }]);
    }
    this.search.set('');

    const row = index < 0 ? ingredients.length : index;
    afterNextRender(() => this.form.ingredients[row].grams().focusBoundControl(), {
      injector: this.injector,
    });
  }

  protected remove(removedId: ProductId): void {
    this.form
      .ingredients()
      .value.set(this.draft().ingredients.filter(({ foodId }) => foodId !== removedId));
    this.foodSearch().nativeElement.focus();
  }

  protected async save(): Promise<void> {
    this.saveFailed.set(false);
    this.refused.set(this.form().invalid());
    const [error] = this.form().errorSummary();
    if (error?.kind === 'ingredients') this.foodSearch().nativeElement.focus();
    else error?.fieldTree().focusBoundControl();

    await submit(this.form, async () => {
      const { name, portions, ingredients } = this.draft();
      try {
        await this.recipeService.save({
          id: this.recipeId(),
          name: name.trim(),
          portions: portions ?? 1,
          ingredients: ingredients.map((ingredient) => ({
            foodId: ingredient.foodId,
            name: ingredient.name,
            grams: ingredient.grams ?? 0,
            nutrition: ingredientNutrition(ingredient),
          })),
          nutrition: this.nutrition(),
        });
        this.closed.emit();
      } catch {
        this.saveFailed.set(true);
      }
    });
  }
}

function ingredientNutrition({ per100g, grams }: IngredientDraft): Nutrition {
  return scaleNutrition(per100g, (grams ?? 0) / 100);
}

function toDraft(recipe: Recipe | undefined): RecipeDraft {
  return {
    name: recipe?.name ?? '',
    portions: recipe?.portions ?? 1,
    ingredients: (recipe?.ingredients ?? []).map(({ nutrition, ...ingredient }) => ({
      ...ingredient,
      per100g: scaleNutrition(nutrition, 100 / ingredient.grams),
    })),
  };
}
