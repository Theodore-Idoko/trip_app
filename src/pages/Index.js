

import React, { useState, useEffect } from "react";
import {
  UsersRound,
  Upload,
  Building2,
  LogOut,
  Calculator,
  Camera,
} from "lucide-react";
import "./index.css";

// Components
import { API_BASE } from "../apiBase";
import DataExtraction from "../components/DataExtraction";
import ViewReceipt from "../components/ViewReceipt";
import EventUpload from "../components/EventUpload";
import UploadFileCache from "../components/UploadFileCache";
import CameraCapture from "../components/bildcapture/CameraCapture";
import PhotoConfirmation from "../components/bildcapture/PhotoConfirmation";

import { useNavigate } from "react-router-dom";
import { getToken, clearToken, authHeader } from "../auth";

const Index = () => {
  // Single receipt modal state
  const [extractedData, setExtractedData] = useState(null);
  const [belegfile, setBelegfile] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState("view"); // 'view' | 'edit' | 'batchResult'

  // Responsive state
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  // Sidebar (mobile)
  const [showSidebar, setShowSidebar] = useState(false);

  // Batch/Event submit state
  const [batchResult, setBatchResult] = useState(null); // { eventTotal, count, createdIds? } or { error }
  const [isSubmittingBatch, setIsSubmittingBatch] = useState(false);

  // ✅ JWT-aware login state (source of truth = sessionStorage token)
  const [isLoggedIn, setIsLoggedIn] = useState(!!getToken());

  // Online state
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Event receipts list
  const [eventReceipts, setEventReceipts] = useState([]);

  // Camera flow
  const [showCamera, setShowCamera] = useState(false);
  const [showPhotoConfirmation, setShowPhotoConfirmation] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [capturedPhotoFile, setCapturedPhotoFile] = useState(null);

  const navigate = useNavigate();

  const getTodayLocalISO = () => {
    const d = new Date(); // local time
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  // ✅ keep isLoggedIn in sync with sessionStorage token changes
  useEffect(() => {
    const sync = () => setIsLoggedIn(!!getToken());
    window.addEventListener("trip-token-changed", sync);
    return () => window.removeEventListener("trip-token-changed", sync);
  }, []);

  // Online/Offline listener
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Responsive listener
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Close sidebar on ESC
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setShowSidebar(false);
    if (showSidebar) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [showSidebar]);

  // ✅ Login/Logout button handler
  const handleLog = () => {
    if (getToken()) {
      clearToken();
      setIsLoggedIn(false);
      navigate("/login");
    } else {
      navigate("/login");
    }
  };

  // Camera capture
  const handleCameraCapture = (imageBlob) => {
    setCapturedPhoto(imageBlob);
    setShowCamera(false);
    setShowPhotoConfirmation(true);
  };

  // Confirm photo -> create File to pass into UploadFileCache
  const handleConfirmPhoto = () => {
    if (capturedPhoto) {
      const file = new File([capturedPhoto], `beleg-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      setCapturedPhoto(null);
      setShowPhotoConfirmation(false);
      setCapturedPhotoFile(file);
    }
  };

  // Single extracted data handler
  const handleExtractedData = ({ extractedData, file }) => {
    setExtractedData(extractedData);
    setBelegfile(file);
    setModalType("edit");
    setShowModal(true);
    setCapturedPhotoFile(null);
  };

  // Event extracted data handler (append)
  const handleEventExtractedData = ({ extractedData, file }) => {
    setEventReceipts((prev) => [...prev, { data: { ...extractedData }, file }]);
  };

  const handleCloseModal = () => {
    if (modalType === "edit") {
      setModalType("view");
      return;
    }
    setModalType("edit");
    setShowModal(false);
  };

  // Update a single event receipt by index
  const handleUpdateEventReceipt = (idx, patch) => {
    setEventReceipts((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, data: { ...r.data, ...patch } } : r))
    );
  };

  // Remove a single event receipt by index
  const handleRemoveEventReceipt = (idx) => {
    setEventReceipts((prev) => prev.filter((_, i) => i !== idx));
  };

  // Normalize any amount to dot-decimal string
  const normalizeAmount = (v) => {
    if (v === null || v === undefined) return "0";
    let s = String(v).trim();
    if (!s) return "0";
    s = s.replace(/[^\d,.\-]/g, ""); // keep digits, comma, dot, minus
    if (s.includes(",") && s.lastIndexOf(",") > s.lastIndexOf(".")) {
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      s = s.replace(/,/g, "");
    }
    return /^-?\d+(\.\d+)?$/.test(s) ? s : "0";
  };

  // Submit all event receipts
  const handleSubmitAllReceipts = async () => {
    try {
      if (!getToken()) {
        alert("Nicht eingeloggt: Bitte zuerst anmelden.");
        navigate("/login");
        return;
      }

      if (eventReceipts.length === 0) {
        alert("Keine Belege vorhanden.");
        return;
      }

      setModalType("batchResult");
      setIsSubmittingBatch(true);
      setBatchResult(null);

      const today = getTodayLocalISO();
      const items = eventReceipts.map((r) => ({
        supplier: r.data.supplier || "",
        supplierAddress: r.data.supplier_address || "",
        date: r.data.date || today,
        total: normalizeAmount(r.data.total),
        mwst: normalizeAmount(r.data.mwst),
        eventName: r.data.eventName || "",
      }));

      const fd = new FormData();
      fd.append(
        "payload",
        new Blob([JSON.stringify(items)], { type: "application/json" }),
        "payload.json"
      );
      eventReceipts.forEach((r, i) => {
        fd.append("files", r.file, r.file?.name || `beleg-${i + 1}.jpg`);
      });

      const resp = await fetch(`${API_BASE}/api/event-total`, {
        method: "POST",
        headers: authHeader(), // ✅ IMPORTANT: add Authorization
        body: fd, // don't set Content-Type manually
      });

      const parseSmart = async (res) => {
        const ct = res.headers.get("content-type") || "";
        if (ct.includes("application/json")) return await res.json();
        const t = await res.text();
        try {
          return JSON.parse(t);
        } catch {
          return { raw: t };
        }
      };

      const body = await parseSmart(resp);

      // ✅ handle auth failure clearly
      if (resp.status === 401 || resp.status === 403) {
        clearToken();
        setIsLoggedIn(false);
        navigate("/login", { replace: true });
        throw new Error(`Unauthorized (${resp.status}) – bitte neu einloggen.`);
      }

      if (!resp.ok) {
        throw new Error(
          `HTTP ${resp.status} ${resp.statusText} — ${
            typeof body === "string" ? body : JSON.stringify(body)
          }`
        );
      }

      const { eventTotal, count, createdIds } = body;
      setBatchResult({ eventTotal, count, createdIds });
    } catch (e) {
      console.error("Fehler beim Sammel-Submit:", e);
      setBatchResult({
        eventTotal: "—",
        count: 0,
        error: e?.message || "Fehler beim Einreichen. Bitte erneut versuchen.",
      });
    } finally {
      setIsSubmittingBatch(false);
    }
  };

  // -------------------- MOBILE VIEW --------------------
  if (isMobile) {
    return (
      <div className="mobile-container">
        {/* Header */}
        <header className="mobile-header">
          <div className="mobile-header-container">
            <div className="mobile-header-top">
              <div className="mobile-brand">
                <img
                  src="/brockhaus_ag_logo.ico"
                  alt="Logo"
                  className="icon-brand "
                />
                <div>
                  <h1 className="brand-title">BROCKHAUS AG</h1>
                  <p className="brand-subtitle">TRIP</p>
                </div>
              </div>
            </div>
          </div>

          <div>
            <button
              onClick={() => {
                navigate("/reimbursement");
                setShowSidebar(false);
              }}
              className="sidebar-item"
            >
              <Calculator className="icon-sm" />
              <span>Erstattungsrechner</span>
            </button>
          </div>

          <button
            onClick={() => {
              handleLog();
              setShowSidebar(false);
            }}
            className="mobileLog-button"
            style={{ backgroundColor: "white" }}
          >
            <LogOut className="icon-sm" />
            {isLoggedIn ? <span>Abmelden</span> : <span>Anmelden</span>}
          </button>
        </header>

        {/* Hero */}
        <section className="mobile-hero">
          <div className="hero-text">
            <h1 className="hero-title">TRIP</h1>
            <p className="hero-sub">Reisekosten & Rechnungsverarbeitung</p>
          </div>

          <div className="action-buttons">
            {/* Camera */}
            <button onClick={() => setShowCamera(true)} className="action-button red">
              <Camera className="icon-sm" /> <span>Beleg fotografieren</span>
            </button>

            {/* Single upload */}
            <div className="upload-wrapper">
              <UploadFileCache
                key={capturedPhoto ? capturedPhoto.name : "default"}
                onExtracted={handleExtractedData}
                externalFile={capturedPhotoFile}
              />
            </div>

            {/* Event upload */}
            <div className="upload-wrapper">
              <EventUpload onEventExtracted={handleEventExtractedData} />
            </div>
          </div>

          <div className="supported-formats">
            Unterstützte Formate: JPG, PNG, PDF • Max. Größe: 10MB
          </div>
        </section>

        {/* Camera view */}
        {showCamera && (
          <CameraCapture
            onCapture={handleCameraCapture}
            onClose={() => setShowCamera(false)}
          />
        )}

        {/* Photo confirmation */}
        {showPhotoConfirmation && capturedPhoto && (
          <PhotoConfirmation
            photoBlob={capturedPhoto}
            onConfirm={handleConfirmPhoto}
            onRetake={() => {
              setShowPhotoConfirmation(false);
              setShowCamera(true);
            }}
            onCancel={() => {
              setShowPhotoConfirmation(false);
              setCapturedPhoto(null);
            }}
          />
        )}

        {/* Single extraction modal */}
        {showModal && extractedData && modalType === "edit" && (
          <DataExtraction
            data={extractedData}
            onClose={handleCloseModal}
            file={belegfile}
            onSubmit={() => {
              console.log("Daten eingereicht:", extractedData);
              handleCloseModal();
            }}
          />
        )}

        {/* Event receipts list */}
        {eventReceipts.length > 0 && modalType === "view" && (
          <section className="receipt-section">
            <div className="receipt-container">
              <h3 className="receipt-title">Event-Belege</h3>
              <div className="receipt-grid">
                {eventReceipts.map((receipt, index) => (
                  <ViewReceipt
                    key={index}
                    idx={index}
                    file={receipt.file}
                    data={receipt.data}
                    isLast={index === eventReceipts.length - 1}
                    onUpdate={handleUpdateEventReceipt}
                    onRemove={handleRemoveEventReceipt}
                    onSubmitAll={handleSubmitAllReceipts}
                  />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Batch result modal */}
        {modalType === "batchResult" && (
          <div className="modal-overlay">
            <div className="modal-content results">
              <h3 className="results-title">Event-Übermittlung</h3>

              {isSubmittingBatch ? (
                <div className="summary">
                  <p>Wird gesendet…</p>
                </div>
              ) : (
                <div className="summary">
                  {batchResult?.error ? (
                    <p>
                      <strong>{batchResult.error}</strong>
                    </p>
                  ) : (
                    <>
                      <p>Alle {batchResult?.count ?? 0} Belege eingereicht.</p>
                      <p>
                        Gesamtsumme:{" "}
                        <strong>€ {batchResult?.eventTotal ?? "0"}</strong>
                      </p>
                    </>
                  )}
                </div>
              )}

              <div className="modal-footer">
                <button
                  className="btn submit"
                  onClick={() => {
                    setBatchResult(null);
                    setEventReceipts([]);
                    setModalType("view");
                  }}
                  disabled={isSubmittingBatch}
                >
                  Schließen
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className="mobile-footer">
          <div className="footer-content">
            <div className="footer-brand">
              <Building2 className="icon-sm" /> <span>BROCKHAUS AG</span>
            </div>
            <p className="footer-sub">TRIP - Reisekostenverarbeitung</p>
          </div>
        </footer>
      </div>
    );
  }

  // -------------------- DESKTOP VIEW --------------------
  return (
    <div className="upload-page">
      {/* Header */}
      <header className="custom-header">
        <div className="header-container">
          <div className="header-content">
            <div className="header-brand">
              <div className="mobile-brand">
                <img
                  src="/brockhaus_ag_logo.ico"
                  alt="Logo"
                  className="icon-brand "
                />
                <div>
                  <h1 className="brand-title ">BROCKHAUS AG</h1>
                  <p className="brand-subtitle ">
                    TRIP - Rechnungsverarbeitung
                  </p>
                </div>
              </div>
            </div>

            <div className="header-actions">
              <button
                onClick={() => navigate("/reimbursement")}
                className="action-button reimbursement"
              >
                <Calculator className="action-icon" />
                <span>Erstattungsrechner</span>
              </button>

              <button onClick={handleLog} className="action-button logout">
                <LogOut className="action-icon" />
                {isLoggedIn ? <span>Abmelden</span> : <span>Anmelden</span>}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Intro */}
      <section className="hero-section">
        <div className="hero-container">
          <div className="hero-intro">
            <h1 className="hero-title reveal-up" data-stagger="1">
              TRIP
              <span className="hero-subtitle">
                Reisekosten & Rechnungsverarbeitung
              </span>
            </h1>
            <p className="hero-text reveal" data-stagger="2">
              Optimieren Sie Ihre Spesenabrechnung mit KI-gestützter
              Belegverarbeitung. Laden Sie Fotos oder PDFs hoch und lassen Sie
              unser System alle Details automatisch extrahieren.
            </p>
          </div>

          {/* Feature cards */}
          <div className="features-grid">
            <div className="feature-card reveal-up" data-stagger="1">
              <Camera className="feature-icon " />
              <h3 className="feature-title ">Fotografieren & Verarbeiten</h3>
              <p className="feature-text ">
                Machen Sie Fotos von Belegen direkt mit Ihrem Mobilgerät
              </p>
            </div>
            <div className="feature-card reveal-up" data-stagger="2">
              <Upload className="feature-icon  " />
              <h3 className="feature-title ">Dateien Hochladen</h3>
              <p className="feature-text ">
                Laden Sie Belegbilder oder PDF-Rechnungen von jedem Gerät hoch
              </p>
            </div>
            <div className="feature-card reveal-up" data-stagger="3">
              <UsersRound className="feature-icon " />
              <h3 className="feature-title ">Event-Verarbeitung</h3>
              <p className="feature-text ">
                Laden Sie mehrere Belege für ein Event hoch und erhalten Sie eine
                Gesamtbilanz
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Upload area */}
      <section className="upload-section">
        <div className="container ">
          <div className="upload-box ">
            <h2 className="upload-title ">Laden Sie Ihre Belege & Rechnungen hoch</h2>

            {!isOnline && (
              <p style={{ color: "red", textAlign: "center" }}>
                Offline - Hochgeladene Belege werden zwischengespeichert
              </p>
            )}

            <div className="upload-grid">
              <UploadFileCache onExtracted={handleExtractedData} />
              <EventUpload onEventExtracted={handleEventExtractedData} />
            </div>

            <div className="upload-hint">
              Unterstützte Formate: JPG, PNG, PDF • Max. Größe: 10MB
            </div>
          </div>
        </div>
      </section>

      {/* Single edit modal */}
      {showModal && extractedData && modalType === "edit" && (
        <DataExtraction data={extractedData} onClose={handleCloseModal} file={belegfile} />
      )}

      {/* Event receipts list */}
      {eventReceipts.length > 0 && modalType === "view" && (
        <section className="receipt-section">
          <div className="receipt-container">
            <h3 className="receipt-title">Event-Belege</h3>
            <div className="receipt-grid">
              {eventReceipts.map((receipt, index) => (
                <ViewReceipt
                  key={index}
                  idx={index}
                  file={receipt.file}
                  data={receipt.data}
                  isLast={index === eventReceipts.length - 1}
                  onUpdate={handleUpdateEventReceipt}
                  onRemove={handleRemoveEventReceipt}
                  onSubmitAll={handleSubmitAllReceipts}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Batch result modal */}
      {modalType === "batchResult" && (
        <div className="modal-overlay">
          <div className="modal-content results">
            <h3 className="results-title">Event-Übermittlung</h3>

            {isSubmittingBatch ? (
              <div className="summary">
                <p>Wird gesendet…</p>
              </div>
            ) : (
              <div className="summary">
                {batchResult?.error ? (
                  <p>
                    <strong>{batchResult.error}</strong>
                  </p>
                ) : (
                  <>
                    <p>Alle {batchResult?.count ?? 0} Belege eingereicht.</p>
                    <p>
                      Gesamtsumme:{" "}
                      <strong>€ {batchResult?.eventTotal ?? "0"}</strong>
                    </p>
                  </>
                )}
              </div>
            )}

            <div className="modal-footer">
              <button
                className="btn submit"
                onClick={() => {
                  setBatchResult(null);
                  setEventReceipts([]);
                  setModalType("view");
                }}
                disabled={isSubmittingBatch}
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="footer">
        <div className="footer-container">
          <div className="footer-logo">
            <Building2 className="footer-icon" />
            <span className="footer-brand">BROCKHAUS AG</span>
          </div>
          <p className="footer-description">
            TRIP - Reisekosten & Rechnungsverarbeitungssystem
          </p>
          <p className="footer-note">
            Angetrieben von intelligenter Dokumentenverarbeitungstechnologie
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
