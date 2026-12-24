import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { DailyNutritionState } from './+state/daily-nutrition-state';

/** The one food search of the page: finds foods to log and ingredients of a recipe. */
@Component({
  selector: 'app-food-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative">
      <input
        class="min-h-11 w-full rounded-lg border border-stone-900/20 bg-white px-3 text-base font-extrabold text-stone-900 outline-none focus:border-teal-700 focus:ring-4 focus:ring-teal-700/15"
        type="search"
        aria-label="Search food"
        [placeholder]="placeholder()"
        (input)="setSearch($event)"
        [value]="searchSignal()"
      />
      @if (isLoading()) {
        <svg
          aria-hidden="true"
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
  `,
})
export class FoodSearchComponent {
  private readonly state = inject(DailyNutritionState);

  readonly placeholder = input('Search food...');

  protected readonly searchSignal = this.state.searchSignal;
  protected readonly isLoading = this.state.isLoading;

  protected setSearch(event: Event): void {
    this.state.setSearchTerm((event.target as HTMLInputElement).value);
  }
}
