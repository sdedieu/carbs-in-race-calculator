# CLAUDE.md — carbs-in-race-calculator

Context for AI agents. Read this first; only open source files when you need details not covered here.
The owner is French-speaking: reply in French. Code, UI text, identifiers and commits stay in English.

> **Rule: keep this file current.** Any change to a feature, the data model, Firestore collections, commands,
> structure or conventions must update CLAUDE.md in the same change. Do it without being asked.

## Product

Personal web app (mobile later) with two tabs, switched in `src/app/app.ts` (`activeCalculator` signal, `'race' | 'daily'`, no router; `app.routes.ts` is empty).

1. **Race fuel** (original feature, default tab) — plan what to carry on a bike ride/race.
   Inputs: duration (hours + minutes), target carbs per hour (default 3h30, 80 g/h).
   User picks quantities (servings, step 0.25) of race products (gels, bars, drink mixes, electrolytes…).
   Outputs: totals and per-hour values (calories, carbs, sugar, fat, protein, sodium, caffeine…) and a
   carb target card: goal = carbs/h × duration; "on target" if |delta| ≤ 10 g, else over/under.
2. **Everyday nutrition** — daily calorie tracking to lose or keep weight, never exceed the daily limit.
   Inputs: daily calorie target (UI label "BMR (kcal)", default 2100) and body mass (default 76 kg).
   User searches foods (Ciqual database in Firestore), enters grams eaten, sees consumed vs remaining.
   Goals (`DailyNutritionState.goals`): calories range 90–100 % of target; protein 2 g/kg; fat 1 g/kg;
   sugar max 1 g/kg; carbs = (calories − protein kcal − fat kcal) / 4 for min and max bounds
   (4 kcal/g protein & carbs, 9 kcal/g fat). Status per nutrient: under / on / over target + `toBoundary`.
   Foods can be starred as favorites (persisted in Firestore) so they show without searching.

State is in memory only: quantities and settings are lost on reload (no daily log persisted yet).
Switching tabs keeps settings (covered by e2e test).

## Stack

- Angular 22.1 (standalone components, signals, zoneless (no zone.js), OnPush everywhere, new control flow `@if/@for/@switch`)
- AngularFire 20 + Firebase JS SDK: Firestore only (no Auth). Firebase Hosting.
- Tailwind CSS 4 via `@tailwindcss/postcss` (`src/styles.css` = `@import 'tailwindcss'`). Styling is inline utility classes in templates; no component CSS files.
- TypeScript 6.0 strict + strictTemplates. RxJS 7.8 (only for Firestore streams via `rxResource`).
- Unit tests: Vitest 4 + jsdom through `@angular/build:unit-test` (`ng test`). E2E: Playwright 1.62 (Chromium).
- Prettier 3 (`.prettierrc`: printWidth 100, singleQuote, Angular parser for .html). npm 10.

## Commands

```bash
cp src/environments/environment.development.example.ts src/environments/environment.development.ts  # once, then fill real values (Firebase console)
npm start                         # ng serve → http://localhost:4200 (development config)
npm run build                     # production build → dist/carbs-in-race-calculator/browser
npm test -- --watch=false         # Vitest unit tests, single run
npx playwright install chromium   # once per Playwright version
npm run test:e2e                  # Playwright, starts dev server on 127.0.0.1:4200 itself
npx firebase deploy --only hosting  # deploy dist/…/browser (firebase.json); build first
node scripts/extract.js scripts/ciqual.json  # regenerate src/app/services/ciqual-food.data.ts from Ciqual API
```

Ignore `dist/`, `playwright-report/`, `node_modules/`, `package-lock.json` and the huge generated
`src/app/services/ciqual-food.data.ts` (~900 KB, 2,904 foods) and `scripts/ciqual.json` (2 MB): never read them whole.

## Structure

```text
src/
├── main.ts, index.html, styles.css
├── environments/
│   ├── environment.ts                          # firebaseConfig placeholders (<API_KEY>…), committed
│   ├── environment.development.example.ts      # template for the local dev config, committed
│   ├── environment.development.ts              # real dev firebaseConfig, LOCAL ONLY (gitignored, never commit)
│   └── environment.e2e.ts                      # 🚧 demo project + Firestore emulator (design 001)
└── app/
    ├── app.ts                 # root shell: header + tab switch (race | daily)
    ├── app.config.ts          # providers: router, Firebase app, Firestore
    ├── services/
    │   ├── product.model.ts   # Product, Nutrition, ProductId, ProductKind, ProductQuantities, NutritionType
    │   ├── product.service.ts # ProductService (root): Firestore access + nutrition math, EMPTY_NUTRITION
    │   └── ciqual-food.data.ts# generated seed data (not imported by the app)
    ├── features/
    │   ├── race-fuel/
    │   │   ├── +state/race-fuel-state.ts           # RaceFuelState
    │   │   ├── race-fuel-calculator.component.ts   # <app-race-fuel-calculator> tab page
    │   │   └── fuel-plan-row.component.ts          # one product row with quantity stepper
    │   └── daily-nutrition/
    │       ├── +state/daily-nutrition-state.ts     # DailyNutritionState
    │       ├── daily-nutrition-calculator.component.ts # <app-daily-nutrition-calculator> tab page (search, goal cards, rows)
    │       └── daily-food-row.component.ts         # food row: per-100g values, grams input, favorite toggle
    ├── shared/ui/             # presentational, inputs/outputs only
    │   ├── number-field.component.ts               # labelled number input → valueChange(string)
    │   ├── quantity-stepper.component.ts           # −/+ stepper with input
    │   ├── target-status-card.component.ts         # progress card (state, labels, progress %)
    │   ├── nutrition-summary-card.component.ts     # label/value/perHour/tone tile
    │   ├── nutrition-total-amounts-card.component.ts # totals for selected Nutrition keys
    │   └── nutrition-values.ts                     # <app-nutrition-values> 6-value dl (kcal, carbs, sugar, fiber, fat, protein)
    └── testing/
        ├── dom-testing.ts           # getInputByLabel, getButtonByName, setInputValue, normalizedText
        └── product-service.stub.ts  # TEST_PRODUCTS + provideProductServiceStub()
e2e/calculator-workflows.spec.ts     # Playwright journeys
scripts/extract.js, scripts/ciqual.json  # Ciqual (ANSES) scraper → ciqual-food.data.ts
```

## Data model (`product.model.ts`)

```ts
interface Nutrition { calories, carbs, sugar, fiber, fat, protein, sodium, caffeine, salt, potassium, magnesium, calcium: number }
interface Product {
  id: ProductId; name: string; isFavorite: boolean;      // isFavorite is computed client-side, not stored
  type: 'daily' | 'race' | 'both'; kind: ProductKind;     // kind: bar, gel, drink, fruit, meat, fish, dairy…
  brand?, serving?, servingGrams?, servingSuggestion?, sourceLabel?, sourceUrl?;
  nutritionPerServing?: Nutrition;   // race products (per gel/bar/sachet)
  nutritionPer100g?: Nutrition;      // daily foods (Ciqual)
  origin?: 'catalog' | 'custom' | 'recipe';            // 🚧 WIP (design 001); absent = catalog
  ingredients?: RecipeIngredient[]; totalGrams?: number; // 🚧 WIP: recipe snapshots (productId, name, grams, nutritionPer100g)
}
type ProductQuantities = Partial<Record<ProductId, number>>;  // servings (race) or grams (daily)
```

🚧 WIP types for custom foods/recipes: `CustomFoodDraft`, `RecipeDraft`, `RecipeDraftIngredient`, `NewProduct`; `ProductKind` also has `custom` and `recipe`.
Units: calories in kcal; carbs, sugar, fiber, fat, protein, salt in g; sodium, potassium, magnesium, calcium, caffeine in mg.
Always spread `EMPTY_NUTRITION` when building a `Nutrition` (Ciqual foods only fill the first 6 fields).

## Firestore

Firebase config values are never committed: they were purged from the git history (2026-12-13).
`environment.ts` keeps placeholders, so a production build needs real values put in locally before `firebase deploy`.

- `foods/{id}` — catalog. Race products have `type: 'race'`; Ciqual foods have `type: 'daily'` (current `extract.js` `inferType` returns `'both'`: check before regenerating). Seeding from `ciqual-food.data.ts` is done manually (no script in repo).
- `users/me/favorites/{id}` — favorite foods (product data without `id`/`isFavorite`). `me` is hardcoded: single user, no Auth.
- No `firestore.rules` / indexes in the repo.

## ProductService (key API)

- `raceProductsResource` → `foods where type in ['race', 'both']`, → `raceProducts()`.
- `search` signal → `debounced(search, 300)` → `searchLowerCase`; `filteredProductsResource` loads `foods` when search is non-empty.
  Known quirk: the `orderBy/startAt/endAt` query `q` is built but unused, so the whole `foods` collection is fetched and filtered client-side (`DailyNutritionState.filteredProducts`, `name.includes(search)`).
- `products` (linkedSignal) accumulates every search result seen; `allProducts` = products + favorites (favorites win, sorted by name); `dailyProducts` = `type daily|both`.
- `favoritesResource`, `addAsFavorite`, `removeAsFavorite`, `setProducts` (bulk write to favorites).
- Math: `calculateNutritionForGrams(product, g)` (per100g, fallback perServing/servingGrams),
  `calculateNutritionForRaceServings(product, n)` (perServing, fallback per100g × servingGrams); negatives/NaN → 0; throws if no usable nutrition.
- `createEmptyQuantities(products)`.

## Conventions

- Feature state classes live in `features/<feature>/+state/`, decorated with Angular 22 `@Service()`, injected with `inject()`.
  Private writable signals (`xxxSignal`), public `computed` read-only views, explicit methods for user actions
  (`setX(value: string | number)` that parse + clamp, `setQuantity`, `resetPlan`). Components never write signals directly.
- Components: standalone, `ChangeDetectionStrategy.OnPush`, inline `template`, `input()/input.required()/output()`, `protected` members for template, view models built with `computed` (`productRows`, `totalCards`, `goalStatusCards`).
  Selector prefix `app-`. Files named `*.component.ts`.
- Clamps: race hours 0–99, minutes 0–59, carbs/h 0–200, servings 0–99 rounded to 0.25; daily calories 0–10000, mass 0–500, grams 0–5000.
- Number formatting: `Intl.NumberFormat('en-US')` (e.g. `2,700 kcal`, `335–410 g`).
- Every interactive/important element has a `data-test` attribute; inputs have accessible labels (aria-label or wrapping `<label><span>`).
- Tests: every `.ts` has a sibling `.spec.ts`. Feature specs render the component with `provideProductServiceStub()` and assert visible text through `dom-testing.ts` helpers (user-centric, no internals). State/service specs test calculations. Never hit real Firestore in unit tests.
  When changing behaviour, update unit specs and, for user journeys, `e2e/calculator-workflows.spec.ts`.
- Features are designed then built with the Charted Coding workflow (charted-init → scaffold → wip → next-test → green).
  Design docs live in `design-docs/NNN-slug.md`; WIP code carries `/** @deprecated 🚧 work in progress */` and throws
  `new Error('🚧 work in progress')`, planned tests are `it.todo` (Vitest) / `test.fixme` (Playwright, no todo API) with steps as comments.
  In progress: `design-docs/001-custom-foods-and-recipes.md` (custom foods, recipes, e2e on Firestore emulator).
- Keep `README.md` features section in sync when adding a feature (and this file, see rule at top).
