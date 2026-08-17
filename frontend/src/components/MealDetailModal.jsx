// src/components/MealDetailModal.jsx
import React, { useContext, useState } from "react";
import { X, Clock, ShoppingBag, Heart, Star, RefreshCw } from "react-feather";
import { addRecipeToGroceryList, saveRecipe, updateSavedRecipe } from "../api";
import { ToastContext } from "../context/ToastContext";

/**
 * MealDetailModal – full recipe detail from a meal plan entry.
 */
export default function MealDetailModal({ recipe, onClose, onSaved, onSwapRequest }) {
  const { showToast } = useContext(ToastContext) || {};
  const [addingGrocery, setAddingGrocery] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hoverStar, setHoverStar] = useState(0);
  const [selectedRating, setSelectedRating] = useState(0);
  const [ratingDone, setRatingDone] = useState(false);

  if (!recipe) return null;

  const totalMacros = Number(recipe.protein || 0) + Number(recipe.carbs || 0) + Number(recipe.fat || 0);

  const macroBar = (val, color) => (
    <div style={{ flex: 1 }}>
      <div style={{ height: "6px", borderRadius: "3px", background: "var(--border)", overflow: "hidden" }}>
        <div style={{
          height: "100%",
          width: totalMacros > 0 ? `${Math.min(100, (val / totalMacros) * 100)}%` : "0%",
          background: color, borderRadius: "3px", transition: "width 0.4s ease",
        }} />
      </div>
    </div>
  );

  const handleAddToGrocery = async () => {
    setAddingGrocery(true);
    try {
      await addRecipeToGroceryList(recipe.id);
      if (showToast) showToast(`Ingredients added to your Grocery List! 🛒`, "success");
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to add to grocery list", "error");
    } finally {
      setAddingGrocery(false);
    }
  };

  const handleSaveRecipe = async () => {
    setSaving(true);
    try {
      await saveRecipe(recipe.id);
      if (showToast) showToast(`"${recipe.title}" saved to your collection! ❤️`, "success");
      if (onSaved) onSaved(recipe);
    } catch (err) {
      const msg = err.message || "";
      if (msg.includes("409") || msg.toLowerCase().includes("already saved")) {
        if (showToast) showToast("Already in your saved collection.", "info");
      } else {
        if (showToast) showToast(msg || "Failed to save recipe", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRateAndSave = async (stars) => {
    setSelectedRating(stars);
    setSaving(true);
    try {
      // Save the recipe first (idempotent – 409 is fine)
      try { await saveRecipe(recipe.id); } catch (_) {}
      // Then update the rating + a quick note
      await updateSavedRecipe(recipe.id, { personal_rating: stars });
      setRatingDone(true);
      if (showToast) showToast(`Rated "${recipe.title}" ${stars} ⭐ and saved!`, "success");
      if (onSaved) onSaved(recipe);
    } catch (err) {
      if (showToast) showToast("Couldn't save your rating. Try again.", "error");
      setSelectedRating(0);
    } finally {
      setSaving(false);
    }
  };

  // Parse instructions into steps — split on newline or numbered markers
  const rawSteps = recipe.instructions
    ? recipe.instructions
        .split(/\n+/)
        .map((s) => s.replace(/^\d+[\.\)]\s*/, "").trim())
        .filter(Boolean)
    : [];

  const ingredients = recipe.ingredient_associations || [];
  const totalCost = ingredients.reduce((sum, assoc) => {
    const price = assoc.ingredient?.estimated_price_per_unit;
    return price != null ? sum + Number(price) * Number(assoc.quantity) : sum;
  }, 0);

  const activeStar = hoverStar || selectedRating;

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        background: "rgba(0,0,0,0.72)", backdropFilter: "blur(6px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "1rem", animation: "fadeIn 0.2s ease",
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{
        background: "var(--surface)", borderRadius: "20px",
        border: "1px solid var(--color-border, var(--neutral-mid))",
        width: "100%", maxWidth: "740px", maxHeight: "92vh",
        overflowY: "auto", padding: "2rem", position: "relative",
        boxShadow: "0 32px 80px rgba(0,0,0,0.5)",
        animation: "slideUp 0.25s ease",
      }}>
        {/* Close */}
        <button onClick={onClose} aria-label="Close" style={{
          position: "absolute", top: "1rem", right: "1rem",
          background: "none", border: "none", cursor: "pointer",
          color: "var(--text-secondary)", padding: "4px",
        }}>
          <X size={22} />
        </button>

        {/* Title & badges */}
        <h2 style={{ margin: "0 0 0.5rem", paddingRight: "2.5rem", fontSize: "1.4rem" }}>{recipe.title}</h2>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1.5rem" }}>
          {recipe.prep_time > 0 && (
            <span style={badgeStyle("#3b82f6")}><Clock size={12} style={{ marginRight: 4 }} />Prep {recipe.prep_time}m</span>
          )}
          {recipe.cook_time > 0 && (
            <span style={badgeStyle("#8b5cf6")}><Clock size={12} style={{ marginRight: 4 }} />Cook {recipe.cook_time}m</span>
          )}
          {recipe.servings > 0 && (
            <span style={badgeStyle("#0ea5e9")}>🍽 {recipe.servings} servings</span>
          )}
          {recipe.cost_per_serving != null && (
            <span style={badgeStyle("#10b981")}>💰 ${Number(recipe.cost_per_serving).toFixed(2)}/serving</span>
          )}
        </div>

        {/* Macros per serving */}
        <div style={{
          background: "var(--surface-elevated)", border: "1px solid var(--border)",
          borderRadius: "12px", padding: "1rem 1.25rem", marginBottom: "1.5rem",
        }}>
          <h4 style={{ margin: "0 0 0.75rem", fontSize: "0.8rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Nutrition per serving
          </h4>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.75rem" }}>
            {[
              { label: "Calories", val: recipe.calories, unit: "kcal", color: "#f59e0b" },
              { label: "Protein", val: recipe.protein, unit: "g", color: "#3b82f6" },
              { label: "Carbs", val: recipe.carbs, unit: "g", color: "#8b5cf6" },
              { label: "Fat", val: recipe.fat, unit: "g", color: "#f97316" },
            ].map(({ label, val, unit, color }) => (
              <div key={label} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ fontSize: "0.72rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</span>
                <span style={{ fontWeight: "bold", color, fontSize: "1.05rem" }}>
                  {Number(val || 0).toFixed(label === "Calories" ? 0 : 1)}{unit}
                </span>
                {label !== "Calories" && macroBar(Number(val || 0), color)}
              </div>
            ))}
          </div>
        </div>

        {/* Ingredients table */}
        {ingredients.length > 0 && (
          <div style={{ marginBottom: "1.5rem" }}>
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>🛒 What You'll Need</h3>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--neutral-mid)" }}>
                  <th style={thStyle}>Ingredient</th>
                  <th style={{ ...thStyle, textAlign: "right" }}>Portion</th>
                  <th style={{ ...thStyle, textAlign: "right" }}>Price/Unit</th>
                  <th style={{ ...thStyle, textAlign: "right" }}>Cost</th>
                </tr>
              </thead>
              <tbody>
                {ingredients.map((assoc, idx) => {
                  const ing = assoc.ingredient;
                  const pricePerUnit = ing?.estimated_price_per_unit;
                  const lineTotal = pricePerUnit != null ? Number(pricePerUnit) * Number(assoc.quantity) : null;
                  return (
                    <tr key={idx} style={{ borderBottom: "1px solid var(--surface-elevated)" }}>
                      <td style={{ padding: "8px 0", fontWeight: 500 }}>{ing?.name || `Ingredient #${assoc.ingredient_id}`}</td>
                      <td style={{ textAlign: "right", padding: "8px 0", color: "var(--text-secondary)" }}>
                        {Number(assoc.quantity).toFixed(1)} {assoc.unit}
                      </td>
                      <td style={{ textAlign: "right", padding: "8px 0", color: "var(--text-secondary)" }}>
                        {pricePerUnit != null ? `$${Number(pricePerUnit).toFixed(2)}/${ing?.default_unit || assoc.unit}` : "—"}
                      </td>
                      <td style={{ textAlign: "right", padding: "8px 0", color: "#10b981", fontWeight: 600 }}>
                        {lineTotal != null ? `$${lineTotal.toFixed(2)}` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {totalCost > 0 && (
                <tfoot>
                  <tr style={{ borderTop: "2px solid var(--neutral-mid)" }}>
                    <td colSpan={3} style={{ padding: "8px 0", fontWeight: 700 }}>Total Cost</td>
                    <td style={{ textAlign: "right", padding: "8px 0", fontWeight: 700, color: "#10b981" }}>
                      ${totalCost.toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}

        {/* Step-by-step instructions — numbered cards */}
        {rawSteps.length > 0 && (
          <div style={{ marginBottom: "1.75rem" }}>
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>👨‍🍳 How to Make It</h3>
            <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.6rem" }}>
              {rawSteps.map((step, i) => (
                <li key={i} style={{
                  display: "flex", gap: "0.9rem", alignItems: "flex-start",
                  background: "var(--surface-elevated)", borderRadius: "10px",
                  padding: "0.75rem 1rem", border: "1px solid var(--border)",
                }}>
                  <span style={{
                    minWidth: "28px", height: "28px",
                    borderRadius: "50%", background: "#2edc96", color: "#111",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontWeight: 800, fontSize: "0.8rem", flexShrink: 0,
                  }}>
                    {i + 1}
                  </span>
                  <span style={{ lineHeight: 1.65, color: "var(--text-primary)", paddingTop: "2px" }}>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Rate this meal */}
        <div style={{
          background: "var(--surface-elevated)", borderRadius: "12px",
          padding: "1rem 1.25rem", marginBottom: "1.25rem",
          border: "1px solid var(--border)",
        }}>
          <p style={{ margin: "0 0 0.6rem", fontWeight: 600, fontSize: "0.95rem" }}>
            {ratingDone ? "✅ Rated & Saved!" : "Did you enjoy this meal? Rate it!"}
          </p>
          {!ratingDone && (
            <div style={{ display: "flex", gap: "6px" }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => handleRateAndSave(star)}
                  onMouseEnter={() => setHoverStar(star)}
                  onMouseLeave={() => setHoverStar(0)}
                  disabled={saving}
                  title={`Rate ${star} star${star > 1 ? "s" : ""}`}
                  style={{
                    background: "none", border: "none", cursor: "pointer",
                    padding: "2px", transition: "transform 0.15s",
                    transform: hoverStar >= star ? "scale(1.25)" : "scale(1)",
                  }}
                >
                  <Star
                    size={28}
                    fill={activeStar >= star ? "#f59e0b" : "none"}
                    color={activeStar >= star ? "#f59e0b" : "var(--text-secondary)"}
                  />
                </button>
              ))}
              <span style={{ marginLeft: "8px", alignSelf: "center", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                {saving ? "Saving…" : activeStar > 0 ? `${activeStar} star${activeStar > 1 ? "s" : ""}` : "Tap a star"}
              </span>
            </div>
          )}
          {ratingDone && (
            <div style={{ display: "flex", gap: "4px" }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Star key={star} size={22} fill={selectedRating >= star ? "#f59e0b" : "none"} color={selectedRating >= star ? "#f59e0b" : "var(--border)"} />
              ))}
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", paddingTop: "0.25rem" }}>
          {onSwapRequest && (
            <button
              onClick={() => { onClose(); onSwapRequest(); }}
              style={{ ...actionBtn("var(--accent, #3b82f6)", "#fff"), flex: 1 }}
            >
              <RefreshCw size={16} />
              Swap Recipe
            </button>
          )}
          <button
            onClick={handleAddToGrocery} disabled={addingGrocery}
            style={{ ...actionBtn("#2edc96", "#111"), opacity: addingGrocery ? 0.6 : 1, flex: 1 }}
          >
            <ShoppingBag size={16} />
            {addingGrocery ? "Adding…" : "Add to Grocery List"}
          </button>
          <button
            onClick={handleSaveRecipe} disabled={saving || ratingDone}
            style={{ ...actionBtn("var(--surface-elevated)", "var(--text-primary)"), opacity: (saving || ratingDone) ? 0.6 : 1, flex: 1, border: "1px solid var(--border)" }}
          >
            <Heart size={16} fill={ratingDone ? "#ef4444" : "none"} color={ratingDone ? "#ef4444" : "currentColor"} />
            {ratingDone ? "Saved" : saving ? "Saving…" : "Save Recipe"}
          </button>
        </div>
      </div>
    </div>
  );
}

const badgeStyle = (color) => ({
  display: "inline-flex", alignItems: "center",
  background: `${color}22`, color,
  border: `1px solid ${color}44`,
  borderRadius: "20px", padding: "3px 10px",
  fontSize: "0.78rem", fontWeight: 600,
});

const thStyle = {
  textAlign: "left", padding: "6px 0",
  color: "var(--text-secondary)", fontWeight: 500, fontSize: "0.8rem",
};

const actionBtn = (bg, color) => ({
  display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
  padding: "0.7rem 1rem", borderRadius: "10px", border: "none", cursor: "pointer",
  background: bg, color, fontWeight: "bold", fontSize: "0.9rem",
  transition: "opacity 0.2s",
});
