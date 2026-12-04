import { createRoot } from 'react-dom/client';
import '../styles.css';
import { ToastProvider } from '../components/index.js';
import { App } from './App.jsx';
createRoot(document.getElementById('root')).render(<ToastProvider><App /></ToastProvider>);
