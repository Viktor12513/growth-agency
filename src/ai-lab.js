import { examples } from './data/ai-examples.js';
import { duration, formats, meetingBrief, pilotPlan, preview, promptText, selection, tasks, timeEstimate } from './ai-flows.js';
import './ai-signal.js';

const byId = id => document.getElementById('ai-' + id);
const params = new URLSearchParams(location.search);
const state = selection(params);
const picker = byId('trade');
const buttons = document.querySelectorAll('button[data-task]');
const change = byId('change');
const sliders = ['count','before','after'].map(byId);
const inputs = new Map();
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const tone = byId('tone');
const format = byId('format');
const rule = byId('rule');
const instructions = new Map();
let previousTask;

function updatePrompt() {
  const options = { tone: tone.value, format: format.value, rule: rule.value };
  instructions.set(state.task, options);
  byId('prompt-text').textContent = promptText(state.industry, state.task, change.checked, options);
  byId('copied').textContent = '';
}

function showTime() {
  const values = sliders.map(input => input.valueAsNumber);
  const [count,before,after] = values;
  inputs.set(state.task, values);
  const { today, future, delta, annual } = timeEstimate(count, before, after);
  const max = Math.max(today, future, 1);
  byId('choice').textContent = state.industry + ' · ' + tasks[state.task].label;
  byId('volume').textContent = 'Antal ' + tasks[state.task].unit + ' per månad';
  sliders.forEach((slider, i) => {
    const unit = i ? ' min' : ' st';
    document.getElementById(slider.id + '-value').textContent = values[i] + unit;
    slider.setAttribute('aria-valuetext', values[i] + unit);
    slider.style.setProperty('--extent', (values[i] - slider.min) / (slider.max - slider.min) * 100 + '%');
  });
  byId('today').textContent = duration(today);
  byId('tomorrow').textContent = duration(future);
  byId('bar-before').style.width = today / max * 100 + '%';
  byId('bar-after').style.width = future / max * 100 + '%';
  byId('outcome').textContent = delta < 0 ? 'Extra tid per månad' : 'Möjlig tidsvinst per månad';
  byId('saving').textContent = duration(Math.abs(delta));
  byId('year').textContent = !delta ? 'Ingen skillnad i detta exempel' :
    duration(Math.abs(annual)) + (delta < 0 ? ' mer' : ' mindre') + ' på ett år vid samma volym';
  byId('guidance').textContent = count === 0 ? 'Välj hur många uppgifter ni har under en typisk månad.' :
    delta <= 0 ? 'Med de här värdena sparar ni ingen tid. Prova ett annat arbetsmoment innan ni investerar i en lösning.' :
    'Ett räkneexempel med era antaganden. Tid för att bygga och underhålla lösningen tillkommer.';
  const brief = new URLSearchParams({
    service: 'automation', source: 'ai-labbet', bransch: examples[state.industry].id,
    uppgift: state.task, antal: count, fore: before, efter: after,
  });
  byId('contact').href = '/kontakt/?' + brief + '#contact-form';
  byId('email').href = 'mailto:albin@plasmamedia.se?subject=' + encodeURIComponent('AI-labbet för ' + state.industry) +
    '&body=' + encodeURIComponent(meetingBrief(brief));
}

function render(animate = true) {
  const { industry, task } = state;
  const item = preview(industry, task, change.checked);
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.task === task));
  const image = '/images/insikter/' + examples[industry].photo;
  const photo = byId('photo');
  const srcset = image + '-640.webp 640w, ' + image + '.webp 1440w';
  if (photo.getAttribute('srcset') !== srcset) {
    photo.sizes = '(max-width: 760px) 94vw, 42vw';
    photo.srcset = srcset;
    photo.src = image + '-640.webp';
  }
  for (const key of ['origin','event','status','result','review']) byId(key).textContent = item[key];
  byId('input').textContent = '”' + item.input + '”';
  byId('branch-label').textContent = item.toggle;
  if (animate && !reduce.matches) {
    byId('output').animate([{opacity: .45, transform:'translateY(6px)'}, {opacity:1,transform:'none'}], {duration:370});
  }
  if (previousTask !== task) {
    const saved = instructions.get(task);
    format.replaceChildren(...Object.keys(formats(task)).map(name => new Option(name, name)));
    if (saved) format.value = saved.format;
    tone.value = saved?.tone || 'personlig';
    rule.value = saved?.rule || '';
    const values = inputs.get(task) || tasks[task].times;
    sliders.forEach((slider, i) => slider.value = values[i]);
    previousTask = task;
  }
  updatePrompt();
  showTime();
}

picker.replaceChildren(...Object.keys(examples).sort((a,b) => a.localeCompare(b,'sv')).map(name => new Option(name,name)));
picker.disabled = false;
picker.value = state.industry;
change.checked = params.get('andring') === '1';
render(false);

function updateLink() {
  const url = new URL(location.href);
  url.searchParams.set('bransch', examples[state.industry].id);
  url.searchParams.set('uppgift', state.task);
  if (change.checked) url.searchParams.set('andring', '1');
  else url.searchParams.delete('andring');
  history.replaceState(null, '', url);
}

function choose(industry, task) {
  if (state.industry === industry && state.task === task) return;
  state.industry = industry;
  state.task = task;
  change.checked = false;
  render();
  updateLink();
}
picker.addEventListener('change', () => choose(picker.value, state.task));
for (const button of buttons) button.addEventListener('click', () => choose(state.industry,button.dataset.task));
change.addEventListener('change', () => {
  render();
  updateLink();
});
for (const control of [tone,format,rule]) control.addEventListener('input', updatePrompt);
byId('download').addEventListener('click', () => {
  const plan = pilotPlan(state.industry, state.task, inputs.get(state.task), byId('prompt-text').textContent);
  const file = URL.createObjectURL(new Blob([plan], {type:'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = file;
  link.download = 'plasma-ai-' + examples[state.industry].id + '-' + state.task + '.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(file), 10000);
});
sliders.forEach(input => input.addEventListener('input', showTime));
byId('reset').addEventListener('click', () => {
  sliders.forEach((slider,i) => slider.value = tasks[state.task].times[i]);
  showTime();
});
byId('copy').addEventListener('click', async () => {
  const prompt = byId('prompt-text');
  try {
    await navigator.clipboard.writeText(prompt.textContent);
    byId('copied').textContent = 'Instruktionen är kopierad.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(prompt);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    byId('copied').textContent = 'Texten är markerad. Kopiera den från menyn eller med tangentbordet.';
  }
});
