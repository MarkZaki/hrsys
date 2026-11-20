import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PreferencesProvider } from './context/PreferencesContext';
import App from './App';
import 'leaflet/dist/leaflet.css';
import './styles.css';
import './i18n';

const root = createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    <PreferencesProvider>
      <AuthProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthProvider>
    </PreferencesProvider>
  </React.StrictMode>
);
