import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/globals.css';

// Recover seamlessly when an open tab hits stale hashed assets after a new deployment
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const lastReload = Number(sessionStorage.getItem('kv_chunk_reload_at') || 0);
    if (Date.now() - lastReload > 15000) {
      sessionStorage.setItem('kv_chunk_reload_at', String(Date.now()));
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
