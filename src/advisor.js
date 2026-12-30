import { cities } from './data/areas.js';
import { seoConsult } from './seo-consult.js';
import { general, trades } from './data/trades.js';
import { examples } from './data/ai-examples.js';
import { estimate, localPrice, widePrice, money, format } from './marketing-math.js';

const fold = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/g,' ').trim();
const guide = slug => '/blogg/' + slug + '/';
const brandStrategy = /varumarkesstrateg|positionering|varumarkesarbete|starka (?:vart )?varumarke/;
const emailMarketing = /e[- ]?postmarknadsfor|nyhetsbrev|mejlserie|mejlutskick|email marketing/;
const aiSearch = /ai[- ]?(?:sok|overviews|synlighet|seo)|\bgeo\b|(?:synas|syns|hittas|kalla|rank[a-z]*|rekommender[a-z]*).*(?:\bai\b|chatgpt|perplexity)/;
const automation = /\bai\b|aiagent|aiassistent|automat|crm\b|offertflode|integration|paminnelse|chatt?bot|prompt|chatgpt.*(?:skriv|svara|mejl|offert|kundsvar)|(?:skriv|mejl|inlagg|kundsvar).*chatgpt/;
const cityNames = cities.map(city => [new RegExp('\\b(' + fold(city.name) + '|' + city.slug + ')s?\\b'),city]);

const ignored = new Set('ett den det man till vad ar och hur ska for kan vart vara dar finns med pa vill jag ger har min om som en ni att fran blir nar oss hjalp behover bor vilket var ska mer eller gora betyder fungerar vilka galler vi er fa mig heter bra basta borja foretag'.split(' '));
const tokens = s => new Set((fold(s).match(/[a-z0-9]{2,}/g) ?? [])
  .filter(w => !ignored.has(w)).map(w => w.length > 6 ? w.replace(/(erna|arna|ande|et|en|er|ar)$/,'') : w));

// Score Swedish guide passages using term rarity. Require a specific match in
// the passage so a general word in the article title can't supply the answer.
export function searchGuides(articles, question) {
  const keys = [...tokens(question)];
  if (!articles?.length || !keys.length) return;
  const documents = articles.flatMap(({title,slug,passages}) => {
    const titleTerms = tokens(title);
    return passages.map(([text,heading]) => ({slug,title,text,titleTerms,body:tokens(text),heading:tokens(heading)}));
  });
  const weights = keys.map(k => Math.log((documents.length+1)/(1+documents.filter(d=>d.body.has(k)).length)));
  let best, top = 0;
  for (const doc of documents) {
    let score = 0, hits = 0, distinct = false;
    keys.forEach((key,i) => {
      if (!doc.body.has(key)) return;
      hits++;
      if (weights[i] > 2.2 && !/^(google|media|digital|hemsida|foretaget|sida|kund|kunder)$/.test(key)) distinct = true;
      score += weights[i] * (1 + Number(doc.heading.has(key)) + Number(doc.titleTerms.has(key)));
    });
    if (score > top && distinct && (hits > 1 || keys.length <= 2)) {
      best = {slug: doc.slug, title:doc.title, text:doc.text};
      top = score;
    }
  }
  return best;
}

function readBudget(q) {
  if (/per ar|om aret|arsbudget|\/ar|per (?:dag|vecka)|dagligen|dagsbudget|veckobudget/.test(q)) return;
  const amount = /(\d{1,3}(?:[ .]\d{3})+|\d+)(?:,(\d+))? *(k\b|tusen\b|tkr\b|kr\b|kronor\b|sek\b|(?=i (?:manaden|budget)|per manad|\/man))/.exec(q);
  if (!amount || /per (?:jobb|uppdrag|affar|lead|kund|klick)|snittvarde|ordervarde|fakturerar|omsatter|uppdragsvarde|i snitt|arvode|tjanar|kostar ett/.test(q)) return;
  const sum = Number(amount[1].replace(/[ .]/g,'') + '.' + (amount[2] || 0)) * (/^(k|tusen|tkr)$/.test(amount[3]) ? 1000 : 1);
  if (sum > 100000000) return;
  return {sum, media:/annonsbudget|mediabudget|till annonser|i annonser|pa annonser|annonskostnad/.test(q)};
}

// A place supplied by the visitor is only a target area. Only entries in
// the city directory can generate a location URL.
function namedPlace(question) {
  const place = question.match(/(?:^|\s)(?:[Ii]|[Kk]ring|[Rr]unt|[Nn]ära|[Oo]rt:)\s+([A-ZÅÄÖ][a-zåäöéü-]{2,})(?=[\s,.?!]|$)/u)?.[1];
  if (!place || /^(google|meta|maps|chatgpt|sverige|facebook|instagram|linkedin|tiktok|bing|search|youtube|wordpress|shopify|sommar|host|var|vinter|januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december)$/.test(fold(place))) return;
  return place;
}

function updateContext(question, previous) {
  const q = fold(question);
  const ctx = {...previous};
  delete ctx.review;
  const match = trades.find(t=>t.match.test(q));
  if (match) ctx.trade = match.label;
  const city = cityNames.find(([re])=>re.test(q))?.[1];
  const place = city?.name || namedPlace(question);
  if (place) {
    ctx.city = city?.slug;
    ctx.place = place;
  }
  if (place || /\blokal/.test(q)) ctx.national = false;
  if (/hela (?:landet|sverige)|rikstack|nationell|flera ort|hela riket/.test(q)) {
    ctx.national = true;
    delete ctx.city;
    delete ctx.place;
  }
  if (/mot foretag|b2b|foretagskunder|till foretag/.test(q)) ctx.audience = 'Företag';
  if (/privatperson|privatkunder|villaagare|b2c/.test(q)) ctx.audience = 'Privatpersoner';
  if (/brf|forening/.test(q)) ctx.audience = 'Föreningar';
  const spend = readBudget(q);
  if (spend) ctx.spend = spend;
  if (brandStrategy.test(q)) ctx.service = 'Varumärkesstrategi';
  else if (emailMarketing.test(q)) ctx.service = 'E-postmarknadsföring';
  else if (aiSearch.test(q)) ctx.service = 'SEO';
  else if (automation.test(q)) ctx.service = 'Automation';
  else if (/google ads|sokannonser/.test(q)) ctx.service = 'Google Ads';
  else if (/meta ads|facebook ads/.test(q)) ctx.service = 'Meta Ads';
  else if (/seo|sokmotoroptimer/.test(q)) ctx.service = 'SEO';
  else if (/hemsid|webbplats|webbsida/.test(q)) ctx.service = 'Hemsida';
  else if (/annonser/.test(q)) ctx.service = 'Annonsering';
  else if (match?.label === 'E-handel') ctx.service = 'E-handel';
  else if (/sociala medier|content|innehallsproduktion/.test(q)) ctx.service = 'Innehåll';
  return ctx;
}

export function contextLabels(ctx) {
  const city = cities.find(item=>item.slug === ctx.city);
  const spend = ctx.spend;
  return [...new Set([ctx.trade, city?.name || ctx.place || (ctx.national ? 'Hela Sverige' : ''), ctx.audience,
    spend && (spend.media ? 'Annonsbudget ' : 'Marknadsföringsbudget ') + money(spend.sum) + '/mån', ctx.service].filter(Boolean))];
}

function scenario(q, input, result) {
  if (!input) return result('Kontrollera reglagen', 'Fyll i kalkylatorns värden så kan jag visa vad som behöver ändras för att nå nollresultat.', [], ['Till kalkylatorn','#kalkyl']);
  const values = {...input};
  const spend = readBudget(q);
  const fields = {
    leads: /(\d+) *(?:leads?\b|forfragningar)/,
    rate: /(\d+) *% *(?:i )?(?:konverter|av (?:mina |vara )?leads|blir (?:jobb|uppdrag|kund))|konverter(?:ing(?:en)?|ar)(?: av leads)?(?: pa| ar| till| blir)? *(\d+) *%/,
    margin: /(\d+) *% *(?:i )?(?:tackningsgrad|marginal)|(?:tackningsgrad|marginal)(?:en)?(?: pa| ar| till| blir)? *(\d+) *%/,
    value: /(\d+(?: \d{3})*) *(?:kr|kronor) *(?:per (?:jobb|uppdrag|affar)|i snitt)/,
    ads: /(\d+(?: \d{3})*) *(?:kr|kronor) *(?:i annonsbudget|till annonser)/,
  };
  for (const [field,re] of Object.entries(fields)) {
    const match = re.exec(q);
    if (match && !/[-.,\d]$/.test(q.slice(0,match.index))) values[field] = Number((match[1] ?? match[2]).replaceAll(' ',''));
  }
  if (spend?.media) values.ads = spend.sum;
  if (spend && !spend.media && /budget|investerar|satsar|totalt|marknadsforing/.test(q)) {
    const {websiteMonthly} = estimate(input);
    const fixed = input.budget + websiteMonthly;
    if (spend.sum < fixed) return result('Budgeten täcker inte månadskostnaden',
      'Byråarvodet' + (websiteMonthly ? ' och hemsidan kostar tillsammans ' : ' är ') + money(fixed) + ' per månad. Det överstiger er marknadsföringsbudget på ' + money(spend.sum) + ' per månad. Kontrollera om ni bara har angett annonsbudgeten.',
      [],['Se kostnaderna','#kalkyl'],['Vad kostar lokal SEO?', 'Vad kostar Google Ads?']);
    // The ad slider accepts whole kronor. Keep the example within the total budget.
    values.ads = Math.floor(spend.sum - fixed);
  }
  const {value,leads,rate,margin,budget,ads} = values;
  if (rate > 100 || margin > 100 || leads > 100000 || value < 100 || value > 100000000 || ads > 100000000) {
    return result('Värdet ligger utanför kalkylen', 'Använd reglagen. Täckningsgrad och konvertering anges i hela procent mellan 0 och 100.',[],['Kontrollera värden','#kalkyl']);
  }
  const r = estimate(values);
  const change = Object.keys(values).some(key=>values[key] !== input[key]);
  const answer = result(r.net < 0 ? money(-r.net) + ' saknas per månad' : money(r.net) + ' kvar per månad',
    (change ? 'Jag har justerat reglagens exempel för den här frågan. ' : 'Jag utgår från reglagen. ') +
    format(leads) + ' leads med ' + rate + ' % konvertering ger i snitt ' + format(r.won) + ' vunna uppdrag. Det är ett räkneexempel före fasta kostnader och skatt.',
    [
      'Vid ett snittvärde på ' + money(value) + ' och ' + margin + ' % täckningsgrad bidrar varje uppdrag med ' + money(r.perJob) + ' efter rörliga kostnader.',
      'Från ' + money(r.gross) + ' drar vi ' + money(budget) + ' i byråarvode' +
        (r.websiteMonthly ? ', ' + money(r.websiteMonthly) + ' för hemsidan' : '') +
        ' och ' + money(ads) + ' för annonser. Det ger ' + format(r.roi,1) + ' % avkastning.',
      !r.jobs ? 'Inget finns kvar för marknadsföring. Se över pris och rörliga kostnader.' :
        !rate ? 'Med 0 % konvertering hjälper fler förfrågningar först när ni också börjar vinna uppdrag.' :
        'För att täcka kostnaden krävs ' + r.jobs + (r.jobs===1?' vunnet uppdrag':' vunna uppdrag') + ', cirka ' + format(r.inquiries) + ' leads med den här konverteringen. Varje lead får i snitt kosta högst ' + money(r.perJob * rate / 100) + ' inklusive arvode.',
    ],['Se reglagen','#kalkyl'],['Hur höjer vi konverteringen?', 'Hur mäter vi resultatet?']);
  if (change) {
    answer.values = values;
    const difference = r.net - estimate(input).net;
    answer.steps.push(difference === 0 ? 'Resultatet är samma som med nuvarande reglage.' :
      'Det blir ' + money(Math.abs(difference)) + (difference > 0 ? ' mer' : ' mindre') + ' kvar per månad jämfört med nuvarande reglage.');
  }
  return answer;
}

export function advise(question, previous = {}, input, articles) {
  const q = fold(question);
  const ctx = updateContext(question, previous);
  const trade = trades.find(t=>t.label === ctx.trade) || general;
  const city = cities.find(c=>c.slug === ctx.city);
  const area = ctx.place ? ' i ' + ctx.place : ctx.national ? ' i hela Sverige' : '';
  const service = trade.service + area;
  const capital = s=>s[0].toUpperCase()+s.slice(1);
  const audience = {
    'Föreningar':'Ge styrelsen ett underlag att ta till nästa möte med omfattning, ansvar och prisdelar.',
    'Företag':'Visa inköparen leveranstider, kontaktperson och hur ni följer upp ett avtal.',
    'Privatpersoner':'Beskriv vad som ingår i priset och hur kunden förbereder ett första besök.',
  }[ctx.audience] || trade.split;
  const localLink = city ? ['Så arbetar vi i ' + city.name, '/webbyra-' + city.slug + '/'] : ['Se alla orter','/webbyra/'];
  const standard = ['Gör en 30-dagarsplan', 'Vad kostar det?', 'Hur mäter vi resultatet?'];
  function result(title, intro, steps = [], link, suggestions = standard) {
    return {title,intro,steps,link,suggestions,context:ctx};
  }
  const article = slug => ['Läs guiden',guide(slug)];
  const seoPrice = ctx.national ? widePrice : localPrice;
  const start = (ctx.national ? 'Bredare SEO' : 'Lokal SEO') + ' börjar på ' + money(seoPrice) + '/mån exklusive moms.';
  const spend = ctx.spend;
  const room = !spend ? start : spend.media ?
    'Er annonsbudget är ' + money(spend.sum) + ' i månaden. Byråarvodet tillkommer. Räkna med båda kostnaderna när ni jämför vad det kostar att vinna ett uppdrag.' :
    (spend.sum < seoPrice ? 'Er marknadsföringsbudget på ' + money(spend.sum) + ' i månaden är lägre än vårt frånpris för ' + (ctx.national ? 'bredare' : 'lokal') + ' SEO. Börja med att själva skapa en tjänstesida och följ upp hur många som kontaktar er via den.' :
      start + ' Om ni väljer det upplägget till frånpriset återstår ' + money(spend.sum - seoPrice) + ' av er marknadsföringsbudget på ' + money(spend.sum) + ' i månaden. Vi lämnar en separat offert för arbetet med annonserna.');
  const pricing = /\b(pris|kostar|kostnad|kostnaden|kostnader|franpris|arvode|billigast|moms|bindningstid|avtal|priser|abonnemang)\b/.test(q);
  const ads = ['Google Ads','Meta Ads','Annonsering'].includes(ctx.service);
  const compare = /seo|organisk/.test(q) && /\bads\b|annonser/.test(q);
  const plan = /dagars?plan|30 dagar|strategi|gor(?:a)? en plan|handlingsplan|prioritera|marknadsplan|marknadsforingsplan|nasta steg/.test(q);
  const keywords = /sokord|sokfras|nyckelord|keywords|soktermer/.test(q);
  const capture = 'Be om ' + trade.ask + '.';
  const evidence = 'Visa ' + trade.proof + '.';
  const assessment = seoConsult(q, ctx, previous, pricing);
  if (assessment) return assessment;

  if (/konkurrentanalys|jamfor.*konkurrent|analysera.*konkurrent/.test(q)) {
    return result('Jämför två sidor för samma tjänst','Utgå från vad en kund behöver veta om ' + service + ' innan det är dags att ringa.',[
      'Välj två tjänstesidor och en gemensam sökfras. Läs huvudrubrikerna och jämför kontaktvägarna.',
      'Kontrollera sedan vad som ingår i priset och vilka referenser som visas.',
    ],['Gör en konkurrentanalys','/verktyg/konkurrentanalys/']);
  }
  if (/ai[- ]?synlighetsanalys|(?:testa|mat[aer]*|granska|analysera).*(?:ai[- ]?svar|ai[- ]?synlighet|chatgpt|perplexity|gemini)/.test(q)) {
    return result('Se om ni nämns i AI-svaren','Ställ en kundfråga utan företagsnamnet i en ny konversation.',[
      'Klistra in svaren med källadresser i verktyget. Vi skiljer ett omnämnande från en träff på er domän.',
      'Läs sammanhanget och kontrollera att uppgifterna verkligen gäller er.',
    ],['Granska AI-svar','/verktyg/ai-synlighet/']);
  }
  if (brandStrategy.test(q) || (ctx.service === 'Varumärkesstrategi' && pricing)) {
    return result('Varför väljer kunden er?', 'Vi går igenom vunna och förlorade affärer och tar fram en varumärkesstrategi på offert.',[
      'Välj tre uppdrag ni vill vinna igen. Fråga beställarna vad som avgjorde deras val.',
      evidence + ' Använd samma huvudbudskap på hemsidan, i annonsen och i offerten.',
    ],['Se hur vi arbetar','/varumarkesstrategi/'],['Jämför med en konkurrent','Vad kostar det?']);
  }
  if (emailMarketing.test(q) || (ctx.service === 'E-postmarknadsföring' && pricing)) {
    return result('När behöver kunden er igen?', 'Vi lämnar offert utifrån antal mejl, mallar och system som behöver kopplas ihop.',[
      'Välj ett återkommande behov hos de kunder som bett om utskick. Föreslå ett nästa steg som går att besvara direkt.',
      'Stoppa påminnelser för dem som redan har svarat, bokat eller avregistrerat sig. Följ upp återbesök och beställningar.',
    ],['Se ett exempel på en mejlserie','/e-postmarknadsforing/'],['Vad kostar det?', 'Hur kan AI hjälpa oss?']);
  }

  const aiFollowUp = /tidsvinst|spara tid|tid.*spar|hur mater|vilka risker|personuppgifter|folj.*upp.*offert|kundmejl|skriv.*inlagg|kostar det|vad kostar ni|vad ar priset|pris for det|forsta test/;
  if (ctx.service === 'Automation' && (automation.test(q) || aiFollowUp.test(q))) {
    const example = examples[trade.label];
    const task = /inlagg|innehall|publicer|sociala medier|kundcase/.test(q) ? 'inlagg' :
      /offert|paminnelse|uppfolj|folj.*upp/.test(q) ? 'offert' :
      /kundmejl|kundsvar|inkorg|visa en ai-agent/.test(q) ? 'svar' : previous.aiTask || 'svar';
    ctx.aiTask = task;
    const lab = '/ai-automation/?uppgift=' + task + (example ? '&bransch=' + example.id : '');
    const tryIt = ['Prova i AI-labbet',lab + '#ai-labbet'];
    const more = ['Hur mycket tid kan vi spara?', 'Vilka risker finns med AI?', 'Vad kostar det?'];
    if (/fler (?:kunder|uppdrag|leads|bokningar)|leadgenerering|hitta kunder/.test(q)) {
      return result('Börja med förfrågningar som rinner ut i sanden', 'Gå igenom tio anonymiserade förfrågningar om ' + service + ' som aldrig blev bokningar. Låt en assistent sortera dem efter var dialogen stannade.', [
        'Skilj uteblivna svar från fel typ av uppdrag och kunder som redan tackat nej.',
        example ? 'Om en uppgift ofta saknas kan ni pröva den här frågan redan i första svaret. ”' + example.ask + '”' : capture,
        'Låt den som tar samtalen bedöma förslagen. Jämför hur många relevanta förfrågningar som blir möten före och efter ändringen.',
      ], tryIt, ['Hur följer vi upp en offert?', 'Hur mäter vi resultatet?', 'Vad kostar det?']);
    }
    if (/intern assistent|kunskapsbank|interna dokument|personalhandbok|intern ai/.test(q)) {
      return result('En assistent för era egna rutiner', 'Välj ett dokument som teamet använder ofta. Börja med frågor där ni kan kontrollera svaren själva.', [
        'Be assistenten visa vilket stycke och vilken version som stöder varje svar.',
        'Testa en fråga som dokumentet inte besvarar och två dokument som säger olika saker. I båda fallen ska en kollega ta över.',
        'Bestäm vem som uppdaterar underlaget och vilka personer som får läsa det.',
      ], ['Se våra AI-lösningar','/ai-automation/#losningar'], more);
    }
    if (pricing && !/priset i|prisforslag|ge pris|lamna pris|avtal.*gransk/.test(q)) {
      return result('Vad kostar en AI-assistent?', 'AI-labbet är gratis. För en egen lösning lämnar vi en offert utifrån uppgiften, antalet ärenden och vilka system ni använder.', [
        'Välj ett återkommande moment och mät hur lång tid det tar i dag.',
        'Be om separata belopp för att bygga lösningen, för löpande drift och för eventuella licenser.',
      ], ['Diskutera ett första test','/kontakt/?service=automation#contact-form'], ['Hur mycket tid kan vi spara?', 'Visa en AI-agent']);
    }
    if (/personuppgift|integritet|risk|sekretess|kanslig|kunddata|godkann/.test(q)) {
      return result('Börja med ett ärende som ska stoppas', 'Testa ett fiktivt mejl där kunden tackar nej precis innan en påminnelse ska skickas.', [
        'Kontrollera att rätt ärende hittas och att påminnelsen stoppas.',
        'Bestäm vem som får läsa uppgifterna och hur länge de ska sparas. Undvik att lägga in riktiga kunduppgifter i testet.',
        example?.review || 'Utse en person som ansvarar för kontrollen innan något går till kund.',
      ],['Testa en avbruten uppföljning',lab.replace('uppgift=' + task,'uppgift=offert') + '&andring=1#ai-labbet'], ['Visa ett kundmejl', 'Vad kostar det?']);
    }
    if (/tidsvinst|spara tid|tid.*spar|rakna|hur mater|hur mycket tid/.test(q)) {
      return result('Mät tiden efter rättelser', 'Om en uppgift tar tolv minuter i dag och fem minuter med granskning frigör ni sju minuter per gång. Vid 60 uppgifter blir det sju timmar i månaden.', [
        'Testa samma typer av ärenden med och utan hjälp. Ta med tiden för att rätta fel och hantera undantag.',
        'Jämför antalet missade uppgifter och felaktiga besked innan ni utökar testet.',
      ], ['Räkna med era egna tider',lab + '#tidskalkyl'], ['Vilka risker finns med AI?', 'Vad kostar det?']);
    }
    if (task === 'inlagg') {
      return result('Från arbetsanteckning till inlägg', example ? 'Tänk er den här anteckningen. ”' + example.notes + '”' : 'Utgå från ett arbete som ni har tillåtelse att berätta om.', [
        'Bekräfta först att underlaget får användas externt.',
        example ? 'Exempel på utkast. ”' + example.post + '”' : 'Beskriv vad kunden behövde och hur ni löste uppgiften. Håll er till anteckningen.',
        'Jämför med originalet och godkänn bild och text innan ni publicerar.',
      ],tryIt,more);
    }
    if (task === 'offert') {
      return result('Följ upp en offert med AI', 'Låt en agent hitta rätt ärende i kundsystemet och kontrollera senaste beskedet före uppföljningen.', [
        'Vid ett nej eller ett redan bokat arbete ska påminnelsen stoppas.',
        example ? 'Exempel på en fråga när kunden väntar på er återkoppling. ”' + example.follow + '”' : 'Låt assistenten formulera en fråga om den del av förslaget som kunden undrade över.',
        'Kontrollera sena svar och telefonsamtal innan ni skickar något.',
      ],tryIt,more);
    }
    return result('En AI-agent för ' + (ctx.trade ? trade.label.toLowerCase() : 'nya kundärenden'), example ?
      'Ett tänkt kundmejl kan se ut så här. ”' + example.mail + '”' :
      'En agent kan läsa ett inkommande mejl, hitta rätt ärende och förbereda ett svar. Ni bestämmer vad som får skickas.', [
      example ? 'Första följdfrågan kan vara ”' + example.ask + '”' : capture,
      example ? 'När kunden kompletterar kan svaret bli ”' + example.ready + '”' : 'Markera vilka uppgifter som saknas och skriv ett svarsförslag.',
      example?.review || 'En person kontrollerar pris och leveranstid innan kunden får besked.',
    ], tryIt, ['Hur följer vi upp en offert?', 'Kan AI skriva inlägg?', 'Hur mycket tid kan vi spara?']);
  }

  if (spend && !spend.media && spend.sum >= 9900 && /ryms hemsida och seo i var budget/.test(q)) {
    const remainder = spend.sum - 9900;
    return result('Förslag för ' + service, 'Med Plasma Partner från 9 900 kr/mån för hemsida och SEO återstår vid frånpriset ' +
      money(remainder) + ' av ' + money(spend.sum) + ' per månad exklusive moms.', [
      'Vi börjar med en sida om ' + service + '. ' + evidence,
      remainder ? 'Reservera resten tills ni vet vad annonshanteringen kostar. Både arvodet och annonsbudgeten ska rymmas där.' :
        'Hela budgeten går då till hemsida och SEO. Vänta med betalda annonser.',
      'Samarbetet löper i 12 till 48 månader. Albin bekräftar omfattning och slutpris i en offert.',
    ], ['Se Plasma Partner','/helhetslosningar/'], ['Gör en 30-dagarsplan','Hur mäter vi resultatet?']);
  }
  if (spend && !spend.media && spend.sum > seoPrice && /fordela.*budget/.test(q)) {
    return result('Så kan ni fördela marknadsföringsbudgeten', room, [
      'Börja med en sida om ' + service + '. ' + evidence,
      'Dra av arvodet för annonseringen från det återstående beloppet. Använd resten för att testa sökannonser som leder till tjänstesidan.',
      'Följ upp vilka sökningar som leder till vunna uppdrag. Lägg mer av nästa månads budget på det som ger lönsamma jobb.',
    ], ['Räkna på fördelningen','#kalkyl'], ['Gör en 30-dagarsplan', 'Ge mig sökord', 'Hur mäter vi resultatet?']);
  }
  if (/ge mig en offert|be om (?:en )?offert|fa (?:en )?offert|skicka (?:en )?offert/.test(q)) {
    return result('Underlag för en offert', 'Berätta för oss vad ni vill uppnå med ' + service + ' så återkommer vi med ett förslag på omfattning och pris.',[
      'Ange vilka uppdrag ni vill ha fler av och när ni kan ta emot nya kunder.',
      'Beskriv vad ni gör i dag och hur många förfrågningar som brukar bli affärer.',
      'Ange om kostnaden för annonser ingår i er marknadsföringsbudget.',
    ],['Be om en offert','/kontakt/']);
  }
  if (/hur mycket.*(?:lagga|satsa|investera)|lagom.*budget|rimlig.*budget|hur stor.*budget|bra pris per lead|rimligt pris per lead|bra konvertering/.test(q) && input) {
    const r = estimate(input);
    const limit = r.perJob * input.rate / 100;
    return result('Vad får ett nytt uppdrag kosta?', 'Utgå från vad ett uppdrag bidrar med efter rörliga kostnader. Här använder jag era reglage som exempel.',[
      'Vid ' + money(input.value) + ' per jobb och ' + input.margin + ' % täckningsgrad blir det ' + money(r.perJob) + ' per vunnet uppdrag.',
      'Om ' + input.rate + ' % av förfrågningarna blir jobb är ' + money(limit) + ' per lead gränsen för att täcka marknadsföringen, inklusive arvode.',
      limit && input.leads ? 'Med ' + input.leads + ' leads blir motsvarande gräns ' + money(r.gross) + ' per månad. Lägg budgeten lägre för att lämna utrymme för fasta kostnader och vinst.' :
        'Med de här värdena finns inget utrymme för marknadsföring. Kontrollera antalet förfrågningar, marginalen och andelen som blir kunder.',
    ],['Justera räkneexemplet','#kalkyl'],['Tolka min kalkyl','Hur får vi bättre leads?']);
  }
  if (!plan && /kalkyl|rakna|avkastning|break.?even|lonsam|ga (?:ihop|jamnt|plus)|roi\b|rad med|max.*(?:lead|kund)|(?:kosta|betala).*per lead|hur manga (?:leads|jobb|uppdrag|forfragningar)|\d+ *(?:leads?|forfragningar)\b|\d+ *%/.test(q)) return scenario(q,input,result);
  if (/tackningsgrad|snittvarde|vad (?:ar|betyder) (?:ett )?lead|vad (?:ar|betyder) konvertering/.test(q)) {
    return result('Från förfrågan till uppdrag','Ett lead är en möjlig kund som hör av sig. Om två av tio beställer blir konverteringen 20 %.',[
      'Snittvärdet är intäkterna från vunna jobb delat med antalet jobb.',
      'Fakturerar ni 15 000 kr och har 9 000 kr i rörliga kostnader blir 6 000 kr kvar. Täckningsgraden är då 6 000 delat med 15 000, alltså 40 %.',
    ], ['Prova era värden','#kalkyl'],['Tolka min kalkyl', 'Hur får vi bättre leads?']);
  }
  if (/kontakta|boka (?:ett )?(?:mote|samtal)|na er|ringa er|telefonnummer|viktor|albin|(?:er|eran) (?:mejl|adress)|^(?:kontakt|mejl|mail|ring|telefon)$/.test(q)) {
    return result('Prata med oss','Viktor nås på 073-512 98 83 och viktor@plasmamedia.se. Albin nås på 073-536 57 88 och albin@plasmamedia.se.',[],['Föreslå en tid','/kontakt/']);
  }
  if (/vilka ar ni|var (?:sitter|ligger|finns) ni|vilka jobbar (?:hos|pa)|ert team/.test(q)) {
    return result('Två personer i Helsingborg','Vi arbetar digitalt med kunder i hela Sverige. Ni har direktkontakt med dem som utför arbetet.',[],['Lär känna oss','/om-oss/']);
  }
  if (/plasma partner|marknadspartner|extern marknadsavdelning|helhetslosning/.test(q)) {
    return result('Plasma Partner från 9 900 kr/mån exkl. moms','Ofta börjar vi med hemsida och SEO. Ni får en egen plan för 12 till 48 månader. Annonshantering ingår inte i frånpriset och mediebudget tillkommer.',[],['Bygg ert upplägg','/helhetslosningar/#behov']);
  }
  if (/exklusiv|hur manga (?:lopande )?kunder (?:tar|har|arbetar)|konkurrenter i|helhetslosning|vilka tjanster|vad erbjuder/.test(q)) {
    return result('Nära samarbete med varje kund','Vi arbetar endast med ett begränsat antal kunder åt gången. Vi kan samla webb, SEO, annonser, innehåll, varumärkesstrategi, e-post och automation i ett avtal. Geografisk branschexklusivitet kan avtalas separat.',[],['Våra helhetslösningar','/helhetslosningar/']);
  }
  if (pricing && !plan && !compare && !keywords && !/per (?:lead|klick|kund|konvertering)|leadkostnad/.test(q)) {
    if (ctx.service === 'E-handel' || /\be-?handel/.test(q)) return result('Offert för e-handel','Vi räknar på sortiment, betalning, leveranser och integrationer. E-handel får en egen offert.',[evidence,trade.split],['Diskutera webbutiken','/kontakt/?service=ehandel']);
    if (ads) return result('Arvode och annonsbudget', 'Arbetet med annonsering prissätts i en egen offert. Det finns inget fast frånpris för Google Ads eller Meta Ads.',[
      spend?.media ? room : 'Bestäm hur mycket ni vill lägga på själva annonsvisningarna per månad.',
      'Ange arvode och annonsbudget var för sig i kalkylatorn. Grundvärdet är vårt frånpris för lokal SEO.',
    ],['Räkna på kampanjen','#kalkyl'],['Skriv en annons','Ge mig sökord','Tolka min kalkyl']);
    if (ctx.service === 'Hemsida') return result('Hemsida från 1 250 kr/mån','En företagshemsida kostar normalt 15 000 till 25 000 kr per år exklusive moms, fördelat på tolv månader. Design, utveckling, drift och underhåll ingår. Omfattning och avtalsperiod anges i offerten.',[],['Se webbupplägget','/hemsida/']);
    if (['Innehåll','Automation'].includes(ctx.service)) return result('Vi lämnar offert',ctx.service === 'Innehåll' ? 'Pris beror på kanaler, antal publiceringar och vem som producerar foto, film och text.' : 'Pris beror på vilka system vi kopplar ihop, volym och vilka steg en person ska godkänna.',[],['Be om en offert','/kontakt/']);
    return result('Priser för marknadsföring',spend ? room : start,[
      ctx.national ? 'För en avgränsad ort börjar lokal SEO på ' + money(localPrice) + '/mån.' : 'För flera marknader kostar bredare SEO från ' + money(widePrice) + '/mån.',
      'Hemsida från 1 250 kr/mån. Annonsering offereras separat. Omfattning och avtalsperiod bekräftas i offerten.',
    ],['Jämför priser','/priser/'],['Tolka min kalkyl','SEO eller Google Ads?', 'Gör en 30-dagarsplan']);
  }

  if (compare && !/30 dagar|dagars?plan/.test(q)) {
    ctx.service = undefined;
    return result('Testa efterfrågan eller bygg synlighet?', 'För ' + service + ' skulle jag utgå från hur snart ni kan ta emot nya kunder.',[
      'Har ni luckor nu kan ni prova en avgränsad sökkampanj mot personer som vill beställa. ' + capture,
      'För löpande synlighet kan en tjänstesida visa ' + trade.proof + '. ' + room,
      'Jämför vad ett vunnet uppdrag kostar i varje kanal med samma tidsperiod och alla arvoden inräknade.',
    ],article('seo-eller-google-ads-vad-ska-man-valja'),['Ge mig sökord','Gör en 30-dagarsplan','Vad kostar Google Ads?']);
  }
  if (plan || /sasong|hogsasong|lagsasong/.test(q)) {
    const season = /sasong/.test(q);
    const channel = ctx.service === 'Meta Ads' ? 'Prova två inledningar till samma film och håll målgrupp och erbjudande lika.' :
      ads ? 'Starta en avgränsad kampanj och läs vilka sökningar som faktiskt kostar pengar.' :
      'Publicera en tydlig tjänstesida och kontrollera att den kan hittas i sökningen.';
    return result('30 dagar för ' + service, season ? 'Räkna bakåt från första lediga arbetsveckan och använd planen före säsongsstart.' :
      ads && !spend?.media ? 'Sätt ett tak för annonskostnaden och håll arvodet separat. Anpassa taket efter antalet lediga tider.' : room,[
      'Dag 1 till 7. Gå igenom de tio senaste förfrågningarna. Vilka ville ni vinna och hur hittade de er?',
      'Dag 8 till 14. ' + evidence + ' ' + capture,
      'Dag 15 till 21. ' + channel + ' ' + audience,
      'Dag 22 till 30. Stäm av nya kontakter, skickade offerter och vunna jobb per kanal. Följ öppna offerter separat innan ni drar slutsatser.',
    ],city ? localLink : ['Räkna på planen','#kalkyl'],['Ge mig sökord','Skriv en annons','Hur mäter vi resultatet?']);
  }
  if (keywords) {
    const location = ctx.place ? ' ' + ctx.place : '';
    return result('Sökord att pröva', 'Det här är idéer för ' + service + '. Kontrollera faktisk volym och relevans i Sökordsplaneraren.',[
      'Nära beställning. Testa ”' + trade.service + location + '” och ”' + trade.service + ' offert' + location + '”.',
      'En andra sökgrupp kan utgå från ”' + trade.related + location + '”. Ge den en sida som svarar på just den frågan.',
      'Kontrollera söktermer som ”utbildning”, ”jobb” och ”gör det själv”. Lägg bara till negativa sökord när de verkligen saknar värde för er.',
    ],article('nyckelordsanalys-nyborjare'),['Skriv en annons','Vad ska landningssidan innehålla?', 'Hur mäter vi resultatet?']);
  }
  if (/annons(text|forslag|utkast)|(?:skriv|skapa|exempel|ge mig|gora).*annons/.test(q)) {
    const meta = ctx.service === 'Meta Ads';
    if (!meta) ctx.service = 'Google Ads';
    return result(meta ? 'Utkast för Meta' : 'Utkast för Google Ads', 'Anpassa texten efter vad ni kan leverera. Stäm av tjänst, ort och längd i annonsverktyget före publicering.',[
      'Rubrik 1. ' + capital(service),
      'Rubrik 2. ' + (ctx.audience === 'Föreningar' ? 'Underlag till styrelsen' : 'Be om ett prisförslag'),
      'Text. Planerar ni ' + service + '? Berätta vad ni behöver och när så kan vi föreslå nästa steg.',
      (meta ? 'Bildidé. ' : 'På landningssidan. ') + evidence + ' ' + capture,
    ],['Om annonsering','/google-ads/'],['Ge mig sökord','Vad ska landningssidan innehålla?', 'Vad kostar annonsering?']);
  }
  if (/meta ads.*google|google.*meta ads|facebook.*google/.test(q)) {
    return result('När kunden söker eller när ni visar', 'Google Ads kan fånga en sökning på ' + service + '. På Meta kan ni visa ' + trade.proof + '.',[
      'Har ni kort om ledig tid, börja där behovet redan uttrycks i en sökning.',
      'Har ni bra material före säsongen, jämför två vinklar på Meta. Mät kvalificerade förfrågningar per kanal.',
    ],article('meta-ads-vs-google-ads'));
  }
  if (/\bmat(er\b|a\b|ning|etal)|spar(a\b|ar\b|ning)|utvardera|folj(a|er) upp|leadkostnad|per (?:lead|klick|kund|konvertering)|\b(cpa|cpl|roas|ctr|cpc|ga4|kpi)\b/.test(q)) {
    const metric = [
      ['roas','ROAS är försäljningsvärde delat med annonskostnad. Marginal och byråarvode behöver också räknas in när ni bedömer lönsamheten.'],
      ['ctr','Klickfrekvens är antalet klick delat med visningar, gånger 100.'],
      ['cpc','Kostnad per klick är annonskostnaden delad med antalet klick.'],
      ['cpa','Kostnad per konvertering är kostnaden delad med antalet slutförda mål. Bestäm först om målet är en förfrågan eller en affär.'],
    ].find(([term])=>q.includes(term));
    return result('Följ ' + service + ' hela vägen',metric?.[1] || 'Kostnaden per lead är marknadsföringskostnaden delad med antalet nya förfrågningar. Räkna också på dem som blir kunder.',[
      'Registrera en slutförd förfrågan en gång. Redovisa klick på telefonnummer separat från besvarade samtal.',
      'Spara kanal och utfall för varje kontakt. ' + capture,
      'Dela kostnaden per kanal med antalet vunna uppdrag från den kanalen. Finns inga avslut ännu, visa kostnad och öppna offerter var för sig.',
    ],article('konverteringssparning-google-ads'),['Tolka min kalkyl','Hur får vi bättre leads?']);
  }
  if (/daliga|battre leads|kvalitet|fel (?:typ|kund|lead)|irrelevant|oseri|spam|kvalificer|billiga leads/.test(q)) {
    return result('Vilka förfrågningar vill ni ha?', 'Gå igenom de senaste förfrågningarna om ' + service + '. Markera varför ni tackade nej till vissa.',[
      'Dela upp bortfallet i fel område, fel typ av jobb, pris eller tidsbrist. ' + audience,
      'Skriv ut vad som ingår och vilka tider som finns. ' + capture,
      'Jämför kostnaden per accepterad offert före och efter ändringen. Färre förfrågningar kan vara bra om fler blir rätt uppdrag.',
    ],article('hur-far-man-fler-leads-fran-hemsidan'));
  }
  if (aiSearch.test(q) || /chatgpt|perplexity/.test(q)) {
    return result('Gör svaren möjliga att kontrollera','Utgå från en konkret fråga en kund ställer om ' + service + ' före ett köp.',[
      'Ge ett kort svar i sidans text. Beskriv vad som påverkar pris och leveranstid.',
      evidence + ' Ange vem som kan svara på följdfrågor och när innehållet granskades.',
      'Kontrollera indexering och följ hänvisningar till sidan. Det går inte att lova att en AI-tjänst väljer er som källa.',
    ],article('hur-syns-man-i-chatgpt'));
  }
  if (/hur lang tid|hur snabbt|nar (?:ser|far|syns).*resultat|tidslinje/.test(q) && !ads) {
    ctx.service = 'SEO';
    return result('När märks SEO?', 'Planera för månader och följ utvecklingen längs vägen. Tidigare synlighet och konkurrens påverkar när ni får effekt.',[
      'Kontrollera först att sidan för ' + service + ' är indexerad.',
      'Följ visningar och klick på relevanta sökningar i Search Console. Jämför samma säsong om efterfrågan varierar.',
      'Stäm av hur många besök som faktiskt blev förfrågningar och jobb.',
    ],article('hur-lang-tid-tar-seo'));
  }
  if (/maps|karta|kartor|foretagsprofil|business profile|recension|omdome|lokal seo|lokalt|ortssidor/.test(q)) {
    ctx.service = 'SEO';
    return result('Lokal synlighet' + area, 'Utgå från de områden ni verkligen arbetar i. ' + (city ? 'Berätta för en kund i ' + city.name + ' när ni kan komma ut och hur ett besök fungerar.' : 'Beskriv vad som skiljer uppdragen mellan olika orter.'),[
      'Stäm av telefon, öppettider och serviceområde i er företagsprofil.',
      evidence + ' Ge varje ort en egen kundfråga med ett konkret svar.',
      'Be kunder om ärliga omdömen efter avslutat uppdrag. Följ samtal och bokningar per område.',
    ],/maps|kartor|karta|foretagsprofil/.test(q) ? ['Gör en Google Maps-analys','/verktyg/google-maps/'] : city ? localLink : article('google-business-profile-guide-2026'), ['Vad kostar lokal SEO?', 'Ge mig sökord', 'Hur lång tid tar SEO?']);
  }
  if (/laddningstid|langsam|hastighet|web vitals|pagespeed|indexer|teknisk seo|syns inte|hittar inte|robots\.txt|sitemap|canonical|analysera/.test(q)) {
    const speed = /laddningstid|langsam|hastighet|web vitals|pagespeed/.test(q);
    return result(speed ? 'Börja på mobilen' : 'Kan sökmotorer läsa sidan?', 'Kör en hemsideanalys på den exakta adressen för ' + service + '. Skriv gärna in sökfrasen också.', speed ? [
      'Se vilken bild, text eller video som tar längst tid att visa i första vyn. Anpassa bildstorleken för mobil.',
      'Vänta med tunga effekter längre ned på sidan. Testa på samma enhet och uppkoppling igen.',
    ] : [
      'Kontrollera svarskoden, eventuella noindex-direktiv och om sidans canonical pekar på rätt adress.',
      'Länka till sidan från en relevant tjänst. Använd URL-inspektion i Search Console för att se hur Google hanterar adressen.',
    ], ['Öppna hemsideanalysen','#analys']);
  }
  if (/sociala medier|content|facebook|instagram|inlagg|innehallskalender|video|tiktok/.test(q) && !/\bads\b/.test(q)) {
    ctx.service = 'Innehåll';
    return result('Tre inlägg om ' + service, 'Använd ett verkligt uppdrag som ni har tillåtelse att visa.',[
      'Före. Beskriv vad kunden ville få löst och vad ni behövde veta. ' + capture,
      'Under arbetet. Förklara ett val som påverkade pris eller tidsplan.',
      'Efter. ' + evidence + ' Länka till rätt tjänst och följ hur många som hör av sig därifrån.',
    ],article('innehallskalender-sociala-medier'));
  }
  if (/konverter|landningssida|offertformular|inga (?:kund|samtal|leads|bokningar)|(?:fa|fler) (?:besok|klick).*kontakt|besok.*(?:kop|bok|lead|kund|offert)/.test(q)) {
    return result('Från besök till bokning','Testa sidan för ' + service + ' på mobilen. Går det att förstå vad ni erbjuder och ta kontakt utan att leta?',[
      evidence + ' ' + audience,
      'Korta första formuläret. ' + capture,
      'Jämför påbörjade och inskickade formulär. Om ni får många svar men få affärer, följ upp svarstid och varför offerter förloras.',
    ],article('konverteringsoptimering-hemsida'),['Hur får vi bättre leads?', 'Hur mäter vi resultatet?', 'Tolka min kalkyl']);
  }
  const found = searchGuides(articles,q);
  if (found && /vad (?:ar|betyder)|budstrateg|remarketing|meta description|lankbygg|backlink|linkedin|wordpress|on.page|off.page|hur ofta|internlank/.test(q)) {
    return result(found.title,found.text,[],['Läs hela guiden',guide(found.slug)]);
  }
  if (/annonser|\bads\b|kampanj|betald sok|ppc/.test(q) || (ads && spend && readBudget(q))) {
    const meta = ctx.service === 'Meta Ads';
    return result(meta ? 'Två motiv, ett erbjudande' : 'En kampanj för ' + service,
      spend?.media ? room : 'Bestäm hur många jobb ni kan ta emot. För annonsering behöver ni räkna på både mediakostnad och vårt arvode enligt offert.',[
        meta ? 'Testa en kort film och en före- och efterbild för samma målgrupp.' : 'Utgå från sökningar med tydligt köpintresse och avgränsa till ert arbetsområde.',
        evidence + ' ' + capture,
        'Jämför kostnad per kvalificerad förfrågan. ' + audience,
      ],article(meta ? 'meta-ads-vs-google-ads' : 'google-ads-budget'),['Skriv en annons','Ge mig sökord','Tolka min kalkyl']);
  }
  if (/seo|sokmotor|synas|synlighet|sokresultat|ranka|pa google/.test(q)) {
    ctx.service = 'SEO';
    return result('Sökningar om ' + service, 'Välj ett uppdrag ni vill ha oftare. Kontrollera i Search Console vilka fraser som redan visar er webbplats.',[
      'Utgå från kundens fråga om omfattning, pris eller leveranstid. ' + evidence,
      'Länka till sidan från närliggande tjänster och ge besökaren ett konkret sätt att gå vidare. ' + capture,
      'Följ först relevanta klick, sedan förfrågningar och vunna jobb. ' + (spend ? room : audience),
    ],['Vårt SEO-arbete','/seo/'],['Ge mig sökord','Hur lång tid tar SEO?', 'Vad kostar det?']);
  }
  if (/hemsid|webbplats|webbsida|design|e-?handel|webb(shop|butik)|shopify/.test(q)) {
    const store = ctx.trade === 'E-handel';
    return result(store ? 'Gör det enkelt att köpa' : 'En hemsida för ' + service, audience, [evidence,
      store ? 'Prova vägen från produktsökning till genomfört köp på mobilen. Mät var kunden lämnar varukorgen.' : 'Låt kunden be om pris direkt på tjänstesidan. ' + capture,
    ],store ? ['Diskutera e-handel','/kontakt/?service=ehandel'] : ['Se våra hemsidor','/hemsida/']);
  }
  if (/\b(bransch|branscher|vilka kunder)\b/.test(q) && !ctx.trade) {
    return result('Vilka kunder vill ni nå?', 'Vi hjälper företag som säljer till privatpersoner, andra företag och föreningar. Beskriv er tjänst och var ni vill få fler uppdrag.',[],['Se exempel','/branscher/'],['Vi är elektriker i Örebro','Vi säljer till BRF:er','Vi är en juristbyrå i Stockholm']);
  }
  if ((ctx.place || ctx.national) && /hjalpa oss i|jobbar ni i|arbetar ni i|tar ni (?:kunder|uppdrag)|finns ni i/.test(q)) {
    return result('Samarbete' + area, 'Vi utgår från Helsingborg och arbetar digitalt med kunder i hela Sverige. Vi börjar med vilka områden ni vill täcka och vilka uppdrag ni har plats för.',[audience, capture],localLink);
  }
  if (readBudget(q) || trades.some(t=>t.match.test(q)) || ctx.place !== previous.place || /leads|forfrag|marknadsfor|kund|uppdrag|budget|hela sverige|brf|forening|b2b|privatperson|bokningar|var ska|hur borjar|salj|offert/.test(q)) {
    return result(ctx.trade ? 'Fler uppdrag inom ' + ctx.trade.toLowerCase() + area : 'Börja med en tydlig tjänst' + area,
      spend ? room : 'Utgå från ' + service + '. Bestäm hur många fler jobb ni kan ta emot och vilket uppdrag som är värt mest.',[
        audience, evidence + ' ' + capture,
        'Vid kort framförhållning kan ni prova en sökannons. För återkommande efterfrågan kan ni bygga en tjänstesida och följa antalet nya kunder över tid.',
      ],city ? localLink : ['Räkna på uppdragen','#kalkyl'],['Gör en 30-dagarsplan','Ge mig sökord','SEO eller Google Ads?']);
  }
  if (found) return result(found.title,found.text,[],['Läs hela guiden',guide(found.slug)]);
  return result('Jag behöver lite mer att gå på', 'Jag kan hjälpa med marknadsföring, webb och nya affärer. Beskriv gärna vilken tjänst ni säljer, var och vad ni vill förbättra.',[],['Fråga oss direkt','/kontakt/'],['Hur får vi bättre leads?', 'SEO eller Google Ads?', 'Tolka min kalkyl']);
}
