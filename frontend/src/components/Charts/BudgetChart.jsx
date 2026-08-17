// src/components/Charts/BudgetChart.jsx
import React from "react";

export default function BudgetChart({ data = [] }) {
  if (!data || data.length === 0) {
    return (
      <div className="chart-card" style={{ padding: "1.5rem", borderRadius: "12px", background: "var(--card-bg)", border: "1px solid var(--border)", flex: 1, minWidth: "300px" }}>
        <h3 style={{ margin: "0 0 1rem 0", fontSize: "1.1rem" }}>Budget History</h3>
        <p style={{ opacity: 0.7, fontSize: "0.9rem" }}>No budget data available yet.</p>
      </div>
    );
  }

  const padding = 40;
  const width = 450;
  const height = 220;

  const maxVal = Math.max(...data.map((d) => d.total_spent), 10);
  const points = data.map((d, idx) => {
    const x = padding + (idx / Math.max(data.length - 1, 1)) * (width - 2 * padding);
    const y = height - padding - (d.total_spent / maxVal) * (height - 2 * padding);
    return { x, y, val: d.total_spent, month: d.month };
  });

  const pathD = points.reduce(
    (acc, pt, i) => (i === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`),
    ""
  );

  const areaD = points.length > 0
    ? `${pathD} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`
    : "";

  return (
    <div className="chart-card" style={{ padding: "1.5rem", borderRadius: "12px", background: "var(--card-bg)", border: "1px solid var(--border)", flex: 1, minWidth: "300px" }}>
      <h3 style={{ margin: "0 0 1rem 0", fontSize: "1.1rem", color: "var(--text-primary)" }}>Budget History</h3>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height: "auto", overflow: "visible" }}>
        <defs>
          <linearGradient id="budgetGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        <line x1={padding} y1={padding} x2={width - padding} y2={padding} stroke="var(--border)" strokeDasharray="3 3" opacity="0.6" />
        <line x1={padding} y1={height / 2} x2={width - padding} y2={height / 2} stroke="var(--border)" strokeDasharray="3 3" opacity="0.6" />
        <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="var(--border)" />

        {/* Area & Line */}
        {areaD && <path d={areaD} fill="url(#budgetGrad)" />}
        {pathD && <path d={pathD} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}

        {/* Data points */}
        {points.map((pt, i) => (
          <g key={i}>
            <circle cx={pt.x} cy={pt.y} r="5" fill="var(--card-bg)" stroke="var(--accent)" strokeWidth="3" />
            <text x={pt.x} y={height - padding + 18} fontSize="11" fill="var(--text-secondary)" textAnchor="middle">
              {pt.month}
            </text>
            <text x={pt.x} y={pt.y - 10} fontSize="11" fontWeight="600" fill="var(--text-primary)" textAnchor="middle">
              ${pt.val}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
