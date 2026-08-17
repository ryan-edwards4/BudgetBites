// src/components/TroubleshooterModal.jsx
import React from "react";
import { X, AlertTriangle, TrendingUp, DollarSign } from "react-feather";
import { useNavigate } from "react-router";

/**
 * TroubleshooterModal – displayed when meal plan generation fails.
 * Shows a plain-English diagnosis of exactly why the plan could not be generated.
 */
export default function TroubleshooterModal({ diagnosis, onClose }) {
  const navigate = useNavigate();

  if (!diagnosis) return null;

  const { bottleneck, cheapest_weekly_cost, max_daily_protein_grams, weekly_budget } = diagnosis;

  const budgetGap =
    cheapest_weekly_cost != null && weekly_budget != null
      ? (cheapest_weekly_cost - weekly_budget).toFixed(2)
      : null;

  const isBudgetProblem =
    cheapest_weekly_cost != null && weekly_budget != null && cheapest_weekly_cost > weekly_budget;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2000,
        background: "rgba(0,0,0,0.75)",
        backdropFilter: "blur(5px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        animation: "fadeIn 0.25s ease",
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        style={{
          background: "var(--surface)",
          borderRadius: "20px",
          width: "100%",
          maxWidth: "520px",
          padding: "2rem",
          boxShadow: "0 24px 64px rgba(0,0,0,0.5)",
          border: "1px solid rgba(239,68,68,0.3)",
          animation: "slideUp 0.3s ease",
          position: "relative",
        }}
      >
        {/* Close */}
        <button
          onClick={onClose}
          style={{
            position: "absolute",
            top: "1rem",
            right: "1rem",
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "var(--text-secondary)",
          }}
        >
          <X size={22} />
        </button>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "1.5rem" }}>
          <div
            style={{
              background: "rgba(239,68,68,0.15)",
              borderRadius: "12px",
              padding: "10px",
              display: "flex",
            }}
          >
            <AlertTriangle size={24} color="#ef4444" />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.25rem" }}>Meal Plan Could Not Be Generated</h2>
            <p style={{ margin: "4px 0 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
              Here's exactly why, and how to fix it.
            </p>
          </div>
        </div>

        {/* Main bottleneck message */}
        <div
          style={{
            background: "rgba(239,68,68,0.07)",
            border: "1px solid rgba(239,68,68,0.25)",
            borderRadius: "12px",
            padding: "1rem 1.25rem",
            marginBottom: "1.5rem",
            fontSize: "0.95rem",
            lineHeight: 1.6,
            color: "var(--text-primary)",
          }}
        >
          {bottleneck || "No feasible combination of recipes could meet your targets."}
        </div>

        {/* Diagnostic stats */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "0.75rem",
            marginBottom: "1.5rem",
          }}
        >
          {cheapest_weekly_cost != null && (
            <StatCard
              icon={<DollarSign size={16} />}
              label="Cheapest Possible Plan"
              value={`$${cheapest_weekly_cost.toFixed(2)}/week`}
              color={isBudgetProblem ? "#ef4444" : "#10b981"}
            />
          )}
          {weekly_budget != null && (
            <StatCard
              icon={<DollarSign size={16} />}
              label="Your Weekly Budget"
              value={`$${Number(weekly_budget).toFixed(2)}/week`}
              color="var(--text-secondary)"
            />
          )}
          {max_daily_protein_grams != null && (
            <StatCard
              icon={<TrendingUp size={16} />}
              label="Max Protein Achievable"
              value={`${max_daily_protein_grams}g/day`}
              color="#3b82f6"
            />
          )}
          {budgetGap && isBudgetProblem && (
            <StatCard
              icon={<DollarSign size={16} />}
              label="Budget Shortfall"
              value={`+$${budgetGap} needed`}
              color="#f59e0b"
            />
          )}
        </div>

        {/* Action buttons */}
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button
            onClick={() => { onClose(); navigate("/settings"); }}
            style={actionBtnStyle("#2edc96", "#111")}
          >
            Go to Settings
          </button>
          <button
            onClick={() => { onClose(); navigate("/recipes"); }}
            style={actionBtnStyle("var(--surface-elevated)", "var(--text-primary)", "1px solid var(--border)")}
          >
            Add Recipes
          </button>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  return (
    <div
      style={{
        background: "var(--surface-elevated)",
        borderRadius: "10px",
        padding: "0.875rem",
        border: "1px solid var(--border)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "6px", color, marginBottom: "4px" }}>
        {icon}
        <span style={{ fontSize: "0.75rem", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em" }}>
          {label}
        </span>
      </div>
      <div style={{ fontWeight: 700, fontSize: "1.1rem", color }}>
        {value}
      </div>
    </div>
  );
}

const actionBtnStyle = (bg, color, border = "none") => ({
  flex: 1,
  padding: "0.75rem 1rem",
  borderRadius: "10px",
  border,
  cursor: "pointer",
  background: bg,
  color,
  fontWeight: 700,
  fontSize: "0.95rem",
  transition: "opacity 0.2s",
});
