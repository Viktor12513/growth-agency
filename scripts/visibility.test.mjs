import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzePage } from '../src/analyze-page.js';
import { aiReport, comparePages, mapsReport, mapsUrl, mentions, website } from '../src/visibility-reports.js';
import { advise } from '../src/advisor.js';

test('Comparison reads marketing signals and shared phrases from the same HTML as the audit', () => {
  const first = analyzePage({url:'https://demo.example/',html:'<main><h1>Välkommen</h1></main>',phrase:'Tak i Lund'});
  const other = analyzePage({url:'https://firma.example/',html:'<main><h1>Tak i Lund</h1><p>Kundcase och pris från 8 000 kr</p><a href="tel:123">Ring</a></main>',phrase:'Tak i Lund'});
  const result = comparePages(first,other);
  assert.equal(first.offer.price,false);
  assert.equal(other.offer.price,true);
  assert.equal(other.offer.examples,true);
  assert.deepEqual(result.rows.find(row=>row[0]==='Telefonlänk'),['Telefonlänk','Ingen träff','Hittad']);
  assert.match(result.actions.join(' '),/sökfras/);
  assert.throws(()=>comparePages(first,first),/samma sida/);
  assert.throws(()=>website('http://example.org'));
  assert.throws(()=>website('https://example.org/?qs=1'));
});

test('AI visibility separates exact mentions, sources and similar names', () => {
  const r = aiReport({
    brand:'Öresund Tak',domain:'https://www.testtak.se/',
    chatgpt:'ÖRESUND Tak och Öresund Tak. [Källa](https://jobb.testtak.se/tak/)',
    gemini:'Öresund Takläggare. https://notesttak.se/ och testtak.se.example.org',
    perplexity:'Se https://testtak.se/öresund-tak/',
  });
  assert.match(r.title,/1 av 3/);
  assert.match(r.intro,/2 av 3/);
  assert.deepEqual(r.rows[1],['Gemini','Ingen träff','Ingen träff']);
  assert.deepEqual(mentions('Kontakta info@testtak.se eller läs mer.','Test Tak','testtak.se').sources,[]);
  assert.throws(()=>aiReport({brand:'Företag',domain:'demo.se'}),/minst ett/);
});

test('Maps observations accept Swedish decimals, zero reviews and missing data', () => {
  const data = {service:'Tak & plåt',area:'Örebro',rank:'middle',stars:'4,7',rivalstars:'4.9',reviews:'4',rivalreviews:'2'};
  const r = mapsReport(data);
  assert.match(r.intro,/0,2 lägre/);
  assert.match(r.intro,/2 fler/);
  assert.equal(new URL(mapsUrl(data.service,data.area)).searchParams.get('query'),'Tak & plåt Örebro');
  assert.throws(()=>mapsReport({...data,stars:'5,3'}),/betyg/);
  assert.throws(()=>mapsReport({...data,reviews:'0'}),/utan recensioner/);
  const empty = mapsReport({service:'Flytt',area:'Lund',rank:'missing',reviews:'0'});
  assert.deepEqual(empty.rows,[['Recensioner','0','Ej angivet']]);
  assert.match(empty.actions[0],/exakta namn/);
});

test('Advice links to selected tools and services without implying current availability', () => {
  for (const [q,url] of [
    ['Vi vill göra en konkurrentanalys','/verktyg/konkurrentanalys/'],
    ['Hur mäter vi vår AI-synlighet?','/verktyg/ai-synlighet/'],
    ['Kan jag göra en Google Maps-analys?','/verktyg/google-maps/'],
    ['Hur jobbar ni med nyhetsbrev?','/e-postmarknadsforing/'],
    ['Vad kostar varumärkesstrategi?','/varumarkesstrategi/'],
  ]) assert.equal(advise(q).link[1],url);
  const capacity = advise('Hur många kunder tar ni?');
  assert.match(capacity.intro,/ett begränsat antal kunder/);
  assert.doesNotMatch(JSON.stringify(capacity),/\b20\b/);
});
