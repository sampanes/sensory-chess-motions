import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './ui/App.tsx';
import { Card } from './ui/Card.tsx';
import { Maker } from './ui/Maker.tsx';
import { registerOffline } from './ui/offline.ts';
import { watchScreen } from './ui/screenMode.ts';
import { applySenses } from './ui/senses.ts';
import { SharedPuzzle } from './ui/SharedPuzzle.tsx';

registerOffline();
watchScreen();
applySenses();

const params = new URLSearchParams(window.location.search);
// A link whose #part got lost on the way (some apps drop it) can say where to go instead: ?go=lab/help.
const goTo = params.get('go');
if (goTo) window.history.replaceState(null, '', `${window.location.pathname}#/${goTo.replace(/^[#/]+/, '')}`);
const shared = params.get('p');
const maker = params.has('maker');
const card = params.has('card');

if (!maker && !card) {
  // iOS Safari ignores touch-action for pinch zoom; a toddler's pinch should
  // never shrink or blow up a kid screen. Grown-ups still need to zoom text.
  document.addEventListener('gesturestart', (e) => {
    if (e.target instanceof Element && e.target.closest('.screen')) e.preventDefault();
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {card ? <Card /> : maker ? <Maker /> : shared !== null ? <SharedPuzzle code={shared} /> : <App />}
  </StrictMode>,
);
