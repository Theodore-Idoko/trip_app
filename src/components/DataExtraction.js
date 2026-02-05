import React, { useEffect, useState } from "react";
import { X, Check, Building, MapPin, Calendar, Euro, FileText } from "lucide-react";
import "./DataExtraction.css";
import { authHeader, getToken, clearToken } from "../auth"; // ✅ add this
import { API_BASE } from "../apiBase";

const DataExtraction = ({ data = {}, file, onClose }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  // ---------- FORM STATE (initialized from props.data) ----------
  const [form, setForm] = useState({
    supplier: "",
    supplier_address: "",
    date: "",
    total: "",
    mwst: "",
    eventName: "", // keep it for backend compatibility even if not shown
  });

  useEffect(() => {
    setForm({
      supplier: data?.supplier ?? "",
      supplier_address: data?.supplier_address ?? "",
      date: data?.date ?? "",
      total: data?.total ?? "",
      mwst: data?.mwst ?? "",
      eventName: data?.eventName ?? "",
    });
  }, [data]);

  const onChange = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  // normalize a number-like string to Number (dot decimal)
  const toNumber = (v) => {
    if (v === null || v === undefined) return 0;
    let s = String(v).trim();
    if (!s) return 0;

    // keep digits, comma, dot, minus
    s = s.replace(/[^\d,.\-]/g, "");

    // German style "1.234,56" -> "1234.56"
    if (s.includes(",") && s.lastIndexOf(",") > s.lastIndexOf(".")) {
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      s = s.replace(/,/g, "");
    }

    const n = Number(s);
    return Number.isFinite(n) ? n : 0;
  };

  // ---------- PREVIEW (image/pdf) ----------
  const [previewUrl, setPreviewUrl] = useState(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    if (file.preview) {
      setPreviewUrl(file.preview);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const name = file?.name ? file.name.toLowerCase() : "";
  const type = file?.type || "";
  const isImage =
    (type && type.startsWith("image")) ||
    /\.(png|jpe?g|gif|webp|bmp|heic|heif|tiff?)$/.test(name);
  const isPdf = type === "application/pdf" || /\.pdf$/.test(name);

  // ---------- SUBMIT ----------
  const handleSubmit = async () => {
    if (isSubmitting) return;

    // ✅ must be logged in
    const token = getToken();
    if (!token) {
      alert("Nicht eingeloggt: Bitte zuerst anmelden.");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        supplier: form.supplier || "",
        supplierAddress: form.supplier_address || "",
        date: form.date || "",
        total: toNumber(form.total),
        mwst: toNumber(form.mwst),
        eventName: form.eventName || "",
      };

      const parseSmart = async (resp) => {
        const ct = resp.headers.get("content-type") || "";
        if (ct.includes("application/json")) return await resp.json();
        const text = await resp.text();
        try {
          return JSON.parse(text);
        } catch {
          return text;
        }
      };

      let resp;

      if (file) {
        // ✅ FormData request: do NOT set Content-Type manually
        const fd = new FormData();
        fd.append("file", file, file.name || `beleg-${Date.now()}.jpg`);
        fd.append("payload", new Blob([JSON.stringify(payload)], { type: "application/json" }), "payload.json");

        resp = await fetch(`${API_BASE}/api/submit-extracted-data`, {
          method: "POST",
          headers: authHeader(), // ✅ adds Authorization
          body: fd,
        });
      } else {
        // ✅ JSON request: set JSON content type + Authorization
        resp = await fetch(`${API_BASE}/api/submit-extracted-data`, {
          method: "POST",
          headers: authHeader({ "Content-Type": "application/json" }),
          body: JSON.stringify(payload),
        });
      }

      const body = await parseSmart(resp);

      // ✅ if token rejected
      if (resp.status === 401 || resp.status === 403) {
        clearToken();
        throw new Error(`Unauthorized (${resp.status}) – bitte neu einloggen.`);
      }

      if (!resp.ok) {
        throw new Error(
          `HTTP ${resp.status} ${resp.statusText} — ${
            typeof body === "string" ? body : JSON.stringify(body)
          }`
        );
      }

      let msg = "";
      if (typeof body === "string") msg = body;
      else if (body?.eventTotal != null) msg = `Gesamtsumme: € ${Number(body.eventTotal).toFixed(2)}`;
      else if (body?.id != null) msg = `Beleg wurde erfolgreich erstellt und übermittelt (ID: ${body.id}).`;
      else msg = "Beleg wurde erfolgreich übermittelt.";
      setStatusMsg(msg);
    } catch (error) {
      console.error("Fehler beim Senden:", error);
      alert(`Senden fehlgeschlagen: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------- SUCCESS VIEW ----------
  if (statusMsg) {
    return (
      <div className="modal-overlay">
        <div className="modal-content results">
          <div className="summary">
            <p>
              <strong>{statusMsg}</strong>
            </p>
          </div>
          <div className="modal-footer">
            <button
              className="btn submit"
              onClick={() => {
                setStatusMsg("");
                onClose();
              }}
            >
              Schließen
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- MAIN VIEW ----------
  return (
    <div className="modal-overlay">
      <div className="modal-content">
        {/* Header */}
        <div className="modal-header">
          <h2 className="modal-title">Extrahierte Daten</h2>
          <button className="icon-button" onClick={onClose} aria-label="Modal schließen">
            <X size={18} />
          </button>
        </div>

        {/* File preview */}
        <div className="file-card" style={{ marginBottom: "1rem" }}>
          <div className="file-preview">
            {previewUrl ? (
              isImage ? (
                <a
                  className="preview-link"
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Zum Vergrößern klicken"
                >
                  <img src={previewUrl} alt="Beleg-Vorschau" className="preview-image" draggable />
                </a>
              ) : isPdf ? (
                <div>
                  <embed
                    src={previewUrl}
                    type="application/pdf"
                    className="preview-image"
                    style={{ width: "100%", minHeight: 420, border: 0 }}
                  />
                  <div className="linkContainer">
                    <a className="preview-link" href={previewUrl} target="_blank" rel="noopener noreferrer">
                      PDF im neuen Tab öffnen
                    </a>
                  </div>
                </div>
              ) : (
                <div className="preview-placeholder">
                  <FileText className="file-icon" />
                </div>
              )
            ) : (
              <div className="preview-placeholder">
                <FileText className="file-icon" />
              </div>
            )}
          </div>
        </div>

        {/* Extract success banner */}
        <div className="extraction-success">
          <Check className="icon success-icon" />
          <span>Daten erfolgreich extrahiert</span>
        </div>

        {/* Controlled fields */}
        <div className="field-with-icon">
          <Building className="field-icon" />
          <label>Lieferant</label>
          <input type="text" value={form.supplier} onChange={onChange("supplier")} />
        </div>

        <div className="field-with-icon">
          <MapPin className="field-icon" />
          <label>Adresse</label>
          <input type="text" value={form.supplier_address} onChange={onChange("supplier_address")} />
        </div>

        <div className="field-with-icon">
          <Calendar className="field-icon" />
          <label>Datum</label>
          <input type="text" value={form.date} onChange={onChange("date")} />
        </div>

        <div className="field-with-icon">
          <Euro className="field-icon" />
          <label>Gesamtbetrag</label>
          <input type="text" value={form.total} onChange={onChange("total")} />
        </div>

        <div className="field-group">
          <label>MwSt.</label>
          <input type="text" value={form.mwst} onChange={onChange("mwst")} />
        </div>

        {/* Footer actions */}
        <div className="modal-footer">
          <button className="btn cancel" onClick={onClose}>
            Abbrechen
          </button>
          <button className="btn submit" onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? "Senden…" : "Bestätigen & Einreichen"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DataExtraction;
