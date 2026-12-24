import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { TEST_RECIPE } from '../../testing/recipe-service.stub';

const firestoreMock = vi.hoisted(() => ({
  collection: vi.fn(),
  collectionData: vi.fn(),
  deleteDoc: vi.fn(),
  doc: vi.fn(),
  setDoc: vi.fn(),
}));

vi.mock('@angular/fire/firestore', () => ({
  Firestore: class Firestore {},
  query: vi.fn(),
  where: vi.fn(),
  collection: firestoreMock.collection,
  collectionData: firestoreMock.collectionData,
  deleteDoc: firestoreMock.deleteDoc,
  doc: firestoreMock.doc,
  setDoc: firestoreMock.setDoc,
}));

import { Firestore } from '@angular/fire/firestore';
import { RecipeService } from './recipe.service';

const [oats] = TEST_RECIPE.ingredients;
const withIngredient = (ingredient: unknown) => ({ ...TEST_RECIPE, ingredients: [ingredient] });

async function serviceWith(...documents: unknown[]): Promise<RecipeService> {
  firestoreMock.collectionData.mockReturnValue(of(documents));
  TestBed.configureTestingModule({ providers: [{ provide: Firestore, useValue: {} }] });
  const service = TestBed.inject(RecipeService);
  TestBed.tick();
  await Promise.resolve();
  return service;
}

describe('RecipeService', () => {
  it('sorts the stored recipes by name', async () => {
    const apple = { ...TEST_RECIPE, id: 'apple', name: 'Apple pie' };
    const service = await serviceWith(TEST_RECIPE, apple);

    expect(service.recipes()).toEqual([apple, TEST_RECIPE]);
    expect(service.someUnreadable()).toBe(false);
  });

  it.each([
    ['no name', { ...TEST_RECIPE, name: undefined }],
    ['no portion', { ...TEST_RECIPE, portions: 0 }],
    ['ingredients that are not a list', { ...TEST_RECIPE, ingredients: 'oats' }],
    ['no ingredient', { ...TEST_RECIPE, ingredients: [] }],
    ['an empty ingredient', withIngredient(null)],
    ['an ingredient without food', withIngredient({ grams: 10 })],
    ['a negative amount', withIngredient({ ...oats, grams: -1 })],
    [
      'a food without nutrition',
      withIngredient({ ...oats, product: { ...oats.product, nutritionPer100g: undefined } }),
    ],
    [
      'an unreadable nutrient',
      withIngredient({
        ...oats,
        product: { ...oats.product, nutritionPer100g: { calories: '9' } },
      }),
    ],
    [
      'a nutrient that breaks calculations',
      withIngredient({
        ...oats,
        product: {
          ...oats.product,
          nutritionPer100g: {
            ...oats.product.nutritionPer100g,
            fiber: { valueOf: 'x', toString: 'x' },
          },
        },
      }),
    ],
    [
      'a serving too small to divide by',
      withIngredient({
        ...oats,
        product: {
          ...oats.product,
          nutritionPer100g: undefined,
          servingGrams: 1e-310,
          nutritionPerServing: { ...oats.product.nutritionPer100g, calories: 0 },
        },
      }),
    ],
  ])('leaves out a stored recipe with %s', async (_, malformed) => {
    const service = await serviceWith(malformed, TEST_RECIPE);

    expect(service.recipes()).toEqual([TEST_RECIPE]);
    expect(service.someUnreadable()).toBe(true);
  });

  it('saves a recipe under its id', async () => {
    firestoreMock.doc.mockImplementation((_: object, path: string) => path);
    const { id, ...content } = TEST_RECIPE;

    await (await serviceWith()).save(TEST_RECIPE);

    expect(firestoreMock.setDoc).toHaveBeenCalledWith(`users/me/recipes/${id}`, content);
  });
});
