import { computed, inject, Service, signal } from '@angular/core';
import {
  Nutrition,
  NutritionType,
  Product,
  ProductId,
  ProductQuantities,
} from '../../../services/product.model';
import { addNutrition, EMPTY_NUTRITION, ProductService } from '../../../services/product.service';
import { isRecipe, portionsNutrition } from '../recipes/recipe';
import { RecipeService } from '../recipes/recipe.service';
import { searchByName } from './search-by-name';

export interface DailyNutritionGoals {
  readonly calorieMinimum: number;
  readonly calorieMaximum: number;
  readonly proteinGrams: number;
  readonly fatGrams: number;
  readonly sugarGrams: number;
  readonly carbohydrateMinimum: number;
  readonly carbohydrateMaximum: number;
  readonly proteinCalories: number;
  readonly fatCalories: number;
}

export interface DailyNutritionStatus {
  readonly state: 'under target' | 'on target' | 'over target';
  readonly toBoundary: number;
  readonly progress: number;
  readonly type: NutritionType;
}

@Service()
export class DailyNutritionState {
  private readonly productService = inject(ProductService);
  private readonly recipeService = inject(RecipeService);

  private readonly calorieTargetSignal = signal(2_100);
  private readonly bodyMassKgSignal = signal(76);
  private readonly quantitiesSignal = signal<ProductQuantities>(
    this.productService.createEmptyQuantities(this.productService.dailyProducts()),
  );
  private readonly portionsSignal = signal<ReadonlyMap<string, number>>(new Map());
  readonly searchSignal = this.productService.search;
  readonly searchLowerCase = this.productService.searchLowerCase;
  readonly isLoading = computed(
    () =>
      this.productService.favoritesResource.isLoading() ||
      this.productService.filteredProductsResource.isLoading(),
  );

  readonly products = computed(() => this.productService.dailyProducts());
  readonly filteredProducts = computed(() => searchByName(this.products(), this.searchLowerCase()));
  readonly recipes = computed(() =>
    this.recipeService
      .recipes()
      .filter(isRecipe)
      .sort((a, b) => a.name.localeCompare(b.name)),
  );
  readonly recipeSearch = signal('');
  readonly filteredRecipes = computed(() => searchByName(this.recipes(), this.recipeSearch()));
  readonly calorieTarget = computed(() => this.calorieTargetSignal());
  readonly bodyMassKg = computed(() => this.bodyMassKgSignal());

  readonly goals = computed<DailyNutritionGoals>(() => {
    const calorieMaximum = this.calorieTarget();
    const calorieMinimum = calorieMaximum * 0.9;
    const proteinGrams = this.bodyMassKg() * 2;
    const fatGrams = this.bodyMassKg();
    const sugarGrams = this.bodyMassKg();
    const proteinCalories = proteinGrams * 4;
    const fatCalories = fatGrams * 9;
    const reservedCalories = proteinCalories + fatCalories;

    return {
      calorieMinimum,
      calorieMaximum,
      proteinGrams,
      fatGrams,
      sugarGrams,
      carbohydrateMinimum: Math.max(0, (calorieMinimum - reservedCalories) / 4),
      carbohydrateMaximum: Math.max(0, (calorieMaximum - reservedCalories) / 4),
      proteinCalories,
      fatCalories,
    };
  });

  readonly totals = computed<Nutrition>(() => {
    return [
      ...this.products().map((product) => this.selectedNutrition(product)),
      ...this.recipes().map((recipe) => portionsNutrition(recipe, this.portions(recipe.id))),
    ].reduce(addNutrition, EMPTY_NUTRITION);
  });

  readonly calorieStatus = computed<DailyNutritionStatus>(() => {
    return this.computeSatus(
      'calories',
      this.totals().calories,
      this.goals().calorieMaximum,
      this.goals().calorieMinimum,
    );
  });

  readonly proteinStatus = computed<DailyNutritionStatus>(() => {
    return this.computeSatus('protein', this.totals().protein, this.goals().proteinGrams);
  });

  readonly fatStatus = computed<DailyNutritionStatus>(() => {
    return this.computeSatus('fat', this.totals().fat, this.goals().fatGrams);
  });

  readonly carbsStatus = computed<DailyNutritionStatus>(() => {
    return this.computeSatus(
      'carbs',
      this.totals().carbs,
      this.goals().carbohydrateMaximum,
      this.goals().carbohydrateMinimum,
    );
  });

  readonly sugarStatus = computed<DailyNutritionStatus>(() => {
    return this.computeSatus('sugar', this.totals().sugar, this.goals().sugarGrams);
  });

  quantity(productId: ProductId): number {
    return this.quantitiesSignal()[productId] ?? 0;
  }

  nutritionPer100g(product: Product): Nutrition {
    return this.productService.calculateNutritionForGrams(product, 100);
  }

  selectedNutrition(product: Product): Nutrition {
    return this.productService.calculateNutritionForGrams(product, this.quantity(product.id));
  }

  portions(recipeId: string): number {
    return this.portionsSignal().get(recipeId) ?? 0;
  }

  setCalorieTarget(value: string | number): void {
    this.calorieTargetSignal.set(this.clampNumber(value, 0, 10000));
  }

  setBodyMass(value: string | number): void {
    this.bodyMassKgSignal.set(this.clampNumber(value, 0, 500));
  }

  setQuantity(productId: ProductId, value: string | number): void {
    const quantity = this.clampNumber(value, 0, 5000);

    this.quantitiesSignal.update((quantities) => ({
      ...quantities,
      [productId]: quantity,
    }));
  }

  setPortions(recipeId: string, value: string): void {
    const portions = this.clampNumber(value, 0, 100);

    this.portionsSignal.update((logged) => new Map(logged).set(recipeId, portions));
  }

  setSearchTerm(searchTerm: string): void {
    this.productService.search.set(searchTerm);
  }

  resetPlan(): void {
    this.quantitiesSignal.set(this.productService.createEmptyQuantities(this.products()));
    this.portionsSignal.set(new Map());
  }

  async favoriteClicked(productId: string): Promise<void> {
    const product = this.products().find((product) => product.id === productId);
    if (!product) throw new Error(`Product ${productId} does not exists`);
    await (product.isFavorite
      ? this.productService.removeAsFavorite(product)
      : this.productService.addAsFavorite(product));
  }

  private clampNumber(value: string | number, minimum: number, maximum: number): number {
    const parsed = typeof value === 'number' ? value : Number(value);
    const normalized = Number.isFinite(parsed) ? parsed : minimum;

    return Math.min(maximum, Math.max(minimum, normalized));
  }

  private computeSatus(
    type: NutritionType,
    value: number,
    max: number,
    min?: number,
  ): DailyNutritionStatus {
    const progress = max > 0 ? Math.min(100, (value / max) * 100) : 0;

    if (value < (min ?? max)) {
      return {
        type,
        state: 'under target',
        toBoundary: (min ?? max) - value,
        progress,
      };
    }

    if (value > max) {
      return {
        type,
        state: 'over target',
        toBoundary: value - max,
        progress,
      };
    }

    return {
      type,
      state: 'on target',
      toBoundary: max - value,
      progress,
    };
  }
}
