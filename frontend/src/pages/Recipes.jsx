// src/pages/Recipes.jsx
import React, { useState, useEffect, useContext } from "react";
import EmptyState from "../components/EmptyState";
import { BookOpen, Search, Star, Clock } from "react-feather";
import { listRecipes } from "../api";
import { ToastContext } from "../context/ToastContext";
import RecipeModal from "../components/RecipeModal";
import RecipeCreatorModal from "../components/RecipeCreatorModal";
import "../styles/spinner.css";

/**
 * Recipes page – searchable grid of recipe cards with detail + creator modals.
 */
export default function Recipes() {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [showCreator, setShowCreator] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState(null);
  const { showToast } = useContext(ToastContext) || {};

  const fetchRecipes = (q = "") => {
    setLoading(true);
    listRecipes(q)
      .then((data) => setRecipes(Array.isArray(data) ? data : []))
      .catch(() => setRecipes([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchRecipes(); }, []);

  const handleSearch = (e) => {
    const q = e.target.value;
    setSearch(q);
    clearTimeout(window._recipeSearchTimer);
    window._recipeSearchTimer = setTimeout(() => fetchRecipes(q), 350);
  };

  const handleCreated = (recipe) => {
    setRecipes((prev) => [recipe, ...prev]);
  };

  const handleUpdated = (updated) => {
    setRecipes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleDeleted = (id) => {
    setRecipes((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <section style={{ padding: "0" }}>
      {/* Header row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem", gap: "1rem", flexWrap: "wrap" }}>
        <h2 style={{ margin: 0 }}>Recipe Bank</h2>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flex: 1, maxWidth: "480px" }}>
          <div style={{ position: "relative", flex: 1 }}>
            <Search size={15} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--text-secondary)" }} />
            <input
              type="text"
              placeholder="Search recipes…"
              value={search}
              onChange={handleSearch}
              style={{
                width: "100%",
                padding: "0.45rem 0.65rem 0.45rem 2rem",
                borderRadius: "8px",
                border: "1px solid var(--neutral-mid)",
                background: "var(--surface-elevated, var(--surface))",
                color: "var(--text-primary)",
                fontSize: "0.9rem",
                boxSizing: "border-box",
              }}
            />
          </div>
          <button
            onClick={() => setShowCreator(true)}
            style={{
              padding: "0.45rem 1rem",
              borderRadius: "8px",
              border: "none",
              background: "var(--color-accent-mint, #2edc96)",
              color: "#111",
              fontWeight: "bold",
              cursor: "pointer",
              fontSize: "0.9rem",
              whiteSpace: "nowrap",
            }}
          >
            + New Recipe
          </button>
        </div>
      </div>

      {loading ? (
        <div className="spinner" title="Loading recipes…" />
      ) : recipes.length > 0 ? (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: "1rem",
        }}>
          {recipes.map((r) => (
            <div
              key={r.id}
              onClick={() => setSelectedRecipe(r)}
              style={{
                background: "var(--surface)",
                border: "1px solid var(--color-border, var(--neutral-mid))",
                borderRadius: "12px",
                padding: "1.25rem",
                cursor: "pointer",
                transition: "transform 0.15s, box-shadow 0.15s, border-color 0.15s",
                display: "flex",
                flexDirection: "column",
                gap: "0.6rem",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "var(--shadow-md, 0 4px 10px rgba(0,0,0,0.10))";
                e.currentTarget.style.borderColor = "var(--accent)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "none";
                e.currentTarget.style.boxShadow = "none";
                e.currentTarget.style.borderColor = "var(--color-border, var(--neutral-mid))";
              }}
            >
              {/* Title & rating */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem" }}>
                <h3 style={{ margin: 0, fontSize: "1rem", lineHeight: 1.3 }}>{r.title}</h3>
                {r.rating != null && (
                  <span style={{ display: "flex", alignItems: "center", gap: "3px", color: "#f59e0b", fontSize: "0.8rem", whiteSpace: "nowrap" }}>
                    <Star size={12} fill="#f59e0b" />
                    {Number(r.rating).toFixed(1)}
                  </span>
                )}
              </div>

              {/* Time badges */}
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {r.prep_time > 0 && (
                  <span style={chipStyle}>
                    <Clock size={11} /> Prep {r.prep_time}m
                  </span>
                )}
                {r.cook_time > 0 && (
                  <span style={chipStyle}>
                    <Clock size={11} /> Cook {r.cook_time}m
                  </span>
                )}
                {r.ingredient_associations?.length > 0 && (
                  <span style={chipStyle}>🥦 {r.ingredient_associations.length} ingredients</span>
                )}
              </div>

              {/* Macros row */}
              <div style={{ display: "flex", gap: "0.75rem", fontSize: "0.78rem", color: "var(--text-secondary)", borderTop: "1px solid var(--surface-elevated)", paddingTop: "0.5rem" }}>
                <span>🔥 {r.calories || 0} kcal</span>
                <span>💪 {Number(r.protein || 0).toFixed(0)}g P</span>
                <span>🌾 {Number(r.carbs || 0).toFixed(0)}g C</span>
                <span>🧈 {Number(r.fat || 0).toFixed(0)}g F</span>
              </div>

              {/* Cost */}
              {r.cost_per_serving != null && (
                <div style={{ fontSize: "0.8rem", color: "#10b981", fontWeight: 600 }}>
                  💰 ${Number(r.cost_per_serving).toFixed(2)} / serving
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={BookOpen}
          title="No recipes yet"
          description={search ? `No recipes matching "${search}"` : "Create your first recipe to start building your meal plan library."}
          actionLabel="+ New Recipe"
          onAction={() => setShowCreator(true)}
        />
      )}

      {/* Modals */}
      {selectedRecipe && (
        <RecipeModal
          recipe={selectedRecipe}
          onClose={() => setSelectedRecipe(null)}
          onDelete={handleDeleted}
          onEdit={(r) => {
            setEditingRecipe(r);
            setShowCreator(true);
          }}
        />
      )}
      {showCreator && (
        <RecipeCreatorModal
          initialData={editingRecipe}
          onClose={() => {
            setShowCreator(false);
            setEditingRecipe(null);
          }}
          onCreated={handleCreated}
          onUpdated={handleUpdated}
        />
      )}
    </section>
  );
}

const chipStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "3px",
  background: "var(--surface-elevated)",
  borderRadius: "20px",
  padding: "2px 8px",
  fontSize: "0.75rem",
  color: "var(--text-secondary)",
};
