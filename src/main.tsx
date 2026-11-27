import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { PinlineProvider } from './state/PinlineContext';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <PinlineProvider>
      <App />
    </PinlineProvider>
  </React.StrictMode>,
);
