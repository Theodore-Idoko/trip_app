// src/pages/Reimbursement.js
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./Reimbursement.css";
import { apiFetch } from "../api";
import { clearToken } from "../auth";
import { API_BASE } from "../apiBase";

const Reimbursement = () => {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reimbursementData, setReimbursementData] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const navigate = useNavigate();

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const calculateReimbursement = async () => {
    if (!startDate || !endDate) return;
    setIsCalculating(true);

    try {
      const resp = await apiFetch(`${API_BASE}/api/calculate-reimbursement`, {
        method: "POST",
        headers: { "Content-Type": "application/json" }, // apiFetch should merge Authorization
        body: JSON.stringify({ startDate, endDate }),
      });

      const ct = resp.headers.get("content-type") || "";
      const body = ct.includes("application/json")
        ? await resp.json()
        : await resp.text();

      if (!resp.ok) {
        const msg =
          (typeof body === "object" && (body.details || body.error)) ||
          (typeof body === "string" ? body : null) ||
          `HTTP ${resp.status}`;
        throw new Error(msg);
      }

      setReimbursementData(body);
    } catch (error) {
      console.error("Fehler bei der Anfrage:", error);
      alert(`Fehler: ${error.message}`);
    } finally {
      setIsCalculating(false);
    }
  };

  const logout = async () => {
    try {
      // optional: backend logout (also should include Authorization via apiFetch)
      await apiFetch(`${API_BASE}/api/auth/logout`, { method: "POST" });
    } catch {
      // ignore
    } finally {
      clearToken();
      navigate("/login");
    }
  };

  const formatDate = (dateString) =>
    new Date(dateString).toLocaleDateString("de-DE", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

  return (
    <div className="reimbursement-wrapper">
      <header className="header">
        <div className="header-content">
          <button className="back-button" onClick={() => navigate("/")}>
            ⬅
          </button>
          <h1 className="header-title">BROCKHAUS AG - TRIP</h1>
          <button className="logout-button" onClick={logout}>
            🚪 Abmelden
          </button>
        </div>
      </header>

      <div className="container">
        <h2 className="title">Erstattungsrechner</h2>
        <p className="subtitle">Berechnen Sie Ihre Erstattungsansprüche zwischen zwei Daten</p>

        <div className="form-section">
          <label htmlFor="start-date">Startdatum</label>
          <input
            id="start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />

          <label htmlFor="end-date">Enddatum</label>
          <input
            id="end-date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />

          <button
            onClick={calculateReimbursement}
            disabled={!startDate || !endDate || isCalculating}
            className="calculate-button"
          >
            {isCalculating ? "Berechnung läuft..." : "Erstattung berechnen"}
          </button>
        </div>

        {reimbursementData && (
          <div className="results">
            <h3 className="results-title">
              Erstattungsübersicht von {formatDate(startDate)} bis {formatDate(endDate)}
            </h3>

            <div className="stats">
              <div className="stat-card blue">
                <span>Gesamtbetrag</span>
                <p>€ {reimbursementData.totalAmount}</p>
              </div>
            </div>

            <div className="summary">
              <p>
                Zwischen dem {formatDate(startDate)} und {formatDate(endDate)} wurden{" "}
                {reimbursementData.count ?? "?"} Belege gefunden. Summe:
                <strong> € {reimbursementData.totalAmount}</strong>.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reimbursement;

