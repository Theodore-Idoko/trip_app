// src/pages/Reimbursement.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './Reimbursement.css';

const Reimbursement = () => {
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [reimbursementData, setReimbursementData] = useState(null);
    const [isCalculating, setIsCalculating] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
    const navigate = useNavigate();

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const calculateReimbursement = async () => {
        if (!startDate || !endDate) return;
        setIsCalculating(true);

        try {
            const resp = await fetch('http://localhost:8080/api/calculate-reimbursement', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ startDate, endDate }),
            });

            const body = await (async () => {
                const ct = resp.headers.get('content-type') || '';
                if (ct.includes('application/json')) return await resp.json();
                const text = await resp.text();
                try { return JSON.parse(text); } catch { return { error: text }; }
            })();

            if (!resp.ok) {
                throw new Error(body?.details || body?.error || `HTTP ${resp.status}`);
            }

            // body.totalAmount is a STRING from the backend (exact, unrounded)
            setReimbursementData(body);
        } catch (error) {
            console.error('Fehler bei der Anfrage:', error);
            alert(`Fehler: ${error.message}`);
        } finally {
            setIsCalculating(false);
        }
    };

    const formatDate = (dateString) =>
        new Date(dateString).toLocaleDateString('de-DE', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });

    return (
        <div className="reimbursement-wrapper">
            <header className="header">
                <div className="header-content">
                    <button className="back-button" onClick={() => navigate('/')}>⬅</button>
                    <h1 className="header-title">BROCKHAUS AG - TRIP</h1>
                    <button className="logout-button" onClick={() => navigate('/login')}>🚪 Abmelden</button>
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
                        {isCalculating ? 'Berechnung läuft...' : 'Erstattung berechnen'}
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
                                {/* totalAmount is a string, so no rounding occurs */}
                                <p>€ {reimbursementData.totalAmount}</p>
                            </div>
                        </div>
                        <div className="summary">
                            <p>
                                Zwischen dem {formatDate(startDate)} und {formatDate(endDate)} wurden
                                {' '}{reimbursementData.count} Belege gefunden. Summe:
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
