import React from 'react';
import { X, FileText, Building, MapPin, Calendar, Euro } from 'lucide-react';
import './ViewReceipt.css';

const ViewReceipt = ({ idx, data, file, isLast, onUpdate, onRemove, onSubmitAll }) => {
    if (!data || !file) {
        return <div className="file-card">❌ Keine Daten zum Anzeigen</div>;
    }

    // Controlled change handlers pushing patches up to Index
    const handleChange = (key) => (e) => {
        onUpdate(idx, { [key]: e.target.value });
    };

    return (
        <div className="file-card">
            <div className="file-preview">
                {file.type?.startsWith("image") ? (
                    <a className="preview-link" href={file.preview} target="_blank" rel="noopener noreferrer"
                       title="Zum Vergrößern klicken">
                        <img src={file.preview} alt="Beleg-Vorschau" className="preview-image" draggable={true}
                        />
                    </a>
                ) : file.type === "application/pdf" ? (
                        <div>
                            <embed src={file.preview} type="application/pdf" className="preview-image"
                            />
                            <div className="linkContainer">
                                <a className="preview-link" href={file.preview} target="_blank" rel="noopener noreferrer">
                                    PDF im neuen Tab öffnen
                                </a>
                            </div>
                        </div>
                    ) :
                    (
                        <div className="preview-placeholder">
                            <FileText className="file-icon"/>
                        </div>
                    )}


                {/* Close removes only this receipt */}
                <button className="remove-btn" onClick={() => onRemove(idx)} aria-label="Beleg entfernen">
                    <X className="remove-icon"/>
                </button>
            </div>

            <div className="field-with-icon">
                <Building className="field-icon" />
                <label>Lieferant</label>
                <input
                    type="text"
                    value={data.supplier || ''}
                    onChange={handleChange('supplier')}
                />
            </div>

            <div className="field-with-icon">
                <MapPin className="field-icon" />
                <label>Adresse</label>
                <input
                    type="text"
                    value={data.supplier_address || ''}
                    onChange={handleChange('supplier_address')}
                />
            </div>

            <div className="field-with-icon">
                <Calendar className="field-icon" />
                <label>Datum</label>
                <input
                    type="text"
                    value={data.date || ''}
                    onChange={handleChange('date')}
                />
            </div>

            <div className="field-with-icon">
                <Euro className="field-icon" />
                <label>Gesamtbetrag</label>
                <input
                    type="text"
                    value={data.total || ''}
                    onChange={handleChange('total')}
                />
            </div>

            <div className="field-group">
                <label>MwSt.</label>
                <input
                    type="text"
                    value={data.mwst || ''}
                    onChange={handleChange('mwst')}
                />
            </div>

            {isLast && (<div><div className="field-group">
                <label>Event Name</label>
                <input
                    type="text"
                    value={data.eventName || ''}
                    onChange={handleChange('eventName')}
                    placeholder="z.B. Firmenreise Berlin"
                />
            </div>

            <div className="field-group">
                <label>Event Datum</label>
                <input
                    type="date"
                    value={data.eventDate || ''}
                    onChange={handleChange('eventDate')}
                />
            </div></div>
            )}
            {/* Footer: only the LAST card can submit ALL */}
            <div className="modal-footer">

                <button className="btn cancel" onClick={() => onRemove(idx)}>Entfernen</button>

                {isLast && (
                    <button className="btn submit" onClick={onSubmitAll}>
                        Bestätigen & Alle einreichen
                    </button>
                )}
            </div>
        </div>
    );
};

export default ViewReceipt;