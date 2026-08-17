// src/components/ProtectedRoute.jsx
import React, { useContext } from "react";
import { Navigate, useLocation } from "react-router";
import { AuthContext } from "../context/AuthContext";

/**
 * Simple route guard – redirects to /login if the user is not authenticated.
 */
export default function ProtectedRoute({ children }) {
  const { user } = useContext(AuthContext) || {};
  const location = useLocation();

  if (!user) {
    // Preserve original location for future redirect after login
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return children;
}
