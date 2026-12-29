import { aiReport, comparePages, mapsReport, mapsUrl, question, website } from './visibility-reports.js';
import { resultMail, partnerLink } from './contact-mail.js';

const form = document.getElementById('visibility-form');
const mode = form.dataset.analysis;
const button = form.querySelector('button[type=submit]');
const sample = document.getElementById('sample');
const panel = document.getElementById('visibility-report');
const status = document.getElementById('visibility-status');
const initial = button.textContent;
const labels = {
  konkurrentanalys: 'Konkurrentanalys',
  'ai-synlighet': 'AI-synlighetsanalys',
  'google-maps': 'Google Maps-analys',
};
const node = (tag, content, style = '') => {
  const item = document.createElement(tag);
  item.textContent = content;
  item.className = style;
  return item;
};

function render(report, demo = false) {
  const label = node('span', demo ? 'Exempelrapport · Fiktiva uppgifter' : labels[mode] + ' · ' + new Date().toLocaleDateString('sv-SE'), 'label');
  const body = node('div','','visibility-body');
  body.append(node('h2',report.title),node('p',report.intro));
  if (report.rows.length) {
    const table = document.createElement('table');
    const header = table.createTHead().insertRow();
    for (const name of report.headers) {
      const col = node('th',name);
      col.scope = 'col';
      header.append(col);
    }
    const group = table.createTBody();
    for (const [title,first,second] of report.rows) {
      const row = group.insertRow();
      const heading = node('th',title);
      heading.scope = 'row';
      row.append(heading);
      for (const [index,value] of [first,second].entries()) {
        const cell = node('td',value);
        cell.dataset.label = report.headers[index + 1];
        row.append(cell);
      }
    }
    body.append(table);
  }
  const plan = node('div','','visibility-plan');
  const actions = document.createElement('ol');
  for (const item of report.actions) actions.append(node('li',item));
  plan.append(node('h3','Förslag på nästa steg'),actions);
  const links = node('div','','actions');
  const link = node('a',demo ? 'Gör en egen analys' : 'Diskutera rapporten',demo ? 'action' : 'inline');
  link.href = demo ? '#test' : '/kontakt/?service=seo&source=analys#contact-form';
  if (!demo) {
    link.addEventListener('click', () => {
      // Only include the summary, never the text of pasted AI responses.
      try {
        sessionStorage.setItem('pm-recommendation',
          ['Jag vill gå igenom vår ' + labels[mode].toLowerCase() + '.', report.title, report.intro,
           'Ert första förslag', report.actions[0]].join('\n'));
      } catch { link.href = '/kontakt/?service=seo#contact-form'; }
    });
    const print = node('button','Spara som PDF eller skriv ut','inline');
    print.type = 'button';
    print.addEventListener('click', () => window.print());
    links.append(print);
  }
  if (!demo) links.append(partnerLink());
  links.prepend(link);
  if (!demo) links.prepend(resultMail(labels[mode], [report.title, report.intro, ...report.actions.slice(0, 2)]));
  const columns = node('div','','visibility-columns');
  columns.append(body,plan);
  panel.replaceChildren(label,columns,node('p',report.note,'visibility-note'),links);
  panel.hidden = false;
  panel.focus({preventScroll:true});
  panel.scrollIntoView({block:'start'});
}

function demoReport() {
  if (mode === 'ai-synlighet') return aiReport({
    brand:'Exempel Tak',domain:'exempeltak.example',
    chatgpt:'Exempel Tak arbetar med takbyte i Lund. Läs mer på https://exempeltak.example/takbyte/',
    gemini:'I Lund nämns bland annat Exempel Tak.',perplexity:'En annan leverantör är Exempel Plåt.',
  });
  if (mode === 'google-maps') return mapsReport({
    service:'Elektriker',area:'Helsingborg',rank:'middle',stars:'4,8',rivalstars:'4,5',
    reviews:'27',rivalreviews:'58',category:'yes',details:'no',coverage:'yes',replies:'yes',
  });
  return comparePages({
    url:'https://tak-a.example/takbyte/',host:'tak-a.example',title:'Våra tjänster',wordCount:320,
    phraseResult:{phrase:'takbyte i Lund',matches:[]},offer:{headline:'Välkommen till oss',mail:true,contact:true},
  },{
    url:'https://tak-b.example/takbyte/',host:'tak-b.example',title:'Takbyte i Lund | Tak B',wordCount:485,
    phraseResult:{phrase:'takbyte i Lund',matches:['titeln','huvudrubriken']},
    offer:{headline:'Takbyte i Lund med platsbesök',tel:true,contact:true,mail:true,price:true,examples:true},
  });
}

async function inspect(url, phrase, label) {
  let response, report;
  try {
    response = await fetch('/api/analyze', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({url:url.href,phrase}), signal:AbortSignal.timeout(14000),
    });
    report = await response.json();
  } catch {
    throw Error(label + ' kunde inte läsas. Kontrollera anslutningen och försök igen.');
  }
  if (!response.ok || !report.offer) throw Error(label + ' – ' + (report.error || 'Analysen kunde inte slutföras.'));
  return report;
}

async function compare(data) {
  const own = website(data.own);
  const other = website(data.other);
  if (own.href === other.href) throw Error('Välj två olika webbsidor att jämföra.');
  const results = await Promise.allSettled([
    inspect(own,data.search.trim(),'Er sida'),
    inspect(other,data.search.trim(),'Konkurrentens sida'),
  ]);
  const errors = results.filter(r => r.status === 'rejected');
  if (errors.length) throw Error(errors.map(r => r.reason.message).join(' '));
  return comparePages(results[0].value,results[1].value);
}

function syncForm() {
  panel.hidden = true;
  panel.replaceChildren();
  status.textContent = '';
  if (mode === 'google-maps') {
    const {service,area} = form.elements;
    const link = document.getElementById('open-maps');
    const ready = service.value.trim() && area.value.trim();
    link.href = ready ? mapsUrl(service.value,area.value) : 'https://www.google.com/maps/';
    link.textContent = ready ? 'Visa sökningen på Google Maps ↗' : 'Öppna Google Maps ↗';
  }
  if (mode === 'ai-synlighet') {
    document.getElementById('proposed').textContent = question(form.elements.topic.value);
    document.getElementById('copy-status').textContent = '';
  }
}

if (mode === 'ai-synlighet') {
  document.getElementById('copy-question').addEventListener('click',async () => {
    const feedback = document.getElementById('copy-status');
    const target = document.getElementById('proposed');
    try {
      await navigator.clipboard.writeText(target.textContent);
      feedback.textContent = 'Kopierad';
    } catch {
      window.getSelection().selectAllChildren(target);
      feedback.textContent = 'Frågan är markerad. Kopiera den med tangentbordet eller menyn.';
    }
  });
}
form.addEventListener('input',syncForm);
form.addEventListener('submit',async event => {
  event.preventDefault();
  if (button.disabled) return;
  syncForm();
  const data = Object.fromEntries(new FormData(form));
  button.disabled = true;
  if (sample) sample.disabled = true;
  try {
    if (mode === 'konkurrentanalys') {
      for (const field of form.querySelectorAll('input')) field.readOnly = true;
      button.textContent = 'Jämför sidorna …';
      render(await compare(data));
    } else {
      render(mode === 'ai-synlighet' ? aiReport(data) : mapsReport(data));
    }
  } catch (error) {
    status.textContent = error.message;
  } finally {
    for (const field of form.querySelectorAll('input')) field.readOnly = false;
    button.disabled = false;
    if (sample) sample.disabled = false;
    button.textContent = initial;
  }
});
sample?.addEventListener('click', () => {
  status.textContent = '';
  render(demoReport(),true);
});
syncForm();
button.disabled = false;
if (sample) sample.hidden = false;
