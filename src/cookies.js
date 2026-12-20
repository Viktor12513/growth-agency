const panel = document.getElementById('pm-cookies');
const settings = document.getElementById('pm-cookie-settings');
const storageKey = 'pm-statistics';
const disabled = 'ga-disable-G-ML4E8DFP54';
let requested = false;
let returnFocus = false;

function readChoice() {
  try { return localStorage.getItem(storageKey); }
  catch { return null; }
}

function clearStatistics() {
  try {
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.split('=')[0].trim();
      if (!/^_ga($|_)/.test(name)) continue;
      const expired = name + '=; Max-Age=0; path=/';
      document.cookie = expired;
      document.cookie = expired + '; domain=' + location.hostname;
      if (location.hostname.endsWith('.plasmamedia.se')) document.cookie = expired + '; domain=plasmamedia.se';
    }
  } catch { /* The browser may block access to cookies. */ }
}

function applyChoice(choice) {
  const allowed = choice === 'yes' && import.meta.env.PROD && !location.pathname.startsWith('/kundportal');
  window[disabled] = !allowed;
  if (choice !== 'yes') clearStatistics();
  if (allowed && !requested) {
    requested = true;
    const script = document.createElement('script');
    script.src = '/assets/analytics.js';
    script.onload = () => { if (!window.gtag) requested = false; };
    script.onerror = () => { requested = false; };
    document.head.appendChild(script);
  }
  settings.textContent = choice === 'yes' ? 'Kakval · Statistik på' : choice === 'no' ? 'Kakval · Statistik av' : 'Ändra kakval';
  showPanel(choice !== 'yes' && choice !== 'no');
}

function showPanel(visible) {
  panel.hidden = !visible;
  settings.setAttribute('aria-expanded', String(visible));
  if (!visible && returnFocus) settings.focus({preventScroll:true});
  if (!visible) returnFocus = false;
}

if (panel && settings) {
  applyChoice(readChoice());
  for (const button of panel.querySelectorAll('button[data-choice]')) {
    button.addEventListener('click', () => {
      const choice = button.dataset.choice;
      try { localStorage.setItem(storageKey, choice); }
      catch { /* The choice still applies on this page. */ }
      applyChoice(choice);
    });
  }
  settings.addEventListener('click', () => {
    returnFocus = true;
    showPanel(true);
    document.getElementById('pm-cookie-heading').focus({preventScroll:true});
  });
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') showPanel(false);
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) applyChoice(readChoice());
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) applyChoice(readChoice());
  });
}
