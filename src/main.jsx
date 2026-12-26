import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import './index.css';

// Tags the server put in the HTML for crawlers; <Seo> on each page takes over from here.
document.head.querySelectorAll('[data-ssr]').forEach((n) => n.remove());

// The mouse wheel over a focused number field changes its value (weight, stock, fees…).
// Drop the focus instead, so the wheel scrolls the page and the number stays as typed.
document.addEventListener(
  'wheel',
  (e) => {
    const el = e.target;
    if (el instanceof HTMLInputElement && el.type === 'number' && el === document.activeElement) el.blur();
  },
  { passive: true },
);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
