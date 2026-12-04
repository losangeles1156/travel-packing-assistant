import React from 'react';
import ReactDOM from 'react-dom/client';
// Open-source fonts (SIL OFL) served from the app itself, sliced by character range so only used glyphs download.
import '@fontsource/noto-sans-tc/400.css';
import '@fontsource/noto-sans-tc/500.css';
import '@fontsource/noto-sans-tc/700.css';
import '@fontsource/noto-serif-tc/600.css';
import '@fontsource/noto-serif-tc/700.css';
import '@fontsource-variable/inter';
import './app.css';
import App from './App';
import StorageGate from './components/StorageGate';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <StorageGate><App /></StorageGate>
  </React.StrictMode>
);