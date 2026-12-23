import './lib/theme-init';
import './lib/react-mode';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { bootstrapApp } from './lib/app-store';
import '../../public/css/app.css';
import '../../public/css/ege.css';
import '../../public/css/workspace.css';
import '../../public/css/design-v2.css';
import './styles/app.css';
import './styles/polish.css';
import './styles/annotator.css';
import { initJelly } from './lib/jelly';

initJelly();

const root = document.getElementById('app');
if (!root) throw new Error('Root element #app is missing');

bootstrapApp().finally(() => {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
});
