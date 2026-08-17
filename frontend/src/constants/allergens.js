// Allergen tags a user can select to avoid in generated meal plans.
// These ids must match the lowercase strings used in Recipe.tags
// (see backend/app/services/recipe_seeder.py) for the exclusion filter
// in MealPlanGenerator._filter_recipes to actually match anything.
export const ALLERGEN_OPTIONS = [
  { id: "egg", label: "Egg" },
  { id: "gluten", label: "Gluten" },
  { id: "dairy", label: "Dairy" },
  { id: "peanut", label: "Peanut" },
  { id: "tree nut", label: "Tree Nut" },
  { id: "soy", label: "Soy" },
  { id: "fish", label: "Fish" },
  { id: "shellfish", label: "Shellfish" },
];
