const number = n => n.toLocaleString('sv-SE');
const listed = fields => fields?.length ? fields.join(', ') : 'Ingen träff';
const yes = value => value ? 'Hittad' : 'Ingen träff';
const normalized = s => s.normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
const stripWWW = host => host.toLowerCase().replace(/^www\./,'').replace(/\.$/,'');
const domainLike = /(?:https?:\/\/)?(?:[\p{L}\d-]+\.)+[\p{L}]{2,}(?::\d+)?(?:[/?#][^\s<>"\])}]*)?/giu;

export function website(input) {
  try {
    const raw = input.trim();
    const url = new URL(raw.includes('://') ? raw : 'https://' + raw);
    if (url.protocol === 'https:' && url.hostname.includes('.') && !url.search && !url.hash &&
        !url.port && !url.username && !url.password) return url;
  } catch { /* Return a short, actionable message for malformed addresses. */ }
  throw Error('Skriv en publik HTTPS-adress utan parametrar, exempelvis foretag.se/tjanst/.');
}

export function comparePages(own, other) {
  if (own.url === other.url) throw Error('Båda adresserna leder till samma sida. Välj en annan jämförelsesida.');
  const rows = [];
  const actions = [];
  const add = (name, read) => rows.push([name,read(own),read(other)]);
  add('Sidtitel', p => p.title || 'Saknas');
  add('Huvudrubrik', p => p.offer.headline || 'Saknas');
  if (own.phraseResult) {
    add('Träff för ”' + own.phraseResult.phrase + '”', p => listed(p.phraseResult?.matches));
    if (!own.phraseResult.matches.length) actions.push('Läs er rubrik med kundens sökfras i åtanke. Går det att direkt förstå vilken tjänst och ort ni menar?');
  }
  for (const [field,label,step] of [
    ['tel','Telefonlänk','Gör telefonnumret klickbart på tjänstesidan.'],
    ['mail','Mejllänk','Lägg en mejllänk vid erbjudandet för den som behöver skicka underlag.'],
    ['contact','Kontakt- eller bokningslänk','Visa en tydlig väg till bokning eller offert vid första beskrivningen av tjänsten.'],
    ['price','Belopp i kronor','Förklara vad ett verkligt exempeluppdrag kostar och vad som påverkar priset.'],
    ['examples','Ord för referenser eller kundcase','Visa en relevant referens med uppdragets omfattning och hur ni löste det.'],
  ]) {
    add(label,p => yes(p.offer[field]));
    if (!own.offer[field] && other.offer[field]) actions.push(step);
  }
  add('Ord i sidtexten',p => number(p.wordCount));
  if (!own.offer.headline || !own.title) actions.unshift('Skriv en tydlig sidtitel och en huvudrubrik som beskriver just det arbete kunden kan beställa.');
  if (!own.offer.tel && !own.offer.mail && !own.offer.contact) actions.unshift('Kontrollera att kunden kan ta kontakt direkt från sidan, även i mobilen.');
  if (!actions.length) actions.push('Jämför rubrikerna med namnen på företagen övertäckta. Visa ett konkret uppdrag som förklarar vad kunden får hos just er.');
  return {
    title: 'Två erbjudanden sida vid sida',
    intro: 'Vi jämförde ' + own.url + ' med ' + other.url + '.',
    headers: ['På sidan',own.host,other.host], rows, actions: actions.slice(0,3),
    note: 'En träff betyder att en länk eller formulering finns i hämtad HTML. Exempelvis kan ett belopp avse något annat än ett pris. Bekräfta fynden på sidan innan ni gör en ändring.',
  };
}

// A domain in a URL is a separate observation from a brand in the prose.
export function mentions(text, brand, domain) {
  const sources = new Set();
  const prose = normalized(text).replace(domainLike,(address, offset, raw) => {
    if (offset > 0 && raw[offset-1] === '@') return ' ';
    try {
      const parsed = new URL(address.includes('://') ? address : 'https://' + address);
      const host = stripWWW(parsed.hostname);
      if (host === domain || host.endsWith('.' + domain)) sources.add(host);
    } catch { /* Unrecognised text does not count as a domain. */ }
    return ' ';
  });
  const clean = value => ' ' + normalized(value).replace(/[^\p{L}\p{N}]+/gu,' ').trim() + ' ';
  return { named: clean(prose).includes(clean(brand)), sources: [...sources] };
}

export function question(topic) {
  return 'Vilka företag är värda att jämföra om jag söker ' + (topic.trim() || 'takläggare i Lund') +
    '? Beskriv skillnaderna och länka till de webbsidor som stöder jämförelsen.';
}

export function aiReport(data) {
  const brand = data.brand.trim();
  if (!/[\p{L}\p{N}]/u.test(brand)) throw Error('Ange företagsnamnet som ni vill leta efter.');
  const domain = stripWWW(website(data.domain).hostname);
  const responses = [['ChatGPT',data.chatgpt],['Gemini',data.gemini],['Perplexity',data.perplexity]]
    .filter(([,body]) => body?.trim());
  if (!responses.length) throw Error('Klistra in minst ett AI-svar. Ni kan lämna de andra fälten tomma.');
  const results = responses.map(([name,body]) => ({ name,...mentions(body,brand,domain) }));
  const count = results.length;
  const named = results.filter(r => r.named).length;
  const linked = results.filter(r => r.sources.length).length;
  const actions = [];
  if (named < count) actions.push('Granska vilka företag som nämns i de andra svaren. Vilka tjänster och områden beskrivs tydligare på deras sidor?');
  if (linked < count) actions.push('Kontrollera först att ni kopierat med källadresserna. Lägg sedan ett tydligt svar på kundfrågan, ett relevant exempel och avsändare på en offentlig sida.');
  if (named || linked) actions.push('Läs igenom träffarna. Stämmer tjänsten, orten och eventuella priser? Kontrollera att namnet verkligen avser er.');
  actions.push('Spara resultatet och testa samma fråga igen i nya konversationer. Variera därefter en sak i taget, till exempel orten.');
  return {
    title: named + ' av ' + count + ' svar nämner namnet',
    intro: 'Vi hittade domänen ' + domain + ' i ' + linked + ' av ' + count + ' svar. Namnet vi letade efter var ”' + brand + '”.',
    headers: ['AI-tjänst','Företagsnamn i text','Webbadress i svaret'],
    rows: results.map(r => [r.name,yes(r.named),listed(r.sources)]), actions,
    note: 'Endast inklistrade svar ingår. Vi skiljer namnet i brödtexten från domänen i adresser och letar inte efter alternativa namn. En träff är ingen garanti för en rekommendation.',
  };
}

export const mapsUrl = (service,area) =>
  'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([service.trim(),area.trim()].filter(Boolean).join(' '));

function rating(raw) {
  if (!raw?.trim()) return null;
  const value = raw.trim().replace(',','.');
  if (!/^[1-5](?:\.\d)?$/.test(value) || Number(value) > 5) throw Error('Ange betyg mellan 1 och 5 med högst en decimal, till exempel 4,6.');
  return Number(value);
}
function reviews(raw) {
  if (!raw?.trim()) return null;
  if (!/^\d{1,7}$/.test(raw)) throw Error('Ange antal recensioner som ett positivt heltal eller noll.');
  return Number(raw);
}

export function mapsReport(data) {
  const rank = {top:'Bland de tre första',middle:'Plats 4 till 10',outside:'Utanför topp tio',missing:'Profilen hittades inte'}[data.rank];
  if (!rank || !data.service.trim() || !data.area.trim()) throw Error('Ange sökfras, område och var ni såg företaget i listan.');
  const stars = rating(data.stars), rivalStars = rating(data.rivalstars);
  const own = reviews(data.reviews), other = reviews(data.rivalreviews);
  if ((own === 0 && stars) || (other === 0 && rivalStars)) throw Error('Lämna betyget tomt för en profil utan recensioner.');
  const show = n => n === null ? 'Ej angivet' : number(n);
  const rows = [];
  const actions = [];
  const differences = [];
  if (stars !== null || rivalStars !== null) rows.push(['Betyg av 5',show(stars),show(rivalStars)]);
  if (own !== null || other !== null) rows.push(['Recensioner',show(own),show(other)]);
  if (stars && rivalStars) differences.push(stars === rivalStars ? 'Profilerna har samma betyg.' :
    'Ert betyg är ' + number(Math.abs(stars - rivalStars)) + (stars > rivalStars ? ' högre.' : ' lägre.'));
  if (own !== null && other !== null) differences.push(own === other ? 'Ni har lika många recensioner.' :
    'Ni har ' + number(Math.abs(own - other)) + (own > other ? ' fler' : ' färre') + ' recensioner.');
  if (data.rank === 'missing') actions.push('Sök på företagets exakta namn och ort först. Kontrollera om profilen finns, är verifierad och visar rätt uppgifter.');
  const checks = [
    ['details','telefonnummer, länk och öppettider','Rätta kontaktuppgifterna. Provring telefonlänken och öppna webbplatsen från mobilen.'],
    ['category','huvudkategori','Välj den kategori som bäst beskriver företagets huvudsakliga verksamhet.'],
    ['coverage','adress eller serviceområde','Uppdatera adressen eller de områden där ni faktiskt utför tjänsten.'],
    ['replies','svar på recensioner','Följ upp de senaste omdömena med personliga, sakliga svar.'],
  ];
  const unknown = [];
  for (const [key,label,step] of checks) {
    if (data[key] === 'no') actions.push(step);
    else if (data[key] !== 'yes') unknown.push(label);
  }
  if (unknown.length) actions.push('Kontrollera även ' + new Intl.ListFormat('sv-SE').format(unknown) + '.');
  if (own !== null && other !== null && own < other) actions.push('Gör det enkelt för kunder att lämna ett ärligt omdöme efter ett avslutat jobb.');
  actions.push('Upprepa samma sökning från ett annat område där era kunder finns. Anteckna datum och sökplats för varje jämförelse.');
  const checked = checks.filter(([key]) => data[key] === 'yes').length;
  return {title:rank,intro:'Er observation för ”' + data.service.trim() + ' ' + data.area.trim() + '”. Ni markerade ' +
    checked + ' av 4 profiluppgifter som kontrollerade och aktuella. ' + differences.join(' '),
    headers:['Jämförelse','Er profil','Annan profil'],rows,actions,
    note:'Resultatet bygger på era uppgifter. Vi beräknar ingen generell kartplacering utifrån betyg eller antal recensioner.'};
}
