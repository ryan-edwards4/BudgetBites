// src/components/RecipeModal.jsx
import React, { useContext, useState } from "react";
import { X, Clock, Star, ShoppingBag, Trash2, Edit, Heart } from "react-feather";
import { addRecipeToGroceryList, deleteRecipe, saveRecipe } from "../api";
import { ToastContext } from "../context/ToastContext";
import { AuthContext } from "../context/AuthContext";

/**
 * RecipeModal – full-screen overlay showing recipe details.
 * Props:
 *   recipe   – recipe object from API
 *   onClose  – called when modal is dismissed
 *   onDelete – called after recipe is deleted
 *   onEdit   – called when edit is triggered
 */
export default function RecipeModal({ recipe, onClose, onDelete, onEdit }) {
  const { showToast } = useContext(ToastContext) || {};
  const { user } = useContext(AuthContext) || {};
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!recipe) return null;

  // Built-in/seeded recipes have created_by_user_id === null and can't be
  // edited or deleted by anyone (the API rejects it) — only show the
  // controls for recipes the current user actually owns.
  const isOwner = user?.id != null && recipe.created_by_user_id === user.id;

  const totalMacros = (recipe.protein || 0) + (recipe.carbs || 0) + (recipe.fat || 0);
  const macroBar = (val, color) => (
    <div style={{ flex: 1 }}>
      <div style={{
        height: "6px",
        borderRadius: "3px",
        background: "var(--border)",
        overflow: "hidden",
      }}>
        <div style={{
          height: "100%",
          width: totalMacros > 0 ? `${Math.min(100, (val / totalMacros) * 100)}%` : "0%",
          background: color,
          borderRadius: "3px",
          transition: "width 0.4s ease",
        }} />
      </div>
    </div>
  );

  const handleAddToGrocery = async () => {
    setAdding(true);
    try {
      await addRecipeToGroceryList(recipe.id);
      if (showToast) showToast(`Ingredients from "${recipe.title}" added to Grocery List!`);
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to add to grocery list");
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${recipe.title}"?`)) return;
    setDeleting(true);
    try {
      await deleteRecipe(recipe.id);
      if (showToast) showToast(`"${recipe.title}" deleted.`);
      onDelete && onDelete(recipe.id);
      onClose();
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to delete recipe");
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveRecipe = async () => {
    setSaving(true);
    try {
      await saveRecipe(recipe.id);
      if (showToast) showToast(`"${recipe.title}" saved to your collection!`, "success");
    } catch (err) {
      const msg = err.message || "";
      if (msg.includes("409") || msg.toLowerCase().includes("already saved")) {
        if (showToast) showToast("Recipe is already in your saved collection.", "info");
      } else {
        if (showToast) showToast(msg || "Failed to save recipe", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const steps = recipe.instructions
    ? recipe.instructions.split(/\n+/).filter(Boolean)
    : [];

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "1rem",
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{
        background: "var(--surface)",
        borderRadius: "16px",
        border: "1px solid var(--color-border, var(--neutral-mid))",
        width: "100%",
        maxWidth: "680px",
        maxHeight: "90vh",
        overflowY: "auto",
        padding: "2rem",
        position: "relative",
        boxShadow: "0 24px 64px rgba(0,0,0,0.4)",
      }}>
        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close"
          style={{
            position: "absolute", top: "1rem", right: "1rem",
            background: "none", border: "none", cursor: "pointer",
            color: "var(--text-secondary)", padding: "4px",
          }}
        >
          <X size={22} />
        </button>

        {/* Title & badges */}
        <h2 style={{ margin: "0 0 0.5rem", paddingRight: "2rem" }}>{recipe.title}</h2>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1.5rem" }}>
          {recipe.prep_time > 0 && (
            <span style={badgeStyle("#3b82f6")}>
              <Clock size={12} style={{ marginRight: 4 }} />
              Prep {recipe.prep_time}m
            </span>
          )}
          {recipe.cook_time > 0 && (
            <span style={badgeStyle("#8b5cf6")}>
              <Clock size={12} style={{ marginRight: 4 }} />
              Cook {recipe.cook_time}m
            </span>
          )}
          {recipe.servings > 0 && (
            <span style={badgeStyle("#0ea5e9")}>🍽 {recipe.servings} servings</span>
          )}
          {recipe.rating != null && (
            <span style={badgeStyle("#f59e0b")}>
              <Star size={12} style={{ marginRight: 4 }} />
              {Number(recipe.rating).toFixed(1)}
            </span>
          )}
          {recipe.cost_per_serving != null && (
            <span style={badgeStyle("#10b981")}>💰 ${Number(recipe.cost_per_serving).toFixed(2)}/serving</span>
          )}
        </div>

        {/* Macro summary */}
        <div style={{
          background: "var(--surface-elevated)",
          border: "1px solid var(--border)",
          borderRadius: "12px",
          padding: "1rem 1.25rem",
          marginBottom: "1.5rem",
        }}>
          <h4 style={{ margin: "0 0 0.75rem", fontSize: "0.85rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Macros per serving
          </h4>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.75rem" }}>
            {[
              { label: "Calories", val: recipe.calories, unit: "kcal", color: "#f59e0b" },
              { label: "Protein", val: recipe.protein, unit: "g", color: "#3b82f6" },
              { label: "Carbs", val: recipe.carbs, unit: "g", color: "#8b5cf6" },
              { label: "Fat", val: recipe.fat, unit: "g", color: "#f97316" },
            ].map(({ label, val, unit, color }) => (
              <div key={label} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{label}</span>
                <span style={{ fontWeight: "bold", color }}>{Number(val || 0).toFixed(label === "Calories" ? 0 : 1)}{unit}</span>
                {label !== "Calories" && macroBar(Number(val || 0), color)}
              </div>
            ))}
          </div>
        </div>

        {/* Ingredients */}
        {recipe.ingredient_associations && recipe.ingredient_associations.length > 0 && (
          <div style={{ marginBottom: "1.5rem" }}>
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>Ingredients</h3>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--neutral-mid)" }}>
                  <th style={{ textAlign: "left", padding: "6px 0", color: "var(--text-secondary)", fontWeight: 500 }}>Ingredient</th>
                  <th style={{ textAlign: "right", padding: "6px 0", color: "var(--text-secondary)", fontWeight: 500 }}>Qty</th>
                  <th style={{ textAlign: "right", padding: "6px 0", color: "var(--text-secondary)", fontWeight: 500 }}>Unit</th>
                </tr>
              </thead>
              <tbody>
                {recipe.ingredient_associations.map((assoc, idx) => (
                  <tr key={idx} style={{ borderBottom: "1px solid var(--surface-elevated)" }}>
                    <td style={{ padding: "8px 0" }}>{assoc.ingredient?.name || `Ingredient #${assoc.ingredient_id}`}</td>
                    <td style={{ textAlign: "right", padding: "8px 0" }}>{Number(assoc.quantity).toFixed(1)}</td>
                    <td style={{ textAlign: "right", padding: "8px 0", color: "var(--text-secondary)" }}>{assoc.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Instructions */}
        {steps.length > 0 && (
          <div style={{ marginBottom: "1.5rem" }}>
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>Instructions</h3>
            <ol style={{ paddingLeft: "1.25rem", margin: 0, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {steps.map((step, i) => (
                <li key={i} style={{ lineHeight: 1.6, color: "var(--text-primary)" }}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        {/* Action buttons */}
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", paddingTop: "0.5rem", borderTop: "1px solid var(--surface-elevated)" }}>
          <button
            onClick={handleAddToGrocery}
            disabled={adding}
            style={{
              flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
              padding: "0.6rem 1rem", borderRadius: "8px", border: "none", cursor: "pointer",
              background: "var(--color-accent-mint, #2edc96)", color: "#111",
              fontWeight: "bold", fontSize: "0.9rem",
              opacity: adding ? 0.6 : 1,
            }}
          >
            <ShoppingBag size={16} />
            {adding ? "Adding…" : "Add to Grocery List"}
          </button>
          <button
            onClick={handleSaveRecipe}
            disabled={saving}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
              padding: "0.6rem 1rem", borderRadius: "8px",
              border: "none", cursor: "pointer",
              background: "#f59e0b", color: "#111",
              fontWeight: "bold", fontSize: "0.9rem",
              opacity: saving ? 0.6 : 1,
            }}
          >
            <Heart size={16} />
            {saving ? "Saving…" : "Save Recipe"}
          </button>
          {isOwner && (
            <>
              <button
                onClick={() => {
                  onEdit && onEdit(recipe);
                  onClose();
                }}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                  padding: "0.6rem 1rem", borderRadius: "8px",
                  border: "1px solid var(--border)", cursor: "pointer",
                  background: "var(--surface-elevated)", color: "var(--text-primary)",
                  fontWeight: "bold", fontSize: "0.9rem",
                }}
              >
                <Edit size={16} />
                Edit
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                  padding: "0.6rem 1rem", borderRadius: "8px",
                  border: "1px solid #ef4444", cursor: "pointer",
                  background: "transparent", color: "#ef4444",
                  fontWeight: "bold", fontSize: "0.9rem",
                  opacity: deleting ? 0.6 : 1,
                }}
              >
                <Trash2 size={16} />
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const badgeStyle = (color) => ({
  display: "inline-flex", alignItems: "center",
  background: `${color}22`, color,
  border: `1px solid ${color}55`,
  borderRadius: "20px", padding: "2px 10px",
  fontSize: "0.78rem", fontWeight: 600,
});
