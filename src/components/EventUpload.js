import React, { useState, useEffect, useRef } from 'react';
import { Folder,Euro, FileText, Loader } from 'lucide-react';
import "./UploadFile.css";
import {
  saveFileToIndexedDB,
  getAllCachedFiles,
  deleteCachedFile,
  clearCachedFiles, // ⬅️ import for clearing on mount
} from './cache/FileCache';
import { isBackendOnline } from './cache/backendStatus';

const EventUpload = ({ onEventExtracted, externalFile = null }) => {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [extractedData, setExtractedData] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState('');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [loading, setLoading] = useState(false);

  // prevent overlapping auto-upload runs
  const runningRef = useRef(false);

  const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];

  const addPreviewURLs = (files) =>
      files.map((file) => {
        file.preview = URL.createObjectURL(file);
        return file;
      });


  useEffect(() => {
    (async () => {
      try {
        await clearCachedFiles('event');
        const cached = await getAllCachedFiles('event');
        cached.forEach(f => console.log('cached:', f.name, f.type));
        if (cached.length === 0) console.log('EventUpload: Cache geleert beim Start.');
      } catch (e) {
        console.log('EventUpload: Cache konnte beim Start nicht geleert werden:', e);
      }
    })();
  }, []);

  useEffect(() => {
    return () => {
      selectedFiles.forEach(f => {
        if (f.preview) URL.revokeObjectURL(f.preview);
      });
    };
  }, []); // nur beim Unmount wird die URL gelöscht um Speicherlecks zu vermeiden


  // If an external file is provided (e.g., from camera), upload it immediately
  useEffect(() => {
    if (externalFile) {
      const withPreview = addPreviewURLs([externalFile]);
      setSelectedFiles(withPreview);
      tryUpload(withPreview);
    }
  }, [externalFile]);

  // Online/Offline state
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

  // ✅ AUTO-UPLOAD LOOP (same logic as in UploadFileCache)
  useEffect(() => {
    let intervalId = null;
    let backoffMs = 3000;
    const MIN_BACKOFF_MS = 3000;
    const MAX_BACKOFF_MS = 30000;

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
          backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF_MS);
          resetInterval(backoffMs);
          return;
        }

        // Backend reachable → upload all cached files one by one
        try {
          const cachedFiles = await getAllCachedFiles('event');
          cachedFiles.forEach(f => console.log('cached:', f.name, f.type));
          for (const file of cachedFiles) {
            console.log("Auto-uploading cached event file:", file.name);
            await handleAutoUpload(file); // calls tryUpload([file], true)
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

    // Also run immediately when browser regains connectivity
    const onOnline = () => runOnce();
    window.addEventListener('online', onOnline);

    return () => {
      window.removeEventListener('online', onOnline);
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  // DnD handlers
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
    const dropped = Array.from(e.dataTransfer.files).filter(f => allowedTypes.includes(f.type));
    if (dropped.length > 0) {
      const withPreview = addPreviewURLs(dropped);
      setSelectedFiles(withPreview);
      setError('');
    }
  };

  const handleFileChange = (e) => {
    const picked = Array.from(e.target.files).filter(f => allowedTypes.includes(f.type));
    const withPreview = addPreviewURLs(picked);
    setSelectedFiles(withPreview);
    setError('');
  };

  const handleUpload = async () => {
    if (!selectedFiles.length) {
      setError('Bitte wählen Sie eine oder mehrere Dateien aus.');
      return;
    }
    await tryUpload(selectedFiles);
  };

  // Auto-upload from cache (single file)
  const handleAutoUpload = async (file) => {
    await tryUpload([file], true);
  };

  // Core upload logic
  const tryUpload = async (files, fromCache = false) => {
    setLoading(true);
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file); // must match @RequestParam("files")
    });

    try {
      const response = await fetch('http://localhost:8080/api/upload-invoice', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw new Error(`Upload failed: ${response.status}`);

      const raw = await response.json();
      const results = Array.isArray(raw) ? raw : [raw];

      for (let i = 0; i < results.length; i++) {
        const data = results[i] || {};
        const relevantData = {
          supplier: data.supplier || '',
          supplier_address: data.supplier_address || '',
          date: data.date || '',
          total: data.total || '',
          mwst: data.mwst || '',
        };

        setExtractedData(relevantData);

        if (onEventExtracted) {
          onEventExtracted({ extractedData: relevantData, file: files[i] });
        }

        if (fromCache) {
          await deleteCachedFile(files[i].name, 'event');
        }
      }



      setSelectedFiles([]);
    } catch (err) {
      console.error("Upload failed – saving to IndexedDB...", err);

      if (!fromCache) {
        for (const file of files) {
          await saveFileToIndexedDB(file,'event');
        }
      }
      setError(`Dateien offline gespeichert: ${files.map(f => f.name).join(', ')}`);
    } finally {
      setLoading(false);
    }
  };

  return (
      <div
          className={`upload-zone ${isDragOver ? 'drag-over' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
      >


        <div className="upload-content">
          <div className="icon-wrapper">
            {loading ? (
                <Loader className="icon spinner"/>
            ) : isDragOver ? (
                <FileText className="icon drag-icon"/>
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
            style={{ display: 'none' }}
            onChange={handleFileChange}
        />
        <div className='upload-button'>
          <button
              className="buttonAuswahl"
              onClick={() => document.getElementById('hiddenFileInput-eventupload').click()}
              disabled={loading}
          >
            Dateien auswählen
          </button>
          <button onClick={handleUpload} disabled={loading || selectedFiles.length === 0}>
            {loading ? 'Hochladen…' : 'Hochladen'}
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
              <button className="close-error" onClick={() => setError('')}>
                &times;
              </button>
            </div>
        )}
      </div>
  );
};

export default EventUpload;
