import { createRoot } from 'react-dom/client';
import '../styles.css';
import { ToastProvider } from '../components/index.js';
import { Panel } from './Panel.jsx';
createRoot(document.getElementById('root')).render(<ToastProvider><Panel /></ToastProvider>);
