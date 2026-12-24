# Recipes are foods, kept with the rider's data

A **Recipe** is stored in `users/me/recipes`, next to the favorites, with the shape of an everyday
**Food** of kind `recipe`. It keeps its **Ingredients** for editing, and its nutrition per 100 g is
computed when it is saved, so the screens that list, search and log foods handle recipes with no
special case. The food search reads both collections.

We first stored recipes in the shared `foods` catalogue, which needed no second read. We moved them
out so that the catalogue holds only reference foods and a rider's recipes stay with their own data.

## Consequences

- A recipe does not follow later corrections to its ingredients in the catalogue until it is saved
  again.
- The app has no sign-in and no Firestore security rules yet: `me` is the same for every visitor,
  so everyone still sees, edits and deletes every recipe. A follow-up ticket covers the security
  rules, which must allow `users/me/recipes`.
- If the recipes cannot be read, the food search still returns the foods.
