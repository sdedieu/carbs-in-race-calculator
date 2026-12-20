# Recipes are foods of the shared catalogue

A **Recipe** is stored in the `foods` catalogue as an everyday **Food** of kind `recipe`. It keeps
its **Ingredients** for editing, and its nutrition per 100 g is computed when it is saved, so every
screen that already lists, searches and logs foods handles recipes with no special case. We chose
this over a separate per-user recipes collection holding only ingredient references, which would
need its own list, its own search and a live load of every ingredient to compute its nutrition.

## Consequences

- A recipe does not follow later corrections to its ingredients in the catalogue until it is saved
  again.
- The app has no sign-in and no Firestore security rules yet, so every visitor sees, edits and
  deletes every recipe; the catalogue can also be written from the browser. A follow-up ticket
  covers the security rules.
