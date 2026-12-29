import { renderDashboard, metrics } from './report-dashboard.js';
// Each file has an independent random key. Neither the file nor the key
// is sent to a server. The first 12 bytes hold the AES-GCM nonce.
const encoder = new TextEncoder();
const reader = document.getElementById('open-report');
const creator = document.getElementById('create-report');
const report = document.getElementById('client-report');

if (creator) {
  const panel = creator.querySelector('#manual-metrics');
  for (const [name, label, currency] of metrics) {
    const row = document.createElement('label');
    row.textContent = label;
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.step = currency ? '0.01' : '1';
    input.name = name;
    row.append(input);
    panel.append(row);
  }
  const result = creator.querySelector('[role=status]');
  let download;
  creator.addEventListener('input', () => {
    if (download) URL.revokeObjectURL(download);
    result.replaceChildren();
  });
  creator.addEventListener('submit', async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(creator));
    const button = creator.querySelector('button');
    button.disabled = true;
    try {
      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(data)));
      const code = (await crypto.subtle.exportKey('jwk', key)).k;
      if (download) URL.revokeObjectURL(download);
      download = URL.createObjectURL(new Blob([iv, cipher]));
      const save = document.createElement('a');
      save.href = download;
      save.download = 'Plasma-Media-' + data.period + '.plasma';
      save.textContent = 'Ladda ner rapportfilen';
      save.className = 'inline';
      const field = document.createElement('input');
      field.readOnly = true;
      field.value = code;
      field.setAttribute('aria-label', 'Rapportkod');
      field.addEventListener('click', () => field.select());
      result.replaceChildren('Rapportkod till den skapade filen', field, save);
    } catch {
      result.textContent = 'Rapporten kunde inte skapas. Använd en säker anslutning och försök igen.';
    } finally {
      button.disabled = false;
    }
  });
}

const intro = document.getElementById('report-intro');
reader.addEventListener('submit', async event => {
  event.preventDefault();
  const error = reader.querySelector('[role=status]');
  const file = reader.elements.report.files[0];
  const code = reader.elements.key.value.trim();
  const body = report.querySelector('div');
  try {
    if (!file || file.size > 64000 || !/^[A-Za-z0-9_-]{43}$/.test(code)) throw new Error();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const key = await crypto.subtle.importKey('jwk', { kty: 'oct', k: code }, 'AES-GCM', false, ['decrypt']);
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
    const data = JSON.parse(new TextDecoder().decode(decrypted));
    if (!data.company || !data.period || !data.work) throw new Error();
    renderDashboard(body, data);
    intro.hidden = true;
    reader.reset();
    error.textContent = '';
    reader.hidden = true;
    report.hidden = false;
    body.querySelector('h2').focus();
  } catch {
    error.textContent = 'Rapporten kunde inte öppnas. Kontrollera filen och koden.';
  }
});
function closeReport() {
  report.querySelector('div').replaceChildren();
  report.hidden = true;
  intro.hidden = false;
  reader.hidden = false;
}
report.querySelector('button').addEventListener('click', () => {
  closeReport();
  reader.elements.report.focus();
});
window.addEventListener('pagehide', closeReport);
