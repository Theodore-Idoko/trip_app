import React, { useState, useEffect, useRef } from "react";
import { FileText, Loader } from "lucide-react";
import "./UploadFile.css";
import { API_BASE } from "../apiBase";

import {
  saveFileToIndexedDB,
  getAllCachedFiles,
  deleteCachedFile,
  clearCachedFiles,
} from "./cache/FileCache";

import { isBackendOnline } from "./cache/backendStatus";
import { getToken, clearToken, authHeader } from "../auth";

const EventUpload = ({ onEventExtracted, externalFile = null }) => {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const runningRef = useRef(false);
  const allowedTypes = ["image/jpeg", "image/png", "image/jpg", "application/pdf"];

  const addPreviewURLs = (files) =>
    files.map((file) => {
      file.preview = URL.createObjectURL(file);
      return file;
    });

  // clear cache on mount (optional; keep if you really want this behavior)
  useEffect(() => {
    (async () => {
      try {
        await clearCachedFiles("event");
      } catch {}
    })();
  }, []);

  // cleanup previews on unmount
  useEffect(() => {
    return () => {
      selectedFiles.forEach((f) => f.preview && URL.revokeObjectURL(f.preview));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // upload external file immediately
  useEffect(() => {
    if (!externalFile) return;
    const withPreview = addPreviewURLs([externalFile]);
    setSelectedFiles(withPreview);
    tryUpload(withPreview);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalFile]);

  // AUTO UPLOAD LOOP
  useEffect(() => {
    let intervalId = null;
    let backoffMs = 3000;
    const MIN = 3000;
    const MAX = 30000;

    const resetInterval = (ms) => {
      if (intervalId) clearInterval(intervalId);
      intervalId = setInterval(runOnce, ms);
    };

    const runOnce = async () => {
      if (runningRef.current) return;
      runningRef.current = true;

      try {
        if (!navigator.onLine) return;

        // must be logged in
        const token = getToken();
        if (!token) return;

        const backendReachable = await isBackendOnline().catch(() => false);
        if (!backendReachable) {
          backoffMs = Math.min(backoffMs * 2, MAX);
          resetInterval(backoffMs);
          return;
        }

        try {
          const cachedFiles = await getAllCachedFiles("event");
          for (const file of cachedFiles) {
            await tryUpload([file], true);
          }
        } finally {
          backoffMs = MIN;
          resetInterval(backoffMs);
        }
      } finally {
        runningRef.current = false;
      }
    };

    runOnce();
    resetInterval(backoffMs);

    const onOnline = () => runOnce();
    window.addEventListener("online", onOnline);

    return () => {
      window.removeEventListener("online", onOnline);
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  // UI handlers
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const dropped = Array.from(e.dataTransfer.files).filter((f) =>
      allowedTypes.includes(f.type)
    );
    if (dropped.length) {
      setSelectedFiles(addPreviewURLs(dropped));
      setError("");
    }
  };

  const handleFileChange = (e) => {
    const picked = Array.from(e.target.files).filter((f) =>
      allowedTypes.includes(f.type)
    );
    setSelectedFiles(addPreviewURLs(picked));
    setError("");
  };

  const handleUpload = async () => {
    if (!selectedFiles.length) {
      setError("Bitte wählen Sie eine oder mehrere Dateien aus.");
      return;
    }

    if (!getToken()) {
      setError("Nicht eingeloggt: Bitte zuerst anmelden.");
      return;
    }

    await tryUpload(selectedFiles, false);
  };

  const tryUpload = async (files, fromCache = false) => {
    setLoading(true);

    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }

    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));

    try {
      const headers = authHeader();
      console.log("### EVENTUPLOAD tryUpload CALLED ###");
      console.log("token:", getToken());
      console.log("headers:", authHeader());
      
      // DEBUG (temporary):
      console.log("UPLOAD token:", token);
      console.log("UPLOAD headers:", headers);

      const response = await fetch(`${API_BASE}/api/upload-invoice`, {
        method: "POST",
        headers,
        body: formData,
      });

      // ✅ only clear token on 401 (invalid/expired)
      if (response.status === 401) {
        clearToken();
        throw new Error("401: Token ungültig/abgelaufen. Bitte neu einloggen.");
      }
      if (response.status === 403) {
        throw new Error("403: Zugriff verweigert (Backend lehnt Token/Role ab).");
      }

      if (!response.ok) throw new Error(`Upload failed: ${response.status}`);

      const raw = await response.json();
      const results = Array.isArray(raw) ? raw : [raw];

      for (let i = 0; i < results.length; i++) {
        const data = results[i] || {};
        const relevantData = {
          supplier: data.supplier || "",
          supplier_address: data.supplier_address || "",
          date: data.date || "",
          total: data.total || "",
          mwst: data.mwst || "",
        };

        onEventExtracted?.({ extractedData: relevantData, file: files[i] });

        if (fromCache) {
          await deleteCachedFile(files[i].name, "event");
        }
      }

      setSelectedFiles([]);
      setError("");
    } catch (err) {
      console.error("Upload failed – saving to IndexedDB...", err);

      if (!fromCache) {
        for (const f of files) await saveFileToIndexedDB(f, "event");
      }
      setError(
        fromCache
          ? `Auto-Upload fehlgeschlagen: ${err.message}`
          : `Dateien offline gespeichert: ${files.map((f) => f.name).join(", ")}`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`upload-zone ${isDragOver ? "drag-over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragOver(false);
      }}
      onDrop={handleDrop}
    >
      <div className="upload-content">
        <div className="icon-wrapper">
          {loading ? (
            <Loader className="icon spinner" />
          ) : isDragOver ? (
            <FileText className="icon drag-icon" />
          ) : null}
        </div>

        <div>
          <h3 className="upload-subtitle">Event-Belege</h3>
          <p className="upload-description">Mehrere Belege für ein Event hochladen</p>
        </div>
      </div>

      <input
        type="file"
        id="hiddenFileInput-eventupload"
        accept=".pdf,image/jpeg,image/png"
        multiple
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      <div className="upload-button">
        <button
          className="buttonAuswahl"
          onClick={() =>
            document.getElementById("hiddenFileInput-eventupload").click()
          }
          disabled={loading}
        >
          Dateien auswählen
        </button>

        <button onClick={handleUpload} disabled={loading || selectedFiles.length === 0}>
          {loading ? "Hochladen…" : "Hochladen"}
        </button>
      </div>

      {selectedFiles.length > 0 && !isDragOver && (
        <ul>
          {selectedFiles.map((file, idx) => (
            <li key={idx}>{file.name}</li>
          ))}
        </ul>
      )}

      {error && (
        <div className="error">
          <span>{error}</span>
          <button className="close-error" onClick={() => setError("")}>
            &times;
          </button>
        </div>
      )}
    </div>
  );
};

export default EventUpload;


