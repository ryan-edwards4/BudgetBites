// src/components/Toast.jsx
import React, { useEffect } from "react";
import { CheckCircle, AlertCircle, Info, X } from "react-feather";
import "../styles/toast.css";

/**
 * Toast displays a modern floating notification alert.
 * Props:
 *   - message: string to display
 *   - type?: "success" | "error" | "info"
 *   - onClose: callback after auto‑dismiss
 *   - duration?: milliseconds (default 3000)
 */
export default function Toast({ message, type = "success", onClose, duration = 3200 }) {
  useEffect(() => {
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [onClose, duration]);

  const getIcon = () => {
    switch (type) {
      case "error":
        return <AlertCircle size={18} color="#ef4444" />;
      case "info":
        return <Info size={18} color="#3b82f6" />;
      case "success":
      default:
        return <CheckCircle size={18} color="#10b981" />;
    }
  };

  return (
    <div className={`toast toast-${type}`} role="alert" aria-live="assertive">
      <div className="toast-icon">{getIcon()}</div>
      <span className="toast-message">{message}</span>
      <button className="toast-close" onClick={onClose} aria-label="Close notification">
        <X size={14} />
      </button>
    </div>
  );
}
