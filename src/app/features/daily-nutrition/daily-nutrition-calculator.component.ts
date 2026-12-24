import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { Nutrition, Product, ProductId } from '../../services/product.model';
import { TargetStatusCardComponent } from '../../shared/ui/target-status-card.component';
import { DailyNutritionState, DailyNutritionStatus } from './+state/daily-nutrition-state';
import { DailyFoodRowComponent } from './daily-food-row.component';
import { RecipeFormComponent } from './recipe-form.component';
import { RecipeRowComponent } from './recipe-row.component';
import { Recipe } from './recipe.service';

interface GoalStatusCard {
  key: 'calories' | 'protein' | 'fat' | 'carbs' | 'sugar';
  label: string;
  goalValue: string;
  currentValue: string;
  progress: number;
  progressDetail: string;
  progressColor: string;
  textColor: string;
  detail: string;
  classes: string;
}

interface DailyFoodRowViewModel {
  readonly product: Product;
  readonly nutrition: Nutrition;
  readonly quantity: number;
  readonly total: Nutrition;
}

interface RecipeRowViewModel {
  readonly recipe: Recipe;
  readonly portions: number;
  readonly nutrition: Nutrition;
}

interface NutritionStatus {
  state: 'under target' | 'on target' | 'over target';
  detail: string;
  progress: number;
}

const HOST_BINDINGS = { class: 'block' };

@Component({
  selector: 'app-daily-nutrition-calculator',
  imports: [
    DailyFoodRowComponent,
    RecipeFormComponent,
    RecipeRowComponent,
    TargetStatusCardComponent,
  ],
  host: HOST_BINDINGS,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="grid gap-5"
      aria-labelledby="daily-nutrition-title"
      data-test="daily-nutrition-calculator"
    >
      <section
        class="grid items-center gap-6 rounded-lg border border-stone-900/10 bg-white/90 p-4 shadow-xl shadow-stone-900/5 lg:grid-cols-[minmax(260px,1fr)_minmax(280px,0.8fr)_minmax(250px,360px)] lg:p-6"
        data-test="daily-settings"
      >
        <div>
          <p class="mb-2 text-xs font-extrabold tracking-widest text-teal-700 uppercase">
            Everyday nutrition
          </p>
          <h1
            id="daily-nutrition-title"
            class="max-w-[720px] text-4xl leading-none font-black text-balance sm:text-6xl"
          >
            Daily fuel calculator
          </h1>
          <p class="mt-3 max-w-2xl font-semibold text-stone-600">
            Set your calorie target and body mass, then build a day from food amounts in grams.
          </p>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Daily nutrition settings">
          <label class="grid gap-2 text-sm font-bold text-stone-600" data-test="calorie-target">
            <span>BMR (kcal)</span>
            <input
              class="min-h-11 rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
              data-test="calorie-target-input"
              type="number"
              min="0"
              max="10000"
              step="50"
              [value]="calorieTarget()"
              (input)="setCalorieTarget($event)"
            />
          </label>

          <label class="grid gap-2 text-sm font-bold text-stone-600" data-test="body-mass">
            <span>Body mass (kg)</span>
            <input
              class="min-h-11 rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
              data-test="body-mass-input"
              type="number"
              min="0"
              max="500"
              step="0.1"
              [value]="bodyMassKg()"
              (input)="setBodyMass($event)"
            />
          </label>
        </div>

        <app-target-status-card
          dataTest="daily-calorie-status"
          [state]="calorieStatus().state"
          [currentLabel]="calorieLabels().current"
          [goalLabel]="calorieLabels().goal"
          [detailLabel]="calorieStatus().detail"
          [progress]="calorieStatus().progress"
          progressLabel="Daily calorie target progress"
        />
      </section>

      <section
        class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Daily macro goals"
        data-test="macro-goals"
      >
        @for (card of goalStatusCards(); track card.key) {
          <article [class]="card.classes" [attr.data-test]="card.key + '-goal'">
            <div>
              <div class="flex items-end justify-between gap-4">
                <span [class]="'text-xs font-extrabold uppercase ' + card.textColor">{{
                  card.label
                }}</span>

                <strong [class]="'text-base font-extrabold uppercase ' + card.textColor"
                  >{{ card.currentValue }}
                  @if (card.goalValue) {
                    <span class="text-xs"> / {{ card.goalValue }}</span>
                  }
                </strong>
              </div>
              <div class="flex items-end">
                <small class="ml-auto font-bold text-stone-500">{{ card.detail }}</small>
              </div>
            </div>
            <progress
              [class]="
                'h-2 w-full overflow-hidden rounded-full accent-teal-700 [&::-webkit-progress-bar]:bg-gray-200 ' +
                card.progressColor
              "
              [value]="card.progress"
              max="100"
              [aria-label]="'Daily ' + card.label + ' target progress'"
            ></progress>
            <small class="font-bold text-stone-500">{{ card.progressDetail }}</small>
          </article>
        }
      </section>

      <p
        class="rounded-lg border border-teal-800/15 bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-950"
        data-test="goal-formula"
      >
        Protein is 2 g/kg, sugar and fat are both 1 g/kg. Their calories are reserved first;
        carbohydrates fill the calories remaining in the 90–100% target range.
      </p>

      <p class="sr-only" role="status">{{ recipeMessage() }}</p>
      @if (recipeForm(); as form) {
        <app-recipe-form
          [recipe]="form.recipe"
          (saved)="closeRecipeForm('Recipe saved.')"
          (cancelled)="closeRecipeForm()"
        />
      } @else {
        <section
          class="min-w-0 rounded-lg border border-stone-900/10 bg-white/90 p-4 shadow-xl shadow-stone-900/5 lg:p-5"
          aria-labelledby="daily-food-plan-title"
          data-test="daily-food-plan"
        >
          <div class="mb-4 flex items-center justify-between gap-4">
            <div>
              <p class="mb-2 text-xs font-extrabold tracking-widest text-teal-700 uppercase">
                Quantities in grams
              </p>
              <h2 #dayTitle id="daily-food-plan-title" class="text-2xl font-black" tabindex="-1">
                Build your day
              </h2>
            </div>
            <button
              class="min-h-10 rounded-lg border border-stone-900/15 bg-white px-4 font-black text-stone-900 hover:border-teal-700/45 hover:bg-teal-50"
              data-test="reset-daily-plan"
              type="button"
              (click)="resetPlan()"
            >
              Reset
            </button>
          </div>

          <div
            class="mb-3 grid max-w-md grid-cols-2 gap-1 rounded-lg bg-stone-100 p-1"
            role="group"
            aria-label="Foods or recipes"
          >
            <button
              [class]="tabClasses().foods"
              type="button"
              [attr.aria-pressed]="activeTab() === 'foods'"
              (click)="activeTab.set('foods')"
            >
              Foods
            </button>
            <button
              [class]="tabClasses().recipes"
              type="button"
              [attr.aria-pressed]="activeTab() === 'recipes'"
              (click)="activeTab.set('recipes')"
            >
              Recipes ({{ recipes().length }})
            </button>
          </div>

          <div class="relative mb-3 max-w-md">
            <input
              class="min-h-11 w-full placeholder:text-stone-500 rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-hidden focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
              type="search"
              [attr.aria-label]="activeTab() === 'foods' ? 'Search food' : 'Search recipes'"
              [placeholder]="activeTab() === 'foods' ? 'Search food...' : 'Search recipes…'"
              (input)="setSearch($event)"
              [value]="activeTab() === 'foods' ? searchSignal() : recipeSearch()"
            />
            @if (activeTab() === 'foods' && isLoading()) {
              <svg
                class="absolute top-3 right-8 size-5 animate-spin text-teal-600"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  class="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  stroke-width="4"
                ></circle>
                <path
                  class="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
            }
          </div>

          @if (recipesError(); as error) {
            <p
              class="mb-3 rounded-lg border border-red-500/30 bg-red-50 px-3 py-2.5 text-sm font-bold text-red-800"
              role="alert"
            >
              {{ error }}
            </p>
          }
          @if (activeTab() === 'foods') {
            <p class="mb-3 text-sm font-semibold text-stone-500">
              Nutrition reference values shown for every food are per 100 g.
            </p>

            <div class="grid gap-3" role="list" aria-label="Everyday food library">
              @for (row of productRows(); track row.product.id) {
                <app-daily-food-row
                  role="listitem"
                  [product]="row.product"
                  [nutrition]="row.nutrition"
                  [quantity]="row.quantity"
                  [total]="row.total"
                  (quantityChange)="setQuantity(row.product.id, $event)"
                  (favoriteClicked)="favoriteClicked(row.product.id)"
                />
              }
            </div>
          } @else {
            <p class="sr-only" role="status">
              {{
                recipeSearch().trim()
                  ? recipeRows().length + ' of ' + recipes().length + ' recipes found'
                  : ''
              }}
            </p>
            @if (recipeRows().length) {
              <div class="grid gap-3 lg:grid-cols-2" role="list" aria-label="Your recipes">
                @for (row of recipeRows(); track row.recipe.id) {
                  <app-recipe-row
                    role="listitem"
                    [recipe]="row.recipe"
                    [portions]="row.portions"
                    [nutrition]="row.nutrition"
                    (portionsChange)="setRecipePortions(row.recipe.id, $event)"
                    (editClicked)="openRecipeForm(row.recipe)"
                    (deleteClicked)="deleteRecipe(row.recipe)"
                  />
                }
              </div>
            } @else if (!recipesLoadFailed()) {
              <p class="text-sm font-semibold text-stone-500">
                {{
                  recipesLoading()
                    ? 'Loading your recipes…'
                    : recipes().length
                      ? 'No recipe matches your search.'
                      : 'No recipe yet.'
                }}
              </p>
            }
            <button
              class="mt-3 min-h-10 w-full rounded-lg bg-teal-700 px-4 text-sm font-black text-white hover:bg-teal-800"
              type="button"
              (click)="openRecipeForm()"
            >
              + New recipe
            </button>
          }
        </section>
      }
    </section>
  `,
})
export class DailyNutritionCalculatorComponent {
  protected readonly state = inject(DailyNutritionState);

  private readonly injector = inject(Injector);
  private readonly dayTitle = viewChild<ElementRef<HTMLElement>>('dayTitle');

  protected readonly activeTab = signal<'foods' | 'recipes'>('foods');
  /** The open recipe form, with the recipe it edits if any. */
  protected readonly recipeForm = signal<{ readonly recipe?: Recipe } | undefined>(undefined);
  private readonly deleteFailed = signal(false);
  /** What just happened to a recipe, for screen readers. */
  protected readonly recipeMessage = signal('');

  protected readonly recipes = this.state.recipes;
  protected readonly recipesLoadFailed = this.state.recipesLoadFailed;
  protected readonly recipesLoading = this.state.recipesLoading;
  protected readonly recipeSearch = this.state.recipeSearch;
  protected readonly filteredProducts = this.state.filteredProducts;
  protected readonly calorieTarget = this.state.calorieTarget;
  protected readonly bodyMassKg = this.state.bodyMassKg;
  protected readonly goals = this.state.goals;
  protected readonly totals = this.state.totals;
  protected readonly searchSignal = this.state.searchSignal;
  protected readonly isLoading = this.state.isLoading;

  protected readonly favoriteClicked = this.state.favoriteClicked.bind(this.state);

  protected readonly calorieLabels = computed(() => ({
    current: this.format(this.totals().calories, 'kcal', 0),
    goal: this.format(this.goals().calorieMinimum, 'kcal', 0),
  }));

  protected readonly calorieStatus = computed<NutritionStatus>(() => {
    return this.computeStatus(this.state.calorieStatus());
  });

  protected readonly proteinStatus = computed<NutritionStatus>(() => {
    return this.computeStatus(this.state.proteinStatus());
  });

  protected readonly fatStatus = computed<NutritionStatus>(() => {
    return this.computeStatus(this.state.fatStatus());
  });

  protected readonly carbsStatus = computed<NutritionStatus>(() => {
    return this.computeStatus(this.state.carbsStatus());
  });

  protected readonly sugarStatus = computed<NutritionStatus>(() => {
    return this.computeStatus(this.state.sugarStatus());
  });

  protected readonly goalStatusCards = computed<ReadonlyArray<GoalStatusCard>>(() => {
    const goals = this.goals();
    const totals = this.totals();

    return [
      {
        key: 'protein',
        label: 'Protein',
        goalValue: `${this.format(goals.proteinGrams, 'g', 1)}`,
        currentValue: `${this.format(totals.protein, 'g', 1)}`,
        detail: '(2 g/kg body mass)',
        progress: this.proteinStatus().progress,
        progressDetail: this.proteinStatus().detail,
        progressColor: '[&::-webkit-progress-value]:bg-teal-600',
        textColor: 'text-teal-600',
        classes: this.goalCardClasses('teal-600'),
      },
      {
        key: 'fat',
        label: 'Fat',
        goalValue: `${this.format(goals.fatGrams, 'g', 1)}`,
        currentValue: `${this.format(totals.fat, 'g', 1)}`,
        detail: `(1 g/kg body mass)`,
        progress: this.fatStatus().progress,
        progressDetail: this.fatStatus().detail,
        progressColor: '[&::-webkit-progress-value]:bg-amber-600',
        textColor: 'text-amber-600',
        classes: this.goalCardClasses('amber-500'),
      },
      {
        key: 'sugar',
        label: 'Sugar',
        goalValue: `${this.format(goals.sugarGrams, 'g', 1)}`,
        currentValue: `${this.format(totals.sugar, 'g', 1)}`,
        detail: `(1 g/kg body mass)`,
        progress: this.sugarStatus().progress,
        progressDetail: this.sugarStatus().detail,
        progressColor: '[&::-webkit-progress-value]:bg-orange-600',
        textColor: 'text-orange-600',
        classes: this.goalCardClasses('orange-500'),
      },
      {
        key: 'carbs',
        label: 'Carbohydrates',
        goalValue: this.formatRange(goals.carbohydrateMinimum, goals.carbohydrateMaximum, 'g', 1),
        currentValue: `${this.format(totals.carbs, 'g', 1)}`,
        detail: '(Calories left)',
        progress: this.carbsStatus().progress,
        progressDetail: '',
        progressColor: '[&::-webkit-progress-value]:bg-emerald-600',
        textColor: 'text-emerald-600',
        classes: this.goalCardClasses('emerald-700'),
      },
    ];
  });

  protected readonly productRows = computed<ReadonlyArray<DailyFoodRowViewModel>>(() =>
    this.filteredProducts().map((product) => ({
      product,
      nutrition: this.state.nutritionPer100g(product),
      quantity: this.state.quantity(product.id),
      total: this.state.selectedNutrition(product),
    })),
  );

  protected readonly recipeRows = computed<ReadonlyArray<RecipeRowViewModel>>(() =>
    this.state.filteredRecipes().map((recipe) => {
      const portions = this.state.recipePortions(recipe.id);
      return { recipe, portions, nutrition: this.state.recipeNutrition(recipe, portions || 1) };
    }),
  );

  protected readonly recipesError = computed(() => {
    if (this.state.recipesLoadFailed())
      return 'Your recipes could not be loaded, and are not counted in your day. Reload the page to try again.';
    if (this.deleteFailed()) return 'The recipe could not be deleted. Please try again.';
    return this.state.someRecipesUnreadable() ? 'Some of your recipes could not be read.' : '';
  });

  protected readonly tabClasses = computed(() => {
    const base = 'min-h-9 rounded-md border px-3 text-sm font-black';
    const active = `${base} border-teal-700 bg-white text-teal-700`;
    const inactive = `${base} border-transparent text-stone-600 hover:text-stone-900`;

    return {
      foods: this.activeTab() === 'foods' ? active : inactive,
      recipes: this.activeTab() === 'recipes' ? active : inactive,
    };
  });

  protected setCalorieTarget(event: Event): void {
    this.state.setCalorieTarget(this.inputValue(event));
  }

  protected setBodyMass(event: Event): void {
    this.state.setBodyMass(this.inputValue(event));
  }

  protected setQuantity(productId: ProductId, value: string | number): void {
    this.state.setQuantity(productId, value);
  }

  protected setRecipePortions(recipeId: Recipe['id'], value: string): void {
    this.state.setRecipePortions(recipeId, value);
  }

  protected openRecipeForm(recipe?: Recipe): void {
    this.state.setSearchTerm(''); // the form uses the same search, for its ingredients
    this.deleteFailed.set(false);
    this.recipeMessage.set('');
    this.recipeForm.set({ recipe });
  }

  protected closeRecipeForm(message = ''): void {
    this.recipeMessage.set(message);
    this.state.setRecipeSearchTerm(''); // it could hide the saved recipe
    this.state.setSearchTerm('');
    this.recipeForm.set(undefined);
    afterNextRender(() => this.dayTitle()?.nativeElement.focus(), { injector: this.injector });
  }

  protected async deleteRecipe({ id, name }: Recipe): Promise<void> {
    if (!confirm(`Delete the recipe "${name}"? This cannot be undone.`)) return;

    this.deleteFailed.set(false);
    this.recipeMessage.set('');
    // The row goes before the server answers, with its focused button.
    this.dayTitle()?.nativeElement.focus();
    try {
      await this.state.deleteRecipe(id);
      this.recipeMessage.set('Recipe deleted.');
    } catch (error) {
      console.error(error);
      this.deleteFailed.set(true);
    }
  }

  protected setSearch(event: Event): void {
    if (this.activeTab() === 'foods') this.state.setSearchTerm(this.inputValue(event));
    else this.state.setRecipeSearchTerm(this.inputValue(event));
  }

  protected resetPlan(): void {
    this.state.resetPlan();
  }

  private goalCardClasses(toneClass: string): string {
    return `grid min-h-36 content-between gap-3 rounded-lg border border-stone-900/10 bg-white p-4 shadow-sm border-t-4 border-t-${toneClass}`;
  }

  private inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  private formatRange(
    minimum: number,
    maximum: number,
    unit: string,
    maximumFractionDigits: number,
  ): string {
    const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits });

    return `${formatter.format(minimum)}–${formatter.format(maximum)} ${unit}`;
  }

  private computeStatus(status: DailyNutritionStatus): NutritionStatus {
    const suffix =
      status.state === 'under target'
        ? 'to the target range'
        : status.state === 'over target'
          ? 'above target'
          : 'available in the range';

    const type = status.type === 'calories' ? 'kcal' : 'g';

    return {
      ...status,
      detail: `${this.format(status.toBoundary, type, 0)} ${suffix}`,
    };
  }

  private format(value: number, unit: string, maximumFractionDigits: number): string {
    return `${new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value)} ${unit}`;
  }
}
