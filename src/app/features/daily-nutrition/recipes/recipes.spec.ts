import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  getButtonByName,
  getInputByLabel,
  normalizedText,
  setInputValue,
} from '../../../testing/dom-testing';
import {
  provideProductServiceStub,
  RecipeServiceStub,
} from '../../../testing/product-service.stub';
import { DailyNutritionCalculatorComponent } from '../daily-nutrition-calculator.component';
import { Recipe } from './recipe';
import { RecipeService } from './recipe.service';

describe('Recipes in Everyday nutrition', () => {
  let fixture: ComponentFixture<DailyNutritionCalculatorComponent>;
  let page: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideProductServiceStub()] });
    fixture = TestBed.createComponent(DailyNutritionCalculatorComponent);
    page = fixture.nativeElement as HTMLElement;
    document.body.append(page);
    await click('Recipes (0)');
  });

  afterEach(() => page.remove());

  it('shows the nutrition of a recipe while it is written, then on its card', async () => {
    await click('+ New recipe');
    await fill('Name', 'Banana oats');
    await addIngredient('oat', 'Rolled oats', '80');
    await addIngredient('banana', 'Banana', '100');

    expect(text()).toContain('Per portion · 180 g 400 kcal 76 g carbs · 13 g sugar');
    expect(text()).toContain('15 g protein · 6 g fat');
    expect(text()).not.toContain('Whole recipe');

    await fill('Portions', '2');
    expect(text()).toContain('Per portion · 90 g 200 kcal');
    expect(text()).toContain('Whole recipe: 400 kcal · 76 g carbs');

    await click('Save recipe');
    expect(getButtonByName(page, 'Recipes (1)')).toBeTruthy();
    expect(text()).toContain('Banana oats Recipe · 2 ingredients 2 portions · 1 portion = 90 g');
    expect(text()).toContain(
      'Per portion: 200 kcal · 38 g carbs · 6 g sugar · 7 g protein · 3 g fat',
    );
  });

  it('counts half of a two-portion recipe when one portion is logged, until Reset', async () => {
    await createRecipe('Porridge', '200', '2');
    await fill('Portions of Porridge', '1');

    // 100 g of oats
    expect(goal('calorie-status')).toContain('389 kcal / 1,890 kcal');
    expect(goal('carbs-goal')).toContain('66.3 g');
    expect(goal('protein-goal')).toContain('16.9 g');
    expect(goal('fat-goal')).toContain('6.9 g');
    expect(goal('sugar-goal')).toContain('0.9 g');
    expect(text()).toContain('Logged: 389 kcal');

    await fill('Portions of Porridge', '1.5');
    expect(goal('calorie-status')).toContain('584 kcal');

    await click('Foods');
    expect(goal('calorie-status')).toContain('584 kcal');

    await click('Reset');
    await click('Recipes (1)');
    expect(getInputByLabel(page, 'Portions of Porridge').value).toBe('0');
    expect(goal('calorie-status')).toContain('0 kcal / 1,890 kcal');
  });

  it('logs at most 100 portions', async () => {
    await createRecipe('Porridge', '1');
    await fill('Portions of Porridge', '101');

    const portions = getInputByLabel(page, 'Portions of Porridge');
    expect(portions.value).toBe('100');

    await fill('Portions of Porridge', '1000');
    portions.dispatchEvent(new Event('change'));
    expect(portions.value).toBe('100');
  });

  it('refuses an incomplete recipe and says what to fix', async () => {
    await click('+ New recipe');
    expect(alert()).toBe('');

    await click('Save recipe');
    expect(alert()).toBe(
      'Name this recipe to save it. Add at least one ingredient to save this recipe.',
    );
    expect(document.activeElement).toBe(getInputByLabel(page, 'Name'));

    await fill('Name', '  ');
    await fill('Portions', '1.5');
    await addIngredient('oat', 'Rolled oats', '');
    await click('Save recipe');
    expect(alert()).toContain('Name this recipe to save it.');
    expect(alert()).toContain('Portions must be a whole number from 1 to 100.');
    expect(alert()).toContain('Enter an amount for Rolled oats, up to 5,000 g.');

    await fill('Name', 'Porridge');
    await fill('Portions', '1');
    await fill('Rolled oats amount in grams', '5001');
    expect(alert()).toBe('Enter an amount for Rolled oats, up to 5,000 g.');

    await click('Cancel');
    expect(getButtonByName(page, 'Recipes (0)')).toBeTruthy();
  });

  it('keeps the form when saving fails, and saves only one recipe on retry', async () => {
    const save = vi.spyOn(TestBed.inject(RecipeService), 'save');
    save.mockRejectedValueOnce(new Error('offline'));

    await createRecipe('Porridge', '80');
    expect(alert()).toBe('This recipe could not be saved. Try again.');
    expect(getInputByLabel(page, 'Name').value).toBe('Porridge');

    await click('Save recipe');
    expect(getButtonByName(page, 'Recipes (1)')).toBeTruthy();
  });

  it('goes to the row of a food already in the recipe instead of adding it twice', async () => {
    await click('+ New recipe');
    await addIngredient('oat', 'Rolled oats', '80');
    getInputByLabel(page, 'Name').focus();
    await fill('Add an ingredient', 'oat');
    await click('Rolled oats');

    expect(page.querySelectorAll('[aria-label="Rolled oats amount in grams"]')).toHaveLength(1);
    expect(document.activeElement).toBe(getInputByLabel(page, 'Rolled oats amount in grams'));
    expect(getInputByLabel(page, 'Add an ingredient').value).toBe('');
  });

  it('removes an ingredient', async () => {
    await click('+ New recipe');
    await addIngredient('oat', 'Rolled oats', '80');
    await click('Remove Rolled oats');

    expect(text()).toContain('No ingredient yet');
  });

  it('searches recipes by name, apart from the food search', async () => {
    await createRecipe('Porridge', '80');
    await createRecipe('Energy balls', '80');
    expect(recipeNames()).toEqual(['Energy balls', 'Porridge']);

    await fill('Portions of Porridge', '1');
    await fill('Search recipes', 'ball');

    expect(recipeNames()).toEqual(['Energy balls']);
    expect(getButtonByName(page, 'Recipes (2)')).toBeTruthy();
    expect(goal('calorie-status')).toContain('311 kcal');

    await fill('Search recipes', 'porridges');
    expect(recipeNames()).toEqual(['Porridge']);

    await fill('Search recipes', 'oats');
    expect(text()).toContain('No recipe found');

    await click('Foods');
    expect(page.querySelector<HTMLInputElement>('[placeholder="Search food..."]')?.value).toBe('');
    await click('Recipes (2)');
    expect(getInputByLabel(page, 'Search recipes').value).toBe('oats');
  });

  it('keeps logged portions and recalculates the day after an edit', async () => {
    await createRecipe('Porridge', '80');
    await fill('Portions of Porridge', '2');
    await click('Edit Porridge');

    expect(text()).toContain('Edit recipe');
    expect(getInputByLabel(page, 'Name').value).toBe('Porridge');

    // Cleared, then typed again.
    await fill('Rolled oats amount in grams', '');
    await fill('Rolled oats amount in grams', '100');
    await click('Save recipe');

    expect(getInputByLabel(page, 'Portions of Porridge').value).toBe('2');
    expect(goal('calorie-status')).toContain('778 kcal');
    expect(getButtonByName(page, 'Recipes (1)')).toBeTruthy();
  });

  it('takes the portions of a deleted recipe out of the day', async () => {
    await createRecipe('Porridge', '100');
    await fill('Portions of Porridge', '1');

    // By another visitor: the confirmation dialog is covered end to end.
    const service = TestBed.inject(RecipeService);
    await service.delete(service.recipes()[0].id);
    await fixture.whenStable();

    expect(goal('calorie-status')).toContain('0 kcal / 1,890 kcal');
    expect(text()).toContain('No recipe yet');
  });

  it('leaves out unusable recipes, which any visitor could write', async () => {
    await createRecipe('Porridge', '100');
    const service = TestBed.inject(RecipeService) as unknown as RecipeServiceStub;
    const [porridge] = service.recipes();
    service.recipes.set([
      { ...porridge, id: 'constructor' },
      { id: 'empty' } as Recipe,
      { ...porridge, id: 'no-portion', portions: 0 },
      { ...porridge, id: 'infinite', nutrition: { ...porridge.nutrition, carbs: Infinity } },
      { ...porridge, id: 'null', ingredients: [null] } as unknown as Recipe,
    ]);
    await fixture.whenStable();

    expect(recipeNames()).toEqual(['Porridge']);
    expect(goal('carbs-goal')).toContain('0 g / 149.5');
  });

  async function createRecipe(name: string, gramsOfOats: string, portions = '1'): Promise<void> {
    await click('+ New recipe');
    await fill('Name', name);
    await fill('Portions', portions);
    await addIngredient('oat', 'Rolled oats', gramsOfOats);
    await click('Save recipe');
  }

  async function addIngredient(search: string, food: string, grams: string): Promise<void> {
    await fill('Add an ingredient', search);
    await click(food);
    await fill(`${food} amount in grams`, grams);
  }

  async function click(name: string): Promise<void> {
    await fixture.whenStable();
    getButtonByName(page, name).click();
    await fixture.whenStable();
  }

  async function fill(label: string, value: string): Promise<void> {
    setInputValue(getInputByLabel(page, label), value);
    await fixture.whenStable();
  }

  function text(): string {
    return normalizedText(page);
  }

  function alert(): string {
    return normalizedText(page.querySelector('app-recipe-form [role="alert"]')!);
  }

  function goal(name: string): string {
    return normalizedText(page.querySelector(`[data-test$="${name}"]`)!);
  }

  function recipeNames(): ReadonlyArray<string> {
    return Array.from(page.querySelectorAll('app-recipe-list h3')).map(normalizedText);
  }
});
