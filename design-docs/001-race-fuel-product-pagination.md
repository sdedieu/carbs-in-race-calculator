# Race fuel product pagination

Status: **Draft**, decisions agreed 2026-12-18, awaiting acceptance

# Goals

- The Race fuel calculator lists every race product in a single "Fuel plan" table. As the Firestore `foods` catalog grows, the list becomes long and hard to scan.
- Paginate the product list on the Race fuel calculator page so the athlete browses it page by page.

# Non-Goals

- Paginating the Everyday nutrition calculator.
- Infinite scroll.
- A user-configurable page size.
- Searching or filtering race products, or user-selectable sorting (could build on this later).
- Changing how totals, per-hour values or the carb target are computed: they keep covering **all** products, not only the visible page.

# Desired Behavior

- The athlete opens the Race fuel calculator and sees the first page of race products (5 rows per page).
- Race products are listed sorted by name, so pages are stable whatever order Firestore returns.
- Below the table, a paginator shows "Previous", "Page X of Y" and "Next".
- "Next" shows the following page; "Previous" shows the preceding page.
- On the first page "Previous" is disabled; on the last page "Next" is disabled.
- When all products fit on one page, the paginator is hidden.
- Quantities entered on one page are kept when the athlete changes page, and the totals, per-hour cards and carb target always include products from every page.
- Clicking "Reset" clears all quantities and returns to the first page.
- If the product list shrinks (Firestore update) so the current page no longer exists, the last existing page is shown.
- The current page survives switching to Everyday nutrition and back, like the race settings do.

# Design

Pagination is done **client-side**: `ProductService.raceProductsResource` already loads every race product (needed anyway for the totals), so the state slices the loaded list.

- **`PaginatorComponent`** (new, `src/app/shared/ui/paginator.component.ts`) — presentational, reusable.
  - Inputs: `pageIndex: number` (0-based), `pageSize: number`, `total: number`, `label: string` (accessible name of the `nav`).
  - Output: `pageIndexChange: number`.
  - Computes internally `pageCount = ceil(total / pageSize)`, `hasPrevious = pageIndex > 0`, `hasNext = pageIndex < pageCount - 1`, and `visible = pageCount > 1`.
  - Renders a `<nav aria-label="{label}">` with "Previous" / "Next" buttons (`data-test="paginator-previous"` / `"paginator-next"`) and a "Page X of Y" status (`data-test="paginator-status"`, `aria-live="polite"`).
- **`RACE_PRODUCTS_PAGE_SIZE`** (new `InjectionToken<number>`, in `src/app/features/race-fuel/+state/race-fuel-state.ts`) — factory default `5`, so tests can provide a smaller size with the small product stub.
- **`RaceFuelState`** (modified) — owns the page.
  - `private readonly pageIndexSignal = signal(0)`.
  - `readonly products` now sorts `productService.raceProducts()` by name (`a.name.localeCompare(b.name)`) instead of passing it through.
  - `readonly pageSize = inject(RACE_PRODUCTS_PAGE_SIZE)`.
  - `readonly pageCount = computed(() => Math.max(1, Math.ceil(products().length / pageSize)))`.
  - `readonly pageIndex = computed(() => Math.min(pageIndexSignal(), pageCount() - 1))` — clamps when the list shrinks.
  - `readonly visibleProducts = computed(() => products().slice(pageIndex() * pageSize, (pageIndex() + 1) * pageSize))`.
  - `setPageIndex(value: number): void` — clamps to `[0, pageCount() - 1]`.
  - `resetPlan()` — additionally sets `pageIndexSignal` to 0.
  - `totals`, `perHour`, `carbTarget` unchanged (still iterate `products()`).
- **`RaceFuelCalculatorComponent`** (modified) — `productRows` maps `state.visibleProducts()` instead of `state.products()`; renders `<app-paginator>` below the table, bound to `state.pageIndex()`, `state.pageSize`, `state.products().length`, and calls `state.setPageIndex($event)` on `pageIndexChange`.

## Diagram

```mermaid
flowchart TD
    PS("ProductService<br>raceProducts: Signal&lt;Product[]&gt;")
    FS[("Firestore foods<br>where type == race")]
    ST["RaceFuelState<br>pageIndex / pageCount / visibleProducts<br>totals (all products)"]
    TOK["RACE_PRODUCTS_PAGE_SIZE<br>(default 5)"]
    RFC["RaceFuelCalculatorComponent"]
    ROW["FuelPlanRowComponent<br>[product] [quantity] [total]"]
    PAG["PaginatorComponent<br>[pageIndex] [pageSize] [total] [label]<br>(pageIndexChange: number)"]

    FS -->|"collectionData"| PS
    PS -->|"raceProducts()"| ST
    TOK -->|"inject"| ST
    ST -->|"visibleProducts(), quantity(id)"| RFC
    RFC -->|"one per visible product"| ROW
    ROW -->|"quantityChange"| RFC
    RFC -->|"setQuantity(id, value)"| ST
    RFC --> PAG
    PAG -->|"pageIndexChange(index)"| RFC
    RFC -->|"setPageIndex(index)"| ST
```

## Implementation Details

```ts
export const RACE_PRODUCTS_PAGE_SIZE = new InjectionToken<number>('RACE_PRODUCTS_PAGE_SIZE', {
  factory: () => 5,
});
```

### File inventory

New:
- `src/app/shared/ui/paginator.component.ts`
- `src/app/shared/ui/paginator.component.spec.ts`

Modified:
- `src/app/features/race-fuel/+state/race-fuel-state.ts`
- `src/app/features/race-fuel/+state/race-fuel-state.spec.ts`
- `src/app/features/race-fuel/race-fuel-calculator.component.ts`
- `src/app/features/race-fuel/race-fuel-calculator.component.spec.ts`
- `e2e/calculator-workflows.spec.ts`
- `README.md` (feature list mentions pagination)

# Testing Strategy

## PaginatorComponent (`src/app/shared/ui/paginator.component.spec.ts`, component)

### disables Previous on the first page
- Arrange: pageIndex=0, pageSize=5, total=12.
- Act: render the paginator.
- Assert: "Previous" is disabled, "Next" is enabled, status reads "Page 1 of 3".

### disables Next on the last page
- Arrange: pageIndex=2, pageSize=5, total=12.
- Act: render the paginator.
- Assert: "Next" is disabled, status reads "Page 3 of 3".

### emits the next page index on Next
- Arrange: pageIndex=0, pageSize=5, total=12.
- Act: click "Next".
- Assert: `pageIndexChange` emitted 1.

### emits the previous page index on Previous
- Arrange: pageIndex=2, pageSize=5, total=12.
- Act: click "Previous".
- Assert: `pageIndexChange` emitted 1.

### hides itself when everything fits on one page
- Arrange: pageIndex=0, pageSize=5, total=3.
- Act: render the paginator.
- Assert: no navigation element with the given label is rendered.

## RaceFuelState (`src/app/features/race-fuel/+state/race-fuel-state.spec.ts`, unit)

### sorts race products by name
- Arrange: stub catalog with race products in non-alphabetical order.
- Act: read `products()`.
- Assert: names are in ascending alphabetical order.

### exposes the first page of products
- Arrange: stub catalog with 3 race products, `RACE_PRODUCTS_PAGE_SIZE` = 2.
- Act: read `visibleProducts()`.
- Assert: 2 products (the first two of `products()`), `pageIndex()` is 0, `pageCount()` is 2.

### moves to the next page
- Arrange: same as above.
- Act: `setPageIndex(1)`.
- Assert: `visibleProducts()` holds only the third product.

### clamps the page index to existing pages
- Arrange: same as above.
- Act: `setPageIndex(5)`, then `setPageIndex(-1)`.
- Assert: `pageIndex()` is 1, then 0.

### keeps totals across pages
- Arrange: same as above; `setQuantity` on a product from page 1.
- Act: `setPageIndex(1)`.
- Assert: `totals()` still includes the page-1 product's nutrition.

### reset returns to the first page
- Arrange: `setPageIndex(1)`, `setQuantity` on a product.
- Act: `resetPlan()`.
- Assert: `pageIndex()` is 0 and the quantity is 0.

## RaceFuelCalculatorComponent (`src/app/features/race-fuel/race-fuel-calculator.component.spec.ts`, component)

### shows one page of products and navigates between pages
- Arrange: product service stub, `RACE_PRODUCTS_PAGE_SIZE` = 2.
- Act: render; then click "Next".
- Assert: first render shows 2 `plan-row` elements and "Page 1 of 2"; after Next, 1 `plan-row` and "Page 2 of 2".

### keeps quantities from other pages in the totals
- Arrange: page size 2; set a quantity on a page-1 product.
- Act: click "Next".
- Assert: the Nutrition totals section still shows that product's carbs.

## Calculator workflows (`e2e/calculator-workflows.spec.ts`, Playwright e2e)

### an athlete can browse race products page by page
- Arrange: open `/` (Race fuel calculator, real Firestore catalog with more than 5 race products).
- Act: note the first product name, click "Next".
- Assert: "Page 2 of N" is visible and the first product is no longer listed; click "Previous" and it is listed again.

# PR Plan

1. `PaginatorComponent` with its tests (standalone, no integration).
2. Pagination in `RaceFuelState` (token, signals, `setPageIndex`, reset) with state tests.
3. Wire the paginator into `RaceFuelCalculatorComponent`, component and e2e tests, README.

# Alternatives Considered

- **Firestore pagination** (`orderBy` + `limit` + `startAfter`): rejected for now, because totals and the carb target need every product anyway, so all race products are loaded regardless.
- **Pagination state inside the component**: rejected because `RaceFuelState` already owns the plan and Reset must also reset the page.
- **Hard-coded page size constant**: rejected in favor of an injection token so tests can paginate the 3-product stub.

# Decisions

Agreed with sdedieu on 2026-12-18:

1. Page size is 5 rows (via `RACE_PRODUCTS_PAGE_SIZE`, default 5).
2. Controls are Previous / Next with a "Page X of Y" status, no numbered page buttons.
3. "Reset" clears quantities and returns to page 1.
4. Race products are sorted by name in `RaceFuelState.products`.
5. Pagination is client-side over the already loaded race products; no Firestore `limit` / `startAfter`.

# Open Questions

None.
