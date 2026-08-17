// src/context/AuthContext.jsx
import React, { createContext, useState, useEffect } from "react";
import { ToastContext } from "../context/ToastContext";
import { api, isNetworkError } from "../api";

export const AuthContext = createContext({
  user: null,
  login: async () => {},
  signup: async () => {},
  logout: () => {},
});

// The JWT's "sub" claim is the numeric user id (see backend create_access_token),
// never the email — decode it for `user.id` only, never as a display email.
function decodeUserId(token) {
  try {
    if (!token || typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length < 2) return null;

    let base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (base64.length % 4 !== 0) {
      base64 += "=";
    }

    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    const payload = JSON.parse(jsonPayload);
    const id = Number(payload.sub);
    return Number.isFinite(id) ? id : null;
  } catch (_) {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const { showToast } = React.useContext(ToastContext) || {};

  // Load token from storage on mount.
  // NOTE: localStorage is accessible to JavaScript and therefore vulnerable to XSS.
  // For this app the risk is mitigated by:
  //   (a) server-side token revocation via token_version on logout, and
  //   (b) React's built-in XSS escaping.
  // If higher security is required, migrate to httpOnly cookies.
  useEffect(() => {
    const token = localStorage.getItem("jwt");
    if (token) {
      setUser({
        id: decodeUserId(token),
        email: localStorage.getItem("email") || null,
      });
    }
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      if (showToast) showToast("Session expired or unauthorized. Please log in.", "error");
    };
    window.addEventListener("auth-unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth-unauthorized", handleUnauthorized);
  }, [showToast]);

  const login = async (email, password) => {
    const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";
    const formData = new URLSearchParams();
    formData.append("username", email);
    formData.append("password", password);

    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
      });

      if (response.ok) {
        const data = await response.json();
        const token = data.access_token;
        localStorage.setItem("jwt", token);
        localStorage.setItem("email", email);
        setUser({ id: decodeUserId(token), email });
        if (showToast) showToast("Logged in successfully!");
        return;
      } else {
        const errData = await response.json().catch(() => ({ detail: "Login failed" }));
        throw new Error(errData.detail || "Incorrect email or password");
      }
    } catch (err) {
      const message = isNetworkError(err)
        ? "Could not reach the server. Please check your connection and try again."
        : err.message;
      if (showToast) showToast(message, "error");
      throw new Error(message);
    }
  };

  const signup = async (email, password) => {
    const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";
    try {
      const response = await fetch(`${API_BASE}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (response.ok) {
        const data = await response.json();
        const token = data.access_token;
        localStorage.setItem("jwt", token);
        localStorage.setItem("email", email);
        setUser({ id: decodeUserId(token), email });
        if (showToast) showToast("Account created successfully!", "success");
        return;
      } else {
        const errData = await response.json().catch(() => ({ detail: "Signup failed" }));
        let msg = "Failed to create account";
        if (typeof errData.detail === "string") {
          msg = errData.detail;
        } else if (Array.isArray(errData.detail) && errData.detail[0]?.msg) {
          msg = errData.detail[0].msg;
        }
        if (showToast) showToast(msg, "error");
        throw new Error(msg);
      }
    } catch (err) {
      const message = isNetworkError(err)
        ? "Could not reach the server. Please check your connection and try again."
        : err.message;
      if (showToast) showToast(message, "error");
      throw new Error(message);
    }
  };

  const logout = async () => {
    try {
      // Revokes the token server-side (bumps token_version) so it can't be
      // replayed even if it leaked. Best-effort — always clear local state
      // below regardless of whether this succeeds.
      await api("/auth/logout", { method: "POST" });
    } catch (_) {
      // ignore — network failure shouldn't block a client-side logout
    }
    localStorage.removeItem("jwt");
    localStorage.removeItem("email");
    setUser(null);
    if (showToast) showToast("Logged out.");
  };

  return (
    <AuthContext.Provider value={{ user, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
