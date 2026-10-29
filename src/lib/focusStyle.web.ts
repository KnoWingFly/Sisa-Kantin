import { colors } from '@/theme';

// A clearly visible keyboard focus ring for every control (the browser default is
// 1 px). :focus-visible keeps it off for mouse and touch presses.
const STYLE_ID = 'app-focus-style';

if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `:focus-visible { outline: 3px solid ${colors.focus} !important; outline-offset: 2px; }`;
  document.head.appendChild(style);
}

export {};
