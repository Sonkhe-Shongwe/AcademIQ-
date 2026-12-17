import './styles/tokens.css';
import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyTheme, readSavedTheme } from './components/CommandPalette';
import type { V2State } from './types';

applyTheme(readSavedTheme());

function readInitialState(): V2State | null {
  const el = document.getElementById('academiq-v2-state') as HTMLTemplateElement | null;
  const raw = el?.content?.textContent ?? el?.textContent ?? '';
  if (!raw) return null;
  try {
    return JSON.parse(raw) as V2State;
  } catch {
    return null;
  }
}

const rootEl = document.getElementById('app-root');
const initialState = readInitialState();

if (rootEl && initialState) {
  createRoot(rootEl).render(
    <StrictMode>
      <App state={initialState} />
    </StrictMode>
  );
}
