import { existsSync, readFileSync } from 'node:fs';
import { parse, serializeOuter } from 'parse5';

const tools = {
  analys: ['/verktyg/#analys', 'Analysera er hemsida'],
  behov: ['/verktyg/#behovsanalys', 'Gör en behovsanalys'],
  kalkyl: ['/verktyg/#kalkyl', 'Räkna på avkastningen'],
  karta: ['/verktyg/google-maps/#test', 'Jämför synligheten på Google Maps'],
  ai: ['/verktyg/ai-synlighet/#test', 'Testa er AI-synlighet'],
  jamfor: ['/verktyg/konkurrentanalys/#test', 'Jämför två webbsidor'],
};

function findSection(node, id) {
  if (node.tagName === 'section' && node.attrs.some(a => a.name === 'id' && a.value === id)) return node;
  for (const child of node.childNodes ?? []) {
    const section = findSection(child, id);
    if (section) return section;
  }
}

// Reuse the live tool markup. A template keeps form fields and IDs inactive
// until the reader opens the dialog. Load the corresponding JS on demand.
function toolTemplate(href) {
  const [path,id] = href.split('#');
  const file = id === 'kalkyl' ? 'src/layout/calculator.html' : path.slice(1) + 'index.html';
  const page = parse(readFileSync(file, 'utf8'));
  const section = findSection(page, id);
  if (!section) throw Error('Missing tool section ' + href);
  return serializeOuter(section).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
}

function signature() {
  const portrait = '/images/team/albin-hagman.webp';
  const image = existsSync('public' + portrait)
    ? '<img src="' + portrait + '" width="64" height="80" loading="lazy" alt="">'
    : '<span aria-hidden="true">AH</span>';
  return `<div class="pm-person">${image}<div><strong>Albin Hagman</strong><small>Strategi och kundrelationer</small></div></div>`;
}

export function articleContact(html, article, links, invitation, subject) {
  const [after, key, question] = article;
  const [href, label] = tools[key];
  const rail = `<div class="pm-side-contact">${signature()}
    <p>Har ni en fråga om artikeln? Ring eller mejla mig direkt.</p>
    ${links('side')}</div>`;
  const inline = `<aside class="pm-article-help" aria-label="Personlig hjälp">
    <strong>${question}</strong>
    <p>Ring eller mejla Albin för en kostnadsfri första genomgång.</p>
    ${links('inline')}
    <a class="pm-try" href="${href}" data-pm-tool="${key}">${label} <span aria-hidden="true">↗</span></a>
  </aside>`;
  const ending = `<section class="pm-inquiry pm-finish" aria-labelledby="pm-inquiry-heading">
    <div class="pm-finish-intro">
      <div>${invitation}<a class="pp-link" href="/helhetslosningar/#behov">Jämför er marknadsföring med Plasma Partner</a></div>
      <div class="studio pm-article-glass" data-shape="orbit">
        <div class="sculpture" aria-hidden="true">
          <img src="/images/shape-orbit.webp" width="840" height="840" loading="lazy" alt="">
          <canvas hidden></canvas>
        </div>
        <button class="motion" type="button" aria-label="Pausa animationen" hidden><span></span></button>
      </div>
    </div>
    <div class="pm-fit">
      <strong>Passar vi för varandra?</strong>
      <p>Vi arbetar med ett begränsat antal kunder. I första samtalet berättar ni vad ni vill uppnå och får en bild av hur vi arbetar. Jag säger till om jag tror att er budget gör mer nytta på annat håll. Vi går bara vidare om vi båda tror på samarbetet.</p>
    </div>
    ${signature()}
    ${links('body')}
    <a class="pm-meeting" href="/kontakt/#contact-form">Föreslå en mötestid</a>
  </section>`;
  const extra = `
    <div class="pm-article-bar" hidden>${links('bar')}</div>
    <dialog class="pm-tool-dialog studio" aria-label="${label}" data-subject="${subject}">
      <div class="pm-tool-toolbar"><span>Kostnadsfritt verktyg</span><button type="button" autofocus>Stäng ×</button></div>
      <template>${toolTemplate(href)}</template>
    </dialog>
    <script type="module" src="/src/article-contact.js"></script>`;
  html = html.replace(/<div class="sidebar-cta">[\s\S]*?<\/div>/, '')
    .replace('<div class="sidebar-toc">', () => rail + '<div class="sidebar-toc">')
    .replace('</main>', () => '</main>' + extra);
  if (html.includes('<div class="inline-cta">')) {
    return html.replace(/<div class="inline-cta">[\s\S]*?<\/div>/, () => inline)
      .replace(/<section class="cta-band">[\s\S]*?<\/section>/, () => ending);
  }
  let n = 0;
  return html.replace(/<section class="article-section">[\s\S]*?<\/section>/g, section =>
    ++n === after ? section + inline : section)
    .replace(/<section class="article-section article-section--service">[\s\S]*?<\/section>/, () => ending);
}
