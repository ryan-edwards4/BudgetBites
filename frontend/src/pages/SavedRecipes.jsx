// src/pages/SavedRecipes.jsx
import React, { useState, useEffect, useContext } from "react";
import EmptyState from "../components/EmptyState";
import SavedRecipeModal from "../components/SavedRecipeModal";
import { Heart, Search, Star, Clock } from "react-feather";
import { listSavedRecipes } from "../api";
import { ToastContext } from "../context/ToastContext";
import "../styles/spinner.css";

/**
 * Saved Recipes page – shows the user's personal recipe collection
 * with notes, ratings, and full detail view on click.
 */
export default function SavedRecipes() {
  const [savedRecipes, setSavedRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedSaved, setSelectedSaved] = useState(null);
  const { showToast } = useContext(ToastContext) || {};

  const fetchSaved = () => {
    setLoading(true);
    listSavedRecipes()
      .then((data) => setSavedRecipes(Array.isArray(data) ? data : []))
      .catch(() => setSavedRecipes([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchSaved(); }, []);

  const handleUpdated = (updated) => {
    setSavedRecipes((prev) =>
      prev.map((sr) => (sr.recipe_id === updated.recipe_id ? updated : sr))
    );
    setSelectedSaved(updated);
  };

  const handleRemoved = (recipeId) => {
    setSavedRecipes((prev) => prev.filter((sr) => sr.recipe_id !== recipeId));
  };

  // Filter by search
  const filtered = savedRecipes.filter((sr) =>
    !search || sr.recipe?.title?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section style={{ padding: 0 }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem", gap: "1rem", flexWrap: "wrap" }}>
        <h2 style={{ margin: 0 }}>Saved Recipes</h2>
        {savedRecipes.length > 0 && (
          <div style={{ position: "relative", flex: 1, maxWidth: "320px" }}>
            <Search size={15} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--text-secondary)" }} />
            <input
              type="text"
              placeholder="Search saved recipes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: "100%", padding: "0.45rem 0.65rem 0.45rem 2rem",
                borderRadius: "8px", border: "1px solid var(--neutral-mid)",
                background: "var(--surface-elevated, var(--surface))",
                color: "var(--text-primary)", fontSize: "0.9rem", boxSizing: "border-box",
              }}
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="spinner" title="Loading saved recipes…" />
      ) : filtered.length > 0 ? (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: "1rem",
        }}>
          {filtered.map((sr) => {
            const r = sr.recipe;
            if (!r) return null;
            return (
              <div
                key={sr.id}
                onClick={() => setSelectedSaved(sr)}
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--color-border, var(--neutral-mid))",
                  borderRadius: "12px", padding: "1.25rem", cursor: "pointer",
                  transition: "transform 0.15s, box-shadow 0.15s, border-color 0.15s",
                  display: "flex", flexDirection: "column", gap: "0.6rem",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.boxShadow = "var(--shadow-md)";
                  e.currentTarget.style.borderColor = "var(--accent)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "none";
                  e.currentTarget.style.boxShadow = "none";
                  e.currentTarget.style.borderColor = "var(--color-border, var(--neutral-mid))";
                }}
              >
                {/* Title & personal rating */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem" }}>
                  <h3 style={{ margin: 0, fontSize: "1rem", lineHeight: 1.3 }}>{r.title}</h3>
                  {sr.personal_rating != null && Number(sr.personal_rating) > 0 && (
                    <span style={{ display: "flex", alignItems: "center", gap: "3px", color: "#f59e0b", fontSize: "0.8rem", whiteSpace: "nowrap" }}>
                      <Star size={12} fill="#f59e0b" />
                      {Number(sr.personal_rating).toFixed(1)}
                    </span>
                  )}
                </div>

                {/* Time badges */}
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  {r.prep_time > 0 && (
                    <span style={chipStyle}><Clock size={11} /> Prep {r.prep_time}m</span>
                  )}
                  {r.cook_time > 0 && (
                    <span style={chipStyle}><Clock size={11} /> Cook {r.cook_time}m</span>
                  )}
                  {r.ingredient_associations?.length > 0 && (
                    <span style={chipStyle}>🥦 {r.ingredient_associations.length} ingredients</span>
                  )}
                </div>

                {/* Macros */}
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

                {/* Notes snippet */}
                {sr.personal_notes && (
                  <div style={{
                    fontSize: "0.78rem", color: "var(--text-secondary)", fontStyle: "italic",
                    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                    borderTop: "1px solid var(--surface-elevated)", paddingTop: "0.4rem",
                  }}>
                    📝 {sr.personal_notes}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Heart}
          title="No saved recipes yet"
          description={search ? `No saved recipes matching "${search}"` : "Browse the Recipe Bank and save your favorites to see them here."}
        />
      )}

      {/* Detail modal */}
      {selectedSaved && (
        <SavedRecipeModal
          savedRecipe={selectedSaved}
          onClose={() => setSelectedSaved(null)}
          onUpdated={handleUpdated}
          onRemoved={handleRemoved}
        />
      )}
    </section>
  );
}

const chipStyle = {
  display: "inline-flex", alignItems: "center", gap: "3px",
  background: "var(--surface-elevated)", borderRadius: "20px",
  padding: "2px 8px", fontSize: "0.75rem", color: "var(--text-secondary)",
};
