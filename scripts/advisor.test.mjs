import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { advise, contextLabels } from '../src/advisor.js';
import { cities } from '../src/data/areas.js';
import { trades } from '../src/data/trades.js';
import { estimate, localPrice, widePrice } from '../src/marketing-math.js';
import { feeOptions, feeLevels } from '../src/agency-fees.js';
import { guideIndex } from './guide-index.mjs';

test('SEO assessment uses observed competition and technical needs, not a sector surcharge', () => {
  const legal = advise('Vad kostar SEO för en jurist i Lund?');
  assert.match(legal.intro,/faktagranskning/);
  assert.match(legal.title,/Lund/);
  const high = advise('Hård konkurrens',legal.context);
  const technical = advise('Tekniska problem',high.context);
  assert.match(technical.steps.join(' '),/teknisk genomgång/);
  assert.match(technical.steps.join(' '),/mer än frånpriset/);
  const light = advise('Fungerar bra',advise('Få konkurrenter',legal.context).context);
  assert.match(light.title,/mindre upplägg/);
  assert.equal(advise('Vad kostar Google Ads?',high.context).context.review,undefined);
});

test('SEO assessment keeps national and ecommerce pricing separate', () => {
  const shop = advise('Vad kostar SEO för e-handel i hela Sverige?');
  const answer = advise('Ingen hemsida',advise('Vet inte',shop.context).context);
  assert.match(answer.intro.replace(/\s/g,''),/5995kr/);
  assert.match(answer.steps.join(' '),/separat offert/);
  assert.doesNotMatch(answer.steps.join(' '),/1 250/);
});

test('Partner uses a monthly total, never an ads-only allowance', () => {
  const ask = 'Hur ryms hemsida och SEO i vår budget?';
  const first = advise('Vi är takläggare i Lund');
  const quote = value => advise(ask, advise(value,first.context).context);
  const plan = quote('20 000 kr');
  assert.match(plan.intro.replace(/\s/g,''), /10100kr/);
  assert.match(plan.title, /Lund/);
  assert.match(quote('9900 kr').steps.join(' '), /Vänta med betalda/);
  for (const budget of ['8000 kr','Annonsbudget 20000 kr']) {
    assert.doesNotMatch(quote(budget).intro, /Med Plasma Partner/);
  }
});

const guides = guideIndex();
const calc = {value:15000,margin:40,rate:20,leads:10,budget:3995,ads:0};
const ask = (q,ctx)=>advise(q,ctx,calc,guides);
const plain = answer=>[answer.title,answer.intro,...answer.steps].join(' ').replace(/\s/g,' ');

test('Fee guide changes at each threshold and keeps entered amounts in the calculation',()=>{
  assert.deepEqual(feeLevels.filter(level => level.published).map(level => level.amount),[localPrice,widePrice]);
  assert.equal(feeOptions(9995).level.title,'Rikstäckande SEO');
  for (const [i,level] of feeLevels.entries()) {
    const {amount} = level;
    assert.equal(feeOptions(amount).level,level);
    assert.equal(feeOptions(amount).previous,feeLevels[i - 1]);
    assert.equal(feeOptions(amount).next,feeLevels[i + 1]);
    assert.equal(feeOptions(amount - 1).level,feeLevels[i - 1]);
  }
  const {level,previous,next} = feeOptions(13001);
  assert.equal(level.amount,9995);
  assert.equal(previous.amount,9995);
  assert.equal(next.amount,15000);
  assert.equal(estimate({...calc,budget:13001,ads:8000}).cost,21001);
  assert.equal(feeOptions(100000).next,undefined);
  for (const amount of [NaN,3994,100001]) assert.deepEqual(feeOptions(amount),{});
});

test('Initial values agree with published monthly prices',()=>{
  const html = readFileSync('priser/index.html','utf8').replace(/\s/g,'');
  for (const price of [localPrice,widePrice]) assert.ok(html.includes(price+'kr/mån'));
  const markup = readFileSync('src/layout/calculator.html','utf8');
  for (const [name,n] of Object.entries(calc)) {
    assert.ok(markup.includes('value="'+n+'" name="'+name+'"'));
    assert.ok(markup.includes('value="'+n+'" data-field="'+name+'"'));
  }
  assert.equal(estimate(calc).net,8005);
  assert.equal(estimate(calc).sales,30000);
  assert.equal(estimate(calc).gross,12000);
  assert.equal(estimate(calc).jobs,1);
  assert.equal(estimate(calc).inquiries,5);
});

test('Media cost, fractional jobs and division by zero',()=>{
  const r = estimate({...calc,ads:5000,leads:7});
  assert.equal(r.won,1.4);
  assert.equal(r.jobs,2);
  assert.equal(r.inquiries,10);
  assert.equal(r.net,-595);
  assert.equal(estimate({...calc, margin:0}).jobs,null);
  assert.equal(estimate({...calc, rate:0}).inquiries,null);
  assert.equal(estimate({...calc, leads:0}).roi,-100);
  assert.equal(estimate({...calc, budget:0}).roi,null);
});

test('A separate website subscription counts once, spread over twelve months',()=>{
  assert.deepEqual(estimate({...calc,websiteAnnual:0}), estimate(calc));
  const start = estimate({...calc,websiteAnnual:15000});
  assert.equal(start.websiteMonthly,1250);
  assert.equal(start.cost,5245);
  assert.equal(start.net,6755);
  assert.equal(start.jobs,1);
  const high = estimate({...calc,websiteAnnual:25000});
  assert.equal(high.websiteMonthly,25000/12);
  assert.equal(high.cost,3995+25000/12);
  assert.equal(high.jobs,2);
  assert.equal(high.inquiries,10);
  const combined = estimate({...calc,websiteAnnual:18000,ads:2000});
  assert.equal(combined.net,4505);
  assert.equal(combined.roi,4505*100/7495);
});

test('Advisor includes website payments before assigning a monthly ad budget',()=>{
  const input = {...calc,websiteAnnual:25000};
  const response = advise('Hur många leads behöver vi med en total budget på 10 000 kr?',{},input);
  assert.equal(response.values.ads,3921);
  assert.ok(estimate(response.values).cost <= 10000);
  assert.match(plain(response),/2 083,33 kr för hemsidan/);
  assert.match(plain(advise('Tolka min kalkyl med en total budget på 5 000 kr',{},input)),/Budgeten täcker inte/);
  assert.equal(advise('Tolka min kalkyl med 5 000 kr i annonsbudget',{},input).values.ads,5000);
});

test('Follow-ups retain sector, locality, target market and monthly budget',()=>{
  const example = ask('Jag driver en takfirma i Lund och har en marknadsföringsbudget på 15 000 kr i månaden. Hur bör jag fördela budgeten för att få fler kunder?');
  assert.deepEqual(example.context.spend,{sum:15000, media:false});
  assert.match(plain(example),/11 005 kr av er marknadsföringsbudget/);
  assert.match(plain(example),/takbyte i Lund/);
  const first = ask('Gör en 30-dagarsplan',example.context);
  assert.equal(first.steps.length,4);
  assert.match(plain(first),/11 005 kr/);
  const next = ask('Ge mig sökord',first.context);
  assert.match(plain(next),/takbyte Lund/);
  const ad = ask('Skriv en annons för vår målgrupp BRF',next.context);
  assert.match(plain(ad),/styrelsen/);
  assert.match(plain(ask('Vad kostar det?',ad.context)),/egen offert/);
  const wide = ask('Nu gäller det SEO för hela Sverige',next.context);
  assert.equal(wide.context.city,undefined);
  assert.match(plain(wide),/5 995 kr/);
  assert.match(plain(ask('Vi är nu en städfirma i Malmö',wide.context)),/städavtal/);
  assert.equal(contextLabels(ask('Gör en plan').context).length,0);
});

test('Pricing distinguishes total, media, agency, annual and project amounts',()=>{
  assert.match(plain(ask('Vad kostar hemsidan?')),/15 000 till 25 000 kr per år/);
  assert.match(plain(ask('Vad kostar lokal SEO?')),/3 995 kr/);
  assert.match(plain(ask('Vad kostar annonsering?')),/offert/);
  assert.equal(ask('Vi har 15k i annonsbudget').context.spend.media,true);
  assert.equal(ask('Vi har 15k i annonsbudget').context.spend.sum,15000);
  assert.equal(ask('Vi fakturerar 30000 kr per uppdrag').context.spend,undefined);
  assert.equal(ask('Budget 25 000 kr per år').context.spend,undefined);
  assert.match(plain(ask('Vår marknadsföringsbudget är 2 000 kr per månad')),/lägre än vårt frånpris/);
});

test('Scenario is an explicit proposal and does not change the slider input',()=>{
  const r = ask('Tolka min kalkyl med 20 leads och 25 % konvertering');
  assert.match(plain(r),/26 005 kr kvar/);
  assert.match(plain(r),/18 000 kr mer/);
  assert.equal(r.values.rate,25);
  assert.equal(calc.rate,20);
  assert.equal(ask('Räkna med 0 % i täckningsgrad').values.margin,0);
  assert.match(plain(ask('Tolka min kalkyl med 120 % konvertering')),/utanför/);
  assert.equal(ask('Hur många leads behöver vi med en total budget på 10 000 kr?').values.ads,6005);
  assert.match(plain(ask('Vad betyder täckningsgrad?')),/rörliga kostnader/);
  assert.match(plain(advise('Tolka min kalkyl',{},null)),/Kontrollera/);
});

test('Guide lookup uses site sources and declines irrelevant questions',()=>{
  assert.ok(guides.every(g=>g.title && g.passages.length && existsSync('blogg/'+g.slug+'/index.html')));
  assert.equal(ask('Vad är en meta description?').link[1],'/blogg/vad-ar-meta-description/');
  assert.equal(ask('Vad är remarketing?').link[1],'/blogg/remarketing-google-ads/');
  assert.match(plain(ask('Hur bakar jag bullar?')),/mer att gå på/);
  assert.equal(ask('Hur syns vi i ChatGPT?').link[1],'/blogg/hur-syns-man-i-chatgpt/');
  assert.equal(ask('Min hemsida syns inte på Google').link[1],'#analys');
});

test('All advertised markets and trades resolve and link to real pages',()=>{
  for (const {slug,name} of cities) {
    const r=ask('Vi söker fler leads i '+name);
    assert.equal(r.context.city,slug);
    assert.equal(r.link[1],'/webbyra-'+slug+'/');
    assert.ok(existsSync('webbyra-'+slug+'/index.html'));
  }
  const keywords = ['takläggare','elektriker','rörmokare','låssmed','arborist','trädgård','flyttfirma','flyttstädning','advokat','dränering','byggfirma','industri','redovisning','fastighetsservice','e-handel','konsult'];
  assert.equal(keywords.length,trades.length);
  keywords.forEach((word,index)=>{
    const r=ask('Vi arbetar med '+word+' i Lund. Ge mig sökord');
    assert.equal(r.context.trade,trades[index].label,word);
    assert.ok(plain(r).includes(trades[index].service+' Lund'));
  });
});

test('Other towns remain valid service areas without invented URLs',()=>{
  const r = ask('Kan ni hjälpa oss i Borås?');
  assert.equal(r.link[1],'/webbyra/');
  assert.match(plain(r),/Borås/);
  const next = ask('Vilka sökord ska vår elfirma använda?',r.context);
  assert.match(plain(next),/elektriker Borås/);
  assert.equal(ask('Vad syns i Google Maps?',next.context).context.place,'Borås');
  assert.equal(ask('Och i hela Sverige?',next.context).context.place,undefined);
  assert.match(plain(ask('Vad är ett bra pris per lead?')),/1 200 kr/);
  assert.equal(ask('Vad är en rimlig budget för marknadsföring?').link[1],'#kalkyl');
});
