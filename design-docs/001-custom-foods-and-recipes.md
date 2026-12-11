# 001 — Custom foods and recipes

> Status: **ACCEPTED** by the owner on 2026-12-11.

# Goals

- In the **Everyday nutrition** tab, let the user create a **custom food** that is not in the Ciqual catalog, by entering its nutrition values per 100 g.
- Let the user create a **recipe**: a named combination of several existing daily foods (catalog, custom foods or other recipes), each with a quantity in grams.
- Custom foods and recipes behave like any other daily food: searchable, usable in "Build your day" with a quantity in grams, and can be starred as favorite.
- Persist them in Firestore (`foods` collection) so they survive a reload.
- Set up **e2e tests against the Firebase Local Emulator Suite** so Playwright never touches the production Firestore.

# Non-Goals

- No race-fuel support: custom foods and recipes are `type: 'daily'` only.
- No authentication / multi-user.
- No **editing** of a custom food or recipe in this iteration (agreed: done in a later iteration). Delete only.
- No live link between a recipe and its ingredients: values are snapshotted at save time (agreed).
- No barcode scan, no import from OpenFoodFacts or other APIs.
- No persistence of the daily log (quantities stay in memory, as today).

# Agreed decisions

| #   | Topic              | Decision                                                                                                                                                  |
| --- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Storage            | Shared `foods/{autoId}` collection of the Firebase project, with `origin: 'custom' \| 'recipe'`.                                                          |
| 2   | Visibility         | No special rule: custom foods and recipes show through search like any `foods` item; favorites already show when the search is empty.                     |
| 3   | Weights            | All weights are **eaten (cooked) weights**. Ingredient grams = cooked grams; recipe total weight = Σ ingredient grams. No separate "cooked weight" field. |
| 4   | Recipe values      | Snapshot of ingredient values at save time.                                                                                                               |
| 5   | Edit               | Later iteration. Delete is in scope.                                                                                                                      |
| 6   | Nested recipes     | **Allowed**: a recipe can be an ingredient of another recipe (works naturally with snapshots, it has `nutritionPer100g`).                                 |
| 7   | Custom food fields | Required: calories, protein, sugar, fat. Optional (default 0): carbs, fiber.                                                                              |
| 8   | E2E                | Playwright runs against the Firestore emulator (demo project), seeded per test.                                                                           |
| 9   | Ingredient search  | The recipe form has its own search field that queries the `foods` collection directly (independent from the "Build your day" search).                     |
| 10  | Favorites          | Favorites belong to the consumption screen only: no auto-favorite on creation, favorites are not merged into ingredient candidates.                       |

# Desired Behavior

## Custom food

1. In "Build your day", the user clicks **"New food"**. An inline panel opens above the food list.
2. The user enters a **name** and per-100 g values: **Calories (kcal), Protein (g), Sugar (g), Fat (g)** (required) and **Carbohydrates (g), Fiber (g), Sodium (mg), Salt (g), Potassium (mg)**, (optional, default 0).
3. **"Save food"** is disabled while the name is blank or a required value is empty. Values are clamped 0–1000 (kcal) / 0–100 (g) / 0–100000 (mg). Sodium and potassium are in mg, like the existing `Nutrition` data (e.g. 300 mg for Baouw electrolytes); salt stays in g.
4. On save, the panel closes and the food is written to `foods`. It is found by searching its name, with a "Custom" badge, quantity 0 g.
5. **"Cancel"** closes the panel without saving.

## Recipe

1. The user clicks **"New recipe"**. An inline panel opens.
2. The user enters a **recipe name**.
3. An **ingredient search** field (own search, independent from the main list) queries the `foods` collection and lists matching daily foods (catalog, custom foods, recipes). Clicking **"Add <name>"** adds it as an ingredient with 100 g by default; an already-added food is not listed again.
4. Each ingredient row shows its name, a grams input labelled "<name> grams in recipe" (0–5000, eaten weight) and a **"Remove <name>"** button.
5. A live **preview** shows the total weight (Σ ingredient grams) and nutrition per 100 g.
6. **"Save recipe"** is disabled while the name is blank or no ingredient has grams > 0. Ingredients at 0 g are dropped on save.
7. On save, the recipe is written to `foods`, found by search, with a "Recipe" badge and an ingredient summary (e.g. `Rolled oats 80 g · Banana 120 g`). The user then enters the grams eaten, like any food.

## Delete

- Custom foods and recipes show a **"Delete <name>"** button on their row. Deleting removes the `foods/{id}` document and its `users/me/favorites/{id}` copy, removes it from the list, and resets its quantity to 0.
- Catalog foods (no `origin` or `origin: 'catalog'`) have no delete button.
- A recipe that used a deleted food keeps working (snapshot).

# Design

## Data model — `src/app/services/product.model.ts` (modified)

```ts
export type ProductOrigin = 'catalog' | 'custom' | 'recipe';

export interface RecipeIngredient {
  readonly productId: ProductId;
  readonly name: string; // snapshot, for display
  readonly grams: number; // eaten weight
  readonly nutritionPer100g: Nutrition; // snapshot at save time
}

export interface Product {
  // ...existing fields
  readonly origin?: ProductOrigin; // absent = 'catalog'
  readonly ingredients?: ReadonlyArray<RecipeIngredient>; // recipes only
  readonly totalGrams?: number; // recipes only: Σ ingredient grams
}

export type CustomFoodNutrition = Pick<Nutrition, 'calories' | 'protein' | 'sugar' | 'fat'> &
  Partial<Pick<Nutrition, 'carbs' | 'fiber' | 'sodium' | 'salt' | 'potassium'>>;

export interface CustomFoodDraft {
  readonly name: string;
  readonly nutritionPer100g: CustomFoodNutrition;
}

export interface RecipeDraftIngredient {
  readonly product: Product;
  readonly grams: number;
}

export interface RecipeDraft {
  readonly name: string;
  readonly ingredients: ReadonlyArray<RecipeDraftIngredient>;
}

export type NewProduct = Omit<Product, 'id' | 'isFavorite'>;
```

`ProductKind` gains `'custom'` and `'recipe'`.

A custom food / recipe is a regular `Product` with `type: 'daily'` and `nutritionPer100g`, so **`calculateNutritionForGrams`, rows, totals and favorites work unchanged**.

## Recipe math — `src/app/services/recipe-nutrition.ts` (new, pure functions)

```ts
export function recipeTotalGrams(draft: RecipeDraft): number;
// Σ max(0, ingredient.grams)

export function recipeNutritionPer100g(
  draft: RecipeDraft,
  nutritionForGrams: (product: Product, grams: number) => Nutrition,
): Nutrition;
// Σ nutritionForGrams(product, grams) × 100 / recipeTotalGrams; EMPTY_NUTRITION when total is 0

export function toRecipeProduct(
  draft: RecipeDraft,
  nutritionForGrams: (product: Product, grams: number) => Nutrition,
): NewProduct;
// name trimmed, type 'daily', kind 'recipe', origin 'recipe', ingredients with grams > 0 as snapshots
// ({ productId, name, grams, nutritionPer100g: nutritionForGrams(product, 100) }), totalGrams, nutritionPer100g

export function toCustomFoodProduct(draft: CustomFoodDraft): NewProduct;
// name trimmed, type 'daily', kind 'custom', origin 'custom',
// nutritionPer100g = { ...EMPTY_NUTRITION, ...draft.nutritionPer100g } (optional values default to 0)
```

## ProductService — `src/app/services/product.service.ts` (modified)

- `createFood(product: NewProduct): Promise<ProductId>` → `addDoc(collection('foods'), product)`, returns the new id.
- `deleteFood(product: Product): Promise<void>` → `deleteDoc('foods/{id}')` + `deleteDoc('users/me/favorites/{id}')`, then removes it from the accumulated `products` linkedSignal (`products.update(...)`), otherwise the deleted item would stay in the merged list.
- `searchFoods(search: string): Observable<ReadonlyArray<Product>>` (new) → streams the `foods` collection, keeps `type` `daily|both` whose lowercased name contains `search`, maps `isFavorite: false`; `of([])` when `search` is blank. Used by the recipe form.
- The main list needs no new resource: `filteredProductsResource` already streams the whole `foods` collection live, so a created food appears in search results.
- `ProductServiceStub` (`testing/product-service.stub.ts`) gets in-memory `createFood` / `deleteFood` that update its catalog signal, and `searchFoods` returning `of(...)` the filtered catalog.

## DailyNutritionState — `features/daily-nutrition/+state/daily-nutrition-state.ts` (modified)

- `createCustomFood(draft: CustomFoodDraft): Promise<void>` → `productService.createFood(toCustomFoodProduct(draft))`.
- `createRecipe(draft: RecipeDraft): Promise<void>` → `productService.createFood(toRecipeProduct(draft, calculateNutritionForGrams))`.
- `deleteFood(productId: ProductId): Promise<void>` → find product (throws if unknown), `productService.deleteFood`, then quantity reset to 0. Throws if the product is a catalog food.

## RecipeDraftState — `features/daily-nutrition/+state/recipe-draft-state.ts` (new, `@Service()`, provided in `RecipeFormComponent.providers`)

Owns the recipe being built (component-scoped, discarded when the panel closes). Owns its **own ingredient search**: `ingredientSearchSignal` → `debounced(…, 300)` → `candidatesResource = rxResource({ params: search, stream: productService.searchFoods(search) })`. The main list search (`ProductService.search`) is untouched.

- private signals: `nameSignal`, `ingredientsSignal: RecipeDraftIngredient[]`, `ingredientSearchSignal`.
- public computed: `name`, `ingredients`, `ingredientSearch`, `isSearching` (resource loading), `candidates` (`candidatesResource` results excluding already-added ingredients; empty when search is blank), `totalGrams`, `nutritionPer100g` (preview), `canSave`, `draft: RecipeDraft`.
- methods: `setName(value: string)`, `setIngredientSearch(value: string)`, `addIngredient(product: Product)` (100 g, ignored if present), `setIngredientGrams(productId: ProductId, value: string | number)` (clamp 0–5000), `removeIngredient(productId: ProductId)`.

## UI components (`features/daily-nutrition/`)

- **`CustomFoodFormComponent`** (new, `custom-food-form.component.ts`, `<app-custom-food-form>`): presentational, local form state (UI-only signals). Name input "Food name" + `NumberFieldComponent` ×9 labelled "Calories (kcal)", "Protein (g)", "Sugar (g)", "Fat (g)", "Carbohydrates (g)", "Fiber (g)", "Sodium (mg)", "Salt (g)", "Potassium (mg)". Outputs: `save: CustomFoodDraft`, `cancel: void`. `data-test="custom-food-form"`.
- **`RecipeFormComponent`** (new, `recipe-form.component.ts`, `<app-recipe-form>`): provides `RecipeDraftState`. Outputs: `save: RecipeDraft`, `cancel: void`. Renders "Recipe name", "Search ingredient", candidate list ("Add <name>"), ingredient rows, preview (`<app-nutrition-values>` per 100 g + "Total <n> g"), "Save recipe", "Cancel". `data-test="recipe-form"`.
- **`DailyNutritionCalculatorComponent`** (modified): "New food" / "New recipe" buttons; UI-only `openPanel` signal `'none' | 'food' | 'recipe'`; on `save` awaits `state.createCustomFood/createRecipe` then closes the panel; passes `(deleteClicked)` from rows to `state.deleteFood`.
- **`DailyFoodRowComponent`** (modified): new output `deleteClicked: void`; "Custom" / "Recipe" badge from `product.origin`; for recipes, the ingredient summary; "Delete <name>" button only for `custom` / `recipe`.

## E2E against the Firestore emulator

- **`firebase.json`** (modified): `"emulators": { "firestore": { "host": "127.0.0.1", "port": 8080 }, "ui": { "enabled": false }, "singleProjectMode": true }`.
- **`src/environments/environment.e2e.ts`** (new): same shape as `environment.ts` with `projectId: 'demo-carbs-in-race-calculator'` (the `demo-` prefix makes the SDK/emulator refuse any real project access) and `firestoreEmulator: { host: '127.0.0.1', port: 8080 }`. `environment.ts` / `environment.development.ts` get `firestoreEmulator: undefined`.
- **`angular.json`** (modified): build configuration `e2e` (= development + file replacement to `environment.e2e.ts`) and serve configuration `e2e`.
- **`src/app/app.config.ts`** (modified): `provideFirestore(() => { const db = getFirestore(); if (environment.firestoreEmulator) connectFirestoreEmulator(db, host, port); return db; })`.
- **`package.json`** (modified): devDependency `firebase-tools`; script `"test:e2e": "firebase emulators:exec --only firestore --project demo-carbs-in-race-calculator \"playwright test\""`. Requires Java ≥ 11 on the machine (emulator).
- **`playwright.config.ts`** (modified): `webServer.command: 'npm start -- --configuration e2e --host 127.0.0.1 --port 4200'`, `reuseExistingServer: false` (never reuse a dev server pointing to prod), `workers: 1` / `fullyParallel: false` (one shared emulator database).
- **`e2e/support/firestore-emulator.ts`** (new): `resetFirestore()` → `DELETE http://127.0.0.1:8080/emulator/v1/projects/demo-carbs-in-race-calculator/databases/(default)/documents`; `seedFoods(foods)` → Firebase JS SDK in Node (`initializeApp({ projectId }) + connectFirestoreEmulator + setDoc`).
- **`e2e/fixtures/foods.ts`** (new): a few race products and daily foods (Rolled oats, Banana, Maurten Gel 160…) with stable ids.
- **`e2e/calculator-workflows.spec.ts`** (modified): `beforeEach` resets and seeds, then `page.goto('/')`. Existing journeys keep working on seeded data.

## Diagram

```mermaid
flowchart TD
    DNC["DailyNutritionCalculatorComponent<br>openPanel: 'none'|'food'|'recipe'"]
    CFF["CustomFoodFormComponent<br>(save: CustomFoodDraft) (cancel)"]
    RF["RecipeFormComponent<br>(save: RecipeDraft) (cancel)"]
    RDS["RecipeDraftState<br>name, ingredients, candidates,<br>totalGrams, nutritionPer100g, canSave"]
    DFR["DailyFoodRowComponent<br>[product] (deleteClicked)"]
    DNS["DailyNutritionState<br>createCustomFood / createRecipe / deleteFood"]
    RN["recipe-nutrition.ts<br>recipeNutritionPer100g / toRecipeProduct /<br>toCustomFoodProduct"]
    PS["ProductService<br>createFood / deleteFood<br>filteredProductsResource, favoritesResource"]
    FS[("Firestore<br>foods/{id}<br>users/me/favorites/{id}")]
    EMU[("Firestore emulator<br>demo-carbs-in-race-calculator<br>(e2e only)")]

    DNC --> CFF
    CFF -->|"save(CustomFoodDraft) → createCustomFood"| DNS
    DNC --> RF
    RF --> RDS
    RDS -->|"searchFoods(search): Observable&lt;Product[]&gt;<br>calculateNutritionForGrams"| PS
    RDS -->|"recipeNutritionPer100g (preview)"| RN
    RF -->|"save(RecipeDraft) → createRecipe"| DNS
    DNC --> DFR
    DFR -->|"deleteClicked → deleteFood(id)"| DNS
    DNS -->|"toCustomFoodProduct / toRecipeProduct"| RN
    DNS -->|"createFood(NewProduct): Promise&lt;id&gt;<br>deleteFood(product)"| PS
    PS -->|"addDoc / deleteDoc / collectionData"| FS
    PS -.->|"connectFirestoreEmulator (environment.e2e)"| EMU
```

## File inventory

New:

- `src/app/services/recipe-nutrition.ts` + `recipe-nutrition.spec.ts`
- `src/app/features/daily-nutrition/+state/recipe-draft-state.ts` + `recipe-draft-state.spec.ts`
- `src/app/features/daily-nutrition/custom-food-form.component.ts` + `custom-food-form.component.spec.ts`
- `src/app/features/daily-nutrition/recipe-form.component.ts` + `recipe-form.component.spec.ts`
- `src/environments/environment.e2e.ts`
- `e2e/support/firestore-emulator.ts`, `e2e/fixtures/foods.ts`

Modified:

- `src/app/services/product.model.ts`
- `src/app/services/product.service.ts` + `product.service.spec.ts`
- `src/app/testing/product-service.stub.ts`
- `src/app/features/daily-nutrition/+state/daily-nutrition-state.ts` + spec
- `src/app/features/daily-nutrition/daily-nutrition-calculator.component.ts` + spec
- `src/app/features/daily-nutrition/daily-food-row.component.ts` + spec
- `src/app/app.config.ts`, `src/environments/environment.ts`, `environment.development.ts`
- `firebase.json`, `angular.json`, `package.json`, `playwright.config.ts`, `e2e/calculator-workflows.spec.ts`
- `CLAUDE.md` (product, data model, Firestore, commands, structure, e2e) and `README.md` features section

# Testing Strategy

## `src/app/services/recipe-nutrition.spec.ts` (unit)

### computes per-100g nutrition from ingredient grams

- Arrange: draft with Rolled oats 100 g and Banana 100 g (stub catalog values).
- Act: `recipeNutritionPer100g(draft, calculateNutritionForGrams)`.
- Assert: calories = (oats kcal per 100 g + banana kcal per 100 g) / 2.

### sums ingredient grams as the recipe total weight

- Arrange: oats 80 g, banana 120 g.
- Act: `recipeTotalGrams(draft)`.
- Assert: 200.

### returns empty nutrition when total weight is 0

- Arrange: one ingredient at 0 g.
- Assert: `recipeNutritionPer100g` equals `EMPTY_NUTRITION`.

### builds a recipe product with ingredient snapshots

- Arrange: name " Porridge ", oats 80 g, banana 120 g, rice 0 g.
- Act: `toRecipeProduct(draft, calculateNutritionForGrams)`.
- Assert: name "Porridge", `type 'daily'`, `kind 'recipe'`, `origin 'recipe'`, two ingredients `{ productId, name, grams, nutritionPer100g }` (rice dropped), `totalGrams` 200, `nutritionPer100g` filled.

### accepts a recipe as an ingredient

- Arrange: an existing recipe product (nutritionPer100g calories 200) 100 g + banana 100 g.
- Assert: per-100g calories = (200 + 89) / 2.

### builds a custom food product with optional values defaulting to 0

- Act: `toCustomFoodProduct({ name: ' Homemade granola ', nutritionPer100g: { calories: 450, protein: 10, sugar: 20, fat: 15 } })`.
- Assert: name "Homemade granola", `type 'daily'`, `kind 'custom'`, `origin 'custom'`, `nutritionPer100g` = `{ ...EMPTY_NUTRITION, calories: 450, protein: 10, sugar: 20, fat: 15, carbs: 0, fiber: 0 }`.

## `src/app/services/product.service.spec.ts` (unit, Firestore functions mocked as today)

### searches daily foods by name for recipe ingredients

- Arrange: `collectionData` on `foods` emits Banana (`both`), Rolled oats (`daily`), Maurten Gel 160 (`race`).
- Act: subscribe to `searchFoods('an')`, then `searchFoods('  ')`.
- Assert: first emits only Banana (race product excluded, case-insensitive match); blank search emits `[]` without querying.

### creates a food in the foods collection

- Act: `createFood(newProduct)`.
- Assert: `addDoc` called with the `foods` collection and `newProduct`; resolves the generated id.

### deletes a food and its favorite copy

- Act: `deleteFood(product)`.
- Assert: `deleteDoc` called for `foods/{id}` and `users/me/favorites/{id}`.

### removes a deleted food from the accumulated products

- Arrange: `products` contains the food from a previous search.
- Act: `deleteFood(product)`.
- Assert: `allProducts()` no longer contains it.

## `src/app/features/daily-nutrition/+state/daily-nutrition-state.spec.ts` (unit, stub service)

### creates a custom food that can be found by search

- Act: `createCustomFood({ name: 'Homemade granola', ... })`; `setSearchTerm('granola')`.
- Assert: `filteredProducts()` contains "Homemade granola" with `origin 'custom'`.

### creates a recipe whose nutrition counts in daily totals

- Act: `createRecipe({ name: 'Porridge', ingredients: [oats 100 g, banana 100 g] })`, find it, `setQuantity(id, 200)`.
- Assert: `totals().calories` = oats kcal + banana kcal (per 100 g each).

### deleting a custom food removes it and resets its quantity

- Arrange: custom food with 150 g.
- Act: `deleteFood(id)`.
- Assert: not in `products()`; `totals().calories` = 0.

### refuses to delete a catalog food

- Act: `deleteFood('banana')`.
- Assert: rejects; banana still listed.

## `src/app/features/daily-nutrition/+state/recipe-draft-state.spec.ts` (unit, stub service)

### lists ingredient candidates matching the search

- Act: `setIngredientSearch('ban')`.
- Assert: `candidates()` names = ["Banana"].

### adds an ingredient with 100 g by default and hides it from candidates

- Act: `addIngredient(banana)`; `setIngredientSearch('ban')`.
- Assert: `ingredients()` = [{ banana, 100 }]; `candidates()` empty; `totalGrams()` = 100.

### ignores adding the same ingredient twice

- Act: `addIngredient(banana)` twice.
- Assert: one ingredient.

### clamps ingredient grams between 0 and 5000

- Act: `setIngredientGrams('banana', '9000')`, then `'-5'`.
- Assert: 5000, then 0.

### removes an ingredient

- Act: add banana and oats, `removeIngredient('banana')`.
- Assert: only oats remains.

### can save only with a name and a positive ingredient

- Assert: `canSave()` false initially; false with name only; true with name + banana 100 g; false when banana set to 0 g; false with blank name " ".

### previews nutrition per 100 g

- Arrange: banana 100 g, oats 100 g.
- Assert: `nutritionPer100g().calories` = average of both per-100g calories.

## `src/app/features/daily-nutrition/custom-food-form.component.spec.ts` (component)

### emits the entered food on save

- Act: "Food name" = "Homemade granola", "Calories (kcal)" 450, "Protein (g)" 10, "Sugar (g)" 20, "Fat (g)" 15, "Carbohydrates (g)" 60; click "Save food".
- Assert: `save` emitted `{ name: 'Homemade granola', nutritionPer100g: { calories: 450, protein: 10, sugar: 20, fat: 15, carbs: 60, fiber: 0, sodium: 0, salt: 0, potassium: 0 } }`.

### disables save until name and required values are filled

- Assert: "Save food" disabled initially; still disabled with name + kcal only; enabled once protein, sugar and fat are filled.

### emits cancel

- Act: click "Cancel". Assert: `cancel` emitted.

## `src/app/features/daily-nutrition/recipe-form.component.spec.ts` (component, stub service)

### builds a recipe from searched ingredients

- Act: "Recipe name" = "Porridge"; "Search ingredient" = "oat"; click "Add Rolled oats"; "Rolled oats grams in recipe" = 80; search "ban"; click "Add Banana"; "Banana grams in recipe" = 120; click "Save recipe".
- Assert: `save` emitted with name "Porridge" and ingredients [oats 80 g, banana 120 g].

### shows a live per-100g preview

- Act: add Banana (100 g).
- Assert: preview contains "89 kcal" and "Total 100 g".

### removes an ingredient

- Act: add Banana, click "Remove Banana".
- Assert: no "Banana grams in recipe" input; "Save recipe" disabled.

## `src/app/features/daily-nutrition/daily-food-row.component.spec.ts` (component, existing file)

### shows a recipe badge and ingredient summary

- Arrange: recipe product with oats 80 g and banana 120 g.
- Assert: text contains "Recipe" and "Rolled oats 80 g · Banana 120 g".

### emits delete for custom foods and recipes only

- Arrange: custom product "Homemade granola" → click "Delete Homemade granola" → `deleteClicked` emitted.
- Arrange: catalog product Banana → no "Delete Banana" button.

## `src/app/features/daily-nutrition/daily-nutrition-calculator.component.spec.ts` (component, existing file)

### creates a custom food and tracks it in the day

- Act: click "New food"; fill "Homemade granola", 450 kcal, 10 / 20 / 15 g; "Save food"; search "granola"; "Homemade granola amount in grams" = 100.
- Assert: form closed; calorie status contains "450 kcal".

### creates a recipe and tracks it in the day

- Act: click "New recipe"; name "Porridge"; add Rolled oats 100 g and Banana 100 g; "Save recipe"; search "porridge"; "Porridge amount in grams" = 200.
- Assert: calorie status contains oats kcal + banana kcal.

### cancel closes the panel without creating anything

- Act: "New food" → name "Homemade granola" → "Cancel"; search "granola".
- Assert: no `custom-food-form`; no "Homemade granola" row.

### deletes a custom food from its row

- Arrange: create "Homemade granola", search it.
- Act: click "Delete Homemade granola".
- Assert: row gone.

## `e2e/calculator-workflows.spec.ts` (Playwright, Firestore emulator)

### existing journeys run on seeded emulator data

- Arrange: `resetFirestore()`, `seedFoods(FIXTURE_FOODS)`, goto "/".
- Assert: the two current tests pass unchanged.

### a user creates a custom food and tracks it

- Act: "Everyday nutrition" → "New food" → fill → "Save food" → search "granola" → 100 g.
- Assert: "450 kcal" visible in the calorie status; reload + search "granola" still finds it (persisted in emulator).

### a user creates a recipe from two foods and tracks it

- Act: "New recipe" → "Porridge" → add Rolled oats 100 g + Banana 100 g → "Save recipe" → search "porridge" → 200 g.
- Assert: calorie status shows the sum of both foods' kcal.

### a user deletes a custom food

- Arrange: seeded custom food "Homemade granola".
- Act: search "granola" → "Delete Homemade granola"; reload; search "granola".
- Assert: no result.

# Implementation sequence

1. **E2E emulator setup** (firebase.json, environment.e2e, angular.json, app.config, playwright, support + fixtures); existing e2e green on the emulator.
2. Model types + `recipe-nutrition.ts`.
3. `ProductService.createFood/deleteFood` + stub.
4. `DailyNutritionState` actions + `RecipeDraftState`.
5. `CustomFoodFormComponent`, then `RecipeFormComponent`.
6. Wire into `DailyNutritionCalculatorComponent` and `DailyFoodRowComponent`; new e2e journeys.
7. CLAUDE.md + README.

# Alternatives Considered

- **User collection `users/me/foods`**: cleaner separation from the seeded catalog, but rejected by the owner: everything lives in `foods`.
- **Recipes as live references** (`productId + grams` only, recomputed at read time): rejected, catalog items are only loaded on search; snapshots agreed.
- **Raw (uncooked) ingredient weights + cooked-weight field**: rejected, every weight is the eaten weight.
- **E2E against production Firestore** (current state): rejected, writes real data. **Mocking Firestore in the browser** (route interception): rejected, the Firestore SDK uses WebChannel streams, painful to mock; the emulator is the official way.
- **Modal dialog** instead of inline panel: needs a focus trap; inline panel is simpler and accessible.

# Open questions

None. Design accepted on 2026-12-11.
