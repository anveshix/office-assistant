import {Component, StrictMode, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './fonts';
import './index.css';
import {initStore, setStoreErrorHandler} from './lib/store';
import {toast} from './ui';
import {OfficeGate} from './studio/OfficeGate';

/** A fault on one screen must not leave a blank page: saved work is intact and a reload brings it back. */
class Fault extends Component<{children: ReactNode}, {msg: string}> {
  state = {msg: ''};
  static getDerivedStateFromError = (e: unknown) => ({msg: String((e as Error)?.message ?? e)});
  render() {
    if (!this.state.msg) return this.props.children;
    return (
      <div role="alert" style={{padding: 32, fontFamily: 'sans-serif'}}>
        <p>ऐप में त्रुटि हुई। सहेजे पत्र और पंजी सुरक्षित हैं। (Something went wrong. Saved letters and registers are safe.)</p>
        <p><button onClick={() => location.reload()} style={{padding: '8px 16px', border: '1px solid #555', borderRadius: 8}}>फिर खोलें (Reload)</button></p>
        <small>{this.state.msg}</small>
      </div>
    );
  }
}

const root = createRoot(document.getElementById('root')!);
setStoreErrorHandler(m => toast(m, true));
initStore().then(
  () => root.render(<StrictMode><Fault><OfficeGate><App /></OfficeGate></Fault></StrictMode>),
  // Never run on an unsaved in-memory copy: work would vanish on reload.
  e => root.render(<p style={{padding: 32, fontFamily: 'sans-serif'}}>इस ब्राउज़र में डेटा संग्रह बंद है, इसलिए ऐप नहीं खुला। निजी/Incognito विंडो बंद कर सामान्य विंडो में खोलें। (Browser storage is unavailable: open the app in a normal, non-private window.) {String(e?.message ?? e)}</p>),
);
