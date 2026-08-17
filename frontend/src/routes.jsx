// src/routes.jsx
import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Recipes from "./pages/Recipes";
import SavedRecipes from "./pages/SavedRecipes";
import MealPlan from "./pages/MealPlan";
import GroceryList from "./pages/GroceryList";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import ProtectedRoute from "./components/ProtectedRoute";

export default function AppRoutes() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="recipes" element={<ProtectedRoute><Recipes /></ProtectedRoute>} />
          <Route path="meal-plans" element={<ProtectedRoute><MealPlan /></ProtectedRoute>} />
          <Route path="grocery-lists" element={<ProtectedRoute><GroceryList /></ProtectedRoute>} />
          <Route path="saved-recipes" element={<ProtectedRoute><SavedRecipes /></ProtectedRoute>} />
          <Route path="settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        </Route>
      </Routes>
    </Router>
  );
}
