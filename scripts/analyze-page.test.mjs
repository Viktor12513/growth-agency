import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzePage } from '../src/analyze-page.js';

const url = 'https://exempel.se/tak/';
function run(head = '', body = '', options = {}) {
  const html = '<!doctype html><html lang="sv"><head>' + head + '</head><body>' + body + '</body></html>';
  const report = analyzePage({ html, url, bytes: Buffer.byteLength(html), ...options });
  return { ...report, check: name => report.checks.find(c => c.name === name) };
}

test('22 checks without a phrase, using the document title rather than SVG metadata', () => {
  const r = run('<title>Tak &amp; plåt</title>', '<main><h1>Tak</h1><svg><title>ikon</title></svg></main>');
  assert.equal(r.title, 'Tak & plåt');
  assert.equal(r.checks.length, 22);
  assert.equal(r.check('Sidtitel').status, 'ok');
  assert.equal(r.check('Huvudrubrik').status, 'ok');
  assert.equal(r.check('Bildbeskrivningar').status, 'info');
});

test('server-level and page-level indexing directives include crawler scope', () => {
  const check = value => run('', '', {headers:{'x-robots-tag':value}}).check('Indexering').status;
  assert.equal(check('notgooglebot: noindex, nofollow'), 'ok');
  assert.equal(check(['index','googlebot: NOINDEX']), 'fix');
  assert.equal(check('noindex, nofollow'), 'fix');
  assert.equal(run('<META NAME="Googlebot" content="none">').check('Länkföljning').status, 'review');
  assert.equal(run('<meta name="robots" content="noindex">').check('Indexering').status,'fix');
});

test('relative canonical, base URL and HTTP header targets are compared', () => {
  const tag = '<link rel="CANONICAL" href="./">';
  assert.equal(run(tag).check('Huvudadress').status,'ok');
  assert.equal(run('<base href="https://exempel.se/">' + tag).check('Huvudadress').status,'review');
  assert.equal(run(tag, '', {headers:{link:'<https://exempel.se/annan/>; rel="canonical"'}}).check('Huvudadress').status,'fix');
  assert.equal(run('<link rel="canonical">').check('Huvudadress').status,'fix');
});

test('detects missing and duplicate fragment targets, skips URLs to other documents', () => {
  const r = run('', '<a href="#b%C3%A5t">Båt</a><a href="#pris">Pris</a><a href="/annan/#test">Annan</a><div id="båt"></div><div id="båt"></div>');
  assert.match(r.check('Länkar inom sidan').evidence,/Saknade mål: 1.*pris/);
  assert.equal(r.check('Unika id:n').status,'review');
  assert.equal(r.check('Interna länkar').status,'ok');
});

test('keeps decorative alt, missing alt and image-only links separate', () => {
  const r = run('', '<img alt="" src="dekor.jpg"><img src="tak.jpg"><a href="/"><img src="a.png" alt="Hem"></a>');
  assert.match(r.check('Bildbeskrivningar').evidence,/1 av 3.*Tom alt-text: 1.*tak.jpg/);
  assert.equal(r.check('Begripliga länkar').status,'ok');
  assert.equal(run('', '<a href="/"><img src="x.jpg" alt=""></a>').check('Begripliga länkar').status,'review');
});

test('phrase matching respects Swedish characters, word boundaries and script exclusion', () => {
  const r = run('<title>TAKLÄGGARE – Malmö</title>', '<main><h1>Takläggare Malmöhus</h1><script>Takläggare Malmö</script></main>',{phrase:'takläggare malmö'});
  assert.equal(r.checks.length,23);
  assert.deepEqual(r.phraseResult.matches,['titeln']);
  assert.equal(r.wordCount,2);
  assert.equal(run('', '', {phrase:'saknas'}).check('Vald sökfras').status,'review');
  assert.deepEqual(run('', '<main><h1>Tak i Malmö</h1></main>',{phrase:'Tak i Malmö'}).phraseResult.matches,['huvudrubriken']);
});

test('checks labels, empty headings, jumps, mixed resources and viewport', () => {
  const r = run('<meta name="viewport" content="width=device-width, user-scalable=no">',
    '<h1>Kontakt</h1><h3></h3><label for="a">Företag</label><input id="a"><input type="hidden"><label>Namn<input></label><input name="telefon"><img src="http://exempel.se/bild.png">');
  assert.equal(r.check('Mobilinställningar').status,'review');
  assert.match(r.check('Formulärfält').evidence,/1 av 3.*telefon/);
  assert.match(r.check('Rubrikordning').evidence,/Tomma rubriker: 1. Överhoppade nivåer: 1/);
  assert.equal(r.check('Resurser via HTTPS').status,'review');
});

test('JSON-LD detects graphs, type arrays and syntax errors independently', () => {
  const r = run('<script type="application/ld+json">{"@graph":[{"@type":["Organization","LocalBusiness"]}]}</script><script type="application/ld+json">{</script>');
  assert.equal(r.check('Strukturerade data').status,'review');
  assert.match(r.check('Strukturerade data').evidence,/Syntaxfel: 1.*LocalBusiness/);
});
