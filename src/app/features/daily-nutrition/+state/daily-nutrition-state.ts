import { computed, inject, Service, signal } from '@angular/core';
import {
  Nutrition,
  NutritionType,
  Product,
  ProductId,
  ProductQuantities,
  Recipe,
  RecipeIngredient,
} from '../../../services/product.model';
import { EMPTY_NUTRITION, ProductService } from '../../../services/product.service';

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

export interface RecipeDraft {
  readonly name: string;
  readonly portions: number;
  readonly ingredients: ReadonlyArray<RecipeIngredient>;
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

  private readonly calorieTargetSignal = signal(2_100);
  private readonly bodyMassKgSignal = signal(76);
  private readonly quantitiesSignal = signal<ProductQuantities>(
    this.productService.createEmptyQuantities(this.productService.dailyProducts()),
  );
  readonly searchSignal = this.productService.search;
  readonly searchLowerCase = this.productService.searchLowerCase;
  readonly isLoading = computed(
    () =>
      this.productService.favoritesResource.isLoading() ||
      this.productService.filteredProductsResource.isLoading(),
  );

  readonly products = computed(() => this.productService.dailyProducts());
  readonly filteredProducts = computed(() =>
    this.products().filter((product) =>
      product.name.toLocaleLowerCase().includes(this.searchLowerCase()),
    ),
  );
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
    return this.products().reduce(
      (total, product) => this.addNutrition(total, this.selectedNutrition(product)),
      { ...EMPTY_NUTRITION },
    );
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

  setSearchTerm(searchTerm: string): void {
    this.productService.search.set(searchTerm);
  }

  resetPlan(): void {
    this.quantitiesSignal.set(this.productService.createEmptyQuantities(this.products()));
  }

  async favoriteClicked(productId: string): Promise<void> {
    const product = this.products().find((product) => product.id === productId);
    if (!product) throw new Error(`Product ${productId} does not exists`);
    await (product.isFavorite
      ? this.productService.removeAsFavorite(product)
      : this.productService.addAsFavorite(product));
  }

  /** The food a recipe draft makes, with its nutrition taken from the current catalogue. */
  toRecipe(
    { name, portions, ingredients }: RecipeDraft,
    catalogue: ReadonlyArray<Product>,
  ): Recipe {
    const totalGrams = ingredients.reduce((total, { grams }) => total + grams, 0);
    const servingGrams = totalGrams / portions;

    return {
      name: name.trim(),
      type: 'daily',
      kind: 'recipe',
      ingredients,
      portions,
      servingGrams,
      servingSuggestion: `1 portion = ${Math.round(servingGrams * 10) / 10} g`,
      nutritionPer100g: ingredients.reduce(
        (total, ingredient) => {
          const food = this.findFood(ingredient, catalogue);
          if (!food) throw new Error(`${ingredient.name} is no longer in the food catalogue`);
          const gramsPer100g = (ingredient.grams / totalGrams) * 100;
          return this.addNutrition(
            total,
            this.productService.calculateNutritionForGrams(food, gramsPer100g),
          );
        },
        { ...EMPTY_NUTRITION },
      ),
    };
  }

  portionNutrition(recipe: Recipe): Nutrition {
    return this.productService.calculateNutritionForGrams(recipe, recipe.servingGrams ?? 0);
  }

  saveRecipe(recipe: Recipe, existingId?: ProductId): Promise<void> {
    return this.productService.saveRecipe(recipe, existingId);
  }

  async deleteRecipe(id: ProductId): Promise<void> {
    await this.productService.deleteRecipe(id);
    this.setQuantity(id, 0);
  }

  /** Falls back on the loaded foods: a favorite may have left the catalogue. */
  findFood({ foodId }: RecipeIngredient, catalogue: ReadonlyArray<Product>): Product | undefined {
    return [...catalogue, ...this.products()].find(({ id }) => id === foodId);
  }

  private addNutrition(left: Nutrition, right: Nutrition): Nutrition {
    return {
      calories: left.calories + right.calories,
      carbs: left.carbs + right.carbs,
      sugar: left.sugar + right.sugar,
      fiber: left.fiber + right.fiber,
      fat: left.fat + right.fat,
      protein: left.protein + right.protein,
      sodium: left.sodium + right.sodium,
      caffeine: left.caffeine + right.caffeine,
      salt: left.salt + right.salt,
      potassium: left.potassium + right.potassium,
      magnesium: left.magnesium + right.magnesium,
      calcium: left.calcium + right.calcium,
    };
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
