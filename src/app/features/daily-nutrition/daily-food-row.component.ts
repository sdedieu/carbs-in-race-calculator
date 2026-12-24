import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { isRecipe, Nutrition, Product, Recipe } from '../../services/product.model';
import { NutritionValuesComponent } from '../../shared/ui/nutrition-values';
import { NutritionTotalAmountsCardComponent } from '../../shared/ui/nutrition-total-amounts-card.component';
import { TitleCasePipe } from '@angular/common';

const HOST_BINDINGS = { class: 'block min-w-0' };

@Component({
  selector: 'app-daily-food-row',
  imports: [NutritionValuesComponent, NutritionTotalAmountsCardComponent, TitleCasePipe],
  host: HOST_BINDINGS,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      class="grid min-w-0 gap-4 rounded-lg border border-stone-900/10 bg-white p-4 lg:grid-cols-[minmax(180px,1.25fr)_minmax(330px,2fr)_minmax(120px,0.7fr)_minmax(190px,1fr)] lg:items-center"
      data-test="daily-food-row"
      [attr.data-food-id]="product().id"
    >
      <div class="flex items-center gap-4">
        <button
          type="button"
          (click)="emitFavoriteClicked()"
          [attr.aria-label]="'Favorite ' + product().name"
          [attr.aria-pressed]="product().isFavorite"
          class="min-h-10 rounded-lg border border-stone-900/15 bg-white font-black text-stone-900 hover:border-emerald-700/45 hover:bg-emerald-50 p-2"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" class="w-5">
            @if (product().isFavorite) {
              <!--!Font Awesome Free v7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free Copyright 2026 Fonticons, Inc.-->
              <path
                d="M341.5 45.1C337.4 37.1 329.1 32 320.1 32C311.1 32 302.8 37.1 298.7 45.1L225.1 189.3L65.2 214.7C56.3 216.1 48.9 222.4 46.1 231C43.3 239.6 45.6 249 51.9 255.4L166.3 369.9L141.1 529.8C139.7 538.7 143.4 547.7 150.7 553C158 558.3 167.6 559.1 175.7 555L320.1 481.6L464.4 555C472.4 559.1 482.1 558.3 489.4 553C496.7 547.7 500.4 538.8 499 529.8L473.7 369.9L588.1 255.4C594.5 249 596.7 239.6 593.9 231C591.1 222.4 583.8 216.1 574.8 214.7L415 189.3L341.5 45.1z"
              />
            } @else {
              <path
                d="M320.1 32C329.1 32 337.4 37.1 341.5 45.1L415 189.3L574.9 214.7C583.8 216.1 591.2 222.4 594 231C596.8 239.6 594.5 249 588.2 255.4L473.7 369.9L499 529.8C500.4 538.7 496.7 547.7 489.4 553C482.1 558.3 472.4 559.1 464.4 555L320.1 481.6L175.8 555C167.8 559.1 158.1 558.3 150.8 553C143.5 547.7 139.8 538.8 141.2 529.8L166.4 369.9L52 255.4C45.6 249 43.4 239.6 46.2 231C49 222.4 56.3 216.1 65.3 214.7L225.2 189.3L298.8 45.1C302.9 37.1 311.2 32 320.2 32zM320.1 108.8L262.3 222C258.8 228.8 252.3 233.6 244.7 234.8L119.2 254.8L209 344.7C214.4 350.1 216.9 357.8 215.7 365.4L195.9 490.9L309.2 433.3C316 429.8 324.1 429.8 331 433.3L444.3 490.9L424.5 365.4C423.3 357.8 425.8 350.1 431.2 344.7L521 254.8L395.5 234.8C387.9 233.6 381.4 228.8 377.9 222L320.1 108.8z"
              />
            }
          </svg>
        </button>

        <div class="min-w-0">
          <strong class="block text-base font-black">{{ product().name | titlecase }}</strong>
          <span class="text-xs font-extrabold tracking-wide text-emerald-700 uppercase">
            {{ product().kind }}
            @if (recipe(); as recipe) {
              · {{ recipe.ingredients.length }}
              {{ recipe.ingredients.length === 1 ? 'ingredient' : 'ingredients' }}
            }
          </span>
          <small class="mt-1 block text-sm font-semibold text-stone-500">
            {{ product().servingSuggestion }}
          </small>
          @if (recipe(); as recipe) {
            <div class="mt-2 flex flex-wrap gap-2">
              <button
                #editButton
                class="min-h-11 rounded-lg border border-stone-900/15 bg-white px-3 font-bold text-stone-900 hover:border-emerald-700/45 hover:bg-emerald-50"
                type="button"
                [attr.aria-label]="'Edit ' + recipe.name"
                (click)="editClicked.emit(recipe)"
              >
                Edit
              </button>
              <button
                class="min-h-11 rounded-lg border border-stone-900/15 bg-white px-3 font-bold text-stone-900 hover:border-red-700/45 hover:bg-red-50"
                type="button"
                [attr.aria-label]="'Delete ' + recipe.name"
                (click)="deleteClicked.emit(recipe)"
              >
                Delete
              </button>
            </div>
          }
        </div>
      </div>

      <app-nutrition-values [nutrition]="nutrition()" />

      <label class="grid gap-2 text-sm font-bold text-stone-600">
        <span>Amount (g)</span>
        <input
          class="min-h-11 w-full rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/15"
          data-test="food-quantity-input"
          type="number"
          min="0"
          max="5000"
          step="1"
          [attr.aria-label]="product().name + ' amount in grams'"
          [value]="quantity()"
          (input)="emitQuantity($event)"
        />
      </label>

      <app-nutrition-total-amounts-card
        [total]="total()"
        [nutritionToDisplay]="['carbs', 'protein', 'fat']"
        [attr.data-test]="'food-row-total'"
      />
    </article>
  `,
})
export class DailyFoodRowComponent {
  readonly product = input.required<Product>();
  readonly nutrition = input.required<Nutrition>();
  readonly quantity = input.required<number>();
  readonly total = input.required<Nutrition>();
  readonly quantityChange = output<string>();
  readonly favoriteClicked = output<void>();
  readonly editClicked = output<Recipe>();
  readonly deleteClicked = output<Recipe>();

  private readonly editButton = viewChild<ElementRef<HTMLElement>>('editButton');

  protected readonly recipe = computed(() => {
    const product = this.product();
    return isRecipe(product) ? product : undefined;
  });

  focusEditButton(): void {
    this.editButton()?.nativeElement.focus();
  }

  protected emitFavoriteClicked() {
    this.favoriteClicked.emit();
  }

  protected emitQuantity(event: Event): void {
    this.quantityChange.emit((event.target as HTMLInputElement).value);
  }
}
