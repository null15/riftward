import '@/ui/styles.css';
import { startGame } from './game';

const root = document.getElementById('app');
if (!root) throw new Error('missing #app element');
startGame(root);
