import { resultMail } from './contact-mail.js';

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function showAnswer(target, title, copy, path, linkText) {
  const link = element('a', linkText);
  link.href = path;
  link.className = 'inline';
  target.replaceChildren(element('h3', title), element('p', copy), link);
  return link;
}

const needs = document.getElementById('needs');
const advice = document.getElementById('advice');
needs.addEventListener('change', () => advice.replaceChildren());
needs.addEventListener('submit', event => {
  event.preventDefault();
  const { goal, market, timing } = needs.elements;
  const territory = {
    local: 'Utgå från er ort och visa vilka områden ni täcker.',
    regional: 'Välj två prioriterade orter och jämför vilka förfrågningar de ger.',
    national: 'Börja med en tjänst i hela landet och följ upp kvaliteten per region.',
  };
  const schedules = {
    now: 'Följ upp nya förfrågningar varje vecka till en början.',
    season: 'Förbered materialet före högsäsong och anpassa budgeten efter era lediga tider.',
    long: 'Stäm av vunna uppdrag varje månad och prioritera nästa insats utifrån dem.',
  };
  const plans = {
    brand: ['varumarkesstrategi', 'Förtydliga ert varumärke', 'Jämför tre vunna uppdrag. Vad fick just de kunderna att välja er? Använd ett konkret exempel på startsidan.'],
    email: ['e-postmarknadsforing', 'Planera ett återbesök', 'Välj ett återkommande behov hos en kundgrupp som vill höra från er. Följ hur många som bokar efter utskicket.'],
    web: ['hemsida', 'Se över hemsidan', 'Testa om en mobilbesökare kan hitta rätt tjänst och be om pris på en minut.'],
    content: ['sociala-medier', 'Planera ert innehåll', 'Välj tre frågor ni ofta får och besvara dem med bilder och text från ett uppdrag.'],
    flow: ['automation', 'Automatisera mottagningen', 'Kartlägg vad som händer med ett nytt mejl och sätt en påminnelse för obesvarade förfrågningar.'],
    all: ['paket', 'Samla marknadsföringen', 'Bestäm hur många uppdrag ni vill ta in och vad varje uppdrag får kosta.'],
    find: ['seo', 'Börja med SEO', 'Prioritera era viktigaste tjänstesidor och mät vilka sökningar som leder till kontakt.'],
  };
  if (timing.value === 'now') {
    plans.find = ['google-ads', 'Testa Google Ads', 'Börja med en avgränsad sökkampanj och ett tydligt erbjudande på landningssidan.'];
  } else if (market.value === 'local') {
    plans.find = ['seo', 'Börja med lokal SEO', 'Uppdatera företagsprofilen på Google och era viktigaste lokala tjänstesidor.'];
  }
  const [service, title, task] = plans[goal.value];
  const text = [task, territory[market.value], schedules[timing.value]].join(' ');
  const link = showAnswer(advice, title, text, '/kontakt/?source=analys&service=' + service, 'Ta med svaren till ett möte');
  const choices = [goal, market, timing].map(field => field.selectedOptions[0].textContent);
  const partner = element('a', 'Jämför tid och kostnader med Plasma Partner');
  partner.className = 'inline';
  partner.href = '/helhetslosningar/#behov';
  link.after(document.createElement('br'), partner);
  link.before(resultMail('Behovsanalys', [...choices, '', title, text]));
  link.addEventListener('click', () => {
    try {
      sessionStorage.setItem('pm-recommendation', choices.join('\n') + '\n\n' + title + '. ' + text);
    } catch {
      link.href = '/kontakt/?service=' + service;
    }
  });
});
