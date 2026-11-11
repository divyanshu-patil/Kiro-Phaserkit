// React DOM entry point for Graveyard Dash.

import * as React from 'react';
import * as ReactDOM from 'react-dom/client';
import { App } from './App.js';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
