import { Page } from '@playwright/test';

const DOCUMENTS = 'projects/demo-carbs-e2e/databases/(default)/documents';
const EMULATOR = 'http://127.0.0.1:8080';

const NO_NUTRITION = {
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

export interface SeededFood {
  readonly id: string;
  readonly name: string;
  readonly type?: 'daily' | 'race' | 'both';
  readonly nutritionPer100g: Partial<typeof NO_NUTRITION>;
}

/** Replaces the whole catalogue: tests that use it must not run in parallel. */
export async function seedFoods(page: Page, foods: ReadonlyArray<SeededFood>): Promise<void> {
  const headers = { Authorization: 'Bearer owner' };
  const cleared = await page.request.delete(`${EMULATOR}/emulator/v1/${DOCUMENTS}`, { headers });
  if (!cleared.ok()) throw new Error(`Emulator not cleared: ${cleared.status()}`);

  for (const { id, name, type = 'daily', nutritionPer100g } of foods) {
    const nutrition = Object.entries({ ...NO_NUTRITION, ...nutritionPer100g });
    const seeded = await page.request.post(`${EMULATOR}/v1/${DOCUMENTS}/foods?documentId=${id}`, {
      headers,
      data: {
        fields: {
          name: { stringValue: name },
          type: { stringValue: type },
          kind: { stringValue: 'cereal' },
          nutritionPer100g: {
            mapValue: {
              fields: Object.fromEntries(
                nutrition.map(([key, value]) => [key, { doubleValue: value }]),
              ),
            },
          },
        },
      },
    });
    if (!seeded.ok()) throw new Error(`${name} not seeded: ${await seeded.text()}`);
  }

  await page.addInitScript(() => localStorage.setItem('firestoreEmulator', 'true'));
}
