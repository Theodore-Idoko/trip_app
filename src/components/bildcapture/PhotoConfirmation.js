import React from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import './PhotoConfirmation.css';

// Komponente zur Bestätigung eines aufgenommenen Fotos
const PhotoConfirmation = ({ photoBlob, onConfirm, onRetake, onCancel }) => {
    // Erstellt eine temporäre URL für die Anzeige des aufgenommenen Fotos
    const photoUrl = URL.createObjectURL(photoBlob);

    return (
        <div className="photo-confirmation-overlay">
            {/* Kopfbereich mit Titel und Schließen-Button */}
            <div className="photo-header">
                <h3 className="photo-title">Foto bestätigen</h3>
                <button onClick={onCancel} className="photo-close-btn">
                    <X className="photo-icon" />
                </button>
            </div>

            {/* Bildvorschau des aufgenommenen Fotos */}
            <div className="photo-preview-container">
                <div className="photo-frame">
                    <img
                        src={photoUrl}
                        alt="Aufgenommenes Foto"
                        className="photo-preview"
                    />
                </div>
            </div>

            {/* Aktionsbuttons für erneut aufnehmen oder bestätigen */}
            <div className="photo-actions">
                <button onClick={onRetake} className="photo-action-button retake">
                    <RotateCcw className="photo-icon" />
                    <span className="photo-button-text">Nochmal</span>
                </button>

                <button onClick={onConfirm} className="photo-action-button confirm">
                    <Check className="photo-icon" />
                    <span className="photo-button-text">Bestätigen</span>
                </button>
            </div>
        </div>
    );
};

export default PhotoConfirmation;