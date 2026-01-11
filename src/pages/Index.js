import React, { useState, useEffect } from 'react';
import { UsersRound, Upload, Euro, Building2, LogOut, Calculator,Camera } from 'lucide-react';
import './index.css';

// Komponenten-Importe
import DataExtraction from '../components/DataExtraction';
import ViewReceipt from '../components/ViewReceipt';
import EventUpload from '../components/EventUpload';
import UploadFileCache from '../components/UploadFileCache';
import CameraCapture from '../components/bildcapture/CameraCapture';
import PhotoConfirmation from '../components/bildcapture/PhotoConfirmation';

import { useNavigate } from 'react-router-dom';

const Index = () => {
  // Zustände für Belegdaten und Anzeige
  const [extractedData, setExtractedData] = useState(null);
  const [extractedEventData,setExtractedEventData] = useState(null)
  const [belegfile, setBelegfile] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('view');
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [showSidebar, setShowSidebar] = useState(false)
  const [batchResult, setBatchResult] = useState(null);   // { eventTotal, count, createdIds? }
  const [isSubmittingBatch, setIsSubmittingBatch] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);



  const getTodayLocalISO = () => {
    const d = new Date();                // local time
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;        // e.g. "2025-08-22"
  };

  // Beim ersten Laden: Zustand aus localStorage lesen
  useEffect(() => {
    const stored = localStorage.getItem("isLoggedIn");
    if (stored === "true") {
      setIsLoggedIn(true);
    }
  }, []);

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

  const handleLog = () => {
    if (isLoggedIn) {
      //Logout
      setIsLoggedIn(false);
      localStorage.setItem("isLoggedIn", "false");
      navigate("/");
    } else {
      //Login
      setIsLoggedIn(true);
      localStorage.setItem("isLoggedIn", "true");
      navigate("/login");
    }
  };


  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setShowSidebar(false);
    if (showSidebar) document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showSidebar]);

  // Eventuelle Belege bei Event-Upload
  const [eventReceipts, setEventReceipts] = useState([]);

  // Kamera- und Fotobestätigungslogik
  const [showCamera, setShowCamera] = useState(false);
  const [showPhotoConfirmation, setShowPhotoConfirmation] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [capturedPhotoFile, setCapturedPhotoFile] = useState(null);

  const navigate = useNavigate();

  // Reagiert auf Fenstergröße zur Darstellung mobiler UI
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Wird aufgerufen, wenn ein Bild mit Kamera aufgenommen wird
  const handleCameraCapture = (imageBlob) => {
    setCapturedPhoto(imageBlob);
    setShowCamera(false);
    setShowPhotoConfirmation(true);
  };

  // Nach Fotobestätigung wird das Bild als Datei gespeichert
  const handleConfirmPhoto = () => {
    if (capturedPhoto) {
      const file = new File([capturedPhoto], `beleg-${Date.now()}.jpg`, { type: 'image/jpeg' });
      setCapturedPhoto(null);
      setShowPhotoConfirmation(false);
      setCapturedPhotoFile(file);
    }
  };

  // Wenn Daten aus dem Dokument extrahiert wurden
  const handleExtractedData = ({ extractedData, file }) => {
    setExtractedData(extractedData);
    setBelegfile(file);
    setModalType('edit');
    setShowModal(true);
    setCapturedPhotoFile(null);
  };

  // Für Event-Upload: mehrere Belege speichern
  const handleEventExtractedData = ({ extractedData, file }) => {
    setEventReceipts((prev) => [...prev, { data: {...extractedData}, file }]);
  };

  const handleCloseModal = () => {
    if (modalType === 'edit') {
      setModalType('view');
      return;
    }
    setModalType('edit');
    setShowModal(false);
  };


// 1) Update a single receipt's data (by index)
  const handleUpdateEventReceipt = (idx, patch) => {
    setEventReceipts(prev =>
        prev.map((r, i) => (i === idx ? { ...r, data: { ...r.data, ...patch } } : r))
    );
  };

// 2) Remove a single receipt (by index)
  const handleRemoveEventReceipt = (idx) => {
    setEventReceipts(prev => prev.filter((_, i) => i !== idx));
  };

// Normalize any amount to dot-decimal string: "1.234,56" -> "1234.56", "€ 50,00" -> "50.00"
  const normalizeAmount = (v) => {
    if (v === null || v === undefined) return "0";
    let s = String(v).trim();
    if (!s) return "0";
    s = s.replace(/[^\d,.\-]/g, "");               // keep digits, comma, dot, minus
    if (s.includes(",") && s.lastIndexOf(",") > s.lastIndexOf(".")) {
      s = s.replace(/\./g, "").replace(",", "."); // German style
    } else {
      s = s.replace(/,/g, "");                    // US style
    }
    return /^-?\d+(\.\d+)?$/.test(s) ? s : "0";
  };


// 3) Submit ALL receipts (triggered from the LAST card only)
  const handleSubmitAllReceipts = async () => {
    try {
      if (eventReceipts.length === 0) {
        alert('Keine Belege vorhanden.');
        return;
      }

      // Close/hide the ViewReceipt list immediately and show a modal container
      setModalType('batchResult');
      setIsSubmittingBatch(true);
      setBatchResult(null);

      // Build JSON array (use the **receipt’s own date**, fallback to today)
      const today = getTodayLocalISO();
      const items = eventReceipts.map((r) => ({
        supplier: r.data.supplier || '',
        supplierAddress: r.data.supplier_address || '',
        date: r.data.date ,                 // <-- use receipt date
        total: normalizeAmount(r.data.total),       // keep as string for exact sum
        mwst: normalizeAmount(r.data.mwst),         // keep as string for exact sum
        eventName: r.data.eventName || ''
      }));

      // multipart payload: JSON array + files[]
      const fd = new FormData();
      fd.append('payload', new Blob([JSON.stringify(items)], { type: 'application/json' }), 'payload.json');
      eventReceipts.forEach((r, i) => {
        fd.append('files', r.file, r.file?.name || `beleg-${i + 1}.jpg`);
      });

      const resp = await fetch('http://localhost:8080/api/event-total', {
        method: 'POST',
        body: fd, // don't set Content-Type
      });

      const parseSmart = async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) return await res.json();
        const t = await res.text();
        try { return JSON.parse(t); } catch { return { raw: t }; }
      };

      const body = await parseSmart(resp);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} ${resp.statusText} — ${typeof body === 'string' ? body : JSON.stringify(body)}`);
      }

      // eventTotal is an exact string from backend (no rounding)
      const { eventTotal, count, createdIds } = body;
      setBatchResult({ eventTotal, count, createdIds });

      // Optional: clear receipts so the list doesn't come back after closing
      // setEventReceipts([]);

    } catch (e) {
      console.error('Fehler beim Sammel-Submit:', e);
      // Show an error in the modal instead of alert
      setBatchResult({ eventTotal: '—', count: 0, error: 'Fehler beim Einreichen. Bitte erneut versuchen.' });
    } finally {
      setIsSubmittingBatch(false);
    }
  };





  // === Mobile Ansicht ===
  if (isMobile) {
    return (
        <div className="mobile-container">
          {/* Header */}
          <header className="mobile-header">
            <div className="mobile-header-container">
              <div className="mobile-header-top">
                <div className="mobile-brand">
                  <img src="/brockhaus_ag_logo.ico" alt="Logo" className="icon-brand "/>
                  <div>
                    <h1 className="brand-title">BROCKHAUS AG</h1>
                    <p className="brand-subtitle">TRIP</p>
                  </div>
                </div>
              </div>
            </div>
            <div>
               <button
            onClick={() => { navigate('/reimbursement'); setShowSidebar(false); }}
            className="sidebar-item"
          >
            <Calculator className="icon-sm" />
            <span>Erstattungsrechner</span>
          </button>
            </div>
            <button
                onClick={() => {
                  handleLog();
                  navigate('/login');
                  setShowSidebar(false);
                }}
             className="mobileLog-button"
            style = {{backgroundColor:"white"}}
            >
              <LogOut className="icon-sm"/>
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
              {/* Kamera-Upload */}
              <button onClick={() => setShowCamera(true)} className="action-button red">
                <Camera className="icon-sm" /> <span>Beleg fotografieren</span>
              </button>

              {/* Datei-Upload */}
              <div className="upload-wrapper">
                <UploadFileCache
                    key={capturedPhoto ? capturedPhoto.name : 'default'}
                    onExtracted={handleExtractedData}
                    externalFile={capturedPhotoFile}
                />
              </div>

              {/* Event-Upload Button */}
              <div className='upload-wrapper'>
                <EventUpload
                    onEventExtracted={handleEventExtractedData}

                />
              </div>
            </div>

            <div className="supported-formats">
              Unterstützte Formate: JPG, PNG, PDF • Max. Größe: 10MB
            </div>
          </section>

          {/* Kamera-Ansicht */}
          {showCamera && (
              <CameraCapture onCapture={handleCameraCapture} onClose={() => setShowCamera(false)} />
          )}

          {/* Fotobestätigung */}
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

          {/* Datenbearbeitung nach Extraktion */}
          {showModal && extractedData && modalType === 'edit' && (
              <DataExtraction
                  data={extractedData}
                  onClose={handleCloseModal}
                  file= {belegfile}
                  onSubmit={() => {
                    console.log("Daten eingereicht:", extractedData);
                    handleCloseModal();
                  }}
              />
          )}
          {/* Mehrere Event-Belege */}
          {eventReceipts.length > 0 && modalType === 'view' && (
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
          {modalType === 'batchResult' && (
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
                            <p><strong>{batchResult.error}</strong></p>
                        ) : (
                            <>
                              <p>Alle {batchResult?.count ?? 0} Belege eingereicht.</p>
                              <p>Gesamtsumme: <strong>€ {batchResult?.eventTotal ?? '0'}</strong></p>

                            </>
                        )}
                      </div>
                  )}

                  <div className="modal-footer">
                    <button
                        className="btn submit"
                        onClick={() => {
                          setBatchResult(null);
                          // If you want to clear the list after success, uncomment:
                          setEventReceipts([]);
                          setModalType('view'); // return to normal view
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


  // === Desktop-Ansicht ===
  return (
      <div className="upload-page">
        {/* Header */}
        <header className="custom-header">
          <div className="header-container">
            <div className="header-content">
              <div className="header-brand">
                <div className="mobile-brand">
                  <img src="/brockhaus_ag_logo.ico" alt="Logo" className="icon-brand "/>
                  <div>
                    <h1 className="brand-title ">BROCKHAUS AG</h1>
                    <p className="brand-subtitle ">TRIP - Rechnungsverarbeitung</p>
                  </div>
                </div>
              </div>
              <div className="header-actions">
              <button onClick={() => navigate('/reimbursement')} className="action-button reimbursement">
                <Calculator className="action-icon" />
                <span>Erstattungsrechner</span>
              </button>
                <button onClick={handleLog} className="action-button logout">
                  <LogOut className="action-icon"/>
                  {isLoggedIn ? <span>Abmelden</span> : <span>Anmelden</span>}
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Einführungsbereich */}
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
                Optimieren Sie Ihre Spesenabrechnung mit KI-gestützter Belegverarbeitung.
                Laden Sie Fotos oder PDFs hoch und lassen Sie unser System alle Details automatisch extrahieren.
              </p>
            </div>

            {/* Feature-Kacheln */}
            <div className="features-grid">
              <div className="feature-card reveal-up" data-stagger="1">
                <Camera className="feature-icon " />
                <h3 className="feature-title ">Fotografieren & Verarbeiten</h3>
                <p className="feature-text ">Machen Sie Fotos von Belegen direkt mit Ihrem Mobilgerät</p>
              </div>
              <div className="feature-card reveal-up" data-stagger="2">
                <Upload className="feature-icon  "/>
                <h3 className="feature-title ">Dateien Hochladen</h3>
                <p className="feature-text ">Laden Sie Belegbilder oder PDF-Rechnungen von jedem Gerät hoch</p>
              </div>
              <div className="feature-card reveal-up" data-stagger="3">
                <UsersRound className="feature-icon " />
                <h3 className="feature-title ">Event-Verarbeitung</h3>
                <p className="feature-text ">Laden Sie mehrere Belege für ein Event hoch und erhalten Sie eine Gesamtbilanz</p>
              </div>
            </div>
          </div>
        </section>

        {/* Upload-Bereich */}
        <section className="upload-section">
          <div className="container ">
            <div className="upload-box ">
              <h2 className="upload-title ">Laden Sie Ihre Belege & Rechnungen hoch</h2>
              {!isOnline && (
                  <p style = {{color:"red",textAlign: "center"}}>Offline - Hochgeladene Belege werden zwischengespeichert</p>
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

        {/* Datenbearbeitung */}
        {showModal && extractedData && modalType === 'edit' && (
            <DataExtraction
                data={extractedData}
                onClose={handleCloseModal}
                file= {belegfile}
            />
        )}



        {/* Mehrere Event-Belege */}
        {eventReceipts.length > 0 && modalType === 'view' && (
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

        {modalType === 'batchResult' && (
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
                          <p><strong>{batchResult.error}</strong></p>
                      ) : (
                          <>
                            <p>Alle {batchResult?.count ?? 0} Belege eingereicht.</p>
                            <p>Gesamtsumme: <strong>€ {batchResult?.eventTotal ?? '0'}</strong></p>
                          </>
                      )}
                    </div>
                )}

                <div className="modal-footer">
                  <button
                      className="btn submit"
                      onClick={() => {
                        setBatchResult(null);
                        // If you want to clear the list after success, uncomment:
                        setEventReceipts([]);
                        setModalType('view'); // return to normal view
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