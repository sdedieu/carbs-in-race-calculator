# Recipes in Everyday nutrition

- **Ticket:** [KAN-4](https://appstrophe.atlassian.net/browse/KAN-4)
- **Status:** ✅ Accepted on 2026-12-24
- **Sources:** the ticket and its four mockups only (1. recipes tab, 2. create, 3. log a portion, 4. empty recipe refused)

# Goals

- A rider saves a group of everyday foods as a **recipe** (name, ingredients in grams, number of portions).
- They see its nutrition, total and per portion: kcal, carbs, sugar, protein, fat.
- They log it in "Build your day" by number of portions. Daily totals and macro goals update as if each ingredient had been added.
- They edit and delete a recipe.

# Non-Goals

- Recipes on the Race fuel page.
- Raw vs cooked weight, recipe images, sharing recipes.
- Saving the logged day: food amounts live in memory today, and so do logged portions.
- Sign-in and per-user data: recipes use the same open `users/me` space as favorites. Until sign-in exists, every visitor sees the same recipes and can change or delete them, with no way to restore them.
- Recipes inside recipes, favorite recipes.

# Desired Behavior

## Find and log (mockups 1 and 3)

- "Build your day" gets two toggle buttons, **Foods** and **Recipes (n)**. `n` counts every usable recipe, whatever the search. Foods is shown first. While recipes load, the button reads "Recipes" and no empty message is shown.
- Both views use the same search field and the same search term. Only its label and placeholder change ("Search food..." / "Search recipes…"). Recipes match like foods do (`searchByName`), on their name.
- Each recipe shows its name, "Recipe · 2 ingredients", its weight ("1 portion = 230 g", or "4 portions · 1 portion = 410 g"), a **Portions** field starting at 0, and its nutrition.
- The nutrition is always kcal, carbs, sugar, protein and fat, in that order. With 0 portions logged it is headed "Per portion". Above 0, the card is outlined and it is headed "Logged" and shows the logged amount.
- Weights show at most one decimal.
- "Nutrition reference values shown for every food are per 100 g." stays in the Foods view only.
- Logged portions go from 0 to 99, decimals allowed (half a portion).
- **Reset** puts foods and recipes back to 0, whichever view is shown.
- No recipe yet: "No recipe yet." No match: "No recipe matches your search." Recipes cannot be read: "Recipes could not be loaded." Foods keep working in all three cases.

## Create and edit (mockups 2 and 4)

- **+ New recipe** replaces the "Build your day" section with the editor, titled "Create a recipe". **Edit** on a recipe opens the same editor, titled "Edit recipe". Goals and settings stay visible above.
- A new recipe starts with an empty name, 1 portion and no ingredient ("No ingredient yet. Search a food to add it in grams.").
- "Add an ingredient" searches the everyday foods and lists up to 10 matches not already in the recipe. Picking one adds it with its usual serving (`servingGrams`), else 100 g, and clears the search.
- Each ingredient shows its name, "389 kcal · 66.3 g carbs per 100 g", its grams and a remove button.
- The summary updates while typing: weight and nutrition per portion, and for the whole recipe when it makes more than one portion. It is hidden while there is no ingredient or the portions are invalid.
- **Save recipe** refuses, with a message next to the field, a recipe with no name, no ingredient ("Add at least one ingredient to save this recipe."), portions that are not a whole number from 1 to 100, or an ingredient outside 1–5000 g.
- While saving, the button reads "Saving…" and a second save does nothing. If saving fails, the editor stays open with everything typed and says "The recipe could not be saved. Try again." A failed delete says "The recipe could not be deleted. Try again."
- Offline, Firestore neither accepts nor refuses a write: the editor stays on "Saving…" until the connection returns. Cancel then only closes the editor; the save already sent is not undone.
- **Cancel** drops the changes. Saving or cancelling goes back to the Recipes view with an empty search.
- Editing a logged recipe updates the day at once. The logged number of portions is kept.
- Deleting a logged recipe removes it from the day. A confirmation comes first, because it cannot be undone.

# Design

Paths are under `src/app/`. `daily/` stands for `features/daily-nutrition/`.

## Data

**`Recipe`, `RecipeIngredient`** (new types, `daily/recipe.model.ts`)

```ts
export interface RecipeIngredient {
  /** Copy of the food when it was added, so the recipe never depends on the foods loaded. */
  readonly product: Product;
  readonly grams: number;
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  readonly portions: number;
  readonly ingredients: ReadonlyArray<RecipeIngredient>;
}
```

Why a copy: `ProductService` only loads `foods` once the rider searches, so after a reload an id alone could not be resolved. Favorites are already stored as copies.

Stored in Firestore at `users/me/recipes/{id}`, without `id` in the document. `firestore.rules` already allows this path, so it does not change.

## Services

**`RecipeService`** (new, `daily/recipe.service.ts`, root): the only code that reads or writes recipes.

| Member                                | Contract                                                                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `recipesResource`                     | `rxResource<Recipe[], undefined>` streaming `collectionData(users/me/recipes, { idField: 'id' })`, keeping only usable recipes (`isRecipe`) |
| `save(recipe: Recipe): Promise<void>` | `setDoc` at the recipe's id, for both create and edit; rejects if Firestore refuses                                                         |
| `delete(id: string): Promise<void>`   | `deleteDoc`                                                                                                                                 |

**`isRecipe(value: Partial<Recipe>): value is Recipe`** (new, private to `recipe.service.ts`): anyone can write to this collection, and one malformed recipe would make `totals` throw and break the whole page. A usable recipe has a non-blank name, whole `portions` of at least 1, and at least one ingredient; each ingredient has numeric `grams` and a product with a name and `nutritionPer100g`, or `nutritionPerServing` with `servingGrams`.

**`DailyNutritionState`** (changed, `daily/+state/daily-nutrition-state.ts`): stays the single owner of the day. It injects `RecipeService`.

| Member                                                                                 | Contract                                                                                                                                                        |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `loggedPortionsSignal` (private)                                                       | `signal<Record<string, number>>({})`, by recipe id                                                                                                              |
| `recipes: Signal<ReadonlyArray<Recipe>>`                                               | resource value sorted by name; `[]` while loading or on error (guarded by `hasValue()`, since reading a failed resource throws and would break the food totals) |
| `filteredRecipes: Signal<ReadonlyArray<Recipe>>`                                       | `searchByName(recipes(), searchSignal())`: the raw term, because only the Firestore read of foods needs the debounce                                            |
| `recipesFailed: Signal<boolean>`, `recipesLoading: Signal<boolean>`                    | the resource has an error, is loading                                                                                                                           |
| `loggedPortions(recipeId: string): number`                                             | 0 by default                                                                                                                                                    |
| `setLoggedPortions(recipeId: string, value: string \| number): void`                   | `clampNumber(value, 0, 99)`                                                                                                                                     |
| `recipeNutrition(recipe: Recipe, portions: number): Nutrition`                         | sum of `calculateNutritionForGrams(product, grams * portions / recipe.portions)`; the whole recipe is `recipeNutrition(recipe, recipe.portions)`                |
| `saveRecipe(recipe: Recipe): Promise<void>`, `deleteRecipe(id: string): Promise<void>` | delegate to `RecipeService`                                                                                                                                     |
| `totals` (changed)                                                                     | foods **plus** `recipeNutrition(recipe, loggedPortions(recipe.id))` for each of `recipes()`, not `filteredRecipes()`                                            |
| `resetPlan()` (changed)                                                                | also empties `loggedPortionsSignal`                                                                                                                             |

Goals and statuses already derive from `totals`, so they need no change. An edited or deleted recipe reaches the day through `recipes()`: nothing is copied into the day.

## Components

**`DailyNutritionCalculatorComponent`** (changed): owns two pieces of view state.

- `view: signal<'foods' | 'recipes'>('foods')`
- `editor: signal<{ readonly recipe?: Recipe } | undefined>(undefined)`; `{}` creates, `{ recipe }` edits, `undefined` is closed.
- `recipeRows: computed` gives recipe, logged portions and nutrition to display (logged amount, or one portion when 0).
- Opening or closing the editor calls `state.setSearchTerm('')`, because the ingredient search uses the same term. On close, `afterNextRender` focuses the "Build your day" heading, which gets `tabindex="-1"`.

**`RecipeRowComponent`** (new, `daily/recipe-row.component.ts`, `app-recipe-row`): display only.

- Inputs: `recipe: Recipe`, `portions: number`, `nutrition: Nutrition` (all required).
- Outputs: `portionsChange: string`, `editClicked: void`.

**`RecipeEditorComponent`** (new, `daily/recipe-editor.component.ts`, `app-recipe-editor`): the form. Injects `DailyNutritionState` for suggestions, nutrition, save and delete.

- Input: `recipe?: Recipe` (absent means a new recipe). Output: `closed: void` (saved, deleted or cancelled).
- `draft: linkedSignal<Recipe>` from `recipe()`, or `{ id: crypto.randomUUID(), name: '', portions: 1, ingredients: [] }`. The id is chosen once, so retrying a save never creates a second recipe.
- `recipeForm = form(draft, …)` with Signal Forms. Rules: name not blank and at most 80 characters; portions required, a whole number from 1 to 100; `minLength(ingredients, 1)`; each ingredient's grams required, 1 to 5000. "Required" matters: an emptied number field holds `null`, which `min` and `max` accept.
- `suggestions: computed` gives none while `searchSignal()` is blank, else the first 10 of `searchByName(state.products(), state.searchSignal())` not in the draft. Until the debounced term has caught up and foods are loaded, the status says "Searching…" rather than "No food found".
- `save()` runs `submit(recipeForm, { action, onInvalid })`. The action clears the error, awaits `state.saveRecipe` with the trimmed name and emits `closed`. It catches a refusal in a private `failure` signal and never returns it as a form error: that would make the form invalid and block the retry.
- `deleteRecipe()` asks with `window.confirm`, awaits `state.deleteRecipe`, emits `closed`, and reports a refusal in the same `failure` signal.

**`NutritionTotalAmountsCardComponent`** (changed, `shared/ui/`): new optional input `label = 'Amount total'`. Rows and editor reuse it with "Per portion", "Logged" or "Whole recipe", and `['carbs', 'sugar', 'protein', 'fat']`. It keeps the app's one-decimal format and grey card, where the mockups show whole grams and a teal summary.

## Accessibility

- Foods/Recipes: a labelled group of buttons with `aria-pressed`, like "Calculator mode" in `app.ts`.
- Search fields have a visible label: "Search foods" or "Search recipes", and "Add an ingredient". Placeholders are only hints.
- Suggestions are plain "Add Rolled oats" buttons under the field.
- Every field has a label ("Rolled oats grams", "Overnight oats portions"). Errors set `aria-invalid` and are linked with `aria-describedby`; the no-ingredient message is linked to the ingredient search. Failed saves and deletes use `role="alert"`, cleared at each new try.
- One visually hidden `role="status"` line per view, derived with `computed`:
  - Recipes: "2 recipes, 400 kcal logged today", or the empty, no-match or failure message.
  - Editor: "Searching…", "3 foods found", "No food found", "Saving…", else "2 ingredients, 400 kcal per portion".
- Focus: the name field when the editor opens; the ingredient search after adding or removing an ingredient; the first invalid field after a refused save (`focusBoundControl()`), or the ingredient search when the only error is the missing ingredient, which is bound to no input.
- Save keeps focus while saving: it is never `disabled`.
- New controls are at least 44×44 px with a solid `teal-800` focus outline. New text is `stone-600`, `teal-800` or `emerald-800` at the lightest, and primary buttons are white on `teal-800`, for AAA contrast. The card label moves from `stone-500` to `stone-600`.

## Diagram

```mermaid
flowchart TD
    CALC["DailyNutritionCalculatorComponent<br>view: Signal&lt;'foods' | 'recipes'&gt;<br>editor: Signal&lt;{ recipe? } | undefined&gt;"]
    ROW["RecipeRowComponent<br>[recipe] [portions] [nutrition]"]
    EDIT["RecipeEditorComponent<br>[recipe?]<br>draft: LinkedSignal&lt;Recipe&gt;"]
    CARD["NutritionTotalAmountsCardComponent<br>[total] [nutritionToDisplay] [label]"]
    STATE("DailyNutritionState<br>loggedPortions, totals")
    PS("ProductService")
    RS("RecipeService")
    DB[("Firestore<br>users/me/recipes")]

    CALC -->|"recipe, portions, nutrition"| ROW
    ROW -->|"portionsChange(value) / editClicked()"| CALC
    CALC -->|"recipe?"| EDIT
    EDIT -->|"closed()"| CALC
    ROW --> CARD
    EDIT --> CARD
    CALC -->|"setLoggedPortions(id, value)<br>setSearchTerm(term), resetPlan()"| STATE
    EDIT -->|"recipeNutrition(recipe, portions)<br>saveRecipe(recipe), deleteRecipe(id)<br>setSearchTerm(term)"| STATE
    STATE -->|"calculateNutritionForGrams(product, grams)<br>dailyProducts(), search"| PS
    STATE -->|"recipesResource<br>save(recipe), delete(id)"| RS
    RS -->|"collectionData, setDoc, deleteDoc"| DB
```

## File inventory

| File                                                  |                                                                                                                                                                         |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `daily/recipe.model.ts`                               | new                                                                                                                                                                     |
| `daily/recipe.service.ts`                             | new                                                                                                                                                                     |
| `daily/recipe-row.component.ts`                       | new                                                                                                                                                                     |
| `daily/recipe-editor.component.ts`                    | new                                                                                                                                                                     |
| `daily/+state/daily-nutrition-state.ts`               | modified                                                                                                                                                                |
| `daily/daily-nutrition-calculator.component.ts`       | modified                                                                                                                                                                |
| `shared/ui/nutrition-total-amounts-card.component.ts` | modified                                                                                                                                                                |
| `testing/product-service.stub.ts`                     | modified: `provideProductServiceStub()` also provides a `RecipeService` with no recipe, so the existing unit tests keep running without Firestore; no spec file changes |
| `e2e/recipes.spec.ts` (repository root)               | new: every test of this feature                                                                                                                                         |
| `README.md` (repository root)                         | modified: feature, structure and tests                                                                                                                                  |

# Testing Strategy

**End-to-end only**: Playwright drives the real app against the Firestore emulator. The setup already exists (`playwright.config.ts`, the `e2e` job of `ci.yml`). No new unit or component test, and no mock. The existing unit tests stay as they are and must stay green.

The existing `useFoods(page, foods)` empties the emulator, recipes included, and seeds foods: `e2e/firestore-emulator.ts` does not change.

Helper in `e2e/recipes.spec.ts`: `createRecipe(page, { name, portions, ingredients })` fills the editor and saves, as a rider would.

Every test starts with these foods, per 100 g, on Everyday nutrition with the Recipes view open:

| Food         | kcal | carbs | sugar | protein | fat |
| ------------ | ---- | ----- | ----- | ------- | --- |
| Rolled oats  | 389  | 66.3  | 0.9   | 16.9    | 6.9 |
| Greek yogurt | 59   | 3.6   | 3.2   | 10.3    | 0.4 |
| Banana       | 89   | 22.8  | 12.2  | 1.1     | 0.3 |

**Overnight oats** is 80 g rolled oats + 150 g greek yogurt: 230 g, 399.7 kcal, 58.44 g carbs, 5.52 g sugar, 28.97 g protein, 6.12 g fat.

## Recipes (`e2e/recipes.spec.ts`, Playwright with the Firestore emulator)

### a rider creates a recipe and finds it again after a reload

- Arrange: no recipe; "Recipes (0)" and "No recipe yet." are shown.
- Act: click "+ New recipe", type "Overnight oats", search "oats", click "Add Rolled oats", set 80 g, search "yogurt", click "Add Greek yogurt", set 150 g, click "Save recipe".
- Assert: before saving, the name field had focus on opening and the summary showed "400 kcal" and "58.4 g carbs · 5.5 g sugar · 29 g protein · 6.1 g fat" per portion.
- Assert: after saving, "Recipes (1)" is shown, focus is on "Build your day", and the card reads "Recipe · 2 ingredients", "1 portion = 230 g" and "Per portion".
- Act: reload, open Everyday nutrition, then "Recipes (1)".
- Assert: "Overnight oats" is still listed.

### a logged portion counts as if each ingredient had been added

- Arrange: create Overnight oats, 1 portion.
- Act: set "Overnight oats portions" to 1.
- Assert: the card is headed "Logged"; the page shows "400 kcal / 1,890 kcal", "58.4 g / 149.5–202 g", "5.5 g / 76 g", "29 g / 152 g" and "6.1 g / 76 g".
- Act: click "Reset", open Foods, search each food, set 80 g of rolled oats and 150 g of greek yogurt.
- Assert: the page shows the same five values.

### one portion of a two-portion recipe counts for half of it

- Arrange: create Overnight oats with 2 portions.
- Act: set its portions to 1.
- Assert: the card reads "2 portions · 1 portion = 115 g"; the page shows "200 kcal / 1,890 kcal", "29.2 g / 149.5–202 g", "2.8 g / 76 g", "14.5 g / 152 g" and "3.1 g / 76 g".

### Reset puts recipes and foods back to 0

- Arrange: create Overnight oats; log 1 portion of it and 100 g of banana.
- Act: from the Foods view, click "Reset".
- Assert: the page shows "0 kcal / 1,890 kcal", and "Overnight oats portions" is 0 in the Recipes view.

### the same search field finds foods and recipes

- Arrange: create Overnight oats and "Banana bread" (200 g banana); log 1 portion of Overnight oats.
- Act: from the Foods view, type "banana", then open the Recipes view.
- Assert: the field still holds "banana", only Banana bread is listed, "Recipes (2)" is shown, and the day still shows "400 kcal / 1,890 kcal".
- Act: type "pasta".
- Assert: "No recipe matches your search." is shown.

### a recipe without ingredient is refused

- Arrange: click "+ New recipe", type "Energy balls", 12 portions.
- Act: click "Save recipe".
- Assert: "Add at least one ingredient to save this recipe." is shown and focus is on "Add an ingredient".
- Act: click "Cancel".
- Assert: "Recipes (0)" is shown.

### editing a logged recipe updates the day

- Arrange: create Overnight oats, log 1 portion.
- Act: click "Edit Overnight oats", remove Greek yogurt, set 2 portions, check the summary, click "Save recipe".
- Assert: the title was "Edit recipe"; the summary showed "Per portion" with "156 kcal" and "Whole recipe" with "311 kcal".
- Assert: "Overnight oats portions" is still 1 and the page shows "156 kcal / 1,890 kcal".

### deleting a logged recipe asks first, then removes it from the day

- Arrange: create Overnight oats, log 1 portion, click "Edit Overnight oats".
- Act: click "Delete recipe" and dismiss the confirmation.
- Assert: the editor is still open.
- Act: click "Delete recipe" and accept.
- Assert: "No recipe yet." and "0 kcal / 1,890 kcal" are shown.

## Not covered

The behaviour below is still built, but no automated test protects it:

- failed or offline saves and deletes, unreadable or malformed recipes;
- blank name, portions or grams out of range, portions above 99;
- default grams, suggestions already in the recipe, cancelling an edit.

# Implementation Sequence

One PR on `feat/KAN-4-recipes-charted`, in this order. Each step ends with its end-to-end tests green.

1. `Recipe` types, `RecipeService` and the existing stub.
2. Foods/Recipes views, `RecipeRowComponent`, `RecipeEditorComponent`, card `label`: create, find, refuse.
3. Logged portions, totals and Reset.
4. Edit and delete.
5. README.

# Alternatives Considered

- **Store food ids only**: always up to date with the catalogue, but needs one more Firestore read per ingredient and handling for foods that disappear.
- **Log a recipe by adding its grams to the foods**: no change to totals, but the rider could no longer see, change or reset the recipe as such.
- **Recipes as `Product`s**: would reuse the food row, but grams and portions would be mixed up and recipes could leak into favorites and the ingredient search.
- **A route for the editor**: the app has no routes; adding them for one form is out of proportion.
- **ARIA combobox for ingredients**: more keyboard code than a field followed by buttons, with no gain for ten results.

# Decisions

Settled with the ticket's owner on 2026-12-24:

1. **Refused save.** The Save button stays enabled and the message appears on click, as the ticket says. Mockup 4 also shows the button disabled; a disabled button cannot be reached with the keyboard or explain itself.
2. **Edit and delete**, absent from the mockups: "Edit" on each recipe card, "Delete recipe" inside the editor, with a confirmation.
3. **Food copies.** A recipe stores a copy of each food. A later correction of the catalogue does not reach saved recipes.
4. **Shared space.** The app is a personal demo, so the editor does not warn that every visitor can read and change recipes. To revisit before opening the app to others.

5. **Tests.** End-to-end only, on the Firestore emulator, limited to the ticket's scope and acceptance criteria: no new unit or component test, no mock, no secondary error scenario. New files therefore have no sibling `.spec.ts`, unlike the rest of the repository.

# Open Questions

None.
