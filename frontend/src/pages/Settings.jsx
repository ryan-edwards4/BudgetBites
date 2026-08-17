// src/pages/Settings.jsx
import React, { useContext, useEffect, useState } from "react";
import Card from "../components/Card";
import Button from "../components/Button";
import { AuthContext } from "../context/AuthContext";
import { ToastContext } from "../context/ToastContext";
import { getProfile, updateProfile } from "../api";
import { ALLERGEN_OPTIONS } from "../constants/allergens";
import "../styles/spinner.css";

const GOALS = [
  { id: "No preference", label: "I do not have a preference (no calorie limit + no macro quota)" },
  { id: "Decently Healthy", label: "Decently Healthy (average calorie limit and macro quota)" },
  { id: "Super Healthy", label: "Super Healthy (strict calorie and macro counting)" },
  { id: "Other", label: "Other (custom goals)" }
];

export default function Settings() {
  const { user } = useContext(AuthContext) || {};
  const { showToast } = useContext(ToastContext) || {};
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [budget, setBudget] = useState("");
  
  const [healthGoal, setHealthGoal] = useState("Decently Healthy");
  const [customGoalText, setCustomGoalText] = useState("");
  const [customCalories, setCustomCalories] = useState("");
  const [customProtein, setCustomProtein] = useState("");
  const [customCarbs, setCustomCarbs] = useState("");
  const [customFat, setCustomFat] = useState("");

  const [allergies, setAllergies] = useState([]);
  const [dietaryRestrictions, setDietaryRestrictions] = useState({});

  const toggleAllergy = (id) => {
    setAllergies((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  };

  useEffect(() => {
    getProfile().then(data => {
      setBudget(data.weekly_budget || "");
      setDietaryRestrictions(data.dietary_restrictions || {});
      setAllergies(data.dietary_restrictions?.allergies || []);
      if (data.health_goal) {
        if (data.health_goal.startsWith("Other:")) {
          setHealthGoal("Other");
          setCustomGoalText(data.health_goal.replace("Other:", "").trim());
          setCustomCalories(data.calorie_target || "");
          setCustomProtein(data.protein_target || "");
          setCustomCarbs(data.carb_target || "");
          setCustomFat(data.fat_target || "");
        } else {
          setHealthGoal(data.health_goal);
        }
      }
    }).catch(err => {
      if (showToast) showToast("Failed to load profile", "error");
    }).finally(() => setLoading(false));
  }, [showToast]);

  const handleSave = async () => {
    let finalGoalStr = healthGoal;
    let payload = {
      weekly_budget: Number(budget),
      dietary_restrictions: {
        ...dietaryRestrictions,
        allergies,
      },
    };

    if (healthGoal === "No preference") {
      payload = {
        ...payload,
        health_goal: finalGoalStr,
        calorie_target: null,
        protein_target: null,
        carb_target: null,
        fat_target: null,
      };
    } else if (healthGoal === "Decently Healthy") {
      payload = {
        ...payload,
        health_goal: finalGoalStr,
        calorie_target: 2000,
        protein_target: 100,
        carb_target: 250,
        fat_target: 65,
      };
    } else if (healthGoal === "Super Healthy") {
      payload = {
        ...payload,
        health_goal: finalGoalStr,
        calorie_target: 1800,
        protein_target: 150,
        carb_target: 150,
        fat_target: 60,
      };
    } else if (healthGoal === "Other") {
      if (!customGoalText.trim()) {
        if (showToast) showToast("Please describe your custom goal.", "error");
        return;
      }
      finalGoalStr = `Other: ${customGoalText.trim()}`;
      payload = {
        ...payload,
        health_goal: finalGoalStr,
        calorie_target: customCalories ? Number(customCalories) : null,
        protein_target: customProtein ? Number(customProtein) : null,
        carb_target: customCarbs ? Number(customCarbs) : null,
        fat_target: customFat ? Number(customFat) : null,
      };
    }

    setSaving(true);
    try {
      await updateProfile(payload);
      if (showToast) showToast("Preferences saved successfully!", "success");
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to save profile", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="spinner" />;

  return (
    <section className="bento">
      <Card title="User Profile">
        <p>Logged in as: <strong>{user?.email || "demo_user@budgetbites.com"}</strong></p>
        <p style={{ marginTop: "8px", fontSize: "0.875rem", color: "var(--neutral-mid)" }}>
          Status: Authenticated (Active Session)
        </p>
      </Card>

      <Card title="Nutritional Preferences">
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div>
            <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>Weekly Budget ($)</label>
            <input 
              type="number" 
              value={budget} 
              onChange={e => setBudget(e.target.value)} 
              style={inputStyle} 
              min="0" step="5"
            />
          </div>

          <div>
            <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>Health Goal</label>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {GOALS.map(g => (
                <label key={g.id} style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                  <input 
                    type="radio" 
                    name="settingsHealthGoal" 
                    value={g.id} 
                    checked={healthGoal === g.id} 
                    onChange={e => setHealthGoal(e.target.value)}
                    style={{ accentColor: "var(--primary)", transform: "scale(1.1)" }}
                  />
                  <span>{g.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>Allergies</label>
            <p style={{ margin: "0 0 0.75rem", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
              We'll exclude recipes containing these from your meal plans.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              {ALLERGEN_OPTIONS.map((a) => {
                const active = allergies.includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleAllergy(a.id)}
                    style={{
                      padding: "0.5rem 0.9rem",
                      borderRadius: "999px",
                      border: `2px solid ${active ? "var(--primary)" : "var(--border)"}`,
                      background: active ? "rgba(16, 185, 129, 0.12)" : "var(--surface-elevated)",
                      color: active ? "var(--primary)" : "var(--text-primary)",
                      fontWeight: 600,
                      fontSize: "0.85rem",
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    {a.label}
                  </button>
                );
              })}
            </div>
          </div>

          {healthGoal === "Other" && (
            <div style={{
              padding: "1rem", borderRadius: "12px",
              background: "var(--surface-elevated)", border: "1px solid var(--border)"
            }}>
              <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600, fontSize: "0.9rem" }}>
                Describe your goal:
              </label>
              <input
                type="text"
                placeholder="e.g., I want to bulk up"
                value={customGoalText}
                onChange={(e) => setCustomGoalText(e.target.value)}
                style={{ ...inputStyle, marginBottom: "1rem" }}
              />
              
              <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600, fontSize: "0.9rem" }}>
                Daily Macro Limits (Optional):
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <div>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Calories (kcal)</span>
                  <input type="number" value={customCalories} onChange={e=>setCustomCalories(e.target.value)} style={inputStyle} />
                </div>
                <div>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Protein (g)</span>
                  <input type="number" value={customProtein} onChange={e=>setCustomProtein(e.target.value)} style={inputStyle} />
                </div>
                <div>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Carbs (g)</span>
                  <input type="number" value={customCarbs} onChange={e=>setCustomCarbs(e.target.value)} style={inputStyle} />
                </div>
                <div>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Fat (g)</span>
                  <input type="number" value={customFat} onChange={e=>setCustomFat(e.target.value)} style={inputStyle} />
                </div>
              </div>
            </div>
          )}

          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save Preferences"}
          </Button>
        </div>
      </Card>
    </section>
  );
}

const inputStyle = {
  width: "100%",
  padding: "0.75rem",
  borderRadius: "8px",
  border: "1px solid var(--border)",
  background: "var(--background)",
  color: "var(--text-primary)",
};
