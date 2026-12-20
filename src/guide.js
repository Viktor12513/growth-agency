import { advise, contextLabels } from './advisor.js';
import { applyEstimate, readEstimate } from './returns.js';
import './guide.css';

const byId = id=>document.getElementById(id);
const reply = byId('reply');
const form = byId('guide');
const field = byId('question');
const history = byId('guide-history');
const followups = byId('guide-next');
const examples = byId('guide-examples');
const controls = document.querySelector('.guide-tools');
const intro = document.querySelector('.guide-intro > p:not(.label)');
let context = {}, current, articles, generation = 0;

function node(tag,text,className) {
  const part = document.createElement(tag);
  part.textContent = text;
  if (className) part.className = className;
  return part;
}

function remember() {
  const item = node('details','');
  item.append(node('summary', current.question), node('h3',current.title), node('p',current.intro));
  for (const step of current.steps) item.append(node('p',step));
  history.firstElementChild.after(item);
  history.hidden = false;
  history.open = false;
}

const explain = node('button','Låt Fråga Plasma förklara siffrorna','inline explain-return');
explain.type = 'button';
byId('discuss-return').after(explain);
explain.addEventListener('click',()=>ask('Tolka min kalkyl'));

async function ask(question) {
  if (!question.trim()) {
    field.focus();
    return;
  }
  const id = ++generation;
  form.setAttribute('aria-busy','true');
  // Load the public guide text on first use. Never put the question in a request.
  try { articles ??= (await import('virtual:plasma-guides')).default; }
  catch { /* The sector, pricing and calculator advice works offline too. */ }
  if (generation !== id) return;
  form.removeAttribute('aria-busy');
  const answer = advise(question,context,readEstimate(),articles);
  if (current) remember();
  current = {...answer,question};
  context = answer.context;
  byId('guide-context').textContent = contextLabels(context).join(' · ') || 'Ert samtal';
  controls.hidden = false;
  examples.hidden = intro.hidden = true;
  field.value = '';
  field.placeholder = 'Vad vill ni veta mer om?';
  form.querySelector('label').textContent = 'Ställ en följdfråga';
  const list = node('ol','');
  for (const step of answer.steps) list.append(node('li',step));
  reply.replaceChildren(node('p',question,'guide-asked'),node('h3',answer.title),node('p',answer.intro));
  if (answer.steps.length) reply.append(list);
  const [label,url] = answer.link;
  const link = node('a',label,'inline');
  link.href = url;
  reply.append(link);
  if (answer.values) {
    const apply = node('button','Använd i kalkylatorn','inline');
    apply.type = 'button';
    apply.addEventListener('click',()=>{
      applyEstimate(answer.values);
      location.hash = 'kalkyl';
    });
    reply.append(apply);
  }
  followups.replaceChildren(...answer.suggestions.map(text=>node('button',text)));
  const top = controls.getBoundingClientRect().top;
  if (top < 24 || top > window.innerHeight * .35) controls.scrollIntoView({block:'start'});
  reply.focus({preventScroll:true});
}

for (const el of [examples,followups]) {
  el.addEventListener('click',event=>{
    const button = event.target.closest('button');
    if (button) ask(button.textContent);
  });
}
form.addEventListener('submit',event=>{
  event.preventDefault();
  ask(field.value.trim());
});
field.addEventListener('keydown',event=>{
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    form.requestSubmit();
  }
});

byId('guide-clear').addEventListener('click',()=>{
  generation++;
  context = {};
  current = null;
  controls.hidden = history.hidden = true;
  intro.hidden = examples.hidden = false;
  history.replaceChildren(history.firstElementChild);
  history.open = false;
  reply.replaceChildren();
  followups.replaceChildren();
  byId('guide-context').textContent = '';
  form.removeAttribute('aria-busy');
  form.reset();
  field.placeholder = 'Vi är elektriker i Örebro. Vilka sökord ska vi satsa på?';
  form.querySelector('label').textContent = 'Vad undrar du?';
  field.focus();
});
