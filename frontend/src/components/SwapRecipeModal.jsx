// src/components/SwapRecipeModal.jsx
import React, { useState, useEffect, useContext } from "react";
import { X, Search, Check, RefreshCw, Clock } from "react-feather";
import { listRecipes, swapMealPlanEntry } from "../api";
import { ToastContext } from "../context/ToastContext";

/**
 * SwapRecipeModal — Modal dialog allowing users to pick a replacement recipe
 * from the recipe bank to swap into a meal plan entry.
 */
export default function SwapRecipeModal({ entry, onClose, onSwapped }) {
  const { showToast } = useContext(ToastContext) || {};
  const [recipes, setRecipes] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [swapping, setSwapping] = useState(false);
  const [selectedRecipeId, setSelectedRecipeId] = useState(null);

  useEffect(() => {
    setLoading(true);
    listRecipes()
      .then((data) => {
        setRecipes(Array.isArray(data) ? data : []);
      })
      .catch(() => setRecipes([]))
      .finally(() => setLoading(false));
  }, []);

  if (!entry) return null;

  const currentRecipeId = entry.recipe?.id;

  const filteredRecipes = recipes.filter((r) =>
    (r.title || "").toLowerCase().includes(search.toLowerCase())
  );

  const handleSwap = async (targetRecipeId) => {
    if (!targetRecipeId || targetRecipeId === currentRecipeId) return;
    setSwapping(true);
    setSelectedRecipeId(targetRecipeId);
    try {
      const updatedPlan = await swapMealPlanEntry(entry.meal_plan_id, entry.id, targetRecipeId);
      if (showToast) showToast("Recipe swapped successfully! 🔄", "success");
      if (onSwapped) onSwapped(updatedPlan);
      onClose();
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to swap recipe", "error");
    } finally {
      setSwapping(false);
      setSelectedRecipeId(null);
    }
  };

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1100,
        background: "rgba(0,0,0,0.72)", backdropFilter: "blur(6px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "1rem", animation: "fadeIn 0.2s ease",
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{
        background: "var(--surface)", borderRadius: "20px",
        border: "1px solid var(--color-border, var(--neutral-mid))",
        width: "100%", maxWidth: "620px", maxHeight: "88vh",
        display: "flex", flexDirection: "column",
        boxShadow: "0 32px 80px rgba(0,0,0,0.5)",
        overflow: "hidden", animation: "slideUp 0.25s ease",
      }}>
        {/* Header */}
        <div style={{
          padding: "1.25rem 1.5rem", borderBottom: "1px solid var(--surface-elevated)",
          display: "flex", justifyContent: "space-between", alignItems: "center",
        }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700 }}>
              Swap Recipe
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
              Replacing <strong style={{ color: "var(--text-primary)" }}>{entry.recipe?.title || "current meal"}</strong> for {entry.meal_type || "meal"}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: "4px" }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Search bar */}
        <div style={{ padding: "0.9rem 1.5rem 0.5rem" }}>
          <div style={{
            display: "flex", alignItems: "center", gap: "0.5rem",
            padding: "0.6rem 0.9rem", borderRadius: "10px",
            background: "var(--surface-elevated)", border: "1px solid var(--border)",
          }}>
            <Search size={16} color="var(--text-secondary)" />
            <input
              type="text"
              placeholder="Search recipe bank..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                background: "none", border: "none", outline: "none",
                color: "var(--text-primary)", fontSize: "0.9rem", width: "100%",
              }}
            />
          </div>
        </div>

        {/* Recipe List */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0.5rem 1.5rem 1.25rem" }}>
          {loading ? (
            <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)" }}>
              Loading recipe library...
            </div>
          ) : filteredRecipes.length === 0 ? (
            <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)" }}>
              No recipes found matching "{search}".
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
              {filteredRecipes.map((r) => {
                const isCurrent = r.id === currentRecipeId;
                const isSelected = r.id === selectedRecipeId;

                return (
                  <div
                    key={r.id}
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem",
                      padding: "0.85rem 1rem", borderRadius: "12px",
                      background: isCurrent ? "var(--surface-elevated)" : "var(--surface)",
                      border: `1px solid ${isCurrent ? "var(--accent)" : "var(--border)"}`,
                      opacity: isCurrent ? 0.75 : 1,
                      transition: "border-color 0.15s, background 0.15s",
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: "0.95rem", color: "var(--text-primary)" }}>
                        {r.title}
                        {isCurrent && (
                          <span style={{
                            marginLeft: "0.5rem", fontSize: "0.72rem",
                            background: "var(--accent-glow, #3b82f622)", color: "#3b82f6",
                            padding: "2px 8px", borderRadius: "12px", fontWeight: 600,
                          }}>
                            Current
                          </span>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: "0.75rem", marginTop: "4px", fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                        <span>🔥 {r.calories || 0} kcal</span>
                        {r.prep_time > 0 && (
                          <span><Clock size={12} style={{ verticalAlign: "middle", marginRight: 2 }} />{r.prep_time}m</span>
                        )}
                        {r.cost_per_serving != null && (
                          <span style={{ color: "#10b981", fontWeight: 600 }}>
                            ${Number(r.cost_per_serving).toFixed(2)}/serv
                          </span>
                        )}
                      </div>
                    </div>

                    {!isCurrent && (
                      <button
                        onClick={() => handleSwap(r.id)}
                        disabled={swapping}
                        style={{
                          display: "inline-flex", alignItems: "center", gap: "5px",
                          padding: "0.45rem 0.9rem", borderRadius: "8px", border: "none",
                          background: isSelected ? "#10b981" : "var(--accent, #3b82f6)",
                          color: "#fff", fontWeight: 600, fontSize: "0.82rem",
                          cursor: swapping ? "wait" : "pointer", opacity: swapping ? 0.7 : 1,
                        }}
                      >
                        {isSelected ? <Check size={14} /> : <RefreshCw size={13} />}
                        {isSelected ? "Swapping..." : "Swap"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
