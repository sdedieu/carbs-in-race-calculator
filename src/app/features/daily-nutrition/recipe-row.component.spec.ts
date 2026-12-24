import { TestBed } from '@angular/core/testing';
import { getInputByLabel, normalizedText, setInputValue } from '../../testing/dom-testing';
import { TEST_RECIPE } from '../../testing/recipe-service.stub';
import { RecipeRowComponent } from './recipe-row.component';

const [oats] = TEST_RECIPE.ingredients;

describe('RecipeRowComponent', () => {
  it('describes a recipe of one ingredient and one portion', () => {
    const fixture = TestBed.createComponent(RecipeRowComponent);
    fixture.componentRef.setInput('recipe', { ...TEST_RECIPE, portions: 1, ingredients: [oats] });
    fixture.componentRef.setInput('portions', 0);
    fixture.componentRef.setInput('nutrition', oats.product.nutritionPer100g);
    fixture.detectChanges();

    expect(normalizedText(fixture.nativeElement)).toContain(
      'Recipe · 1 ingredient 1 portion = 80 g',
    );
  });

  it('shows the counted portions when the typed number was limited', () => {
    const fixture = TestBed.createComponent(RecipeRowComponent);
    fixture.componentRef.setInput('recipe', TEST_RECIPE);
    fixture.componentRef.setInput('portions', 100);
    fixture.componentRef.setInput('nutrition', oats.product.nutritionPer100g);
    fixture.detectChanges();

    const portions = getInputByLabel(fixture.nativeElement, 'Banana oats portions');
    setInputValue(portions, '1000');
    portions.dispatchEvent(new Event('change'));

    expect(portions.value).toBe('100');
  });
});
