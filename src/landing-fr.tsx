import React from 'react';
import { createRoot } from 'react-dom/client';
import './landing.css';
import { LandingPage } from './landing/LandingPage';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<LandingPage lang="fr" />);
}
