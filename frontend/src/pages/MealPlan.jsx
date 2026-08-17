import React, { useState, useEffect, useContext } from "react";
import EmptyState from "../components/EmptyState";
import Button from "../components/Button";
import MealDetailModal from "../components/MealDetailModal";
import SwapRecipeModal from "../components/SwapRecipeModal";
import TroubleshooterModal from "../components/TroubleshooterModal";
import { Clipboard, RefreshCw } from "react-feather";
import { listMealPlans, generateMealPlan } from "../api";
import { ToastContext } from "../context/ToastContext";
import "../styles/spinner.css";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Meal-Plan page – shows generated plans with clickable recipe buttons and swap actions.
 */
export default function MealPlan() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [swappingEntry, setSwappingEntry] = useState(null);
  const [troubleshooterData, setTroubleshooterData] = useState(null);
  const { showToast } = useContext(ToastContext) || {};

  const fetchPlans = () => {
    setLoading(true);
    listMealPlans()
      .then((data) => setPlans(Array.isArray(data) ? data : []))
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchPlans(); }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const newPlan = await generateMealPlan(false);
      setPlans((prev) => [newPlan, ...prev]);
      if (showToast) showToast("Meal plan generated!", "success");
    } catch (err) {
      const msg = err.message || "";

      // Try to parse the structured diagnosis from the API's 400 body
      let diagnosisData = null;
      try {
        // err.message is like: 'API 400: {"detail":{...}}'
        const jsonStart = msg.indexOf("{");
        if (jsonStart !== -1) {
          const parsed = JSON.parse(msg.slice(jsonStart));
          if (parsed?.detail?.diagnosis) {
            diagnosisData = parsed.detail.diagnosis;
          }
        }
      } catch (_) {}

      if (diagnosisData) {
        setTroubleshooterData(diagnosisData);
      } else if (msg.includes("400") || msg.toLowerCase().includes("infeasible")) {
        if (showToast) showToast("Budget too low for current targets. Please check your Settings.", "warning");
      } else {
        if (showToast) showToast(msg || "Failed to generate meal plan.", "error");
      }
    } finally {
      setGenerating(false);
    }
  };

  // Group entries by day
  const groupByDay = (entries) => {
    const grouped = {};
    for (const entry of entries || []) {
      const day = entry.day_of_week;
      if (!grouped[day]) grouped[day] = [];
      grouped[day].push(entry);
    }
    return grouped;
  };

  if (loading) {
    return <div className="spinner" title="Loading meal plans..." />;
  }

  return (
    <section style={{ padding: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--spacing-3)" }}>
        <h2 style={{ margin: 0 }}>Meal Plans</h2>
        <Button onClick={handleGenerate} disabled={generating}>
          {generating ? "Generating…" : "✦ Generate Plan"}
        </Button>
      </div>

      {plans.length > 0 ? (
        plans.map((plan) => {
          const dayMap = groupByDay(plan.entries);
          const dateLabel = plan.start_date && plan.end_date
            ? `${plan.start_date} → ${plan.end_date}`
            : `Plan #${plan.id}`;

          return (
            <div key={plan.id} style={{
              background: "var(--surface)", border: "1px solid var(--color-border, var(--neutral-mid))",
              borderRadius: "12px", marginBottom: "1.25rem", overflow: "hidden",
            }}>
              {/* Plan header */}
              <div style={{
                padding: "1rem 1.25rem", borderBottom: "1px solid var(--surface-elevated)",
                display: "flex", justifyContent: "space-between", alignItems: "center",
              }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>📅 {dateLabel}</div>
                  {plan.total_cost != null && (
                    <div style={{ fontSize: "0.8rem", color: "#10b981", fontWeight: 600, marginTop: "2px" }}>
                      💰 Total: ${Number(plan.total_cost).toFixed(2)}
                    </div>
                  )}
                </div>
              </div>

              {/* Day grid */}
              <div style={{ padding: "0.75rem 1.25rem" }}>
                {DAY_NAMES.map((name, dayIndex) => {
                  const entries = dayMap[dayIndex] || [];
                  if (entries.length === 0) return null;

                  return (
                    <div key={dayIndex} style={{ marginBottom: "0.75rem" }}>
                      <div style={{
                        fontSize: "0.78rem", fontWeight: 700, color: "var(--text-secondary)",
                        textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.4rem",
                      }}>
                        {name}
                      </div>
                      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                        {entries.map((entry) => (
                          <div
                            key={entry.id}
                            style={{
                              position: "relative",
                              display: "flex", alignItems: "stretch",
                              borderRadius: "10px",
                              border: "1px solid var(--color-border, var(--neutral-mid))",
                              background: "var(--surface-elevated)",
                              overflow: "hidden",
                              transition: "transform 0.12s, box-shadow 0.12s, border-color 0.12s",
                              minWidth: "160px",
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
                            {/* Card content button */}
                            <button
                              onClick={() => setSelectedEntry(entry)}
                              style={{
                                display: "flex", flexDirection: "column", gap: "2px",
                                padding: "0.55rem 0.85rem", border: "none",
                                background: "transparent", cursor: "pointer",
                                textAlign: "left", flex: 1,
                                color: "var(--text-primary)",
                              }}
                            >
                              <span style={{
                                fontSize: "0.65rem", textTransform: "uppercase", fontWeight: 600,
                                color: mealTypeColor(entry.meal_type), letterSpacing: "0.04em",
                              }}>
                                {entry.meal_type}
                              </span>
                              <span style={{ fontWeight: 600, fontSize: "0.88rem" }}>
                                {entry.recipe?.title || "—"}
                              </span>
                              <span style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>
                                🔥 {entry.recipe?.calories || 0} kcal
                                {entry.recipe?.cost_per_serving != null && ` · $${Number(entry.recipe.cost_per_serving).toFixed(2)}`}
                              </span>
                            </button>

                            {/* Quick Swap Icon button */}
                            <button
                              onClick={(e) => { e.stopPropagation(); setSwappingEntry(entry); }}
                              title="Swap this recipe"
                              style={{
                                background: "none", border: "none",
                                borderLeft: "1px solid var(--surface-elevated)",
                                cursor: "pointer", padding: "0 0.5rem",
                                color: "var(--text-secondary)", display: "flex",
                                alignItems: "center", justifyContent: "center",
                                transition: "color 0.15s, background 0.15s",
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--accent, #3b82f6)"; e.currentTarget.style.background = "var(--surface)"; }}
                              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-secondary)"; e.currentTarget.style.background = "none"; }}
                            >
                              <RefreshCw size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      ) : (
        <EmptyState
          icon={Clipboard}
          title="No meal plans yet"
          description="Generate a 7-day meal plan with one click. Each meal will be a clickable card showing full recipe details."
          actionLabel="✦ Generate Plan"
          onAction={handleGenerate}
        />
      )}

      {/* Meal detail modal */}
      {selectedEntry && (
        <MealDetailModal
          recipe={selectedEntry.recipe}
          onClose={() => setSelectedEntry(null)}
          onSwapRequest={() => {
            const entryToSwap = selectedEntry;
            setSelectedEntry(null);
            setSwappingEntry(entryToSwap);
          }}
        />
      )}

      {/* Swap recipe modal */}
      {swappingEntry && (
        <SwapRecipeModal
          entry={swappingEntry}
          onClose={() => setSwappingEntry(null)}
          onSwapped={(updatedPlan) => {
            setPlans((prev) => prev.map((p) => p.id === updatedPlan.id ? updatedPlan : p));
          }}
        />
      )}

      {/* Troubleshooter modal */}
      {troubleshooterData && (
        <TroubleshooterModal
          diagnosis={troubleshooterData}
          onClose={() => setTroubleshooterData(null)}
        />
      )}
    </section>
  );
}

function mealTypeColor(type) {
  const t = (type || "").toLowerCase();
  if (t === "breakfast") return "#f59e0b";
  if (t === "lunch") return "#3b82f6";
  if (t === "dinner") return "#8b5cf6";
  if (t === "snack") return "#10b981";
  return "var(--text-secondary)";
}
