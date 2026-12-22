import { expect, Page } from '@playwright/test';
import type { Nutrition, Product } from '../src/app/services/product.model';

const DOCUMENTS_PATH = 'projects/demo-carbs-e2e/databases/(default)/documents';
const EMULATOR_URL = 'http://127.0.0.1:8080';

const NO_NUTRITION: Nutrition = {
  calories: 0,
  carbs: 0,
  sugar: 0,
  fiber: 0,
  fat: 0,
  protein: 0,
  sodium: 0,
  caffeine: 0,
  salt: 0,
  potassium: 0,
  magnesium: 0,
  calcium: 0,
};

/** An everyday food unless `type` says otherwise; nutrients left out are 0. */
export type SeedFood = Pick<Product, 'id' | 'name' | 'kind'> &
  Partial<Pick<Product, 'type'>> & { readonly nutritionPer100g: Partial<Nutrition> };

/** Replaces everything in the emulator with these foods, and points the page's app at it. */
export async function useFoods(page: Page, foods: ReadonlyArray<SeedFood>): Promise<void> {
  await send('DELETE', `/emulator/v1/${DOCUMENTS_PATH}`);
  await Promise.all(foods.map(saveFood));
  await page.addInitScript(() => localStorage.setItem('firestoreEmulator', 'true'));
}

/** Adds a food to the catalogue, or replaces the one with the same id. */
export async function saveFood(food: SeedFood): Promise<void> {
  const { id, name, kind, type = 'daily', nutritionPer100g } = food;
  await send('PATCH', `/v1/${DOCUMENTS_PATH}/foods/${id}`, {
    fields: {
      name: { stringValue: name },
      kind: { stringValue: kind },
      type: { stringValue: type },
      nutritionPer100g: {
        mapValue: {
          fields: Object.fromEntries(
            Object.entries({ ...NO_NUTRITION, ...nutritionPer100g }).map(([nutrient, value]) => [
              nutrient,
              { doubleValue: value },
            ]),
          ),
        },
      },
    },
  });
}

export async function openEverydayNutrition(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Everyday nutrition' }).click();
  await expect(page.getByRole('heading', { name: 'Daily fuel calculator' })).toBeVisible();
}

async function send(method: string, path: string, body?: object): Promise<void> {
  const response = await fetch(EMULATOR_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`Firestore emulator: ${method} ${path} -> ${await response.text()}`);
  }
}
