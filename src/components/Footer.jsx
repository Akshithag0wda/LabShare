import React from 'react';
import { Link } from 'react-router-dom';
import { PROJECT_INFO } from '../lib/constants';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-simple-top">
          <div className="brand-logo" style={{ color: '#FFFFFF' }}>
            <img src="/images/logo.svg" alt="LabShare" />
            <span>{PROJECT_INFO.projectName}</span>
          </div>

          <nav className="footer-nav" aria-label="Footer Navigation">
            <Link to="/">Home</Link>
            <Link to="/equipment">Equipment</Link>
            <Link to="/about">About</Link>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </nav>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {PROJECT_INFO.projectName} – {PROJECT_INFO.projectTitle}.
          </span>
        </div>
      </div>
    </footer>
  );
}
