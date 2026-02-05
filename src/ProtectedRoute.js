// src/ProtectedRoute.js
import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { isLoggedIn } from "./auth";

export default function ProtectedRoute({ children }) {
  const location = useLocation();

  if (!isLoggedIn()) {
    // keep where they were going, so you can redirect back after login if you want
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}
