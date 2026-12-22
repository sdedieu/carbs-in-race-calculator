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
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Product, ProductId, RecipeIngredient } from '../../services/product.model';
import { ProductService } from '../../services/product.service';
import { NutritionValuesComponent } from '../../shared/ui/nutrition-values';
import { DailyNutritionState } from './+state/daily-nutrition-state';

interface RecipeErrors {
  readonly name?: string;
  readonly ingredients?: string;
  readonly portions?: string;
}

const isBetween = (value: number, minimum: number, maximum: number) =>
  value >= minimum && value <= maximum;

@Component({
  selector: 'app-recipe-form',
  imports: [NutritionValuesComponent],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Number fields use [attr.value], their initial value: binding [value] to the signal would clear
  // the field while a number such as "12." is being typed.
  template: `
    <form
      class="grid gap-5 rounded-lg border border-stone-900/10 bg-white p-4"
      aria-labelledby="recipe-form-title"
      novalidate
      (submit)="save($event)"
    >
      <h3 id="recipe-form-title" class="text-xl font-black">
        {{ editedRecipe() ? 'Edit recipe' : 'New recipe' }}
      </h3>

      <label class="grid gap-2 text-sm font-bold text-stone-600">
        <span>Recipe name</span>
        <input
          id="recipe-name"
          [class]="inputClasses"
          type="text"
          autocomplete="off"
          [value]="name()"
          [attr.aria-invalid]="!!shownErrors().name"
          aria-describedby="recipe-name-error"
          (input)="name.set(inputOf($event).value)"
        />
      </label>
      @if (shownErrors().name; as error) {
        <p id="recipe-name-error" role="alert" [class]="errorClasses">{{ error }}</p>
      }

      <fieldset class="grid gap-3">
        <legend class="mb-2 text-sm font-bold text-stone-600">Ingredients</legend>

        <ul class="grid gap-2" aria-label="Recipe ingredients">
          @for (ingredient of ingredients(); track ingredient.foodId) {
            <li class="flex flex-wrap items-center gap-3">
              <span class="min-w-40 flex-1 font-black">{{ ingredient.name }}</span>
              <input
                class="w-28"
                [class]="inputClasses"
                type="number"
                min="1"
                max="5000"
                step="1"
                [id]="gramsInputId(ingredient.foodId)"
                [attr.aria-label]="ingredient.name + ' grams in recipe'"
                [attr.value]="ingredient.grams"
                [attr.aria-invalid]="
                  !!shownErrors().ingredients && ingredient === invalidIngredient()
                "
                aria-describedby="recipe-ingredients-error"
                (input)="setGrams(ingredient.foodId, inputOf($event).valueAsNumber)"
              />
              <span aria-hidden="true">g</span>
              <button
                type="button"
                [class]="secondaryButtonClasses"
                [attr.aria-label]="'Remove ' + ingredient.name"
                (click)="removeIngredient(ingredient.foodId)"
              >
                Remove
              </button>
            </li>
          }
        </ul>
        @if (shownErrors().ingredients; as error) {
          <p id="recipe-ingredients-error" role="alert" [class]="errorClasses">{{ error }}</p>
        }

        <input
          id="recipe-food-search"
          class="w-fit"
          [class]="inputClasses"
          type="search"
          placeholder="Search food..."
          aria-label="Search food to add as an ingredient"
          [attr.aria-invalid]="!!shownErrors().ingredients && !ingredients().length"
          aria-describedby="recipe-ingredients-error"
          [value]="state.searchSignal()"
          (input)="state.setSearchTerm(inputOf($event).value)"
          (keydown.enter)="$event.preventDefault()"
        />
        <p role="status" class="text-sm font-semibold text-stone-500">
          {{ foodsToAdd().length }} foods to choose from
        </p>
        <ul class="flex max-h-60 flex-wrap gap-2 overflow-y-auto" aria-label="Foods to add">
          @for (food of foodsToAdd(); track food.id) {
            <li>
              <button
                type="button"
                [class]="secondaryButtonClasses"
                [attr.aria-label]="'Add ' + food.name"
                (click)="addIngredient(food)"
              >
                <span aria-hidden="true">+</span> {{ food.name }}
              </button>
            </li>
          }
        </ul>
      </fieldset>

      <label class="grid w-fit gap-2 text-sm font-bold text-stone-600">
        <span>Portions</span>
        <input
          class="w-28"
          [class]="inputClasses"
          type="number"
          min="1"
          max="100"
          step="1"
          [attr.value]="portions()"
          [attr.aria-invalid]="!!shownErrors().portions"
          aria-describedby="recipe-portions-error"
          (input)="portions.set(inputOf($event).valueAsNumber)"
        />
      </label>
      @if (shownErrors().portions; as error) {
        <p id="recipe-portions-error" role="alert" [class]="errorClasses">{{ error }}</p>
      }

      @if (recipe()?.nutritionPer100g; as nutrition) {
        <section aria-labelledby="recipe-per-100g">
          <h4 id="recipe-per-100g" class="mb-2 text-sm font-bold text-stone-600">Per 100 g</h4>
          <app-nutrition-values [nutrition]="nutrition" />
        </section>
      }
      @if (portionNutrition(); as nutrition) {
        <section aria-labelledby="recipe-per-portion">
          <h4 id="recipe-per-portion" class="mb-2 text-sm font-bold text-stone-600">Per portion</h4>
          <app-nutrition-values [nutrition]="nutrition" />
        </section>
      }

      @if (catalogue.error()) {
        <p role="alert" [class]="errorClasses">
          The food catalogue could not be loaded.
          <button type="button" [class]="secondaryButtonClasses" (click)="catalogue.reload()">
            Try again
          </button>
        </p>
      }
      @if (saveFailed()) {
        <p role="alert" [class]="errorClasses">The recipe could not be saved. Try again.</p>
      }

      <div class="flex gap-3">
        <button
          type="submit"
          class="min-h-11 rounded-lg bg-teal-700 px-4 font-black text-white hover:bg-teal-800 disabled:opacity-50"
          [disabled]="saving() || !catalogue.hasValue()"
        >
          Save recipe
        </button>
        <button type="button" [class]="secondaryButtonClasses" (click)="closed.emit()">
          Cancel
        </button>
      </div>
    </form>
  `,
})
export class RecipeFormComponent {
  /** The recipe to edit; none to create one. */
  readonly editedRecipe = input<Product>();
  readonly closed = output<void>();

  protected readonly state = inject(DailyNutritionState);
  private readonly productService = inject(ProductService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly catalogue = rxResource({ stream: () => this.productService.catalogue() });
  private readonly foods = computed(() =>
    this.catalogue.hasValue() ? this.catalogue.value() : undefined,
  );

  protected readonly name = linkedSignal(() => this.editedRecipe()?.name ?? '');
  protected readonly ingredients = linkedSignal<ReadonlyArray<RecipeIngredient>>(
    () => this.editedRecipe()?.ingredients ?? [],
  );
  protected readonly portions = linkedSignal(() => this.editedRecipe()?.portions ?? 1);
  protected readonly saving = signal(false);
  protected readonly saveFailed = signal(false);

  protected readonly invalidIngredient = computed(() =>
    this.ingredients().find(
      (ingredient) => !isBetween(ingredient.grams, 1, 5000) || this.isMissing(ingredient),
    ),
  );
  protected readonly recipe = computed(() => {
    const foods = this.foods();
    const draft = {
      name: this.name(),
      portions: this.portions(),
      ingredients: this.ingredients(),
    };
    return foods && !this.invalidIngredient() ? this.state.toRecipe(draft, foods) : undefined;
  });
  protected readonly portionNutrition = computed(() => {
    const recipe = this.recipe();
    return recipe && !this.errors().portions ? this.state.portionNutrition(recipe) : undefined;
  });

  protected readonly foodsToAdd = computed(() =>
    this.state.filteredProducts().filter(({ kind }) => kind !== 'recipe'),
  );

  private readonly submitted = signal(false);
  private readonly errors = computed<RecipeErrors>(() => ({
    name: this.nameError(),
    ingredients: this.ingredientsError(),
    portions:
      isBetween(this.portions(), 1, 100) && Number.isInteger(this.portions())
        ? undefined
        : 'Portions must be a whole number from 1 to 100.',
  }));
  protected readonly shownErrors = computed(() =>
    this.submitted() && !this.saving() ? this.errors() : {},
  );

  protected readonly inputClasses =
    'min-h-11 rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15';
  protected readonly errorClasses = 'text-sm font-bold text-red-700';
  protected readonly secondaryButtonClasses =
    'min-h-11 rounded-lg border border-stone-900/15 bg-white px-3 font-black text-stone-900 hover:border-teal-700/45 hover:bg-teal-50';

  constructor() {
    this.focus('#recipe-name');
  }

  protected addIngredient({ id, name }: Product): void {
    if (!this.ingredients().some(({ foodId }) => foodId === id)) {
      this.ingredients.update((ingredients) => [...ingredients, { foodId: id, name, grams: 100 }]);
    }
    this.focus(`[id="${this.gramsInputId(id)}"]`);
  }

  protected setGrams(foodId: ProductId, grams: number): void {
    this.ingredients.update((ingredients) =>
      ingredients.map((ingredient) =>
        ingredient.foodId === foodId ? { ...ingredient, grams } : ingredient,
      ),
    );
  }

  protected removeIngredient(foodId: ProductId): void {
    this.ingredients.update((ingredients) =>
      ingredients.filter((ingredient) => ingredient.foodId !== foodId),
    );
    this.focus('#recipe-food-search');
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    if (this.saving()) return;
    if (Object.values(this.errors()).some(Boolean)) {
      this.focus('[aria-invalid="true"]');
      return;
    }

    this.saving.set(true);
    this.saveFailed.set(false);
    try {
      const recipe = this.recipe();
      if (!recipe) throw new Error('The food catalogue is not loaded');
      await this.state.saveRecipe(recipe, this.editedRecipe()?.id);
      this.closed.emit();
    } catch (error) {
      console.error(error);
      this.saveFailed.set(true);
    } finally {
      this.saving.set(false);
    }
  }

  protected gramsInputId(foodId: ProductId): string {
    return `recipe-grams-${foodId}`;
  }

  protected inputOf(event: Event): HTMLInputElement {
    return event.target as HTMLInputElement;
  }

  private nameError(): string | undefined {
    const name = this.name().trim().toLocaleLowerCase();
    if (!name) return 'Give the recipe a name.';

    const isTaken = this.foods()?.some(
      (food) =>
        food.id !== this.editedRecipe()?.id && food.name.trim().toLocaleLowerCase() === name,
    );
    return isTaken ? 'Another food already has this name.' : undefined;
  }

  private ingredientsError(): string | undefined {
    if (!this.ingredients().length) return 'Add at least one ingredient.';

    const invalid = this.invalidIngredient();
    if (!invalid) return undefined;

    return this.isMissing(invalid)
      ? `${invalid.name} is no longer available: remove it.`
      : `${invalid.name} must weigh 1 to 5000 g.`;
  }

  private isMissing(ingredient: RecipeIngredient): boolean {
    const foods = this.foods();
    return !!foods && !this.state.findFood(ingredient, foods);
  }

  private focus(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
