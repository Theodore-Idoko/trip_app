import React, { useState, useEffect, useRef } from 'react';
import {Upload, FileText, Loader, Receipt} from 'lucide-react';
import "./UploadFile.css";
import {
  saveFileToIndexedDB,
  getAllCachedFiles,
  deleteCachedFile,
  clearCachedFiles, // auto-clear on mount
} from './cache/FileCache';
import { isBackendOnline } from './cache/backendStatus';

// Komponente zum Hochladen von Dateien mit Offline-Unterstützung
const UploadFileCache = ({ onExtracted, externalFile = null }) => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState('');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [loading, setLoading] = useState(false);

  // prevent overlapping auto-upload runs
  const runningRef = useRef(false);


  useEffect(() => {
    (async () => {
      try {
        await clearCachedFiles('single');
        // optional: log
        const cached = await getAllCachedFiles('single');
        if (cached.length === 0) console.log('Cache geleert beim Start.');
      } catch (e) {
        console.warn('Cache konnte beim Start nicht geleert werden:', e);
      }
    })();
  }, []);

  // Datei automatisch hochladen, wenn von außen übergeben (z.B. Foto)
  useEffect(() => {
    if (externalFile) {
      console.log("UploadFileCache received externalFile:", externalFile.name || '(unnamed)');
      setSelectedFile(externalFile);
      tryUpload(externalFile);
    }
  }, [externalFile]);

  // Online/Offline UI
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // ✅ AUTO-UPLOAD LOOP (exponential backoff)
  useEffect(() => {
    let intervalId = null;
    let backoffMs = 2000;
    const MIN_BACKOFF_MS = 2000;
    const MAX_BACKOFF_MS = 6000;

    const resetInterval = (ms) => {
      if (intervalId) clearInterval(intervalId);
      intervalId = setInterval(runOnce, ms);
    };

    const runOnce = async () => {
      if (runningRef.current) return;
      runningRef.current = true;

      try {
        if (!navigator.onLine) return;

        const backendReachable = await isBackendOnline().catch(() => false);
        if (!backendReachable) {
          backoffMs = Math.min(backoffMs + 1000, MAX_BACKOFF_MS);
          resetInterval(backoffMs);
          return;
        }

        // Upload all cached files
        try {
          const cachedFiles = await getAllCachedFiles('single');
          for (const file of cachedFiles) {
            console.log("Auto-uploading cached file:", file.name);
            await handleAutoUpload(file); // calls tryUpload(file, true)
          }
        } finally {
          // Reset cadence after a successful contact
          backoffMs = MIN_BACKOFF_MS;
          resetInterval(backoffMs);
        }
      } finally {
        runningRef.current = false;
      }
    };

    // Kick off immediately, then poll
    runOnce();
    resetInterval(backoffMs);

    const onOnline = () => runOnce();
    window.addEventListener('online', onOnline);

    return () => {
      window.removeEventListener('online', onOnline);
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  // Drag-and-Drop
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };
  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setSelectedFile(file);
      setError('');
    }
  };
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setError('');
    }
  };

  // Manual upload
  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Bitte wählen Sie eine Datei aus.');
      return;
    }
    await tryUpload(selectedFile);
  };

  // Auto-upload from cache
  const handleAutoUpload = async (file) => {
    await tryUpload(file, true);
  };

  // Core upload logic (fallback to caching if fails)
  const tryUpload = async (file, fromCache = false) => {
    setLoading(true);
    const formData = new FormData();
    formData.append('files', file); // Backend expects 'files'

    try {
      const response = await fetch('http://localhost:8080/api/upload-invoice', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status}`);
      }

      const raw = await response.json();
      const data = Array.isArray(raw) ? raw[0] : raw;

      const relevantData = {
        supplier: data.supplier || '',
        supplier_address: data.supplier_address || '',
        date: data.date || '',
        total: data.total || '',
        mwst: data.mwst || '',
      };

      setExtractedData(relevantData);
      if (onExtracted) {
        onExtracted({ extractedData: relevantData, file });
      }

      setSelectedFile(null);

      // If this came from cache, remove it now
      if (fromCache) {
        await deleteCachedFile(file.name, 'single');
      }
    } catch (err) {
      console.error("Upload failed – saving to IndexedDB...", err);

      if (!fromCache) {
        await saveFileToIndexedDB(file,'single');
      }

      setError(`Datei offline gespeichert: ${file.name}`);
    } finally {
      setLoading(false);
    }

    // Log current cache contents (optional)
    const cached = await getAllCachedFiles('single');
    console.log("Aktuelle Dateien im Cache:", cached.map(f => f.name));
  };

  return (
      <div
          className={`upload-zone beige ${isDragOver ? 'drag-over' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
      >


        {/* UI für Upload */}
        <div className="upload-content">
          <div className="icon-wrapper">
            {loading ? (
                <Loader className="icon spinner"/>
            ) : isDragOver ? (
                <FileText className="icon drag-icon"/>
            ) : null}
          </div>


          <div>
            <h3 className="upload-subtitle">Einzel-Belege</h3>
            <p className="upload-description">
              Ziehen Sie Dateien hierher oder klicken Sie zum Durchsuchen
            </p>
          </div>
        </div>

        {/* Datei-Auswahl und Button */}
        <input
            type="file"
            id="hiddenFileInput"
            style={{display: 'none'}}
            accept=".pdf,image/png,image/jpeg"
            onChange={handleFileChange}
        />
        <div className='upload-button'>
          <button
              className="buttonAuswahl"
              onClick={() => document.getElementById('hiddenFileInput').click()}
              disabled={loading}
          >
            Datei auswählen
          </button>
          <button onClick={handleUpload} disabled={loading || !selectedFile}>
            {loading ? 'Hochladen…' : 'Hochladen'}
          </button>
        </div>

        {/* Anzeigen des Dateinamens */}
        {selectedFile && !isDragOver && <p style = {{color:"black"}}>{selectedFile.name}</p>}

        {/* Fehlermeldungen anzeigen */}
        {error && (
            <div className="error">
              <span>{error}</span>
              <button className="close-error" onClick={() => setError('')}>
                &times;
              </button>
            </div>
        )}
      </div>
  );
};

export default UploadFileCache;



