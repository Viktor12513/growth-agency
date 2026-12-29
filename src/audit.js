import './audit.css';
import { resultMail, partnerLink } from './contact-mail.js';

const form = document.getElementById('audit');
const address = document.getElementById('url');
const phrase = document.getElementById('phrase');
const button = form.querySelector('button');
const status = document.getElementById('audit-status');
const report = document.getElementById('report');
const levels = { fix: 'Prioritera', review: 'Se över', ok: 'OK', info: 'Information' };
const number = amount => amount.toLocaleString('sv-SE');
const motion = matchMedia('(prefers-reduced-motion: reduce)');

// All strings from the tested page are text, including titles and URLs.
function el(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function finding(check) {
  const row = el('details', '', 'audit-row ' + check.status);
  const title = el('summary');
  title.append(el('span', check.name), el('span', levels[check.status], 'audit-level'));
  row.append(title, el('p', check.evidence));
  if (check.action) row.append(el('p', check.action, 'audit-action'));
  return row;
}

function preview(data) {
  const box = el('div', '', 'audit-preview');
  box.append(
    el('h4', 'Exempel på sökresultat'),
    el('p', data.url, 'audit-address'),
    el('p', data.title || 'Sidtitel saknas', 'audit-preview-title'),
    el('p', data.description || 'Metabeskrivning saknas.'),
    el('small', 'Visar sidans egna texter. Google kan välja andra formuleringar.')
  );
  return box;
}

function render(data) {
  const { checks } = data;
  const urgent = checks.filter(c => c.status === 'fix');
  const attention = [...urgent, ...checks.filter(c => c.status === 'review')];
  const overview = el('div', '', 'audit-overview');
  const title = el('h3', data.host);
  title.id = 'audit-title';
  overview.append(el('p','Er rapport','label'), title, el('p',data.url,'audit-address'));
  const stats = el('dl');
  for (const [label, value] of [['Kontroller',checks.length],['Ord i HTML',data.wordCount],
    ['Bilder',data.images],['HTML-storlek',number(Math.ceil(data.bytes/1000))+' kB']]) {
    const stat = el('div');
    stat.append(el('dt',label),el('dd',typeof value === 'string' ? value : number(value)));
    stats.append(stat);
  }
  overview.append(stats);
  const content = el('div','','audit-columns');
  const brief = el('div', '', 'audit-brief');
  const count = attention.length;
  brief.append(el('h4',count ? count + (count === 1 ? ' punkt att se över' : ' punkter att se över') : 'Inga tydliga hinder hittades'));
  brief.append(el('p',count ? 'Öppna en punkt för att se vad vi hittade och hur ni kan gå vidare.' :
    'Testa gärna fler sidor. En teknisk kontroll kan inte avgöra hur högt ni syns på Google.'));
  if (data.phraseResult) {
    const match = el('div', '', 'audit-phrase');
    const { phrase: query, matches } = data.phraseResult;
    match.append(el('h4', 'Sökfrasen ”' + query + '”'), el('p', matches.length
      ? 'Finns i ' + new Intl.ListFormat('sv-SE').format(matches) + '.'
      : 'Hittades inte i titel, huvudrubrik, sidtext eller metabeskrivning.'));
    brief.append(match);
  }
  brief.append(preview(data));

  const list = el('div','','audit-list');
  const filters = el('div','','audit-filters');
  filters.setAttribute('role','group');
  filters.setAttribute('aria-label','Vilka kontroller ska visas?');
  const issues = el('button','Att se över (' + count + ')');
  const all = el('button','Alla (' + checks.length + ')');
  issues.disabled = !count;
  filters.append(issues, all);
  const findings = el('div');
  const rows = new Map(checks.map(check => [check, finding(check)]));
  const sections = [...new Set(checks.map(check => check.section))];
  function display(showAll) {
    issues.setAttribute('aria-pressed',String(!showAll));
    all.setAttribute('aria-pressed',String(showAll));
    findings.replaceChildren();
    if (showAll) {
      for (const section of sections) {
        findings.append(el('h4',section));
        for (const check of checks) if (check.section === section) findings.append(rows.get(check));
      }
    } else {
      for (const check of attention) findings.append(rows.get(check));
    }
  }
  if (count) rows.get(attention[0]).open = true;
  display(!count);
  issues.addEventListener('click', () => display(false));
  all.addEventListener('click', () => display(true));
  list.append(filters,findings);
  content.append(brief,list);
  const foot = el('div', '', 'audit-footer');
  const print = el('button', 'Skriv ut eller spara som PDF', 'inline');
  print.addEventListener('click', () => window.print());
  // Avoid changing the filters or disclosure state when printing.
  const printable = el('div', '', 'audit-print');
  for (const check of [...attention, ...checks.filter(c => !attention.includes(c))]) {
    const item = el('div');
    item.append(el('h4',check.name+' · '+levels[check.status]), el('p',check.evidence));
    if (check.action) item.append(el('p',check.action));
    printable.append(item);
  }
  const link = el('a','Ta med sammanfattningen till ett möte','inline');
  link.href = '/kontakt/?source=analys&service=seo';
  const parts = ['Jag vill diskutera analysen av ' + data.url];
  if (phrase.value.trim()) parts.push('Sökfras: ' + phrase.value.trim());
  parts.push(urgent.length + ' att åtgärda och ' + (attention.length - urgent.length) + ' att granska av ' + checks.length + ' kontroller.');
  if (attention.length) parts.push('Att se över: ' + attention.map(c => c.name).join(', ') + '.');
  link.addEventListener('click', () => {
    try { sessionStorage.setItem('pm-recommendation', parts.join('\n')); }
    catch { link.href = '/kontakt/?service=seo'; }
  });
  foot.append(resultMail('Hemsidesanalys', parts),link,print,partnerLink());
  const note = el('p','Rapporten gäller den hämtade sidans HTML och svarshuvuden. Den mäter inte faktisk indexering, sökplaceringar, mobilprestanda eller innehåll som laddas med JavaScript.', 'audit-note');
  report.replaceChildren(overview,content,printable,foot,note);
  report.hidden = false;
  report.focus({ preventScroll: true });
  report.scrollIntoView({ block: 'start', behavior: motion.matches ? 'instant' : 'smooth' });
}

form.addEventListener('input', () => {
  status.textContent = '';
  report.hidden = true;
  report.replaceChildren();
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled) return;
  const url = address.value.trim();
  if (!url) {
    status.textContent = 'Skriv adressen till sidan ni vill testa.';
    address.focus();
    return;
  }
  button.disabled = address.readOnly = phrase.readOnly = true;
  button.textContent = 'Analyserar …';
  report.hidden = true;
  report.replaceChildren();
  status.textContent = 'Hämtar sidan och granskar innehållet …';
  try {
    const response = await fetch('/api/analyze', {
      method:'POST', headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify({ url, phrase: phrase.value.trim() }),
      signal: AbortSignal.timeout(14000),
    });
    const data = await response.json();
    if (!response.ok || !Array.isArray(data.checks)) {
      status.textContent = data.error || 'Kunde inte analysera sidan just nu.';
      return;
    }
    status.textContent = '';
    render(data);
  } catch {
    status.textContent = 'Kunde inte hämta analysen. Försök igen om en stund.';
  } finally {
    button.disabled = address.readOnly = phrase.readOnly = false;
    button.textContent = 'Analysera sidan';
  }
});
