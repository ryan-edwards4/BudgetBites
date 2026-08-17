import React, { useState, useEffect, useContext } from "react";
import { updateProfile } from "../api";
import { ToastContext } from "../context/ToastContext";
import Button from "./Button";
import { ArrowRight, Check } from "react-feather";
import { ALLERGEN_OPTIONS } from "../constants/allergens";

export default function OnboardingModal({ profile, onComplete }) {
  const { showToast } = useContext(ToastContext) || {};
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Step 1: Budget
  const [budget, setBudget] = useState(profile?.weekly_budget || "150.00");

  // Step 2: Health Goals
  const [healthGoal, setHealthGoal] = useState("Decently Healthy");
  const [customGoalText, setCustomGoalText] = useState("");
  const [customCalories, setCustomCalories] = useState("2000");
  const [customProtein, setCustomProtein] = useState("120");
  const [customCarbs, setCustomCarbs] = useState("200");
  const [customFat, setCustomFat] = useState("70");

  // Step 2: Allergies
  const [allergies, setAllergies] = useState(profile?.dietary_restrictions?.allergies || []);

  const toggleAllergy = (id) => {
    setAllergies((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  };

  const GOALS = [
    {
      id: "no_preference",
      label: "I do not have a preference",
      desc: "No calorie limit or macro quota.",
    },
    {
      id: "Decently Healthy",
      label: "Decently Healthy",
      desc: "Average calorie limit and macro quota (e.g., 2000 cal, 100g protein).",
    },
    {
      id: "Super Healthy",
      label: "Super Healthy",
      desc: "Strict calorie and macro counting (e.g., 1800 cal, 150g protein).",
    },
    {
      id: "Other",
      label: "Other",
      desc: "Type your own goal and set custom macro limits.",
    },
  ];

  const handleNext = () => {
    if (step === 1) {
      if (!budget || isNaN(Number(budget)) || Number(budget) <= 0) {
        if (showToast) showToast("Please enter a valid weekly budget.", "error");
        return;
      }
      setStep(2);
    }
  };

  const handleFinish = async () => {
    let finalGoalStr = healthGoal;
    let payload = {
      weekly_budget: Number(budget),
      dietary_restrictions: {
        ...(profile?.dietary_restrictions || {}),
        allergies,
      },
    };

    if (healthGoal === "no_preference") {
      finalGoalStr = "No preference";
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

    setLoading(true);
    try {
      await updateProfile(payload);
      if (showToast) showToast("Profile setup complete!", "success");
      onComplete(payload);
    } catch (err) {
      if (showToast) showToast(err.message || "Failed to update profile", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2000,
        background: "rgba(0,0,0,0.8)",
        backdropFilter: "blur(5px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        animation: "fadeIn 0.3s ease",
      }}
    >
      <div
        style={{
          background: "var(--surface)",
          borderRadius: "20px",
          width: "100%",
          maxWidth: "500px",
          padding: "2rem",
          boxShadow: "0 24px 64px rgba(0,0,0,0.5)",
          animation: "slideUp 0.3s ease",
          border: "1px solid var(--border)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <h2 style={{ margin: "0 0 0.5rem" }}>
            {step === 1 ? "Set Your Budget" : "Health Goals"}
          </h2>
          <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.95rem" }}>
            {step === 1
              ? "How much do you want to spend on food each week?"
              : "What are your nutritional preferences?"}
          </p>
        </div>

        {step === 1 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", position: "relative" }}>
              <span
                style={{
                  position: "absolute",
                  left: "1rem",
                  fontSize: "1.5rem",
                  color: "var(--text-secondary)",
                  fontWeight: 600,
                }}
              >
                $
              </span>
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                style={{
                  width: "100%",
                  padding: "1rem 1rem 1rem 2.5rem",
                  fontSize: "1.5rem",
                  fontWeight: 700,
                  borderRadius: "12px",
                  border: "2px solid var(--border)",
                  background: "var(--background)",
                  color: "var(--text-primary)",
                  outline: "none",
                  transition: "border-color 0.2s",
                }}
                onFocus={(e) => (e.target.style.borderColor = "var(--primary)")}
                onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
                min="0"
                step="5"
              />
            </div>
            <Button
              onClick={handleNext}
              style={{ padding: "1rem", fontSize: "1.1rem", display: "flex", justifyContent: "center", gap: "8px" }}
            >
              Continue <ArrowRight size={20} />
            </Button>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {GOALS.map((g) => (
              <label
                key={g.id}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "12px",
                  padding: "1rem",
                  borderRadius: "12px",
                  border: `2px solid ${healthGoal === g.id ? "var(--primary)" : "var(--border)"}`,
                  background: healthGoal === g.id ? "rgba(16, 185, 129, 0.05)" : "var(--surface-elevated)",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                }}
              >
                <input
                  type="radio"
                  name="healthGoal"
                  value={g.id}
                  checked={healthGoal === g.id}
                  onChange={(e) => setHealthGoal(e.target.value)}
                  style={{ marginTop: "4px", accentColor: "var(--primary)", transform: "scale(1.2)" }}
                />
                <div>
                  <div style={{ fontWeight: 600, fontSize: "1.05rem", color: "var(--text-primary)" }}>
                    {g.label}
                  </div>
                  <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginTop: "2px", lineHeight: 1.4 }}>
                    {g.desc}
                  </div>
                </div>
              </label>
            ))}

            <div style={{ marginTop: "0.5rem" }}>
              <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600, fontSize: "0.9rem" }}>
                Allergies (optional)
              </label>
              <p style={{ margin: "0 0 0.75rem", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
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
                marginTop: "0.5rem", padding: "1rem", borderRadius: "12px",
                background: "var(--surface-elevated)", border: "1px solid var(--border)",
                animation: "fadeIn 0.2s ease"
              }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600, fontSize: "0.9rem" }}>
                  Describe your goal:
                </label>
                <input
                  type="text"
                  placeholder="e.g., I want to bulk up"
                  value={customGoalText}
                  onChange={(e) => setCustomGoalText(e.target.value)}
                  style={{
                    width: "100%", padding: "0.75rem", borderRadius: "8px",
                    border: "1px solid var(--border)", background: "var(--background)",
                    color: "var(--text-primary)", marginBottom: "1rem"
                  }}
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

            <Button
              onClick={handleFinish}
              disabled={loading}
              style={{ marginTop: "1rem", padding: "1rem", fontSize: "1.1rem", display: "flex", justifyContent: "center", gap: "8px" }}
            >
              {loading ? "Saving..." : "Finish Setup"} {!loading && <Check size={20} />}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

const inputStyle = {
  width: "100%",
  padding: "0.5rem",
  borderRadius: "6px",
  border: "1px solid var(--border)",
  background: "var(--background)",
  color: "var(--text-primary)",
  marginTop: "2px"
};
