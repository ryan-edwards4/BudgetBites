// src/components/Card.jsx
import React from "react";
import "../styles/card.css";

/**
 * Simple reusable card.
 * Props:
 *   - title: string
 *   - children: any ReactNode (content of the card)
 */
export default function Card({ title, children }) {
  return (
    <div className="card">
      {title && <h3>{title}</h3>}
      {children}
    </div>
  );
}
