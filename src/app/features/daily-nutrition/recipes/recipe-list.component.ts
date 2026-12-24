import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DailyNutritionState } from '../+state/daily-nutrition-state';
import { formatAmount, formatMacros, portionsNutrition, Recipe, totalGrams } from './recipe';
import { RecipeService } from './recipe.service';

@Component({
  selector: 'app-recipe-list',
  host: { class: 'grid gap-3' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <input
      class="min-h-11 w-full rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none placeholder:text-stone-600 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15 sm:w-fit"
      type="search"
      placeholder="Search recipes…"
      aria-label="Search recipes"
      [value]="state.recipeSearch()"
      (input)="state.recipeSearch.set($any($event.target).value)"
    />

    <p class="font-semibold text-stone-600 empty:absolute" role="status">{{ status() }}</p>
    @if (deleteFailed()) {
      <p
        class="rounded-lg border border-red-500/30 bg-red-50 px-3 py-2 font-bold text-red-800"
        role="alert"
      >
        This recipe could not be deleted. Try again.
      </p>
    }

    <ul class="grid gap-3 empty:hidden" role="list" aria-label="Recipes">
      @for (card of cards(); track card.recipe.id) {
        <li
          class="grid gap-3 rounded-lg border bg-white p-4"
          [class]="card.portions ? 'border-teal-700 ring-1 ring-teal-700' : 'border-stone-900/10'"
        >
          <div class="flex items-end justify-between gap-4">
            <div class="min-w-0">
              <h3 class="text-base font-black break-words">{{ card.recipe.name }}</h3>
              <p class="text-xs font-extrabold tracking-wide text-emerald-700 uppercase">
                Recipe · {{ card.ingredients }}
              </p>
              <p class="text-sm font-semibold text-stone-500">{{ card.yield }}</p>
            </div>
            <label class="grid w-18 shrink-0 gap-1 text-sm font-bold text-stone-600">
              Portions
              <input
                class="min-h-11 w-full rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
                type="number"
                min="0"
                max="100"
                step="0.5"
                [attr.aria-label]="'Portions of ' + card.recipe.name"
                [value]="card.portions"
                (input)="state.setPortions(card.recipe.id, $any($event.target).value)"
                (change)="$any($event.target).value = state.portions(card.recipe.id)"
              />
            </label>
          </div>
          <p class="rounded bg-stone-100 px-3 py-2 text-xs font-bold text-stone-600">
            {{ card.nutrition }}
          </p>
          <div class="flex gap-2">
            <button
              type="button"
              [class]="buttonClasses"
              [attr.aria-label]="'Edit ' + card.recipe.name"
              (click)="edit.emit(card.recipe)"
            >
              Edit
            </button>
            <button
              type="button"
              [class]="buttonClasses"
              [attr.aria-label]="'Delete ' + card.recipe.name"
              (click)="confirmation.returnValue = ''; confirmation.showModal()"
            >
              Delete
            </button>
          </div>
          <dialog
            #confirmation
            class="m-auto w-80 max-w-[calc(100%-2rem)] rounded-lg p-5 text-stone-900 shadow-xl backdrop:bg-stone-950/50"
            [attr.aria-label]="card.confirmation"
            (close)="confirmation.returnValue === 'delete' && delete(card.recipe)"
          >
            <form class="grid gap-4" method="dialog">
              <p class="font-bold break-words">
                {{ card.confirmation }}
              </p>
              <div class="grid grid-cols-2 gap-3">
                <button [class]="buttonClasses" value="cancel">Cancel</button>
                <button
                  class="min-h-10 rounded-lg bg-red-800 px-4 font-black text-white hover:bg-red-900"
                  value="delete"
                >
                  Delete
                </button>
              </div>
            </form>
          </dialog>
        </li>
      }
    </ul>

    <button
      #newRecipe
      type="button"
      class="min-h-10 rounded-lg bg-teal-700 px-4 font-black text-white hover:bg-teal-800"
      (click)="edit.emit(undefined)"
    >
      + New recipe
    </button>
  `,
})
export class RecipeListComponent {
  protected readonly state = inject(DailyNutritionState);
  private readonly recipeService = inject(RecipeService);
  private readonly newRecipe = viewChild.required<ElementRef<HTMLElement>>('newRecipe');

  /** The recipe to edit, or nothing for a new one. */
  readonly edit = output<Recipe | undefined>();

  protected readonly buttonClasses =
    'min-h-10 rounded-lg border border-stone-900/15 bg-white px-4 font-black text-stone-900 hover:border-teal-700/45 hover:bg-teal-50';

  protected readonly deleteFailed = signal(false);

  protected readonly status = computed(() => {
    if (this.recipeService.hasFailed()) return 'Recipes could not be loaded.';
    if (this.recipeService.isLoading()) return 'Loading recipes…';
    if (!this.state.recipes().length) return 'No recipe yet';
    return this.cards().length ? '' : 'No recipe found';
  });

  protected readonly cards = computed(() =>
    this.state.filteredRecipes().map((recipe) => {
      const { length } = recipe.ingredients;
      const logged = this.state.portions(recipe.id);
      const nutrition = portionsNutrition(recipe, logged || 1);
      const portion = `1 portion = ${formatAmount(totalGrams(recipe.ingredients) / recipe.portions, 'g')}`;

      return {
        recipe,
        portions: logged,
        confirmation: `Delete ${recipe.name}? Its portions will leave your day.`,
        ingredients: `${length} ${length === 1 ? 'ingredient' : 'ingredients'}`,
        yield: recipe.portions > 1 ? `${recipe.portions} portions · ${portion}` : portion,
        nutrition: `${logged ? 'Logged' : 'Per portion'}: ${formatAmount(nutrition.calories, 'kcal')} · ${formatMacros(nutrition)}`,
      };
    }),
  );

  protected async delete(recipe: Recipe): Promise<void> {
    // The card that has the focus is about to disappear.
    this.newRecipe().nativeElement.focus();
    this.deleteFailed.set(false);
    try {
      await this.recipeService.delete(recipe.id);
    } catch {
      this.deleteFailed.set(true);
    }
  }
}
