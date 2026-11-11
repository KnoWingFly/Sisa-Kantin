// A clearly visible keyboard focus ring for every control (the browser default is 1px).
// :focus-visible keeps it off for mouse and touch presses. The color comes from the theme
// through the --focus-ring variable that ThemeProvider sets on <html>.
const STYLE_ID = 'app-focus-style';

if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `:focus-visible { outline: 2px solid var(--focus-ring) !important; outline-offset: 2px; }
/* Text inputs draw their own focus state (border or the floating-label ink); the native blue
   ring would double it. */
input:focus-visible, textarea:focus-visible { outline: none !important; }`;
  document.head.appendChild(style);
}

export {};
