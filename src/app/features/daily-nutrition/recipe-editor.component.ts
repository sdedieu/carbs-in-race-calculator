import { DecimalPipe } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { form, FormField, submit } from '@angular/forms/signals';
import { Product } from '../../services/product.model';
import { NutritionTotalAmountsCardComponent } from '../../shared/ui/nutrition-total-amounts-card.component';
import { DailyNutritionState } from './+state/daily-nutrition-state';
import { searchByName } from './+state/search-by-name';
import { gramsPerPortion, Recipe } from './recipe.model';

const HOST_BINDINGS = { class: 'block' };

/** @deprecated 🚧 work in progress */
@Component({
  selector: 'app-recipe-editor',
  imports: [DecimalPipe, FormField, NutritionTotalAmountsCardComponent],
  host: HOST_BINDINGS,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    @reference 'tailwindcss';

    input {
      @apply min-h-11 w-full rounded-lg border border-stone-500 bg-white px-3 text-base font-extrabold text-stone-900 placeholder:text-stone-600;
    }
    button {
      @apply min-h-11 min-w-11 rounded-lg border border-stone-500 bg-white px-4 font-black text-stone-900 hover:bg-teal-50;
    }
    button.primary {
      @apply border-teal-800 bg-teal-800 text-white hover:bg-teal-900;
    }
    input:focus-visible,
    button:focus-visible {
      @apply outline-2 outline-offset-2 outline-teal-800;
    }
  `,
  template: `
    <section
      class="grid gap-4 rounded-lg border border-stone-900/10 bg-white p-4 shadow-xl shadow-stone-900/5 lg:p-5"
      aria-labelledby="recipe-editor-title"
    >
      <h2 id="recipe-editor-title" class="text-2xl font-black">Create a recipe</h2>

      <div class="grid grid-cols-[1fr_6rem] gap-3">
        <label class="grid gap-2 text-sm font-bold text-stone-600">
          <span>Name</span>
          <input #name type="text" [formField]="recipeForm.name" />
        </label>
        <label class="grid gap-2 text-sm font-bold text-stone-600">
          <span>Portions</span>
          <input type="number" [formField]="recipeForm.portions" />
        </label>
      </div>

      <h3 class="font-black">Ingredients</h3>
      @if (draft().ingredients.length) {
        <ul class="grid gap-3" role="list" aria-label="Ingredients">
          @for (ingredient of draft().ingredients; track ingredient.product.id) {
            @let per100g = state.nutritionPer100g(ingredient.product);
            <li
              class="grid grid-cols-[1fr_auto] items-end gap-3 rounded-lg border border-stone-900/10 p-3 sm:grid-cols-[1fr_6rem_auto]"
            >
              <div class="col-span-2 min-w-0 wrap-anywhere sm:col-span-1">
                <strong class="block font-black">{{ ingredient.product.name }}</strong>
                <small class="font-semibold text-stone-600">
                  {{ per100g.calories | number: '1.0-0' }} kcal ·
                  {{ per100g.carbs | number: '1.0-1' }} g carbs per 100 g
                </small>
              </div>
              <label class="grid gap-1 text-sm font-bold text-stone-600">
                <span>Grams</span>
                <input
                  type="number"
                  [attr.aria-label]="ingredient.product.name + ' grams'"
                  [formField]="recipeForm.ingredients[$index].grams"
                />
              </label>
              <button
                type="button"
                [attr.aria-label]="'Remove ' + ingredient.product.name"
                (click)="removeIngredient(ingredient.product)"
              >
                ×
              </button>
            </li>
          }
        </ul>
      } @else {
        <p class="rounded-lg border border-dashed border-stone-500 p-4 text-center text-stone-600">
          No ingredient yet. Search a food to add it in grams.
        </p>
      }

      <label class="grid gap-2 text-sm font-bold text-stone-600">
        <span>Add an ingredient</span>
        <input
          #ingredientSearch
          type="search"
          placeholder="Search food..."
          [value]="state.searchSignal()"
          (input)="state.setSearchTerm(ingredientSearch.value)"
        />
      </label>
      @if (suggestions().length) {
        <ul class="grid gap-2" role="list" aria-label="Foods found">
          @for (product of suggestions(); track product.id) {
            <li>
              <button class="w-full text-left" type="button" (click)="addIngredient(product)">
                Add {{ product.name }}
              </button>
            </li>
          }
        </ul>
      }

      @if (draft().ingredients.length) {
        <div class="grid gap-3 sm:grid-cols-2">
          <app-nutrition-total-amounts-card
            label="Per portion"
            [total]="portionNutrition()"
            [nutritionToDisplay]="['carbs', 'sugar', 'protein', 'fat']"
          />
          @if (draft().portions > 1) {
            <app-nutrition-total-amounts-card
              label="Whole recipe"
              [total]="recipeNutrition()"
              [nutritionToDisplay]="['carbs', 'sugar', 'protein', 'fat']"
            />
          }
        </div>
        <p class="text-sm font-semibold text-stone-600">
          1 portion = {{ portionGrams() | number: '1.0-1' }} g
          @if (draft().portions > 1) {
            · Whole recipe = {{ portionGrams() * draft().portions | number: '1.0-1' }} g
          }
        </p>
      }

      <p class="sr-only" role="status">{{ status() }}</p>
      @if (failure()) {
        <p class="rounded-lg bg-red-50 p-3 font-bold text-red-800" role="alert">{{ failure() }}</p>
      }

      <div class="grid grid-cols-2 gap-3">
        <button type="button" (click)="closed.emit()">Cancel</button>
        <button class="primary" type="button" (click)="save()">
          {{ recipeForm().submitting() ? 'Saving…' : 'Save recipe' }}
        </button>
      </div>
    </section>
  `,
})
export class RecipeEditorComponent {
  protected readonly state = inject(DailyNutritionState);

  readonly recipe = input<Recipe>();
  readonly closed = output<void>();

  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('name');
  private readonly searchInput =
    viewChild.required<ElementRef<HTMLInputElement>>('ingredientSearch');

  protected readonly draft = linkedSignal<Recipe>(
    () => this.recipe() ?? { id: crypto.randomUUID(), name: '', portions: 1, ingredients: [] },
  );
  protected readonly recipeForm = form(this.draft);
  protected readonly failure = signal('');

  protected readonly portionNutrition = computed(() => this.state.recipeNutrition(this.draft(), 1));
  protected readonly recipeNutrition = computed(() =>
    this.state.recipeNutrition(this.draft(), this.draft().portions),
  );
  protected readonly portionGrams = computed(() => gramsPerPortion(this.draft()));

  protected readonly suggestions = computed<ReadonlyArray<Product>>(() => {
    const search = this.state.searchSignal();
    if (!search.trim()) return [];

    const usedIds = this.draft().ingredients.map(({ product }) => product.id);
    const unused = this.state.products().filter(({ id }) => !usedIds.includes(id));
    return searchByName(unused, search).slice(0, 10);
  });

  protected readonly status = computed(() => {
    if (this.recipeForm().submitting()) return 'Saving…';

    const search = this.state.searchSignal();
    if (search.trim()) {
      const found = this.suggestions().length;
      if (found) return found === 1 ? '1 food found' : `${found} foods found`;
      const isSearching =
        this.state.isLoading() || this.state.searchLowerCase() !== search.toLocaleLowerCase();
      return isSearching ? 'Searching…' : 'No food found';
    }

    const count = this.draft().ingredients.length;
    const calories = Math.round(this.portionNutrition().calories);
    return `${count} ${count === 1 ? 'ingredient' : 'ingredients'}, ${calories} kcal per portion`;
  });

  constructor() {
    afterNextRender(() => this.nameInput().nativeElement.focus());
  }

  protected addIngredient(product: Product): void {
    this.setIngredients([
      ...this.draft().ingredients,
      { product, grams: product.servingGrams ?? 100 },
    ]);
    this.state.setSearchTerm('');
  }

  protected removeIngredient({ id }: Product): void {
    this.setIngredients(this.draft().ingredients.filter(({ product }) => product.id !== id));
  }

  /** @deprecated 🚧 work in progress */
  protected async save(): Promise<void> {
    await submit(this.recipeForm, async () => {
      this.failure.set('');
      try {
        await this.state.saveRecipe({ ...this.draft(), name: this.draft().name.trim() });
        this.closed.emit();
      } catch {
        // Not returned as a form error: the form would stay invalid and refuse to try again.
        this.failure.set('The recipe could not be saved. Try again.');
      }
    });
  }

  /** @deprecated 🚧 work in progress */
  protected deleteRecipe(): Promise<void> {
    throw new Error('🚧 work in progress');
  }

  private setIngredients(ingredients: Recipe['ingredients']): void {
    this.draft.update((draft) => ({ ...draft, ingredients }));
    this.searchInput().nativeElement.focus();
  }
}
