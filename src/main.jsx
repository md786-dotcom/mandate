import { h, render } from 'preact';
import './mods.js';
import { App } from './ui.jsx';
import css from './style.css';
const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
render(h(App), document.getElementById('app'));
