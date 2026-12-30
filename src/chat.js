import { advise, contextLabels } from './advisor.js';
import { mapsReport, mapsUrl } from './visibility-reports.js';
import { draft } from './contact-mail.js';
import './chat.css';

function el(tag, text, cls) {
  const part = document.createElement(tag);
  part.textContent = text;
  if (cls) part.className = cls;
  return part;
}
function action(text, fn) {
  const button = el('button',text);
  button.type = 'button';
  button.onclick = fn;
  return button;
}
function link(text, url) {
  const a = el('a',text);
  a.href = url;
  if (url.startsWith('https:')) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  return a;
}

export function createChat(prompt) {
  const box = document.createElement('dialog');
  box.id = 'pm-chat';
  box.lang = 'sv';
  box.setAttribute('aria-label','Plasma AI');
  box.innerHTML = `
    <div class="pc-head"><div><strong>Plasma AI</strong><small>Digital rådgivare</small></div>
      <button type="button">Börja om</button><button type="button" aria-label="Stäng chatten" autofocus>×</button></div>
    <div class="pc-feed" role="log" aria-label="Samtal" tabindex="0"></div>
    <div class="pc-bottom">
      <form><input type="text" aria-label="Din fråga" placeholder="Skriv din fråga här" maxlength="500" required autocomplete="off">
        <button aria-label="Skicka fråga">↑</button></form>
      <div class="pc-actions"><a href="tel:+46735365788">Ring Albin</a><button type="button">Mejl eller möte</button></div>
    </div>`;
  document.body.append(box);
  const feed = box.querySelector('.pc-feed');
  const composer = box.querySelector('form');
  const field = composer.querySelector('input');
  const [reset,close] = box.querySelectorAll('.pc-head button');
  const contact = box.querySelector('.pc-actions button');
  const page = location.pathname;
  const article = page.match(/^\/blogg\/(.+?)\/?$/)?.[1];
  const topic = /google-ads/.test(page) ? 'Google Ads' : /hemsida|webbyra/.test(page) ? 'Hemsida' : /seo/.test(page) ? 'SEO' : '';
  let context, questions, maps, guides, proposal, turn = 0;
  let active;
  function clearOptions() {
    active?.remove();
    active = null;
  }
  function say(text, mine = false) {
    clearOptions();
    const part = el('div',text,mine ? 'pc-user' : 'pc-answer');
    feed.append(part);
    feed.scrollTop = feed.scrollHeight;
    return part;
  }
  function options(...buttons) {
    clearOptions();
    active = el('div','','pc-options');
    active.append(...buttons);
    feed.append(active);
    feed.scrollTop = feed.scrollHeight;
  }
  function start() {
    turn++;
    context = topic ? {service:topic} : {};
    questions = [];
    maps = '';
    proposal = '';
    composer.hidden = false;
    contact.disabled = false;
    feed.replaceChildren();
    const greeting = say(prompt);
    greeting.append(el('small','Jag använder Plasma Medias guider och förprogrammerade råd. Samtalet stannar på sidan tills du själv väljer att dela något.'));
    const first = article ? 'Förklara artikeln' : /helhetslosningar/.test(page) ? 'Vad ingår i Plasma Partner?' : topic ? 'Vad kostar ' + topic + '?' : 'Jag vill få fler kunder';
    options(...[first,'Granska Google Maps','Bedöm mitt SEO-behov','Hjälp mig välja budget','Prata med Albin'].map(q=>action(q,()=>ask(q))));
  }
  reset.onclick = start;
  close.onclick = () => box.close();
  box.addEventListener('click',e=>{
    if (e.target.closest('a')?.getAttribute('href')?.startsWith('#')) box.close();
  });

  function handoff() {
    turn++;
    clearOptions();
    active = el('div','','pc-review');
    composer.hidden = true;
    contact.disabled = true;
    const brief = el('textarea','');
    brief.maxLength = 750;
    brief.rows = 6;
    brief.setAttribute('aria-label','Redigera sammanfattning');
    const review = context.review;
    const facts = [...contextLabels(context),
      {low:'Få konkurrenter',high:'Hård konkurrens'}[review?.competition],
      {ready:'Hemsidan fungerar bra',issues:'Teknisk kontroll behövs',none:'Saknar hemsida'}[review?.site]
    ].filter(Boolean).join(', ');
    brief.value = [facts, maps, proposal, ...questions.slice(-3), 'Jag vill gärna få ett förslag på nästa steg.'].filter(Boolean).join('\n').slice(0,750);
    const email = link('Öppna mejlutkast','#');
    const meeting = action('Föreslå mötestid',()=>{
      try {
        sessionStorage.setItem('pm-chat-brief',brief.value.trim());
        location.assign('/kontakt/?source=plasma-ai#contact-form');
      } catch {
        note.textContent = 'Kopiera texten och använd kontaktformuläret. Din webbläsare tillåter inte tillfällig lagring.';
        note.append(link('Öppna kontaktformuläret','/kontakt/#contact-form'));
      }
    });
    const check = document.createElement('input');
    check.type = 'checkbox';
    const consent = el('label','Jag vill ta med texten ovan till mejlet eller mötesförfrågan.');
    consent.prepend(check);
    const note = el('small','Du skickar själv i nästa steg. Vi får inget automatiskt.');
    function sync() {
      const allowed = check.checked && !!brief.value.trim();
      email.hidden = !allowed;
      meeting.disabled = !allowed;
      if (allowed) email.href = draft('Förfrågan via Plasma AI',[brief.value.trim()]);
      else email.removeAttribute('href');
    }
    check.onchange = sync;
    brief.oninput = () => { check.checked = false; sync(); };
    sync();
    active.append(el('strong','Vad vill du dela med Albin?'),brief,consent,note,email,meeting,
      action('Tillbaka till chatten',()=>{ clearOptions(); composer.hidden = contact.disabled = false; field.focus(); }));
    feed.append(active);
    feed.scrollTop = feed.scrollHeight;
    brief.focus({preventScroll:true});
  }
  contact.onclick = handoff;

  function mapCheck() {
    say('Sök som en kund och ange var ni syns bland de vanliga kartträffarna. Jag tolkar din observation. Jag hämtar inga placeringar automatiskt.');
    clearOptions();
    const form = el('form','','pc-map');
    active = form;
    form.innerHTML = `
      <label>Tjänst<input name="service" required maxlength="70" placeholder="Till exempel takbyte"></label>
      <label>Ort<input name="area" required maxlength="60" placeholder="Lund"></label>
      <a target="_blank" rel="noopener noreferrer">Öppna sökningen i Google Maps ↗</a>
      <label>Var syns ni?<select name="rank" required>
        <option value="">Välj placering</option><option value="top">Bland de tre första</option>
        <option value="middle">Plats 4 till 10</option><option value="outside">Efter plats 10</option>
        <option value="missing">Hittar inte profilen</option></select></label>
      <label>Era recensioner (valfritt)<input name="reviews" inputmode="numeric" pattern="[0-9]{1,7}"></label>
      <label>Konkurrentens recensioner (valfritt)<input name="rivalreviews" inputmode="numeric" pattern="[0-9]{1,7}"></label>
      <button>Visa mina råd</button><small role="alert"></small>`;
    const {service,area} = form.elements;
    area.value = context.place || '';
    const search = form.querySelector('a');
    form.oninput = () => {
      search.hidden = !service.value.trim() || !area.value.trim();
      search.href = mapsUrl(service.value,area.value);
    };
    form.oninput();
    form.onsubmit = e=>{
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      let report;
      try { report = mapsReport(data); }
      catch (err) { form.querySelector('small').textContent = err.message; return; }
      maps = 'Google Maps, ' + data.service + ' i ' + data.area + '. ' + report.title + '.';
      context = {...context,service:'SEO',place:data.area.trim(),city:undefined,national:false};
      proposal = '';
      say(maps,true);
      const priorities = {top:'Följ hur många som ringer och vilka samtal som blir jobb.',middle:'Kontrollera att rätt tjänst finns i profilen och att länken går till en relevant sida.',outside:'Jämför er huvudkategori med företagen som visas först för samma tjänst.'};
      say([priorities[data.rank],report.intro,...report.actions].filter(Boolean).join('\n\n'));
      options(action('Vad kostar lokal SEO?',()=>ask('Vad kostar lokal SEO?')),action('Prata med Albin',handoff));
    };
    feed.append(form);
    feed.scrollTop = feed.scrollHeight;
  }

  async function ask(raw) {
    const q = raw.trim();
    if (!q) return;
    const id = ++turn;
    field.value = '';
    say(q,true);
    if (/google maps|kartplacering|kartanalys/i.test(q)) return mapCheck();
    if (/prata med albin|boka (ett )?möte|begär offert|kontakta mig/i.test(q)) return handoff();
    questions.push(q);
    if (/^hej[.! ]*$/i.test(q) || q === 'Jag vill få fler kunder') {
      say('Hej! Vad säljer ni och på vilken ort vill ni ha fler kunder?');
      return options(...['Vi är en takfirma i Lund','Vi säljer till företag i hela Sverige'].map(t=>action(t,()=>ask(t))));
    }
    if (q === 'Hjälp mig välja budget') {
      say('Hur mycket kan ni lägga per månad totalt, inklusive eventuella annonser? Ange gärna också vad ni säljer.');
      return options(...['5 000 kr','10 000 kr','20 000 kr'].map(t=>action(t,()=>ask(t))));
    }
    const waiting = say('Söker i våra guider…');
    try { guides ??= (await import('virtual:plasma-guides')).default; } catch { /* local rules still work */ }
    waiting.remove();
    if (turn !== id) return;
    const guide = guides?.find(item=>item.slug === article);
    if (q === 'Förklara artikeln' && guide?.passages.length) {
      say(guide.passages.slice(0,2).map(([text])=>text).join('\n\n'));
      return options(action('Gör en plan',()=>ask('Gör en 30-dagarsplan')),action('Fråga Albin',handoff));
    }
    const calculator = document.getElementById('return-form');
    const input = calculator && calculator.checkValidity() ? Object.fromEntries([...new FormData(calculator)].map(([k,v])=>[k,Number(v)])) : null;
    const amount = /^\d[\d ]*$/.test(q) ? q+' kr' : q;
    const answer = advise(amount, context, input, guides);
    if (answer.context.spend !== context.spend) proposal = '';
    context = answer.context;
    const response = say('');
    response.append(el('strong',answer.title),el('div',[answer.intro,...answer.steps].join('\n\n')));
    const [label,url] = answer.link;
    response.append(link(label,url.startsWith('#') && !document.getElementById(url.slice(1)) ? '/verktyg/'+url : url));
    if (context.review) {
      proposal = context.review.next ? '' : answer.title + '. ' + answer.intro;
      const buttons = answer.suggestions.map(t=>action(t,()=>ask(t)));
      if (!context.review.next) buttons.unshift(action('Be Albin om en bedömning',handoff));
      options(...buttons);
      response.scrollIntoView({block:'nearest'});
      return;
    }
    const choices = answer.suggestions.filter(t=>input || t!=='Tolka min kalkyl').slice(0,2).map(t=>action(t,()=>ask(t)));
    if (context.spend && !context.spend.media && context.spend.sum >= 9900 && !/hemsida och SEO/i.test(q)) {
      choices.unshift(action('Räkna på hemsida och SEO',()=>ask('Hur ryms hemsida och SEO i vår budget?')));
    } else if (context.trade && !context.spend) {
      choices.unshift(action('Välj budget',()=>ask('Hjälp mig välja budget')));
    }
    if (q === 'Hur ryms hemsida och SEO i vår budget?') proposal = answer.intro;
    if (context.spend || /offert|kostar|pris/i.test(q)) choices.push(action('Be om en offert',handoff));
    options(...choices);
    response.scrollIntoView({block:'nearest'});
  }
  composer.onsubmit = e=>{ e.preventDefault(); ask(field.value); };
  start();
  return box;
}
