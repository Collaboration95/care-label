import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { Stage } from './stage/Stage';
import './styles.css';

const isStage = new URLSearchParams(window.location.search).get('stage') === '1';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isStage ? <Stage /> : <App />}
  </StrictMode>,
);
