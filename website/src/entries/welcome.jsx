import { createRoot } from 'react-dom/client';
import '../styles.css';
import '../welcome.css';
import { Welcome } from '../pages/Welcome.jsx';

createRoot(document.getElementById('root')).render(<Welcome />);
