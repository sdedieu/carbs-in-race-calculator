import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  getButtonByName,
  getInputByLabel,
  normalizedText,
  setInputValue,
} from '../../testing/dom-testing';
import { provideProductServiceStub } from '../../testing/product-service.stub';
import {
  provideRecipeServiceStub,
  RecipeServiceStub,
  TEST_RECIPE,
} from '../../testing/recipe-service.stub';
import { RecipeFormComponent } from './recipe-form.component';
import { RecipeService } from './recipe.service';

describe('RecipeFormComponent', () => {
  let fixture: ComponentFixture<RecipeFormComponent>;
  let page: HTMLElement;
  let recipes: RecipeServiceStub;
  let saved: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideProductServiceStub(), provideRecipeServiceStub()],
    });
    recipes = TestBed.inject(RecipeService) as unknown as RecipeServiceStub;
    fixture = TestBed.createComponent(RecipeFormComponent);
    fixture.componentRef.setInput('recipe', TEST_RECIPE);
    saved = vi.fn<() => void>();
    fixture.componentInstance.saved.subscribe(saved);
    document.body.append(fixture.nativeElement);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  async function save(): Promise<void> {
    getButtonByName(page, 'Save recipe').click();
    await fixture.whenStable();
  }

  const alerts = () => [...page.querySelectorAll('[role="alert"]')].map(normalizedText);

  it.each([
    ['Name', ' ', 'Give the recipe a name.'],
    ['Portions', '0', 'Portions must be a whole number from 1 to 100.'],
    ['Portions', '', 'Portions must be a whole number from 1 to 100.'],
    ['Portions', '1.5', 'Portions must be a whole number from 1 to 100.'],
    ['Portions', '101', 'Portions must be a whole number from 1 to 100.'],
    ['Banana in grams', '0', 'Enter more than 0 g, up to 5,000 g.'],
    ['Banana in grams', '', 'Enter more than 0 g, up to 5,000 g.'],
  ])('refuses %s = "%s" and goes back to that field', async (label, value, message) => {
    const field = getInputByLabel(page, label);
    setInputValue(field, value);
    await save();

    expect(alerts()).toEqual([message]);
    expect(document.activeElement).toBe(field);
    expect(document.getElementById(field.getAttribute('aria-describedby')!)).not.toBeNull();
    expect(saved).not.toHaveBeenCalled();
  });

  it('explains why a number the browser cannot read is refused', async () => {
    const portions = getInputByLabel(page, 'Portions');
    Object.defineProperty(portions, 'validity', { value: { badInput: true } });
    setInputValue(portions, '');
    await save();

    expect(alerts()).toEqual(['Portions must be a whole number from 1 to 100.']);
  });

  it('shows no error before a first save, so that the buttons do not move under the pointer', async () => {
    const name = getInputByLabel(page, 'Name');
    setInputValue(name, '');
    name.blur();
    await fixture.whenStable();

    expect(alerts()).toEqual([]);
  });

  it('goes to the ingredient search when the last ingredient was removed', async () => {
    getButtonByName(page, 'Remove Banana').click();
    await fixture.whenStable();
    getButtonByName(page, 'Remove Rolled oats').click();
    await fixture.whenStable();
    await save();

    expect(alerts()).toEqual(['Add at least one ingredient to save this recipe.']);
    expect(document.activeElement).toBe(getInputByLabel(page, 'Add an ingredient'));
  });

  it('saves less than 1 g of an ingredient', async () => {
    setInputValue(getInputByLabel(page, 'Banana in grams'), '0.5');
    await save();

    expect(recipes.recipes()[0].ingredients[1].grams).toBe(0.5);
    expect(saved).toHaveBeenCalledOnce();
  });

  it('stays open with a message when saving fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(recipes, 'save').mockRejectedValue(new Error('denied'));
    await save();

    expect(alerts()).toEqual(['The recipe could not be saved. Please try again.']);
    expect(saved).not.toHaveBeenCalled();
  });
});
