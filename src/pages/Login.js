import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './Login.css';

const Login = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: ''
  });

  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();
    // TODO: auth logic (API) can go here
    navigate('/');
  };

  const handleInputChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  return (
      <div className="login-page">
        {/* Full-width header bar */}
        <header className="login-header-bar" role="banner" aria-label="Login Header">
          <div className="login-header-inner">
            <div className="login-brand">
              <img
                  src="/brockhaus_ag_logo.ico"
                  alt="BROCKHAUS AG Logo"
                  className="icon-brand"
              />
              <div className="brand-text">
                <h1 className="brand-title">BROCKHAUS AG</h1>
                <p className="brand-subtitle">TRIP</p>
              </div>
            </div>

            <h2 className="header-title">{isLogin ? 'Anmelden' : 'Registrieren'}</h2>
          </div>
        </header>

        {/* Main area centers paragraph + card */}
        <main className="login-main" role="main">
          <div className="center-stack">
            {/* Centered paragraph */}
            <p className="header-subtext">
              {isLogin
                  ? 'Melden Sie sich bei Ihrem Konto an'
                  : 'Erstellen Sie Ihr neues Konto'}
            </p>

            {/* Card */}
            <div className="login-box" role="region" aria-label="Login Form">
              <form onSubmit={handleSubmit} className="login-form">
                {!isLogin && (
                    <div className="form-row">
                      <div className="form-field">
                        <label htmlFor="firstName">Vorname</label>
                        <input
                            id="firstName"
                            name="firstName"
                            type="text"
                            value={formData.firstName}
                            onChange={handleInputChange}
                            autoComplete="given-name"
                            required
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="lastName">Nachname</label>
                        <input
                            id="lastName"
                            name="lastName"
                            type="text"
                            value={formData.lastName}
                            onChange={handleInputChange}
                            autoComplete="family-name"
                            required
                        />
                      </div>
                    </div>
                )}

                <div className="form-field">
                  <label htmlFor="email">E-Mail-Adresse</label>
                  <input
                      id="email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      required
                      placeholder="ihre.email@brockhaus.de"
                      autoComplete="email"
                      inputMode="email"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="password">Passwort</label>
                  <div className="password-wrapper">
                    <input
                        id="password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        value={formData.password}
                        onChange={handleInputChange}
                        required
                        autoComplete={isLogin ? 'current-password' : 'new-password'}
                    />
                    <button
                        type="button"
                        aria-label={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                        onClick={() => setShowPassword(!showPassword)}
                        className="password-toggle"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {!isLogin && (
                    <div className="form-field">
                      <label htmlFor="confirmPassword">Passwort bestätigen</label>
                      <input
                          id="confirmPassword"
                          name="confirmPassword"
                          type="password"
                          value={formData.confirmPassword}
                          onChange={handleInputChange}
                          required
                          autoComplete="new-password"
                      />
                    </div>
                )}

                <button type="submit" className="submit-btn">
                  {isLogin ? 'Anmelden' : 'Registrieren'}
                </button>
              </form>

              <div className="login-toggle">
                <button
                    type="button"
                    onClick={() => setIsLogin(!isLogin)}
                    className="toggle-link"
                >
                  {isLogin
                      ? 'Noch kein Konto? Hier registrieren'
                      : 'Bereits ein Konto? Hier anmelden'}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
  );
};

export default Login;