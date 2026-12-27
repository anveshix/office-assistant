import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './fonts';
import './index.css';
import {initStore, setStoreErrorHandler} from './lib/store';
import {toast} from './ui';

const root = createRoot(document.getElementById('root')!);
setStoreErrorHandler(m => toast(m, true));
initStore().then(
  () => root.render(<StrictMode><App /></StrictMode>),
  // Never run on an unsaved in-memory copy: work would vanish on reload.
  e => root.render(<p style={{padding: 32, fontFamily: 'sans-serif'}}>इस ब्राउज़र में डेटा संग्रह बंद है, इसलिए ऐप नहीं खुला। निजी/Incognito विंडो बंद कर सामान्य विंडो में खोलें। (Browser storage is unavailable: open the app in a normal, non-private window.) {String(e?.message ?? e)}</p>),
);
