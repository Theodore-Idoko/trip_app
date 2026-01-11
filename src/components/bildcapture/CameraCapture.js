import React, { useRef, useState, useEffect } from 'react';
import { Camera, X, RotateCcw } from 'lucide-react';
import './CameraCapture.css';

// Komponente zum Erfassen eines Fotos mit der Kamera
const CameraCapture = ({ onCapture, onClose }) => {
  const videoRef = useRef(null);      // Referenz auf das Videoelement
  const canvasRef = useRef(null);     // Referenz auf das Canvas-Element für Fotoaufnahme
  const [stream, setStream] = useState(null);   // Zustand für Kamerastream
  const [isReady, setIsReady] = useState(false); // Zeigt an, ob Kamera bereit ist
  const [error, setError] = useState('');        // Fehlermeldung bei Kameraproblemen

  // Kamera starten, wenn Komponente geladen wird
  useEffect(() => {
    startCamera();
    return () => {
      stopCamera(); // Stoppt Kamera beim Verlassen der Komponente
    };
  }, []);

  // Startet die Kamera und weist den Videostream zu
  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' } // Nutze Rückkamera (wenn verfügbar)
      });

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        setStream(mediaStream);
        setIsReady(true); // Kamera ist bereit
      }
    } catch (err) {
      console.error('Kamera Fehler:', err);
      setError('Zugriff auf Kamera verweigert. Bitte Berechtigungen prüfen.');
    }
  };

  // Stoppt alle aktiven Kameraspuren
  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
  };

  // Macht ein Foto vom aktuellen Videobild
  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      // Setze Canvasgröße entsprechend Videobild
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      if (context) {
        // Zeichnet aktuelles Bild aus Video auf das Canvas
        context.drawImage(video, 0, 0);
        canvas.toBlob((blob) => {
          if (blob) {
            onCapture(blob); // Gibt das Bild zurück an die Elternkomponente
            stopCamera();    // Kamera nach Fotoaufnahme stoppen
          }
        }, 'image/jpeg', 0.8);
      }
    }
  };

  // Anzeige bei Kamerafehlern
  if (error) {
    return (
        <div className="camera-overlay">
          <div className="camera-error">
            <h3>Kamera-Fehler</h3>
            <p>{error}</p>
            <button onClick={onClose}>Schließen</button>
          </div>
        </div>
    );
  }

  return (
      <div className="camera-container">
        {/* Kopfzeile mit Schließen-Button */}
        <div className="camera-header">
          <h3>Beleg fotografieren</h3>
          <button onClick={() => { stopCamera(); onClose(); }} className="icon-button">
            <X />
          </button>
        </div>

        {/* Kamerabild-Vorschau */}
        <div className="camera-view">
          <div className="camera-video-wrapper">
            <video ref={videoRef} autoPlay playsInline className="camera-video" />

            {!isReady && (
                <div className="camera-loading">
                  <Camera />
                  <p>Kamera wird gestartet...</p>
                </div>
            )}

            {/* Rahmen als visuelle Hilfe beim Fotografieren */}
            <div className="camera-overlay-box"></div>
          </div>
        </div>

        {/* Steuerknöpfe: Neustart und Auslösen */}
        <div className="camera-controls">
          <button onClick={startCamera} className="icon-button">
            <RotateCcw />
          </button>
          <button onClick={capturePhoto} disabled={!isReady} className="capture-button">
            <Camera />
          </button>
          <div className="spacer" />
        </div>

        {/* Unsichtbares Canvas-Element zur Fotoerstellung */}
        <canvas ref={canvasRef} className="hidden-canvas" />
      </div>
  );
};

export default CameraCapture;