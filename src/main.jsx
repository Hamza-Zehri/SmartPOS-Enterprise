import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/index.css';
import { Toaster } from 'react-hot-toast';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <Toaster position="top-right" toastOptions={{ duration: 3000, style: { background: 'var(--card, #fff)', color: 'var(--foreground, #0f172a)', border: '1px solid var(--border, #e2e8f0)', fontSize: '13px', borderRadius: '12px' } }} />
  </React.StrictMode>
);
