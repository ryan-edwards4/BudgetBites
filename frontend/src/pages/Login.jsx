// src/pages/Login.jsx
import React, { useState, useContext, useEffect } from "react";
import { useNavigate } from "react-router";
import { AuthContext } from "../context/AuthContext";
import Button from "../components/Button";

/**
 * Login and Signup form – supports switching between login and registration.
 */
export default function Login() {
  const { login, signup, user } = useContext(AuthContext) || {};
  const navigate = useNavigate();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Redirect to dashboard if already logged in
  useEffect(() => {
    if (user) navigate("/", { replace: true });
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    try {
      if (isSignUp) {
        await signup(email, password);
      } else {
        await login(email, password);
      }
      navigate("/", { replace: true });
    } catch (err) {
      setErrorMsg(err.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bento" style={{ maxWidth: "420px", margin: "var(--spacing-5) auto" }}>
      <div style={{ display: "flex", gap: "1rem", marginBottom: "1rem" }}>
        <button
          type="button"
          onClick={() => {
            setIsSignUp(false);
            setErrorMsg("");
          }}
          style={{
            flex: 1,
            padding: "0.5rem",
            background: !isSignUp ? "var(--color-accent-mint)" : "transparent",
            color: !isSignUp ? "#111" : "inherit",
            border: "1px solid var(--color-border)",
            borderRadius: "6px",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          Log In
        </button>
        <button
          type="button"
          onClick={() => {
            setIsSignUp(true);
            setErrorMsg("");
          }}
          style={{
            flex: 1,
            padding: "0.5rem",
            background: isSignUp ? "var(--color-accent-mint)" : "transparent",
            color: isSignUp ? "#111" : "inherit",
            border: "1px solid var(--color-border)",
            borderRadius: "6px",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          Sign Up
        </button>
      </div>

      <h2>{isSignUp ? "Create Account" : "Welcome Back"}</h2>

      {errorMsg && (
        <div style={{ color: "#ff6b6b", marginBottom: "1rem", fontSize: "0.9rem" }}>
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-2)" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: "100%", padding: "0.5rem", borderRadius: "4px", border: "1px solid var(--color-border)" }}
          />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ width: "100%", padding: "0.5rem", borderRadius: "4px", border: "1px solid var(--color-border)" }}
          />
        </label>
        <Button type="submit" disabled={loading} style={{ marginTop: "0.5rem" }}>
          {loading ? (isSignUp ? "Signing up…" : "Logging in…") : (isSignUp ? "Sign Up" : "Log In")}
        </Button>
      </form>
    </section>
  );
}
