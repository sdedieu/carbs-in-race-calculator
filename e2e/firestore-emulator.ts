import { expect, Page } from '@playwright/test';
import type { Nutrition, Product } from '../src/app/services/product.model';

const DOCUMENTS_PATH = 'projects/demo-carbs-e2e/databases/(default)/documents';
const EMULATOR_URL = 'http://127.0.0.1:8080';

/** An everyday food unless `type` says otherwise. */
export type SeedFood = Pick<Product, 'id' | 'name' | 'kind'> &
  Partial<Pick<Product, 'type'>> & { readonly nutritionPer100g: Partial<Nutrition> };

/** Replaces everything in the emulator with these foods, and points the page's app at it. */
export async function useFoods(page: Page, foods: ReadonlyArray<SeedFood>): Promise<void> {
  await send('DELETE', `/emulator/v1/${DOCUMENTS_PATH}`);
  await Promise.all(foods.map(saveFood));
  await page.addInitScript(() => localStorage.setItem('firestoreEmulator', 'true'));
}

export async function openEverydayNutrition(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Everyday nutrition' }).click();
  await expect(page.getByRole('heading', { name: 'Daily fuel calculator' })).toBeVisible();
}

function saveFood({ id, name, kind, type = 'daily', nutritionPer100g }: SeedFood): Promise<void> {
  // The app expects every nutrient: those left out are 0.
  const nutrition: Nutrition = {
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
    ...nutritionPer100g,
  };
  const nutrients = Object.entries(nutrition).map(([key, value]) => [key, { doubleValue: value }]);
  return send('PATCH', `/v1/${DOCUMENTS_PATH}/foods/${id}`, {
    fields: {
      name: { stringValue: name },
      kind: { stringValue: kind },
      type: { stringValue: type },
      nutritionPer100g: { mapValue: { fields: Object.fromEntries(nutrients) } },
    },
  });
}

async function send(method: string, path: string, body?: object): Promise<void> {
  const response = await fetch(EMULATOR_URL + path, {
    method,
    // `owner` is the emulator's administrator, not subject to its rules.
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`Firestore emulator: ${method} ${path} -> ${await response.text()}`);
  }
}
