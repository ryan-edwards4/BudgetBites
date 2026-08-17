// src/pages/Dashboard.jsx
import React, { useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router";
import EmptyState from "../components/EmptyState";
import { Clipboard, ShoppingBag, Calendar, DollarSign } from "react-feather";
import { api } from "../api";
import { ToastContext } from "../context/ToastContext";
import "../styles/spinner.css";
import BudgetChart from "../components/Charts/BudgetChart";
import GradientWaves from "../components/GradientWaves/GradientWaves";

// ── Radial progress ring ─────────────────────────────────────────────────────
function RingProgress({ pct, color, size = 88, stroke = 9, label, value, unit, icon }) {
  const clampedPct = Math.min(pct ?? 0, 100);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clampedPct / 100) * circ;
  const over = (pct ?? 0) > 100;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
      <div style={{ position: "relative", width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
          {/* Track */}
          <circle
            cx={size / 2} cy={size / 2} r={r}
            fill="none" stroke="var(--border)" strokeWidth={stroke}
          />
          {/* Progress */}
          <circle
            cx={size / 2} cy={size / 2} r={r}
            fill="none"
            stroke={over ? "#ef4444" : color}
            strokeWidth={stroke}
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 0.6s ease" }}
          />
        </svg>
        {/* Center text */}
        <div style={{
          position: "absolute", inset: 0,
          display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center",
        }}>
          <span style={{ fontSize: "0.65rem" }}>{icon}</span>
          <span style={{
            fontWeight: 800, fontSize: "0.9rem",
            color: over ? "#ef4444" : color,
            lineHeight: 1,
          }}>
            {pct != null ? `${Math.round(clampedPct)}%` : "—"}
          </span>
        </div>
      </div>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontWeight: 700, fontSize: "0.8rem" }}>
          {value != null ? `${Number(value).toFixed(value < 10 ? 1 : 0)}${unit}` : "—"}
        </div>
        <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>{label}</div>
      </div>
    </div>
  );
}

// ── Health goal badge ─────────────────────────────────────────────────────────
const GOAL_META = {
  "No Preference": { emoji: "🍽️", label: "No Preference", color: "#6b7280" },
  "Decently Healthy": { emoji: "🥗", label: "Decently Healthy", color: "#10b981" },
  "Super Healthy": { emoji: "💪", label: "Super Healthy", color: "#3b82f6" },
  Other: { emoji: "✏️", label: "Custom Goal", color: "#8b5cf6" },
};

function GoalBadge({ goal }) {
  if (!goal) return null;
  const meta = GOAL_META[goal] || { emoji: "🎯", label: goal, color: "#f59e0b" };
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: "5px",
      background: `${meta.color}22`, color: meta.color,
      border: `1px solid ${meta.color}55`,
      borderRadius: "20px", padding: "3px 12px",
      fontSize: "0.78rem", fontWeight: 600,
    }}>
      {meta.emoji} {meta.label}
    </span>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
export default function Dashboard() {
  const navigate = useNavigate();
  const { showToast } = useContext(ToastContext) || {};
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [nutritionStats, setNutritionStats] = useState(null);
  const [budgetHistory, setBudgetHistory] = useState(null);

  useEffect(() => {
    let isMounted = true;
    Promise.allSettled([
      api("/dashboard"),
      api("/dashboard/nutrition-stats?range=week"),
      api("/dashboard/budget-history"),
    ]).then(([dashResult, nutResult, budResult]) => {
      if (!isMounted) return;
      if (dashResult.status === "fulfilled") setData(dashResult.value);
      if (nutResult.status === "fulfilled") setNutritionStats(nutResult.value);
      if (budResult.status === "fulfilled") setBudgetHistory(budResult.value);
      setLoading(false);
    });
    return () => { isMounted = false; };
  }, []);

  if (loading) return <div className="spinner" title="Loading dashboard..." />;

  const totalMeals = data?.total_meals ?? 0;
  const upcomingGroceries = data?.upcoming_groceries || [];
  const totals = nutritionStats?.totals || null;
  const targets = nutritionStats?.targets || null;
  const healthGoal = targets?.health_goal || null;

  // Compute percentages (actual / target * 100)
  const pct = (actual, target) => (target && target > 0 ? (actual / target) * 100 : null);

  const macroRings = [
    {
      key: "calories",
      label: "Calories",
      icon: "🔥",
      color: "#f59e0b",
      value: totals?.calories,
      unit: " kcal",
      pct: pct(totals?.calories, targets?.calories),
      target: targets?.calories,
    },
    {
      key: "protein",
      label: "Protein",
      icon: "💪",
      color: "#3b82f6",
      value: totals?.protein,
      unit: "g",
      pct: pct(totals?.protein, targets?.protein),
      target: targets?.protein,
    },
    {
      key: "carbs",
      label: "Carbs",
      icon: "🌾",
      color: "#8b5cf6",
      value: totals?.carbs,
      unit: "g",
      pct: pct(totals?.carbs, targets?.carbs),
      target: targets?.carbs,
    },
    {
      key: "fat",
      label: "Fat",
      icon: "🧈",
      color: "#f97316",
      value: totals?.fat,
      unit: "g",
      pct: pct(totals?.fat, targets?.fat),
      target: targets?.fat,
    },
  ];

  const budgetPct = budgetHistory?.history?.[0]
    ? pct(budgetHistory.history[0].total_spent, targets?.weekly_budget)
    : null;

  return (
    <section className="dashboard-container">

      {/* ── Welcome banner: asymmetric split, not a centered gradient hero ── */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1.7fr) minmax(200px, 1fr)",
        borderRadius: "14px",
        marginBottom: "1.75rem",
        overflow: "hidden",
        background: "#161514",
      }}>
        {/* Left: headline column */}
        <div style={{
          padding: "2rem 2.25rem",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: "0.9rem",
          minHeight: "168px",
        }}>
          <h1 style={{
            margin: 0,
            fontFamily: "var(--font-display)",
            fontSize: "1.85rem",
            lineHeight: 1.15,
            color: "#F7F5F0",
          }}>
            {totalMeals > 0 ? "You're on track this week" : "Let's plan your week"}
          </h1>
          <p style={{ margin: 0, color: "rgba(247,245,240,0.68)", fontSize: "0.98rem", maxWidth: "38ch" }}>
            {totalMeals > 0
              ? `${totalMeals} meals planned so far. Keep it up.`
              : "Generate a 7-day meal plan that fits your budget — it only takes a second."}
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", marginTop: "0.35rem" }}>
            {totalMeals === 0 && (
              <button
                onClick={() => navigate("/meal-plans")}
                style={{
                  background: "var(--accent)", color: "var(--accent-ink)", border: "none", borderRadius: "8px",
                  padding: "0.6rem 1.15rem", fontWeight: 700, cursor: "pointer", fontSize: "0.92rem",
                  whiteSpace: "nowrap",
                }}
              >
                Generate meal plan →
              </button>
            )}
            {healthGoal && <GoalBadge goal={healthGoal} />}
          </div>
        </div>

        {/* Right: confined decorative panel (brand-only duotone, not a rainbow gradient) */}
        <div style={{ position: "relative", minHeight: "168px", borderLeft: "1px solid rgba(255,255,255,0.06)" }}>
          <GradientWaves
            horizonColor="#161514"
            waveColor="#2edc96"
            crestColor="#7ff0c4"
            speed={0.3}
            amplitude={1.7}
            detail="medium"
            mouseInteraction={false}
          />
        </div>
      </div>

      {/* ── Quick stats row ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "1rem", marginBottom: "1.75rem" }}>
        <StatCard
          icon={<Calendar size={20} color="#2edc96" />}
          label="Planned Meals"
          value={totalMeals}
          sub="this week"
          accent="#2edc96"
          onClick={() => navigate("/meal-plans")}
        />
        <StatCard
          icon={<ShoppingBag size={20} color="#3b82f6" />}
          label="Items to Buy"
          value={upcomingGroceries.length}
          sub="unchecked groceries"
          accent="#3b82f6"
          onClick={() => navigate("/grocery-lists")}
        />
        {targets?.weekly_budget && (
          <StatCard
            icon={<DollarSign size={20} color="#10b981" />}
            label="Weekly Budget"
            value={`$${targets.weekly_budget.toFixed(2)}`}
            sub={budgetPct != null ? `${Math.round(budgetPct)}% used` : "set in Settings"}
            accent="#10b981"
            onClick={() => navigate("/settings")}
          />
        )}
      </div>

      {/* ── Goal progress rings ── */}
      <div style={{
        background: "var(--surface)", border: "1px solid var(--border)",
        borderRadius: "16px", padding: "1.5rem", marginBottom: "1.75rem",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem", flexWrap: "wrap", gap: "8px" }}>
          <div>
            <h3 style={{ margin: "0 0 2px", fontSize: "1rem" }}>
              📊 Weekly Goal Progress
            </h3>
            <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-secondary)" }}>
              {targets?.calories
                ? `Targets set — tracking your 7-day nutrition`
                : "No targets set yet — update your goals in Settings"}
            </p>
          </div>
          {healthGoal && <GoalBadge goal={healthGoal} />}
        </div>

        {totals ? (
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
            gap: "1.5rem",
            justifyItems: "center",
          }}>
            {macroRings.map((m) => (
              <div key={m.key} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <RingProgress
                  pct={m.pct}
                  color={m.color}
                  value={m.value}
                  unit={m.unit}
                  label={m.label}
                  icon={m.icon}
                />
                {m.target != null && (
                  <div style={{ fontSize: "0.68rem", color: "var(--text-secondary)", marginTop: "2px" }}>
                    / {Number(m.target).toFixed(0)}{m.unit} goal
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: "center", color: "var(--text-secondary)", padding: "1.5rem 0", fontSize: "0.9rem" }}>
            No meal plan data yet. Generate a plan to start tracking! 🍽️
          </div>
        )}

        {/* Progress bar legend for budget */}
        {targets?.weekly_budget && budgetHistory?.history?.length > 0 && (
          <div style={{ marginTop: "1.5rem", borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
              <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                💰 Budget Used — ${(budgetHistory.history[0]?.total_spent ?? 0).toFixed(2)} / ${targets.weekly_budget.toFixed(2)}
              </span>
              <span style={{
                fontSize: "0.78rem", fontWeight: 700,
                color: budgetPct > 100 ? "#ef4444" : budgetPct > 80 ? "#f59e0b" : "#10b981",
              }}>
                {budgetPct != null ? `${Math.round(budgetPct)}%` : "—"}
              </span>
            </div>
            <div style={{ height: "8px", background: "var(--border)", borderRadius: "99px", overflow: "hidden" }}>
              <div style={{
                height: "100%",
                width: `${Math.min(budgetPct ?? 0, 100)}%`,
                background: budgetPct > 100 ? "#ef4444" : budgetPct > 80 ? "#f59e0b" : "#10b981",
                borderRadius: "99px",
                transition: "width 0.6s ease",
              }} />
            </div>
          </div>
        )}
      </div>

      {/* ── Budget history chart ── */}
      {budgetHistory?.history?.length > 0 && (
        <div style={{ marginBottom: "1.75rem" }}>
          <BudgetChart data={budgetHistory.history} />
        </div>
      )}

      {/* ── Upcoming grocery peek ── */}
      {upcomingGroceries.length > 0 && (
        <div style={{
          background: "var(--surface)", border: "1px solid var(--border)",
          borderRadius: "12px", padding: "1.25rem", marginBottom: "1rem",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
            <h3 style={{ margin: 0, fontSize: "1rem" }}>🛒 Still Need to Buy</h3>
            <button
              onClick={() => navigate("/grocery-lists")}
              style={{ background: "none", border: "none", cursor: "pointer", color: "#2edc96", fontWeight: 600, fontSize: "0.85rem" }}
            >
              View all →
            </button>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
            {upcomingGroceries.slice(0, 8).map((item, idx) => (
              <span key={idx} style={{
                background: "var(--surface-elevated)", borderRadius: "20px",
                padding: "4px 12px", fontSize: "0.82rem", border: "1px solid var(--border)",
              }}>
                {item}
              </span>
            ))}
            {upcomingGroceries.length > 8 && (
              <span style={{ fontSize: "0.82rem", color: "var(--text-secondary)", alignSelf: "center" }}>
                +{upcomingGroceries.length - 8} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* ── Empty state ── */}
      {!data && !totals && (
        <EmptyState
          icon={Clipboard}
          title="Ready to start planning?"
          description="Generate a weekly meal plan and BudgetBites will build your grocery list, track your nutrition, and help you stay on budget."
          actionLabel="Generate Meal Plan"
          onAction={() => navigate("/meal-plans")}
        />
      )}
    </section>
  );
}

function StatCard({ icon, label, value, sub, accent, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        background: "var(--surface)", border: "1px solid var(--border)",
        borderRadius: "12px", padding: "1.1rem 1.25rem",
        cursor: onClick ? "pointer" : "default",
        transition: "transform 0.15s, box-shadow 0.15s",
        borderLeft: `3px solid ${accent}`,
      }}
      onMouseEnter={(e) => { if (onClick) { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "var(--shadow-md)"; }}}
      onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; e.currentTarget.style.boxShadow = "none"; }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</div>
          <div style={{ fontWeight: 800, fontSize: "1.6rem", color: accent }}>{value}</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "2px" }}>{sub}</div>
        </div>
        <div style={{ padding: "8px", background: `${accent}18`, borderRadius: "10px" }}>{icon}</div>
      </div>
    </div>
  );
}
