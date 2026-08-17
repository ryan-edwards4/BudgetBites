/* src/components/DarkModeToggle.jsx */
import React, { useEffect, useState } from "react";
import { Moon, Sun } from "react-feather";

/**
 * Toggle component for Light / Dark theme switching.
 */
export default function DarkModeToggle() {
  const [dark, setDark] = useState(() => {
    return localStorage.getItem("theme") === "dark";
  });

  useEffect(() => {
    if (dark) {
      document.documentElement.dataset.theme = "dark";
      localStorage.setItem("theme", "dark");
    } else {
      delete document.documentElement.dataset.theme;
      localStorage.setItem("theme", "light");
    }
  }, [dark]);

  return (
    <button
      className="theme-toggle-btn"
      onClick={() => setDark((d) => !d)}
      aria-label="Toggle dark mode"
      title={dark ? "Switch to Light Mode" : "Switch to Dark Mode"}
    >
      {dark ? (
        <Sun size={20} color="#2EDC96" strokeWidth={2.5} />
      ) : (
        <Moon size={20} color="#2EDC96" strokeWidth={2.5} />
      )}
    </button>
  );
}
