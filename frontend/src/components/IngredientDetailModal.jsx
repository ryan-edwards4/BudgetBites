// src/components/IngredientDetailModal.jsx
import React, { useContext, useState, useEffect } from "react";
import { X } from "react-feather";
import { getIngredientDetail, api } from "../api";
import { ToastContext } from "../context/ToastContext";

/**
 * IngredientDetailModal – shows detailed info about a grocery list ingredient.
 * Includes: nutritional facts, price info, recipes containing this ingredient,
 * and an inline quantity adjuster.
 */
export default function IngredientDetailModal({ item, onClose, onQuantityUpdated }) {
  const { showToast } = useContext(ToastContext) || {};
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [editQty, setEditQty] = useState(Number(item?.quantity || 0));
  const [savingQty, setSavingQty] = useState(false);

  const ingredient = item?.ingredient;

  useEffect(() => {
    if (!ingredient?.id) return;
    setLoadingDetail(true);
    getIngredientDetail(ingredient.id)
      .then((data) => setDetail(data))
      .catch(() => setDetail(null))
      .finally(() => setLoadingDetail(false));
  }, [ingredient?.id]);

  if (!item) return null;

  const handleSaveQty = async () => {
    if (editQty === Number(item.quantity)) return;
    setSavingQty(true);
    try {
      await api(`/grocery-lists/items/${item.id}`, {
        method: "PUT",
        body: JSON.stringify({ quantity: editQty }),
      });
      if (showToast) showToast("Quantity updated!", "success");
      if (onQuantityUpdated) onQuantityUpdated(item.id, editQty);
    } catch (err) {
      if (showToast) showToast("Failed to update quantity", "error");
    } finally {
      setSavingQty(false);
    }
  };

  const pricePerUnit = detail?.estimated_price_per_unit;
  const totalPrice = pricePerUnit != null ? pricePerUnit * editQty : null;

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
        width: "100%", maxWidth: "520px", maxHeight: "85vh",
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
        <h2 style={{ margin: "0 0 0.5rem", paddingRight: "2rem" }}>
          {ingredient?.name || `Ingredient #${item.ingredient_id}`}
        </h2>
        <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "1.25rem" }}>
          Default unit: {detail?.default_unit || item.unit}
        </div>

        {loadingDetail ? (
          <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)" }}>
            Loading details…
          </div>
        ) : (
          <>
            {/* Nutritional Facts */}
            <div style={{
              background: "var(--surface-elevated)", border: "1px solid var(--border)",
              borderRadius: "12px", padding: "1rem 1.25rem", marginBottom: "1.25rem",
            }}>
              <h4 style={{ margin: "0 0 0.75rem", fontSize: "0.85rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Nutritional Facts (per {detail?.default_unit || item.unit})
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "0.75rem" }}>
                {[
                  { label: "Calories", val: detail?.calories_per_unit, unit: "kcal", color: "#f59e0b" },
                  { label: "Protein", val: detail?.protein_per_unit, unit: "g", color: "#3b82f6" },
                  { label: "Carbs", val: detail?.carbs_per_unit, unit: "g", color: "#8b5cf6" },
                  { label: "Fat", val: detail?.fat_per_unit, unit: "g", color: "#f97316" },
                ].map(({ label, val, unit, color }) => (
                  <div key={label} style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{label}</span>
                    <span style={{ fontWeight: "bold", color }}>
                      {val != null ? `${Number(val).toFixed(1)} ${unit}` : "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Price Info */}
            <div style={{
              background: "var(--surface-elevated)", border: "1px solid var(--border)",
              borderRadius: "12px", padding: "1rem 1.25rem", marginBottom: "1.25rem",
            }}>
              <h4 style={{ margin: "0 0 0.75rem", fontSize: "0.85rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Price Information
              </h4>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>Price per unit</span>
                  <span style={{ fontWeight: 600, color: "#10b981" }}>
                    {pricePerUnit != null ? `$${Number(pricePerUnit).toFixed(2)}` : "—"}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>Quantity to buy</span>
                  <span style={{ fontWeight: 600 }}>{editQty.toFixed(1)} {item.unit}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--border)", paddingTop: "0.5rem" }}>
                  <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>Estimated Total</span>
                  <span style={{ fontWeight: 700, color: "#10b981", fontSize: "0.95rem" }}>
                    {totalPrice != null ? `$${totalPrice.toFixed(2)}` : "—"}
                  </span>
                </div>
              </div>
            </div>

            {/* Quantity Adjuster */}
            <div style={{
              display: "flex", alignItems: "center", gap: "0.75rem",
              marginBottom: "1.25rem", padding: "0.75rem 1.25rem",
              background: "var(--surface-elevated)", borderRadius: "12px",
              border: "1px solid var(--border)",
            }}>
              <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-secondary)" }}>Adjust Qty:</span>
              <input
                type="number"
                min="0.1"
                step="0.1"
                value={editQty}
                onChange={(e) => setEditQty(Math.max(0.1, parseFloat(e.target.value) || 0.1))}
                style={{
                  width: "80px", padding: "0.35rem 0.5rem", borderRadius: "6px",
                  border: "1px solid var(--neutral-mid)", background: "var(--surface)",
                  color: "var(--text-primary)", fontSize: "0.9rem", textAlign: "center",
                }}
              />
              <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>{item.unit}</span>
              <button
                onClick={handleSaveQty}
                disabled={savingQty || editQty === Number(item.quantity)}
                style={{
                  padding: "0.35rem 0.75rem", borderRadius: "6px", border: "none",
                  background: "var(--color-accent-mint, #2edc96)", color: "#111",
                  fontWeight: 600, fontSize: "0.8rem", cursor: "pointer",
                  opacity: (savingQty || editQty === Number(item.quantity)) ? 0.5 : 1,
                }}
              >
                {savingQty ? "Saving…" : "Save"}
              </button>
            </div>

            {/* Recipes containing this ingredient */}
            {detail?.recipes?.length > 0 && (
              <div style={{ marginBottom: "1rem" }}>
                <h4 style={{ margin: "0 0 0.5rem", fontSize: "0.95rem" }}>Found in Recipes</h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                  {detail.recipes.map((r) => (
                    <div key={r.id} style={{
                      padding: "0.4rem 0.75rem", borderRadius: "8px",
                      background: "var(--surface-elevated)", fontSize: "0.88rem",
                      color: "var(--text-primary)",
                    }}>
                      📖 {r.title}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
