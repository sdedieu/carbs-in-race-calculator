import { TestBed } from '@angular/core/testing';
import {
  getButtonByName,
  getInputByLabel,
  normalizedText,
  setInputValue,
} from '../../testing/dom-testing';
import { provideProductServiceStub } from '../../testing/product-service.stub';
import { ProductService } from '../../services/product.service';
import { provideRecipeServiceStub, RecipeServiceStub } from '../../testing/recipe-service.stub';
import { DailyNutritionCalculatorComponent } from './daily-nutrition-calculator.component';
import { RecipeService } from './recipe.service';

describe('Daily nutrition calculator', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DailyNutritionCalculatorComponent],
      providers: [provideProductServiceStub(), provideRecipeServiceStub()],
    }).compileComponents();
  });

  it('turns calorie and body-mass preferences into daily macro goals', () => {
    const fixture = TestBed.createComponent(DailyNutritionCalculatorComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;

    setInputValue(getInputByLabel(page, 'BMR (kcal)'), '3000');
    setInputValue(getInputByLabel(page, 'Body mass (kg)'), '80');
    fixture.detectChanges();

    expect(normalizedText(page.querySelector('[data-test="daily-calorie-status"]')!)).toContain(
      '0 kcal / 2,700 kcal',
    );
    expect(normalizedText(page.querySelector('[data-test="protein-goal"]')!)).toContain(
      'Protein 0 g / 160 g',
    );
    expect(normalizedText(page.querySelector('[data-test="fat-goal"]')!)).toContain(
      'Fat 0 g / 80 g',
    );
    expect(normalizedText(page.querySelector('[data-test="carbs-goal"]')!)).toContain(
      'Carbohydrates 0 g / 335–410 g',
    );
  });

  it('tracks a day of food and reports its calorie-target status', () => {
    const fixture = TestBed.createComponent(DailyNutritionCalculatorComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;

    setInputValue(getInputByLabel(page, 'Rolled oats amount in grams'), '100');
    setInputValue(getInputByLabel(page, 'Banana amount in grams'), '200');
    setInputValue(getInputByLabel(page, 'Olive oil amount in grams'), '160');
    fixture.detectChanges();

    const calorieStatus = page.querySelector('[data-test="daily-calorie-status"]');
    const carbohydrateStatus = page.querySelector('[data-test="carbs-goal"]');
    const proteinStatus = page.querySelector('[data-test="protein-goal"]');

    expect(calorieStatus).not.toBeNull();
    expect(normalizedText(calorieStatus!)).toContain('on target 1,892 kcal / 1,890 kcal');
    expect(normalizedText(carbohydrateStatus!)).toContain('Carbohydrates 111.9 g');
    expect(normalizedText(proteinStatus!)).toContain('Protein 19.1 g');

    setInputValue(getInputByLabel(page, 'Olive oil amount in grams'), '300');
    fixture.detectChanges();

    expect(normalizedText(calorieStatus!)).toContain('over target');
  });

  it('lets a user clear all selected food amounts', () => {
    const fixture = TestBed.createComponent(DailyNutritionCalculatorComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const oatsAmount = getInputByLabel(page, 'Rolled oats amount in grams');

    setInputValue(oatsAmount, '100');
    fixture.detectChanges();
    getButtonByName(page, 'Reset').click();
    fixture.detectChanges();

    expect(oatsAmount.value).toBe('0');
    expect(normalizedText(page.querySelector('[data-test="daily-calorie-status"]')!)).toContain(
      'under target 0 kcal / 1,890 kcal',
    );
  });

  it('lets a user add and remove a food from favorites', () => {
    const fixture = TestBed.createComponent(DailyNutritionCalculatorComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const favoriteBanana = getButtonByName(page, 'Favorite Banana');

    expect(favoriteBanana.getAttribute('aria-pressed')).toBe('false');

    favoriteBanana.click();
    fixture.detectChanges();
    expect(favoriteBanana.getAttribute('aria-pressed')).toBe('true');

    favoriteBanana.click();
    fixture.detectChanges();
    expect(favoriteBanana.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows the nutrition of a recipe, then of its logged portions', () => {
    const fixture = TestBed.createComponent(DailyNutritionCalculatorComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    getButtonByName(page, 'Recipes (1)').click();
    fixture.detectChanges();

    const row = page.querySelector('[data-test="recipe-row"]')!;
    expect(normalizedText(row)).toContain('2 portions · 1 portion = 90 g');
    expect(normalizedText(row)).toContain('Per portion: 200 kcal · 38 g carbs');

    setInputValue(getInputByLabel(page, 'Banana oats portions'), '2');
    fixture.detectChanges();

    expect(normalizedText(row)).toContain('Logged: 400 kcal · 76 g carbs');
    expect(normalizedText(page.querySelector('[data-test="daily-calorie-status"]')!)).toContain(
      '400 kcal / 1,890 kcal',
    );
  });

  it('refuses to save a recipe without ingredient', () => {
    const fixture = TestBed.createComponent(DailyNutritionCalculatorComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    getButtonByName(page, 'Recipes (1)').click();
    fixture.detectChanges();
    getButtonByName(page, '+ New recipe').click();
    fixture.detectChanges();
    setInputValue(getInputByLabel(page, 'Name'), 'Energy balls');
    getButtonByName(page, 'Save recipe').click();
    fixture.detectChanges();

    expect(normalizedText(page.querySelector('[role="alert"]')!)).toBe(
      'Add at least one ingredient to save this recipe.',
    );
    getButtonByName(page, 'Cancel').click();
    fixture.detectChanges();
    expect(normalizedText(page)).toContain('Recipes (1)');
  });

  it('keeps a recipe whose deletion is not confirmed', () => {
    vi.stubGlobal('confirm', () => false);
    const fixture = TestBed.createComponent(DailyNutritionCalculatorComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    getButtonByName(page, 'Recipes (1)').click();
    fixture.detectChanges();
    getButtonByName(page, 'Delete Banana oats').click();
    fixture.detectChanges();

    expect(normalizedText(page)).toContain('Recipes (1)');
    vi.unstubAllGlobals();
  });

  it('says when recipes cannot be loaded, also next to the foods', () => {
    const recipes = TestBed.inject(RecipeService) as unknown as RecipeServiceStub;
    recipes.loadFailed.set(true);
    const fixture = TestBed.createComponent(DailyNutritionCalculatorComponent);
    fixture.detectChanges();

    expect(normalizedText(fixture.nativeElement.querySelector('[role="alert"]'))).toContain(
      'Your recipes could not be loaded',
    );
  });

  it('says when a recipe could not be deleted', async () => {
    vi.stubGlobal('confirm', () => true);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const recipes = TestBed.inject(RecipeService) as unknown as RecipeServiceStub;
    vi.spyOn(recipes, 'delete').mockRejectedValue(new Error('denied'));
    const fixture = TestBed.createComponent(DailyNutritionCalculatorComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    getButtonByName(page, 'Recipes (1)').click();
    fixture.detectChanges();
    getButtonByName(page, 'Delete Banana oats').click();
    await fixture.whenStable();

    expect(normalizedText(page.querySelector('[role="alert"]')!)).toBe(
      'The recipe could not be deleted. Please try again.',
    );
    vi.unstubAllGlobals();
  });

  it('searches recipes without reading the food catalog', () => {
    const fixture = TestBed.createComponent(DailyNutritionCalculatorComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    getButtonByName(page, 'Recipes (1)').click();
    fixture.detectChanges();
    setInputValue(getInputByLabel(page, 'Search recipes'), 'bolognese');
    fixture.detectChanges();

    expect(normalizedText(page)).toContain('No recipe matches your search.');
    expect(TestBed.inject(ProductService).search()).toBe('');
  });
});
