/**
 * Central API helper – attaches base URL, JSON headers, and JWT auth token.
 */
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

// fetch() rejects with a TypeError whose message is browser-specific when it
// can't even reach the server (server down, mid-restart, CORS blocked, no
// network, etc). Each browser phrases it differently, so match all of them
// and surface one consistent, actionable message instead of the raw string.
const NETWORK_ERROR_PATTERNS = [
  "failed to fetch",   // Chrome / Edge
  "networkerror",      // Firefox
  "load failed",       // Safari
];

export function isNetworkError(err) {
  if (!(err instanceof TypeError)) return false;
  const msg = (err.message || "").toLowerCase();
  return NETWORK_ERROR_PATTERNS.some((p) => msg.includes(p));
}

export async function api(endpoint, opts = {}) {
  const headers = {
    ...(opts.body ? { "Content-Type": "application/json" } : {}),
    ...(opts.headers || {}),
  };
  const token = localStorage.getItem("jwt");
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      ...opts,
      headers,
    });
  } catch (err) {
    if (isNetworkError(err)) {
      throw new Error("Could not reach the server. Please check your connection and try again.");
    }
    throw err;
  }

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem("jwt");
      window.dispatchEvent(new Event("auth-unauthorized"));
    }
    const errText = await response.text().catch(() => "");
    throw new Error(`API ${response.status}: ${errText}`);
  }

  if (response.status === 204) {
    return null;
  }

  const ct = response.headers.get("content-type");
  return ct && ct.includes("application/json") ? response.json() : null;
}

// ── Dashboard ──────────────────────────────────────────
export const getDashboard = () => api("/dashboard");

// ── Recipes ────────────────────────────────────────────
export const listRecipes = (search = "") =>
  api(`/recipes${search ? `?search=${encodeURIComponent(search)}` : ""}`);

export const getRecipe = (id) => api(`/recipes/${id}`);

export const createRecipe = (data) =>
  api("/recipes", { method: "POST", body: JSON.stringify(data) });

export const updateRecipe = (id, data) =>
  api(`/recipes/${id}`, { method: "PUT", body: JSON.stringify(data) });

export const deleteRecipe = (id) =>
  api(`/recipes/${id}`, { method: "DELETE" });

// ── Ingredients ────────────────────────────────────────
export const searchIngredients = (query) =>
  api(`/ingredients?search=${encodeURIComponent(query)}&limit=10`);

export const createIngredient = (data) =>
  api("/ingredients", { method: "POST", body: JSON.stringify(data) });

// ── Grocery Lists ──────────────────────────────────────
export const listGroceryLists = () => api("/grocery-lists");

export const addRecipeToGroceryList = (recipeId) =>
  api(`/grocery-lists/from-recipe/${recipeId}`, { method: "POST" });

export const getIngredientDetail = (ingredientId) =>
  api(`/grocery-lists/ingredient-detail/${ingredientId}`);

export const deleteGroceryList = (listId) =>
  api(`/grocery-lists/${listId}`, { method: "DELETE" });

export const deleteGroceryListItem = (itemId) =>
  api(`/grocery-lists/items/${itemId}`, { method: "DELETE" });

export const clearCheckedItems = (listId) =>
  api(`/grocery-lists/${listId}/checked`, { method: "DELETE" });

// ── Meal Plans ─────────────────────────────────────────
export const listMealPlans = () => api("/meal-plans");

export const getMealPlan = (id) => api(`/meal-plans/${id}`);

export const generateMealPlan = (relaxed = false) =>
  api(`/meal-plans/generate${relaxed ? "?relaxed=true" : ""}`, { method: "POST" });

export const swapMealPlanEntry = (mealPlanId, entryId, recipeId) =>
  api(`/meal-plans/${mealPlanId}/entries/${entryId}`, {
    method: "PUT",
    body: JSON.stringify({ recipe_id: recipeId }),
  });

// ── Saved Recipes ──────────────────────────────────────
export const listSavedRecipes = () => api("/saved-recipes");

export const saveRecipe = (recipeId, data = {}) =>
  api(`/saved-recipes/${recipeId}`, { method: "POST", body: JSON.stringify(data) });

export const getSavedRecipe = (recipeId) => api(`/saved-recipes/${recipeId}`);

export const updateSavedRecipe = (recipeId, data) =>
  api(`/saved-recipes/${recipeId}`, { method: "PUT", body: JSON.stringify(data) });

export const unsaveRecipe = (recipeId) =>
  api(`/saved-recipes/${recipeId}`, { method: "DELETE" });

// ── Profile ────────────────────────────────────────────
export const getProfile = () => api("/profile");

export const updateProfile = (data) =>
  api("/profile", { method: "PUT", body: JSON.stringify(data) });
