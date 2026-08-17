// src/components/SavedRecipeModal.jsx
import React, { useContext, useState, useEffect, useRef } from "react";
import { X, Clock, Star, ShoppingBag, Trash2, Play, Pause, RotateCcw } from "react-feather";
import { updateSavedRecipe, unsaveRecipe, addRecipeToGroceryList } from "../api";
import { ToastContext } from "../context/ToastContext";

/**
 * SavedRecipeModal – full detail view for a saved recipe.
 * Includes: step-by-step instructions, ingredients, personal notes (editable),
 * personal rating (interactive stars), cook timer, serving adjuster.
 */
export default function SavedRecipeModal({ savedRecipe, onClose, onUpdated, onRemoved }) {
  const { showToast } = useContext(ToastContext) || {};
  const recipe = savedRecipe?.recipe;

  const [notes, setNotes] = useState(savedRecipe?.personal_notes || "");
  const [rating, setRating] = useState(savedRecipe?.personal_rating != null ? Number(savedRecipe.personal_rating) : 0);
  const [hoverRating, setHoverRating] = useState(0);
  const [servingMultiplier, setServingMultiplier] = useState(1);
  const [addingGrocery, setAddingGrocery] = useState(false);
  const [removing, setRemoving] = useState(false);

  // Cook timer state
  const [timerSeconds, setTimerSeconds] = useState((recipe?.cook_time || 0) * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (timerRunning && timerSeconds > 0) {
      timerRef.current = setInterval(() => {
        setTimerSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setTimerRunning(false);
            if (showToast) showToast("⏰ Cook timer finished!", "success");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [timerRunning]);

  if (!recipe) return null;

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handleNotesBlur = async () => {
    if (notes === (savedRecipe?.personal_notes || "")) return;
    try {
      const updated = await updateSavedRecipe(recipe.id, { personal_notes: notes });
      if (onUpdated) onUpdated(updated);
    } catch (err) {
      if (showToast) showToast("Failed to save notes", "error");
    }
  };

  const handleRatingClick = async (value) => {
    setRating(value);
    try {
      const updated = await updateSavedRecipe(recipe.id, { personal_rating: value });
      if (onUpdated) onUpdated(updated);
      if (showToast) showToast(`Rated ${value} star${value !== 1 ? "s" : ""}`, "success");
    } catch (err) {
      if (showToast) showToast("Failed to save rating", "error");
    }
  };

  const handleAddToGrocery = async () => {
    setAddingGrocery(true);
    try {
      await addRecipeToGroceryList(recipe.id);
      if (showToast) showToast(`Ingredients added to Grocery List!`, "success");
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to add to grocery list", "error");
    } finally {
      setAddingGrocery(false);
    }
  };

  const handleRemove = async () => {
    if (!window.confirm(`Remove "${recipe.title}" from saved recipes?`)) return;
    setRemoving(true);
    try {
      await unsaveRecipe(recipe.id);
      if (showToast) showToast(`"${recipe.title}" removed from saved recipes.`, "success");
      if (onRemoved) onRemoved(recipe.id);
      onClose();
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to remove", "error");
    } finally {
      setRemoving(false);
    }
  };

  const ingredients = recipe.ingredient_associations || [];
  const steps = recipe.instructions ? recipe.instructions.split(/\n+/).filter(Boolean) : [];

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
        background: "var(--surface)", borderRadius: "16px",
        border: "1px solid var(--color-border, var(--neutral-mid))",
        width: "100%", maxWidth: "720px", maxHeight: "90vh",
        overflowY: "auto", padding: "2rem", position: "relative",
        boxShadow: "0 24px 64px rgba(0,0,0,0.4)",
      }}>
        {/* Close */}
        <button onClick={onClose} aria-label="Close" style={{
          position: "absolute", top: "1rem", right: "1rem",
          background: "none", border: "none", cursor: "pointer",
          color: "var(--text-secondary)", padding: "4px",
        }}>
          <X size={22} />
        </button>

        {/* Title */}
        <h2 style={{ margin: "0 0 0.5rem", paddingRight: "2rem" }}>{recipe.title}</h2>

        {/* Badges */}
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
          {recipe.prep_time > 0 && <span style={badgeStyle("#3b82f6")}><Clock size={12} /> Prep {recipe.prep_time}m</span>}
          {recipe.cook_time > 0 && <span style={badgeStyle("#8b5cf6")}><Clock size={12} /> Cook {recipe.cook_time}m</span>}
          {recipe.servings > 0 && <span style={badgeStyle("#0ea5e9")}>🍽 {recipe.servings} servings</span>}
          {recipe.cost_per_serving != null && <span style={badgeStyle("#10b981")}>💰 ${Number(recipe.cost_per_serving).toFixed(2)}/serving</span>}
        </div>

        {/* Personal Rating – interactive stars */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1.25rem" }}>
          <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)", fontWeight: 500 }}>Your Rating:</span>
          <div style={{ display: "flex", gap: "2px" }}>
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                size={20}
                fill={(hoverRating || rating) >= s ? "#f59e0b" : "transparent"}
                color={(hoverRating || rating) >= s ? "#f59e0b" : "var(--text-secondary)"}
                style={{ cursor: "pointer", transition: "transform 0.1s" }}
                onMouseEnter={() => setHoverRating(s)}
                onMouseLeave={() => setHoverRating(0)}
                onClick={() => handleRatingClick(s)}
              />
            ))}
          </div>
          {rating > 0 && <span style={{ fontSize: "0.8rem", color: "#f59e0b", fontWeight: 600 }}>{rating.toFixed(1)}</span>}
        </div>

        {/* Macros */}
        <div style={{
          background: "var(--surface-elevated)", border: "1px solid var(--border)",
          borderRadius: "12px", padding: "1rem 1.25rem", marginBottom: "1.25rem",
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

        {/* Serving adjuster */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
          <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)", fontWeight: 500 }}>Servings:</span>
          {[0.5, 1, 2, 3].map((mult) => (
            <button
              key={mult}
              onClick={() => setServingMultiplier(mult)}
              style={{
                padding: "0.3rem 0.7rem", borderRadius: "6px", fontSize: "0.8rem", fontWeight: 600,
                border: servingMultiplier === mult ? "2px solid var(--accent, #2edc96)" : "1px solid var(--neutral-mid)",
                background: servingMultiplier === mult ? "var(--accent-bg, rgba(46,220,150,0.12))" : "transparent",
                color: servingMultiplier === mult ? "var(--accent, #2edc96)" : "var(--text-primary)",
                cursor: "pointer", transition: "all 0.15s",
              }}
            >
              ×{mult}
            </button>
          ))}
        </div>

        {/* Ingredients */}
        {ingredients.length > 0 && (
          <div style={{ marginBottom: "1.25rem" }}>
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>Ingredients</h3>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--neutral-mid)" }}>
                  <th style={thStyle}>Ingredient</th>
                  <th style={{ ...thStyle, textAlign: "right" }}>Qty</th>
                  <th style={{ ...thStyle, textAlign: "right" }}>Unit</th>
                  <th style={{ ...thStyle, textAlign: "right" }}>Price/Unit</th>
                </tr>
              </thead>
              <tbody>
                {ingredients.map((assoc, idx) => {
                  const ing = assoc.ingredient;
                  const qty = Number(assoc.quantity) * servingMultiplier;
                  return (
                    <tr key={idx} style={{ borderBottom: "1px solid var(--surface-elevated)" }}>
                      <td style={{ padding: "8px 0" }}>{ing?.name || `#${assoc.ingredient_id}`}</td>
                      <td style={{ textAlign: "right", padding: "8px 0" }}>{qty.toFixed(1)}</td>
                      <td style={{ textAlign: "right", padding: "8px 0", color: "var(--text-secondary)" }}>{assoc.unit}</td>
                      <td style={{ textAlign: "right", padding: "8px 0", color: "#10b981" }}>
                        {ing?.estimated_price_per_unit != null ? `$${Number(ing.estimated_price_per_unit).toFixed(2)}` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Instructions */}
        {steps.length > 0 && (
          <div style={{ marginBottom: "1.25rem" }}>
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>Step-by-Step Instructions</h3>
            <ol style={{ paddingLeft: "1.25rem", margin: 0, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {steps.map((step, i) => (
                <li key={i} style={{ lineHeight: 1.6, color: "var(--text-primary)" }}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        {/* Cook Timer */}
        {recipe.cook_time > 0 && (
          <div style={{
            background: "var(--surface-elevated)", borderRadius: "12px", padding: "0.75rem 1.25rem",
            marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "1rem",
          }}>
            <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-secondary)" }}>⏱ Cook Timer</span>
            <span style={{ fontSize: "1.5rem", fontWeight: 700, fontFamily: "monospace", color: timerSeconds <= 60 && timerRunning ? "#ef4444" : "var(--text-primary)" }}>
              {formatTime(timerSeconds)}
            </span>
            <button onClick={() => setTimerRunning(!timerRunning)} style={timerBtnStyle}>
              {timerRunning ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button onClick={() => { setTimerRunning(false); setTimerSeconds((recipe.cook_time || 0) * 60); }} style={timerBtnStyle}>
              <RotateCcw size={14} />
            </button>
          </div>
        )}

        {/* Personal Notes */}
        <div style={{ marginBottom: "1.25rem" }}>
          <h3 style={{ margin: "0 0 0.5rem", fontSize: "1rem" }}>Your Notes</h3>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={handleNotesBlur}
            placeholder="Add your personal notes about this recipe…"
            rows={4}
            style={{
              width: "100%", padding: "0.75rem", borderRadius: "8px",
              border: "1px solid var(--neutral-mid)", background: "var(--surface-elevated)",
              color: "var(--text-primary)", fontSize: "0.9rem", resize: "vertical",
              fontFamily: "inherit", boxSizing: "border-box",
            }}
          />
          <span style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>Auto-saves when you click away</span>
        </div>

        {/* Action buttons */}
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", paddingTop: "0.5rem", borderTop: "1px solid var(--surface-elevated)" }}>
          <button
            onClick={handleAddToGrocery} disabled={addingGrocery}
            style={{ ...actionBtn("var(--color-accent-mint, #2edc96)", "#111"), flex: 1, opacity: addingGrocery ? 0.6 : 1 }}
          >
            <ShoppingBag size={16} />
            {addingGrocery ? "Adding…" : "Add to Grocery List"}
          </button>
          <button
            onClick={handleRemove} disabled={removing}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
              padding: "0.6rem 1rem", borderRadius: "8px", border: "1px solid #ef4444",
              cursor: "pointer", background: "transparent", color: "#ef4444",
              fontWeight: "bold", fontSize: "0.9rem", opacity: removing ? 0.6 : 1,
            }}
          >
            <Trash2 size={16} />
            {removing ? "Removing…" : "Remove"}
          </button>
        </div>
      </div>
    </div>
  );
}

const badgeStyle = (color) => ({
  display: "inline-flex", alignItems: "center", gap: "4px",
  background: `${color}22`, color,
  border: `1px solid ${color}55`,
  borderRadius: "20px", padding: "2px 10px",
  fontSize: "0.78rem", fontWeight: 600,
});

const thStyle = {
  textAlign: "left", padding: "6px 0",
  color: "var(--text-secondary)", fontWeight: 500,
};

const actionBtn = (bg, color) => ({
  display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
  padding: "0.6rem 1rem", borderRadius: "8px", border: "none", cursor: "pointer",
  background: bg, color, fontWeight: "bold", fontSize: "0.9rem",
});

const timerBtnStyle = {
  display: "flex", alignItems: "center", justifyContent: "center",
  width: "32px", height: "32px", borderRadius: "50%",
  border: "1px solid var(--neutral-mid)", background: "var(--surface)",
  cursor: "pointer", color: "var(--text-primary)",
};
