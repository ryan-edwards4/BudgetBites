// src/components/RecipeCreatorModal.jsx
import React, { useState, useCallback, useContext } from "react";
import { X, Plus, Trash2 } from "react-feather";
import { createRecipe, updateRecipe, searchIngredients, createIngredient } from "../api";
import { ToastContext } from "../context/ToastContext";

const UNITS = ["g", "kg", "ml", "L", "oz", "lb", "cup", "tbsp", "tsp", "pcs", "slice", "clove"];

function IngredientRow({ row, idx, onChange, onRemove }) {
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const handleNameChange = useCallback(async (val) => {
    onChange(idx, "name", val);
    onChange(idx, "ingredient_id", null);
    if (val.length < 2) { setSuggestions([]); setShowSuggestions(false); return; }
    setSearching(true);
    try {
      const results = await searchIngredients(val);
      setSuggestions(results || []);
      setShowSuggestions(true);
    } catch (_) {
      setSuggestions([]);
    } finally {
      setSearching(false);
    }
  }, [idx, onChange]);

  const selectSuggestion = (ing) => {
    onChange(idx, "name", ing.name);
    onChange(idx, "ingredient_id", ing.id);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 80px 90px auto", gap: "0.5rem", alignItems: "center", position: "relative" }}>
      <div style={{ position: "relative" }}>
        <input
          type="text"
          placeholder="Ingredient name"
          value={row.name}
          onChange={(e) => handleNameChange(e.target.value)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
          style={inputStyle}
          required
        />
        {row.ingredient_id && (
          <span style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", fontSize: "0.7rem", color: "#10b981" }}>✓</span>
        )}
        {searching && !row.ingredient_id && (
          <span style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", fontSize: "0.7rem", color: "var(--text-secondary)" }}>…</span>
        )}
        {showSuggestions && suggestions.length > 0 && (
          <div style={{
            position: "absolute", top: "100%", left: 0, right: 0, zIndex: 100,
            background: "var(--surface)", border: "1px solid var(--neutral-mid)",
            borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.3)",
            overflow: "hidden",
          }}>
            {suggestions.map((ing) => (
              <div
                key={ing.id}
                onMouseDown={() => selectSuggestion(ing)}
                style={{
                  padding: "8px 12px", cursor: "pointer", fontSize: "0.9rem",
                  transition: "background 0.15s",
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = "var(--surface-elevated)"}
                onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
              >
                {ing.name}
                {ing.default_unit && <span style={{ marginLeft: 6, fontSize: "0.75rem", color: "var(--text-secondary)" }}>({ing.default_unit})</span>}
              </div>
            ))}
            <div
              onMouseDown={async () => {
                // Create ingredient on-the-fly
                try {
                  const created = await createIngredient({ name: row.name, default_unit: row.unit || "g" });
                  selectSuggestion(created);
                } catch (_) {}
              }}
              style={{ padding: "8px 12px", cursor: "pointer", fontSize: "0.85rem", color: "#10b981", borderTop: "1px solid var(--surface-elevated)" }}
            >
              + Create "{row.name}" as new ingredient
            </div>
          </div>
        )}
      </div>
      <input
        type="number"
        placeholder="Qty"
        value={row.quantity}
        min="0.01"
        step="0.01"
        onChange={(e) => onChange(idx, "quantity", e.target.value)}
        style={inputStyle}
        required
      />
      <select
        value={row.unit}
        onChange={(e) => onChange(idx, "unit", e.target.value)}
        style={{ ...inputStyle, cursor: "pointer" }}
      >
        {UNITS.map((u) => <option key={u}>{u}</option>)}
      </select>
      <button type="button" onClick={() => onRemove(idx)} style={iconBtnStyle("#ef4444")}>
        <Trash2 size={14} />
      </button>
    </div>
  );
}

export default function RecipeCreatorModal({ onClose, onCreated, onUpdated, initialData }) {
  const { showToast } = useContext(ToastContext) || {};
  const [submitting, setSubmitting] = useState(false);

  const isEditing = Boolean(initialData && initialData.id);

  const [form, setForm] = useState({
    title: initialData?.title || "",
    prep_time: initialData?.prep_time || 0,
    cook_time: initialData?.cook_time || 0,
    servings: initialData?.servings || 1,
    cost_per_serving: initialData?.cost_per_serving || 0,
    rating: initialData?.rating != null ? initialData.rating : "",
    image_url: initialData?.image_url || "",
    calories: initialData?.calories || 0,
    protein: initialData?.protein || 0,
    carbs: initialData?.carbs || 0,
    fat: initialData?.fat || 0,
    instructions: initialData?.instructions || "",
  });

  const [ingredients, setIngredients] = useState(() => {
    if (initialData?.ingredient_associations && initialData.ingredient_associations.length > 0) {
      return initialData.ingredient_associations.map((assoc) => ({
        name: assoc.ingredient?.name || "",
        ingredient_id: assoc.ingredient_id,
        quantity: String(assoc.quantity),
        unit: assoc.unit || "g",
      }));
    }
    return [{ name: "", ingredient_id: null, quantity: "1", unit: "g" }];
  });

  const setField = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const updateIngRow = useCallback((idx, key, val) => {
    setIngredients((rows) => rows.map((r, i) => i === idx ? { ...r, [key]: val } : r));
  }, []);

  const addIngRow = () => setIngredients((rows) => [...rows, { name: "", ingredient_id: null, quantity: "1", unit: "g" }]);
  const removeIngRow = useCallback((idx) => setIngredients((rows) => rows.filter((_, i) => i !== idx)), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      // 1. Resolve/auto-create ingredient_id for any typed ingredient
      const resolvedIngredients = [];
      for (const row of ingredients) {
        if (!row.name || !row.name.trim()) continue;
        let ingId = row.ingredient_id;
        if (!ingId) {
          // Auto-create/upsert ingredient on backend
          const ing = await createIngredient({ name: row.name.trim(), default_unit: row.unit || "g" });
          ingId = ing.id;
        }
        resolvedIngredients.push({
          ingredient_id: ingId,
          quantity: Number(row.quantity) > 0 ? Number(row.quantity) : 1,
          unit: row.unit || "g",
        });
      }

      const payload = {
        ...form,
        prep_time: Number(form.prep_time) || 0,
        cook_time: Number(form.cook_time) || 0,
        servings: Number(form.servings) || 1,
        cost_per_serving: Number(form.cost_per_serving) || 0,
        calories: Number(form.calories) || 0,
        protein: Number(form.protein) || 0,
        carbs: Number(form.carbs) || 0,
        fat: Number(form.fat) || 0,
        rating: form.rating !== "" ? Number(form.rating) : null,
        image_url: form.image_url || null,
        ingredients: resolvedIngredients,
      };

      if (isEditing) {
        const updated = await updateRecipe(initialData.id, payload);
        if (showToast) showToast(`"${updated.title}" updated successfully!`, "success");
        onUpdated && onUpdated(updated);
      } else {
        const created = await createRecipe(payload);
        if (showToast) showToast(`"${created.title}" saved to recipe bank!`, "success");
        onCreated && onCreated(created);
      }
      onClose();
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to save recipe", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        background: "rgba(0,0,0,0.75)", backdropFilter: "blur(4px)",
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
        maxHeight: "92vh",
        overflowY: "auto",
        padding: "2rem",
        position: "relative",
        boxShadow: "0 24px 64px rgba(0,0,0,0.45)",
      }}>
        {/* Header */}
        <button onClick={onClose} aria-label="Close" style={{ position: "absolute", top: "1rem", right: "1rem", background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)" }}>
          <X size={22} />
        </button>
        <h2 style={{ margin: "0 0 1.5rem", paddingRight: "2rem" }}>{isEditing ? "Edit Recipe" : "New Recipe"}</h2>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>

          {/* Section 1: Basic Info */}
          <section>
            <h4 style={sectionTitle}>Basic Info</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <label style={labelStyle}>
                Recipe Title *
                <input required value={form.title} onChange={(e) => setField("title", e.target.value)} style={inputStyle} placeholder="e.g. Chicken Pasta" />
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "0.5rem" }}>
                <label style={labelStyle}>Prep (min)<input type="number" min="0" value={form.prep_time} onChange={(e) => setField("prep_time", e.target.value)} style={inputStyle} /></label>
                <label style={labelStyle}>Cook (min)<input type="number" min="0" value={form.cook_time} onChange={(e) => setField("cook_time", e.target.value)} style={inputStyle} /></label>
                <label style={labelStyle}>Servings<input type="number" min="1" value={form.servings} onChange={(e) => setField("servings", e.target.value)} style={inputStyle} /></label>
                <label style={labelStyle}>Cost/serving ($)<input type="number" min="0" step="0.01" value={form.cost_per_serving} onChange={(e) => setField("cost_per_serving", e.target.value)} style={inputStyle} /></label>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                <label style={labelStyle}>Rating (0-5)<input type="number" min="0" max="5" step="0.1" value={form.rating} onChange={(e) => setField("rating", e.target.value)} style={inputStyle} placeholder="Optional" /></label>
                <label style={labelStyle}>Image URL<input type="url" value={form.image_url} onChange={(e) => setField("image_url", e.target.value)} style={inputStyle} placeholder="Optional" /></label>
              </div>
            </div>
          </section>

          {/* Section 2: Macros */}
          <section>
            <h4 style={sectionTitle}>Macros (per serving)</h4>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.5rem" }}>
              <label style={labelStyle}>Calories<input type="number" min="0" value={form.calories} onChange={(e) => setField("calories", e.target.value)} style={inputStyle} /></label>
              <label style={labelStyle}>Protein (g)<input type="number" min="0" step="0.1" value={form.protein} onChange={(e) => setField("protein", e.target.value)} style={inputStyle} /></label>
              <label style={labelStyle}>Carbs (g)<input type="number" min="0" step="0.1" value={form.carbs} onChange={(e) => setField("carbs", e.target.value)} style={inputStyle} /></label>
              <label style={labelStyle}>Fat (g)<input type="number" min="0" step="0.1" value={form.fat} onChange={(e) => setField("fat", e.target.value)} style={inputStyle} /></label>
            </div>
          </section>

          {/* Section 3: Instructions */}
          <section>
            <h4 style={sectionTitle}>Instructions</h4>
            <textarea
              value={form.instructions}
              onChange={(e) => setField("instructions", e.target.value)}
              placeholder="Enter each step on a new line…"
              rows={5}
              style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }}
            />
          </section>

          {/* Section 4: Ingredients */}
          <section>
            <h4 style={sectionTitle}>Ingredients</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 80px 90px auto", gap: "0.5rem" }}>
                <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", paddingLeft: "4px" }}>Name (type to search)</span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Qty</span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Unit</span>
                <span />
              </div>
              {ingredients.map((row, idx) => (
                <IngredientRow key={idx} row={row} idx={idx} onChange={updateIngRow} onRemove={removeIngRow} />
              ))}
              <button type="button" onClick={addIngRow} style={{ ...iconBtnStyle("#10b981"), alignSelf: "flex-start", padding: "6px 14px", borderRadius: "8px", display: "flex", gap: "6px", alignItems: "center", fontSize: "0.85rem" }}>
                <Plus size={14} /> Add Ingredient
              </button>
            </div>
          </section>

          {/* Submit */}
          <button
            type="submit"
            disabled={submitting}
            style={{
              padding: "0.75rem", borderRadius: "10px", border: "none",
              background: "var(--color-accent-mint, #2edc96)", color: "#111",
              fontWeight: "bold", fontSize: "1rem", cursor: "pointer",
              opacity: submitting ? 0.6 : 1,
            }}
          >
            {submitting ? "Saving…" : isEditing ? "Update Recipe" : "Save Recipe"}
          </button>
        </form>
      </div>
    </div>
  );
}

const inputStyle = {
  display: "block",
  width: "100%",
  padding: "0.45rem 0.65rem",
  borderRadius: "6px",
  border: "1px solid var(--neutral-mid)",
  background: "var(--surface-elevated, var(--surface))",
  color: "var(--text-primary)",
  fontSize: "0.9rem",
  boxSizing: "border-box",
};

const labelStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "4px",
  fontSize: "0.8rem",
  color: "var(--text-secondary)",
};

const sectionTitle = {
  margin: "0 0 0.75rem",
  fontSize: "0.85rem",
  textTransform: "uppercase",
  letterSpacing: "0.05em",
  color: "var(--text-secondary)",
  borderBottom: "1px solid var(--surface-elevated)",
  paddingBottom: "0.4rem",
};

const iconBtnStyle = (color) => ({
  background: "none",
  border: `1px solid ${color}`,
  color,
  cursor: "pointer",
  borderRadius: "6px",
  padding: "4px 6px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
});
