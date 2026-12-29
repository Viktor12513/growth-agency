import { money, format } from './marketing-math.js';
import { resultDraft } from './contact-mail.js';

const plans = [
  ['Tak och plåt', 'Publicera en guide om hur en takbesiktning går till innan vårens bokningar tar fart.', 'Visa lediga veckor för takbyten och låt kunden bifoga bilder i förfrågan.', 'Lyft färdiga plåtarbeten och planera höstens inspektioner med föreningar.', 'Följ upp offerter som sköts på framtiden och öppna bokningar för våren.'],
  ['Juridik', 'Granska vilka rättsområden som ger relevanta samtal och dela upp bokningen därefter.', 'Förklara vad klienten behöver inför mötet och hur ett första samtal går till.', 'Uppdatera telefontider och beskriv vilka ärenden ni tar under sommaren.', 'Jämför bokade samtal och nya uppdrag per rättsområde inför nästa års plan.'],
  ['Industri och B2B', 'Intervjua säljteamet om kraven i vunna upphandlingar.', 'Publicera tekniska underlag för inköpare som jämför leverantörer.', 'Anpassa offertflödet efter produktionens semesterstopp och leveranstider.', 'Kontrollera vilka sökningar som ledde till provserier och återkommande order.'],
  ['El och installation', 'Separera akuta fel från planerade installationer i sökresultaten.', 'Visa referenser för laddplatser inför föreningarnas beslut.', 'Samla mindre installationsjobb områdesvis i bokningen.', 'Lyft serviceavtal och följ upp tidigare installationer.'],
  ['Flytt och städ', 'Gör offertformuläret tydligare om adresser, våningsplan och hiss.', 'Visa vilka dagar som finns kvar vid månadsskiften.', 'Föreslå kompletterande flyttstädning vid bokning.', 'Jämför bokningar per körsträcka och justera upptagningsområdet.'],
  ['Trädvård', 'Öppna intresseanmälan för säsongens skötselavtal.', 'Be om bilder på tomten inför ett platsbesök.', 'Visa hur ni arbetar med stora träd och begränsad åtkomst.', 'Följ upp återkommande beskärning med befintliga kunder.'],
  ['E-handel', 'Granska vilka kategorier som säljer efter returer.', 'Förbättra produktsidor för varor med många frågor.', 'Förbered söksidor för höstens sortiment.', 'Visa sista beställningsdag och följ upp marginal per kampanj.'],
  ["VVS och värme","Se över jourens arbetsområde.","Visa hur ett värmebyte går till.","Öppna bokningen för höstens service.","Jämför trycket på jouren med faktisk bemanning."],
  ["Bygg och renovering","Välj referenser för årets projekt.","Förklara vad som behövs inför ett platsbesök.","Uppdatera möjliga byggstarter.","Följ upp offerter inför våren."],
  ["Lås och säkerhet","Testa om journumret syns direkt på mobilen.","Visa ett anonymiserat införande av passersystem.","Kontrollera bemannade tider i alla kanaler.","Följ upp styrelsebeslut om låsbyten."],
  ["Städ och hemservice","Kartlägg luckorna i återkommande städscheman.","Visa vad som ingår i en storstädning.","Planera kontorsstarter efter semestern.","Jämför restid och kvarvarande kunder per område."],
  ["Markentreprenad","Gå igenom bokade maskinveckor.","Visa vilket underlag som behövs inför dränering.","Beskriv arbetet från grävning till återställning.","Samla underlag för nästa års projekt."],
  ["Redovisning","Förklara hur kunder byter redovisningsbyrå.","Visa hur ni tar emot underlag.","Öppna mötestider för nya kunder.","Bedöm hur mycket tid nya avtal behöver."],
  ["Fastighetsservice","Visa en exempelrapport till styrelsen.","Förbered säsongens fastighetsronder.","Samla material inför höstens budgetmöten.","Följ upp avtalsstarter med beställarna."],
  ["Konsulter","Identifiera vilket beslut beställaren behöver stöd med.","Visa en typisk förstudie.","Beskriv ett digitalt uppstartsmöte.","Jämför förfrågningar med signerade uppdrag."],
  ["Solskydd","Visa mått och alternativ inför våren.","Anpassa bokningen efter lediga montörer.","Visa återstående monteringsveckor.","Räkna hur många måttbesök som blev affärer."],
  ["Rekrytering","Skilj kandidater från företagsförfrågningar.","Beskriv ett första kravmöte.","Prioritera roller där ni har kapacitet.","Jämför möten med beställda uppdrag."],
  ["Trädgård","Planera årets skötselrundor.","Visa vilka besökstider som finns kvar.","Följ upp tidsåtgång per trädgård.","Planera återbesök hos befintliga kunder."],
  ['Annan verksamhet', 'Välj ett mål och mät hur kunder hittar er i dag.', 'Testa ett tydligare erbjudande på den viktigaste tjänstesidan.', 'Jämför kvaliteten på förfrågningar från olika kanaler.', 'Prioritera nästa års insatser utifrån vunna affärer.'],
];
const sectors = ["tak-och-plat","juristbyra","industri","elektriker","flyttfirmor","arborister","e-handel","vvs","byggforetag","las","stadforetag","markentreprenad","redovisning","fastighetsservice","konsulter","solskydd","rekrytering","tradgard","ovrigt"];
const byId = id => document.getElementById(id);
const form = byId('partnerCheck');
const field = name => form.elements.namedItem(name);
const fee = byId('fee');
const sector = byId('sector');
const quarter = byId('quarter');
for (const [i, [name]] of plans.entries()) {
  for (const select of [sector, field('trade')]) select.add(new Option(name, sectors[i]));
}
const requested = new URLSearchParams(location.search).get('bransch');
if (sectors.includes(requested)) field('trade').value = requested;
function season() {
  const q = Number(quarter.value);
  byId('season').textContent = ['Jan till mar', 'Apr till jun', 'Jul till sep', 'Okt till dec'][q];
  byId('task').textContent = plans[sector.selectedIndex][q + 1];
}
sector.onchange = () => {
  field('trade').selectedIndex = sector.selectedIndex;
  refresh();
};
const levels = [
  [9900, byId('feeTitle').textContent, byId('feePlan').textContent],
  [15000, 'Takfirma · fler orter', 'Utveckla söksidor för de orter arbetslagen kan nå, intervjua arbetsledaren och bearbeta era egna projektbilder för sociala medier.'],
  [20000, 'Juristbyrå · fler bokade samtal', 'Dela upp innehåll efter rättsområde, intervjua juristerna och testa en avgränsad sökkampanj om vi avtalat om annonshantering.'],
  [30000, 'Juristbyrå · flera kontor', 'Samordna lokal synlighet, redaktionellt innehåll och bokningsvägar. Jämför hur många första samtal som blir uppdrag per kontor.'],
  [40000, 'Industriföretag · hela Sverige', 'Samla rikstäckande SEO, tekniska landningssidor och automatiserad offertuppföljning. Koppla förfrågningar till ansvarig säljare.'],
  [60000, 'Industriföretag · flera affärsområden', 'Bygg separata kampanjer för service och nyförsäljning. Utveckla en AI-assistent som förbereder svar från godkända produktunderlag.'],
  [85000, 'Industriföretag · nationell samordning', 'Samordna webb, SEO, sociala medier och avtalade kampanjer för flera säljteam. Följ ordervärde per region och fördela resurser efter kapacitet.'],
];

function analyse() {
  const num = key => Number(field(key).value);
  const index = key => field(key).selectedIndex;
  const checks = [
    ['owner', 'Be om administratörsåtkomst till domän, analys och annonskonton.'],
    ['track', 'Koppla de senaste tio förfrågningarna till kanal och avslut.'],
    ['plan', 'Be om ett kvartalsmål med ansvarig och datum.'],
    ['report', 'Be om ett konkret förbättringsförslag vid varje avstämning.'],
  ].filter(([key]) => [0,2].includes(index(key)));
  const priorities = [
    ['Fånga rätt sökningar', ['Börja med lokal SEO och företagsprofilen på Google.', 'Jämför vilka orter som ger lönsamma jobb innan ni utökar er lokala SEO.', 'Prioritera rikstäckande SEO kring tjänster ni kan leverera i hela landet.'][index('market')]],
    ['Förenkla vägen till kontakt', 'Testa er hemsida i mobilen. Kan en ny besökare hitta rätt tjänst och kontakta er utan att leta?'],
    ['Frigör tid för kundarbete', 'Börja med ett återkommande moment. Prova automatiska interna påminnelser om obesvarade offerter.'],
    ['Samla ansvaret', 'Utse en kontakt och gå igenom varje leverantörs uppdrag. Leta efter arbete som faktureras två gånger.'],
    ['Fyll lediga tider', 'Följ upp öppna offerter först. Om det finns utrymme för en kampanj behöver annonshantering och medieköp budgeteras separat.'],
  ];
  const [title, next] = index('capacity') === 2 ? ['Skydda er kapacitet', 'Styr bokningen mot framtida tider och avvakta med att köpa mer trafik.'] :
    index('capacity') === 1 ? ['Förbered nästa säsong', 'Publicera när ni tar nya uppdrag och låt kunder anmäla intresse redan nu.'] : priorities[index('goal')];
  const goal = [
    'Vilka uppdrag vill vi vinna och hur hittar kunderna oss i dag?',
    'Vilket steg på hemsidan gör det svårt att ta kontakt?',
    'Vilka av våra ' + num('hours') + ' timmar per månad kan vi lämna över?',
    'Vad kan vi samla hos en partner och vad bör vi behålla själva?',
    'När finns det luckor i kalendern och hur kan vi fylla dem?',
  ][index('goal')];
  const discussion = index('capacity') === 2 ? 'Vilka uppdrag vill vi prioritera när vi får plats igen?' :
    index('capacity') === 1 ? 'När behöver vi börja synas för att få bokningar till nästa säsong?' : goal;
  const followUp = num('lost') > 0 && index('capacity') === 0 ?
    'Hur kan vi följa upp de förfrågningar som blir obesvarade?' :
    'Hur ska vi avgöra om insatsen lönar sig?';
  byId('callBrief').textContent = [field('trade').selectedOptions[0].textContent,
    field('market').selectedOptions[0].textContent, money(Number(fee.value)) + '/mån i räkneexemplet'].join(' · ') +
    '. ' + discussion + ' ' + followUp;
  const leads = num('lost') * num('rate') / 100;
  const current = ['web','seo','agency','social','other'].reduce((sum,key)=>sum+num(key),0);
  const before = current + num('hours') * num('hourly') + num('ads');
  // Keep the existing extra services in the comparison at the entry level.
  const extras = Number(fee.value) < 15000 ? num('agency') + num('social') : 0;
  const after = Number(fee.value) + extras + (num('hours')-num('free')) * num('hourly') + num('ads');
  const scope = extras ? ' Vi har behållit ' + money(extras) + ' för befintligt innehåll och annonshantering utanför startnivån.' : '';
  const report = {
    priority: title,
    suggest: next + (index('capacity') === 2 ? '' : ' ' + byId('season').textContent + ' · ' + plans[index('trade')][Number(quarter.value)+1]),
    check: checks.length ? 'Att kontrollera med ansvarig eller byrå. ' + checks.map(([,text])=>text).join(' ') : 'Inga tydliga luckor i era angivna rutiner. Behåll det som fungerar och utvärdera igen nästa kvartal.',
    opportunity: num('lost') + ' obesvarade förfrågningar × ' + num('rate') + ' % × ' + money(num('value')) + ' ger ' + (leads === 1 ? 'ett möjligt uppdrag' : format(leads) + ' möjliga uppdrag') + ' och ' + money(leads*num('value')) + ' i möjlig omsättning vid ledig kapacitet. Ett räkneexempel, ingen konstaterad förlust.',
    total: 'I dag räknar ni med ' + money(current) + ' i arvoden, ' + money(num('hours')*num('hourly')) + ' i egen tid och ' + money(num('ads')) + ' i medier. Totalt ' + money(before) + '/mån.',
    difference: 'Med ' + money(Number(fee.value)) + ' i partnerarvode, samma mediebudget och ' + (num('free') === 1 ? 'en frigjord timme' : num('free') + ' frigjorda timmar') + ' blir summan ' + money(after) + '/mån. ' + (after===before ? 'Samma kostnad.' : money(Math.abs(after-before)) + (after<before?' lägre':' högre') + ' beräknad månadskostnad inklusive tid.') + ' Jämförelsen förutsätter att angivna tjänster kan ersättas inom arvodet. Tidsvärdet är ingen kontant besparing.' + scope,
  };
  for (const [id,text] of Object.entries(report)) byId(id).textContent = text;
  byId('sendPlan').href = resultDraft('Plasma Partner', [
    ...['trade','market','goal','capacity'].map(name=>field(name).selectedOptions[0].textContent),
    title, next, discussion, report.check,
    'Obesvarade förfrågningar per månad ' + num('lost') + ' × ' + num('rate') + ' % × ' + money(num('value')),
    'Egen tid ' + num('hours') + ' tim, varav ' + num('free') + ' kan lämnas över. Timvärde ' + money(num('hourly')),
    'Nuvarande arvoden ' + money(current) + ', mediebudget ' + money(num('ads')),
    'Jämfört partnerarvode ' + money(Number(fee.value)) + '. Totalt inkl. tid ' + money(before) + ' i dag och ' + money(after) + ' i exemplet.' + scope,
  ]);
}
function refresh() {
  field('free').max = field('hours').value;
  for (const slider of form.querySelectorAll('input')) slider.previousElementSibling.textContent = format(Number(slider.value));
  sector.selectedIndex = field('trade').selectedIndex;
  season();
  if (!byId('pp-result').hidden) analyse();
}
function budget() {
  const amount = Number(fee.value);
  const [,title,text] = levels.findLast(([min]) => amount >= min);
  byId('feeValue').textContent = money(amount);
  byId('feeTitle').textContent = title;
  byId('feePlan').textContent = text;
  for (const button of document.querySelectorAll('[data-fee]')) button.setAttribute('aria-pressed',button.dataset.fee === fee.value);
  refresh();
}
for (const button of document.querySelectorAll('[data-fee]')) button.onclick = () => {
  fee.value = button.dataset.fee;
  budget();
};
fee.oninput = budget;
form.oninput = refresh;
quarter.oninput = refresh;
form.onsubmit = event => {
  event.preventDefault();
  const result = byId('pp-result');
  result.hidden = false;
  refresh();
  result.focus();
  result.scrollIntoView();
};
budget();
