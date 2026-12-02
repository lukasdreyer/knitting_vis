import './app/app.css';
import { mountApp } from './app';
import { createRenderer } from './render3d';

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Missing #app element');

mountApp(root, { createRenderer });
