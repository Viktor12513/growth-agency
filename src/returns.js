import { estimate, money, format } from './marketing-math.js';
import { feeOptions } from './agency-fees.js';
import { resultDraft } from './contact-mail.js';
import './returns.css';

const form = document.getElementById('return-form');
const sliders = [...form.querySelectorAll('input[type=range]')];
const set = (id, value) => { document.getElementById(id).textContent = value; };
const websiteToggle = document.getElementById('include-website');
const websitePrice = form.elements.websiteAnnual;
const mail = document.getElementById('mail-return');
export function readEstimate() {
  if (!form.checkValidity()) return null;
  const fields = Object.fromEntries([...new FormData(form)].map(([key,v]) => [key, Number(v)]));
  return { websiteAnnual: 0, ...fields };
}
let current;

const feeInput = form.elements.budget;
const lower = document.getElementById('fee-lower');
const higher = document.getElementById('fee-higher');
const feeNote = document.getElementById('fee-note');
let shownFee;

function updateFeeGuide() {
  const amount = feeInput.validity.valid ? feeInput.valueAsNumber : NaN;
  const { level, previous, next } = feeOptions(amount);
  if (!shownFee || level !== shownFee.level) {
    set('fee-title', level?.title ?? 'Kontrollera byråarvodet');
    set('fee-description', level?.description ?? 'Ange ett belopp mellan ' + money(Number(feeInput.min)) + ' och ' + money(Number(feeInput.max)) + ' i hela kronor.');
    feeNote.hidden = !level || level.published === true;
  }
  if (shownFee && previous === shownFee.previous && next === shownFee.next) return;
  shownFee = { level, previous, next };
  for (const [button, target, label] of [[lower, previous, 'Lägre arvode'], [higher, next, 'Högre arvode']]) {
    button.disabled = !target;
    const text = target ? 'Visa upplägg för ' + money(target.amount) + ' per månad' : label;
    button.setAttribute('aria-label', text);
    button.title = text;
    button.value = target?.amount ?? '';
  }
}

for (const button of [lower, higher]) {
  button.addEventListener('click', () => {
    feeInput.value = button.value;
    update();
  });
}
form.querySelector('.fee-steps').hidden = false;

function update() {
  updateFeeGuide();
  const includeWebsite = websiteToggle.checked;
  websitePrice.disabled = !includeWebsite;
  document.getElementById('website-controls').hidden = !includeWebsite;
  document.getElementById('website-row').hidden = !includeWebsite;
  document.getElementById('total-row').hidden = !includeWebsite;
  current = readEstimate();
  const valid = current !== null;
  const link = document.getElementById('discuss-return');
  const live = form.querySelector('.return-live strong');
  live.textContent = 'Saknas';
  link.hidden = mail.hidden = !valid;
  document.querySelector('.return-summary').classList.toggle('incomplete', !valid);
  if (!valid) {
    mail.removeAttribute('href');
    set('net', 'Saknas');
    set('roi', 'Kontrollera det markerade värdet.');
    set('margin-example','');
    set('website-monthly', websitePrice.validity.valid ? '' : 'Välj ett årspris mellan 15 000 och 25 000 kr.');
    return;
  }
  for (const range of sliders) {
    if (form.elements[range.dataset.field].disabled) continue;
    const n = current[range.dataset.field];
    range.max = Math.max(n, Number(range.dataset.limit));
    range.step = (n - range.min) % range.dataset.increment ? 1 : range.dataset.increment;
    range.value = n;
    range.style.setProperty('--fill', 100 * (n - range.min) / (range.max - range.min) + '%');
    range.setAttribute('aria-valuetext', format(n) + ' ' + range.dataset.unit);
  }
  const r = estimate(current);
  mail.href = resultDraft('Avkastningskalkyl', calculationSummary(r));
  set('margin-example', 'Av ' + money(current.value) + ' blir då ' + money(r.perJob) + ' kvar.');
  set('net-label',r.net < 0 ? 'Underskott efter marknadsföring' : 'Kvar efter marknadsföring');
  set('net',money(r.net));
  live.textContent = money(r.net);
  set('roi',format(r.roi, 1) + ' % avkastning på marknadsföringen');
  set('won',format(r.won));
  set('sales',money(r.sales));
  set('variable',money(r.gross-r.sales));
  set('gross',money(r.gross));
  set('spend',money(-(current.budget + current.ads)));
  if (includeWebsite) {
    set('website-monthly', money(current.websiteAnnual) + ' per år blir ' + money(r.websiteMonthly) + ' i månaden.');
    set('website-cost',money(-r.websiteMonthly));
    set('total-spend',money(r.cost));
  }
  set('break-even',!r.jobs ? 'När inget blir kvar av uppdraget kan ni inte täcka marknadsföringen.' :
    'Ni behöver ' + format(r.jobs) + (r.jobs === 1 ? ' vunnet uppdrag.' : ' vunna uppdrag.') +
    (r.inquiries ? ' Med ' + current.rate + ' % konvertering motsvarar det cirka ' + format(r.inquiries) + (r.inquiries === 1 ? ' lead.' : ' leads.') :
      ' Vid 0 % konvertering blir inga förfrågningar till uppdrag.'));
}

for (const range of sliders) {
  range.dataset.limit = range.max;
  range.dataset.increment = range.step;
  range.addEventListener('input', () => { form.elements[range.dataset.field].value = range.value; });
}
form.addEventListener('input',update);
form.addEventListener('submit',e=>e.preventDefault());
form.addEventListener('reset',()=>requestAnimationFrame(update));

function calculationSummary(result) {
  const { value,margin,leads,rate,budget,ads,websiteAnnual } = current;
  const note = [
    'Jag vill diskutera vår månadskalkyl.',
    'Snittvärde ' + money(value) + ' och täckningsgrad ' + margin + ' %.',
    leads + ' leads per månad, varav ' + rate + ' % blir kunder.',
    'Byråarvode ' + money(budget) + ' och annonsbudget ' + money(ads) + '.'
  ];
  if (websiteAnnual) note.push('Hemsida på abonnemang för ' + money(websiteAnnual) + ' per år, motsvarande ' + money(result.websiteMonthly) + ' per månad.');
  note.push('Beräknat resultat efter marknadsföring: ' + money(result.net) + ' per månad.');
  return note;
}

document.getElementById('discuss-return').addEventListener('click', event => {
  try { sessionStorage.setItem('pm-recommendation', calculationSummary(estimate(current)).join('\n')); }
  catch { event.currentTarget.href = '/kontakt/?service=paket'; }
});

export function applyEstimate(changes) {
  if (Number.isFinite(changes.websiteAnnual)) websiteToggle.checked = changes.websiteAnnual > 0;
  for (const range of sliders) {
    const key = range.dataset.field;
    if (key === 'websiteAnnual' && !websiteToggle.checked) continue;
    if (Number.isFinite(changes[key])) form.elements[key].value = changes[key];
  }
  update();
}
update();
