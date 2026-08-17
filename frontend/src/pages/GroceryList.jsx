// src/pages/GroceryList.jsx
import React, { useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router";
import EmptyState from "../components/EmptyState";
import IngredientDetailModal from "../components/IngredientDetailModal";
import { ShoppingBag, CheckSquare, Square, Trash2, X } from "react-feather";
import { api, listGroceryLists, deleteGroceryList, deleteGroceryListItem, clearCheckedItems } from "../api";
import { ToastContext } from "../context/ToastContext";
import "../styles/spinner.css";

/**
 * GroceryList page – displays lists grouped by source with clickable ingredient details.
 */
export default function GroceryList() {
  const navigate = useNavigate();
  const [groceryLists, setGroceryLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);
  const { showToast } = useContext(ToastContext) || {};

  const fetchLists = (isManual = false) => {
    setLoading(true);
    listGroceryLists()
      .then((data) => {
        setGroceryLists(Array.isArray(data) ? data : []);
        if (isManual && showToast) showToast("Grocery list refreshed!", "success");
      })
      .catch(() => setGroceryLists([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchLists(); }, []);

  const toggleItem = async (listId, itemId, currentChecked, itemName) => {
    try {
      await api(`/grocery-lists/items/${itemId}`, {
        method: "PUT",
        body: JSON.stringify({ is_checked: !currentChecked }),
      });
      setGroceryLists((prev) =>
        prev.map((g) =>
          g.id !== listId ? g : {
            ...g,
            items: g.items.map((item) =>
              item.id === itemId ? { ...item, is_checked: !currentChecked } : item
            ),
          }
        )
      );
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to update item", "error");
    }
  };

  const handleDeleteList = async (listId) => {
    if (!window.confirm("Delete this entire grocery list?")) return;
    // Optimistically remove from UI immediately
    const prev = groceryLists;
    setGroceryLists((cur) => cur.filter((g) => g.id !== listId));
    try {
      await deleteGroceryList(listId);
      if (showToast) showToast("Grocery list deleted.", "success");
    } catch (err) {
      // Restore on failure
      setGroceryLists(prev);
      if (showToast) showToast(err.message || "Failed to delete list", "error");
    }
  };

  const handleDeleteItem = async (e, listId, itemId) => {
    e.stopPropagation();
    try {
      await deleteGroceryListItem(itemId);
      setGroceryLists((prev) =>
        prev.map((g) =>
          g.id !== listId ? g : { ...g, items: g.items.filter((i) => i.id !== itemId) }
        )
      );
      if (showToast) showToast("Item removed.", "success");
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to remove item", "error");
    }
  };

  const handleClearChecked = async (listId) => {
    try {
      await clearCheckedItems(listId);
      setGroceryLists((prev) =>
        prev.map((g) =>
          g.id !== listId ? g : { ...g, items: g.items.filter((i) => !i.is_checked) }
        )
      );
      if (showToast) showToast("Checked items cleared!", "success");
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to clear items", "error");
    }
  };

  const handleQuantityUpdated = (itemId, newQty) => {
    setGroceryLists((prev) =>
      prev.map((g) => ({
        ...g,
        items: g.items.map((i) => i.id === itemId ? { ...i, quantity: newQty } : i),
      }))
    );
  };

  if (loading) {
    return <div className="spinner" title="Loading grocery lists…" />;
  }

  const getListLabel = (g) => {
    if (g.source_recipe_title) return `📖 ${g.source_recipe_title}`;
    if (g.meal_plan_id) return `🗓 Meal Plan #${g.meal_plan_id}`;
    return `🛒 Grocery List`;
  };

  const allGroups = groceryLists.map((g) => ({
    id: g.id,
    label: getListLabel(g),
    createdAt: g.created_at,
    items: g.items || [],
  }));

  return (
    <section style={{ padding: "0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
        <h2 style={{ margin: 0 }}>Grocery Lists</h2>
        <button
          onClick={() => fetchLists(true)}
          style={{
            padding: "0.4rem 0.9rem", borderRadius: "8px",
            border: "1px solid var(--neutral-mid)", background: "transparent",
            color: "var(--text-primary)", cursor: "pointer", fontSize: "0.85rem",
          }}
        >
          ↻ Refresh
        </button>
      </div>

      {allGroups.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No grocery lists yet"
          description="Generate a meal plan first, then your grocery list will be created automatically with everything you need for the week."
          actionLabel="Go to Meal Plans"
          onAction={() => navigate("/meal-plans")}
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {allGroups.map((group) => {
            const checkedCount = group.items.filter((i) => i.is_checked).length;
            const total = group.items.length;
            const pct = total > 0 ? Math.round((checkedCount / total) * 100) : 0;
            const totalCost = group.items.reduce((sum, i) => {
              return sum + (i.estimated_price != null ? Number(i.estimated_price) : 0);
            }, 0);

            return (
              <div
                key={group.id}
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--color-border, var(--neutral-mid))",
                  borderRadius: "12px", overflow: "hidden",
                }}
              >
                {/* Group header */}
                <div style={{
                  padding: "0.9rem 1.25rem",
                  borderBottom: "1px solid var(--surface-elevated)",
                  display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem",
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: "1rem" }}>{group.label}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "2px" }}>
                      {checkedCount}/{total} items checked
                      {totalCost > 0 && ` · Total: $${totalCost.toFixed(2)}`}
                    </div>
                  </div>
                  {/* Progress bar */}
                  <div style={{ flex: 1, maxWidth: "140px" }}>
                    <div style={{ height: "6px", borderRadius: "3px", background: "var(--surface-elevated)", overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${pct}%`, background: "#10b981", borderRadius: "3px", transition: "width 0.3s" }} />
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "#10b981", textAlign: "right", marginTop: "2px" }}>{pct}%</div>
                  </div>
                  {/* Actions */}
                  <div style={{ display: "flex", gap: "0.4rem" }}>
                    {checkedCount > 0 && (
                      <button
                        onClick={() => handleClearChecked(group.id)}
                        title="Clear checked items"
                        style={headerBtnStyle}
                      >
                        <CheckSquare size={14} />
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteList(group.id)}
                      title="Delete list"
                      style={{ ...headerBtnStyle, color: "#ef4444", borderColor: "#ef4444" }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Items */}
                <div style={{ padding: "0.25rem 0" }}>
                  {group.items.length === 0 && (
                    <div style={{ padding: "1rem 1.25rem", color: "var(--text-secondary)", fontSize: "0.9rem" }}>No items</div>
                  )}
                  {group.items.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: "flex", alignItems: "center", gap: "0.75rem",
                        padding: "0.65rem 1.25rem", cursor: "pointer",
                        transition: "background 0.12s",
                        borderBottom: "1px solid var(--surface-elevated)",
                        opacity: item.is_checked ? 0.5 : 1,
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = "var(--surface-elevated)"}
                      onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                    >
                      {/* Checkbox */}
                      <div onClick={(e) => { e.stopPropagation(); toggleItem(group.id, item.id, item.is_checked, item.ingredient?.name); }}>
                        {item.is_checked
                          ? <CheckSquare size={17} color="#10b981" />
                          : <Square size={17} color="var(--text-secondary)" />
                        }
                      </div>
                      {/* Ingredient name – clickable for details */}
                      <div
                        style={{ flex: 1, cursor: "pointer" }}
                        onClick={() => setSelectedItem(item)}
                      >
                        <span style={{ fontWeight: 500, textDecoration: item.is_checked ? "line-through" : "none" }}>
                          {item.ingredient?.name || `Item #${item.id}`}
                        </span>
                        <span style={{ marginLeft: "0.5rem", color: "var(--text-secondary)", fontSize: "0.85rem" }}>
                          {item.unit || ""}
                        </span>
                      </div>
                      {/* Price */}
                      {item.estimated_price != null && (
                        <span style={{ fontSize: "0.8rem", color: "#10b981", fontWeight: 600 }}>
                          ${Number(item.estimated_price).toFixed(2)}
                        </span>
                      )}
                      {/* Delete button */}
                      <button
                        onClick={(e) => handleDeleteItem(e, group.id, item.id)}
                        title="Remove item"
                        style={{
                          background: "none", border: "none", cursor: "pointer",
                          color: "var(--text-secondary)", padding: "2px",
                          opacity: 0.6, transition: "opacity 0.15s",
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
                        onMouseLeave={(e) => e.currentTarget.style.opacity = 0.6}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Total cost footer */}
                {totalCost > 0 && (
                  <div style={{
                    padding: "0.6rem 1.25rem", borderTop: "1px solid var(--surface-elevated)",
                    display: "flex", justifyContent: "flex-end",
                    fontSize: "0.88rem", fontWeight: 700, color: "#10b981",
                  }}>
                    Est. Total: ${totalCost.toFixed(2)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Ingredient detail modal */}
      {selectedItem && (
        <IngredientDetailModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onQuantityUpdated={handleQuantityUpdated}
        />
      )}
    </section>
  );
}

const headerBtnStyle = {
  display: "flex", alignItems: "center", justifyContent: "center",
  width: "30px", height: "30px", borderRadius: "6px",
  border: "1px solid var(--neutral-mid)", background: "transparent",
  cursor: "pointer", color: "var(--text-secondary)",
};
