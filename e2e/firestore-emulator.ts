import { expect, Page } from '@playwright/test';
import type { Nutrition, Product } from '../src/app/services/product.model';

const PROJECT_ID = 'demo-carbs-e2e';
const DOCUMENTS_PATH = `projects/${PROJECT_ID}/databases/(default)/documents`;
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
      ...(kind === 'recipe' && { ingredients: { arrayValue: {} } }),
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

/** Deletes a food from the catalogue only, as if someone else had. */
export async function deleteFood(name: string): Promise<void> {
  const { documents } = (await send('GET', `/v1/${DOCUMENTS_PATH}/foods`)) as {
    documents: { name: string; fields: { name: { stringValue: string } } }[];
  };
  const food = documents.find(({ fields }) => fields.name.stringValue === name);
  if (!food) throw new Error(`No food named ${name}`);
  await send('DELETE', `/v1/${food.name}`);
}

/** Waits for a favorite to be stored: the page shows it before, and a reload would lose it. */
export async function waitForStoredFavorite(id: string): Promise<void> {
  await expect(() => send('GET', `/v1/${DOCUMENTS_PATH}/users/me/favorites/${id}`)).toPass({
    timeout: 5_000,
  });
}

/** Makes Firestore refuse, or accept again, what the page writes. */
export async function setWritesAllowed(allowed: boolean): Promise<void> {
  const content = `
    rules_version = '2';
    service cloud.firestore {
      match /databases/{database}/documents {
        match /{document=**} { allow read; allow write: if ${allowed}; }
      }
    }`;
  await send('PUT', `/emulator/v1/projects/${PROJECT_ID}:securityRules`, {
    rules: { files: [{ name: 'firestore.rules', content }] },
  });
}

/** Holds what the page sends to Firestore from now on, until the returned function is called. */
export async function holdFirestore(page: Page): Promise<() => void> {
  let release = (): void => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(`${EMULATOR_URL}/**`, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

export async function openEverydayNutrition(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Everyday nutrition' }).click();
  await expect(page.getByRole('heading', { name: 'Daily fuel calculator' })).toBeVisible();
}

async function send(method: string, path: string, body?: object): Promise<unknown> {
  const response = await fetch(EMULATOR_URL + path, {
    method,
    // `owner` is the emulator's administrator, not subject to its rules.
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`Firestore emulator: ${method} ${path} -> ${await response.text()}`);
  }
  return response.json();
}
