# Recipes store their computed nutrition

A recipe is saved with its total nutrition and, for each ingredient, its name, grams and the nutrition computed for those grams. The app only loads favorite foods and foods already searched for, so a recipe holding only food ids could not show its values after a reload.

## Considered Options

- **Store food ids and grams only**: always up to date with the catalog, but every ingredient must be read again on each load, and a food removed from the catalog breaks the recipe.
- **Store the recipe total only**: enough to log a portion, but changing an ingredient's grams becomes impossible to compute.

## Consequences

A correction in the food catalog does not reach recipes already saved. Changing an ingredient's grams scales its stored nutrition, and the total is computed again on each save.
