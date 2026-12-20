# Carbs calculator

Helps riders plan what they eat: on race day (carbohydrates per hour) and every day (calories and
macros against their goals).

## Language

**Food**:
An item of the catalogue, described by its nutrition per 100 g; an everyday food is one meant for
the **Day plan** (as opposed to a race-only product such as a gel).
_Avoid_: Product (in user-facing language), item

**Recipe**:
A **Food** that a rider composes from **Ingredients** and cooks for a number of **Portions**; it
appears among the other **Foods** with no distinction and, like them, is added to a **Day plan** in
grams. A **Recipe** is never an **Ingredient** of another **Recipe**.
_Avoid_: Meal, dish

**Ingredient**:
An everyday **Food** and its weight in grams, as part of a **Recipe**.

**Portion**:
One equal share of a **Recipe**, by weight; it is a suggested amount, not a unit the rider logs in.
_Avoid_: Serving (for recipes)

**Day plan**:
The amounts of **Foods** a rider sets for one day, checked against their daily macro goals.
_Avoid_: Plan, diary, log
