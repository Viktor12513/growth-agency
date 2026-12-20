import { parse } from 'parse5';

const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();
const shorten = (value, limit = 140) => {
  const text = clean(value);
  return text.length > limit ? text.slice(0, limit - 1) + '…' : text;
};
const attr = (node, key) => node?.attrs?.find(a => a.name === key)?.value;
const has = (node, key) => attr(node, key) !== undefined;
const rel = (node, name) => (attr(node, 'rel') || '').toLowerCase().split(/\s+/).includes(name);
const urlOf = (value, base) => {
  try { return value ? new URL(value, base) : null; } catch { return null; }
};
const isWeb = url => url && ['http:', 'https:'].includes(url.protocol);
const sample = values => values.length ? ' Exempel från sidan är ' + values.slice(0, 3).map(v => '”' + shorten(v, 62) + '”').join(', ') + '.' : '';
const hidden = node => has(node, 'hidden') || ['script', 'style', 'noscript', 'template'].includes(node.tagName);
const normalizeWords = str => clean(str.toLocaleLowerCase('sv-SE').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' '));

// Use document order, including for headings. Exclude scripts and templates
// when reading page copy. No markup supplied by the target is ever executed.
function textOf(root, omit = '') {
  const parts = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (node.nodeName === '#text') parts.push(node.value);
    else if (!hidden(node) && node.tagName !== omit) {
      for (let i = (node.childNodes?.length || 0) - 1; i >= 0; i--) stack.push(node.childNodes[i]);
    }
  }
  return clean(parts.join(' '));
}

function metadata(html) {
  const root = parse(html);
  const elements = [];
  const ids = new Map();
  const duplicateIds = new Set();
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (node.tagName) {
      elements.push(node);
      const id = attr(node, 'id');
      if (id && ids.has(id)) duplicateIds.add(id);
      if (id) ids.set(id, node);
    }
    for (let i = (node.childNodes?.length || 0) - 1; i >= 0; i--) stack.push(node.childNodes[i]);
  }
  const all = tag => elements.filter(node => node.tagName === tag);
  const inHead = tag => all(tag).filter(node => node.parentNode?.tagName === 'head');
  const meta = name => inHead('meta')
    .filter(node => clean(attr(node, 'name') || attr(node, 'property')).toLowerCase() === name)
    .map(node => clean(attr(node, 'content')));
  return { elements, ids, duplicateIds, all, inHead, meta };
}

// A directive scoped to a different crawler does not apply to Googlebot.
function headerRules(values) {
  const result = [];
  for (const header of [values].flat().filter(Boolean)) {
    let applies = true;
    for (const entry of header.toLowerCase().split(',')) {
      const match = entry.trim().match(/^([\w*-]+)\s*:\s*(.*)$/);
      if (match && !/^(?:unavailable_after|max-[\w-]+)$/.test(match[1])) {
        applies = ['googlebot','*'].includes(match[1]);
      }
      if (applies) result.push(match ? match[2] : entry);
    }
  }
  return result;
}

function readSchemas(scripts) {
  const types = new Set();
  let errors = 0;
  for (const block of scripts) {
    try {
      const value = JSON.parse(block.childNodes[0]?.value || '');
      const stack = [value];
      while (stack.length) {
        const node = stack.pop();
        if (!node || typeof node !== 'object') continue;
        for (const type of [node['@type']].flat()) {
          if (typeof type === 'string' && type) types.add(shorten(type, 45));
        }
        for (const child of Object.values(node)) if (child && typeof child === 'object') stack.push(child);
      }
    } catch { errors++; }
  }
  return { errors, types: [...types].slice(0, 6) };
}

export function analyzePage({ html, url, bytes, redirects = 0, headers = {}, phrase = '' }) {
  const { elements, ids, duplicateIds, all, inHead, meta } = metadata(html);
  const address = new URL(url);
  const base = urlOf(attr(inHead('base').find(node => has(node,'href')), 'href'), address) || address;
  const checks = [];
  let section = 'Synlighet i sök';
  function add(name, status, evidence, action = '') {
    checks.push({ section, name, status, evidence: shorten(evidence, 450), action });
  }

  const rules = [...meta('robots'), ...meta('googlebot')].join(',').toLowerCase();
  const httpRules = headerRules(headers['x-robots-tag']).join(',');
  const blocked = value => /(?:^|[\s,])(noindex|none)(?:[\s,]|$)/.test(value);
  const sources = [blocked(rules) && 'sidans metataggar', blocked(httpRules) && 'HTTP-svaret (X-Robots-Tag)'].filter(Boolean);
  add('Indexering', sources.length ? 'fix' : 'ok',
    sources.length ? 'En instruktion om att utesluta sidan från sökresultat finns i ' + sources.join(' och ') + '.' :
      'Ingen noindex-instruktion för Google hittades i metataggarna eller HTTP-svaret.',
    sources.length ? 'Om sidan ska synas på Google behöver ni ta bort noindex eller none där det anges. Behåll spärren om sidan ska döljas.' : '');
  const nofollow = /(?:^|[\s,])(nofollow|none)(?:[\s,]|$)/.test(rules + ',' + httpRules);
  add('Länkföljning', nofollow ? 'review' : 'ok',
    nofollow ? 'Sidan anger nofollow eller none för hela dokumentet.' : 'Ingen generell nofollow-instruktion hittades.',
    nofollow ? 'Kontrollera om alla länkar verkligen ska omfattas. Begränsa annars instruktionen till de enskilda länkarna.' : '');

  const tags = inHead('link').filter(n => rel(n, 'canonical')).map(n => clean(attr(n, 'href')));
  const fromHeader = [...String(headers.link || '').matchAll(/<([^>]+)>([^,]*)/g)]
    .filter(m => /;\s*rel\s*=\s*["']?canonical(?:["';\s]|$)/i.test(m[2])).map(m => m[1]);
  const canonical = [...tags.map(href => urlOf(href, base)), ...fromHeader.map(href => urlOf(href, address))];
  const targets = new Set(canonical.filter(isWeb).map(u => u.href));
  if (!canonical.length) {
    add('Huvudadress', 'review', 'Ingen canonical-länk hittades.', 'Om flera adresser visar samma innehåll, ange vilken adress ni vill att sökmotorerna ska föredra.');
  } else if (canonical.some(u => !isWeb(u)) || targets.size > 1) {
    add('Huvudadress', 'fix', 'Canonical saknar giltigt mål eller pekar på flera olika adresser.' + sample([...targets]), 'Ange en konsekvent huvudadress i sidans head och i eventuella HTTP-huvuden.');
  } else {
    const other = !targets.has(address.href);
    add('Huvudadress', other || canonical.length > 1 ? 'review' : 'ok', 'Canonical pekar på ' + [...targets][0] + '.',
      other ? 'Kontrollera att det är den adress ni vill visa i sökresultaten.' :
        canonical.length > 1 ? 'Behåll en enda canonical för att minska risken för motstridiga uppgifter.' : '');
  }
  add('Omdirigeringar', redirects > 1 ? 'review' : 'ok',
    redirects ? 'Antal omdirigeringar före den visade sidan: ' + redirects + '.' : 'Adressen gick direkt till den analyserade sidan.',
    redirects > 1 ? 'Länka direkt till den slutliga adressen där det går.' : '');

  const titles = inHead('title').map(textOf);
  const title = titles.find(Boolean) || '';
  const descriptions = meta('description');
  const description = descriptions.find(Boolean) || '';
  add('Sidtitel', !title ? 'fix' : titles.length > 1 ? 'review' : 'ok',
    !title ? 'Sidan saknar en ifylld titel.' : titles.length + ' st. Första ifyllda titeln har ' + [...title].length + ' tecken. ' + shorten(title),
    !title ? 'Skriv en titel med den viktigaste tjänsten och det område ni arbetar i.' :
      titles.length > 1 ? 'Behåll en titel som sammanfattar just den här sidan.' : '');
  add('Metabeskrivning', description && descriptions.length === 1 ? 'ok' : 'review',
    !description ? 'En ifylld metabeskrivning saknas.' : descriptions.length + ' st. Första ifyllda beskrivningen har ' + [...description].length + ' tecken.',
    !description ? 'Beskriv vad besökaren får hjälp med och hur nästa steg går till.' :
      descriptions.length > 1 ? 'Behåll en metabeskrivning för sidan.' : '');

  section = 'Text och rubriker';
  const headings = elements.filter(n => /^h[1-6]$/.test(n.tagName) && !hidden(n));
  const mainHeadings = headings.filter(n => n.tagName === 'h1').map(textOf);
  const primary = mainHeadings.find(Boolean) || '';
  add('Huvudrubrik', mainHeadings.length === 1 && primary ? 'ok' : 'review',
    'Antal H1-rubriker: ' + mainHeadings.length + '.' + sample(mainHeadings.filter(Boolean)),
    !primary ? 'Ge sidan en synlig huvudrubrik som berättar vad besökaren får hjälp med.' :
      mainHeadings.length > 1 ? 'Kontrollera om någon av huvudrubrikerna egentligen är en underrubrik.' : '');
  const jumps = headings.filter((node, i) => i && Number(node.tagName[1]) > Number(headings[i-1].tagName[1]) + 1);
  const emptyHeadings = headings.filter(h => !textOf(h)).length;
  add('Rubrikordning', jumps.length || emptyHeadings ? 'review' : headings.length ? 'ok' : 'info',
    'Tomma rubriker: ' + emptyHeadings + '. Överhoppade nivåer: ' + jumps.length + '.' + sample(jumps.map(textOf)),
    jumps.length || emptyHeadings ? 'Ge varje avsnitt en rubrik och följ hierarkin H1, H2 och H3.' : '');
  const main = all('main')[0] || elements.find(n => attr(n,'role') === 'main');
  const body = textOf(main || all('body')[0]);
  const wordCount = body.match(/[\p{L}\p{N}]+/gu)?.length || 0;
  add('Text i HTML', wordCount ? 'info' : 'review',
    'Cirka ' + wordCount + ' ord i ' + (main ? 'huvudinnehållet.' : 'hela dokumentets body, inklusive menyn.'),
    wordCount ? '' : 'Kontrollera att besökare och sökmotorer får huvudinnehållet även före JavaScript.');
  const query = normalizeWords(phrase);
  let phraseResult;
  if (query) {
    const contains = value => (' ' + normalizeWords(value) + ' ').includes(' ' + query + ' ');
    const fields = [['titeln',[title]],['huvudrubriken',mainHeadings],['övrig sidtext',[textOf(main || all('body')[0], 'h1')]],['metabeskrivningen',[description]]];
    const matches = fields.filter(([,values]) => values.some(contains)).map(([label]) => label);
    phraseResult = { phrase, matches };
    add('Vald sökfras', matches.length ? 'info' : 'review',
      '”' + phrase + '” ' + (matches.length ? 'finns i ' + matches.join(', ') : 'hittades inte i titel, huvudrubrik, sidtext eller metabeskrivning') + '.',
      'Vi jämför ord i samma ordning. Bedöm om sidan besvarar kundens fråga även när ni använder andra formuleringar.');
  }
  const lang = clean(attr(all('html')[0],'lang'));
  add('Sidspråk', lang ? 'ok' : 'review', lang ? 'Angivet språk: ' + lang + '.' : 'Dokumentets språk är inte angivet.',
    lang ? '' : 'Ange sidans språk i html-taggen, till exempel lang="sv" för svenska.');

  section = 'Länkar och kontakt';
  const links = all('a').filter(a => clean(attr(a,'href')));
  const destinations = links.map(a => urlOf(attr(a,'href'), base)).filter(isWeb);
  const documents = new Set(destinations.map(u => u.origin + u.pathname));
  documents.delete(address.origin + address.pathname);
  const internal = [...documents].filter(path => path.startsWith(address.origin + '/'));
  const external = documents.size - internal.length;
  add('Interna länkar', internal.length ? 'ok' : 'review',
    'Unika länkmål på samma domän: ' + internal.length + '. På andra domäner: ' + external + '. Parametrar och ankare räknas inte.',
    internal.length ? '' : 'Länka vidare till relevanta sidor med en vanlig klickbar länk i HTML.');
  const fragments = destinations.filter(u => u.hash && u.origin === address.origin && u.pathname === address.pathname && u.search === address.search);
  const anchors = new Set(all('a').map(a => attr(a,'name')).filter(Boolean));
  const missing = new Set();
  for (const link of fragments) {
    let name = link.hash.slice(1).split(':~:')[0];
    try { name = decodeURIComponent(name); } catch { /* Keep malformed identifiers for the report. */ }
    if (name && name.toLowerCase() !== 'top' && !ids.has(name) && !anchors.has(name)) missing.add('#' + name);
  }
  add('Länkar inom sidan', missing.size ? 'review' : fragments.length ? 'ok' : 'info',
    'Hittade ' + fragments.length + ' länkar till avsnitt. Saknade mål: ' + missing.size + '.' + sample([...missing]),
    missing.size ? 'Matcha länkens del efter # med avsnittets id. Kontrollera om avsnittet läggs till av JavaScript.' : '');
  add('Unika id:n', duplicateIds.size ? 'review' : 'ok',
    duplicateIds.size ? 'Upprepade id:n: ' + duplicateIds.size + '.' + sample([...duplicateIds]) : 'Inga upprepade id:n hittades.',
    duplicateIds.size ? 'Ge elementen egna id:n och uppdatera länkar och fältetiketter som pekar dit.' : '');

  const ariaName = n => clean(attr(n,'aria-label')) ||
    clean(attr(n,'aria-labelledby')).split(/\s+/).some(id => ids.has(id) && textOf(ids.get(id)));
  const linkedImages = new Set();
  for (const img of all('img').filter(i => clean(attr(i,'alt')))) {
    let parent = img.parentNode;
    while (parent && parent.tagName !== 'a') parent = parent.parentNode;
    if (parent) linkedImages.add(parent);
  }
  const unnamed = links.filter(a => !hidden(a) && !textOf(a) && !ariaName(a) && !linkedImages.has(a) && !clean(attr(a,'title')));
  add('Begripliga länkar', unnamed.length ? 'review' : links.length ? 'ok' : 'info',
    'Länkar utan identifierbar text eller etikett: ' + unnamed.length + '.' + sample(unnamed.map(a => attr(a,'href').split('?')[0])),
    unnamed.length ? 'Skriv vart länken leder. En ikonlänk kan få ett beskrivande aria-label.' : '');
  const tel = links.some(a => /^tel:.*\d/i.test(attr(a,'href')));
  const mail = links.some(a => /^mailto:[^?]+@/i.test(attr(a,'href')));
  const contact = links.some(a => /\b(kontakt|kontakta|boka|offert|contact|booking)\b/i.test(attr(a,'href')+' '+textOf(a)));
  const channels = [tel && 'telefon',mail && 'mejl',contact && 'kontakt- eller bokningslänk'].filter(Boolean);
  add('Kontaktvägar', channels.length ? 'ok' : 'review',
    channels.length ? 'Hittade ' + channels.join(', ') + '.' : 'Ingen tydlig länk till telefon, mejl eller kontakt hittades.',
    channels.length ? '' : 'Om ni vill ha förfrågningar, gör det lätt att ringa eller hitta formuläret.');
  const labels = new Set(all('label').filter(n => textOf(n)).map(n => attr(n,'for')).filter(Boolean));
  const fields = elements.filter(n => ['input','select','textarea'].includes(n.tagName) && !hidden(n) &&
    !['hidden','button','reset','submit','image'].includes((attr(n,'type') || '').toLowerCase()));
  const unlabelled = fields.filter(n => {
    if (labels.has(attr(n,'id')) || ariaName(n) || clean(attr(n,'title'))) return false;
    let parent = n.parentNode;
    while (parent && parent.tagName !== 'label') parent = parent.parentNode;
    return !parent || !textOf(parent);
  });
  add('Formulärfält', unlabelled.length ? 'review' : fields.length ? 'ok' : 'info',
    fields.length ? unlabelled.length + ' av ' + fields.length + ' fält saknar en identifierbar etikett.' +
      sample(unlabelled.map(n => attr(n,'id') || attr(n,'name') || n.tagName)) : 'Inga inmatningsfält hittades.',
    unlabelled.length ? 'Koppla en beskrivande label till varje fält. En platshållare försvinner när man skriver.' : '');

  section = 'Mobil och bilder';
  const viewport = meta('viewport').join(',');
  const mobile = /width\s*=\s*device-width\b/i.test(viewport);
  const zoom = /user-scalable\s*=\s*(?:no|0)\b/i.test(viewport);
  add('Mobilinställningar', mobile && !zoom ? 'ok' : 'review', viewport || 'Viewport saknas.',
    !mobile ? 'Ange width=device-width i viewport och kontrollera sedan layouten på en mobil.' :
      zoom ? 'Tillåt besökaren att zooma genom att ta bort user-scalable=no.' : '');
  const imgs = all('img');
  const filenames = group => sample(group.map((img) => {
    const src = attr(img,'src') || attr(img,'data-src') || '';
    return /^(data|blob):/i.test(src) ? 'inbäddad bild' : src.split(/[?#]/)[0].split('/').pop() || 'bild utan filnamn';
  }));
  const withoutAlt = imgs.filter(img => !has(img,'alt'));
  const blank = imgs.filter(img => has(img,'alt') && !clean(attr(img,'alt')));
  add('Bildbeskrivningar', withoutAlt.length ? 'review' : imgs.length ? 'ok' : 'info',
    !imgs.length ? 'Inga img-element hittades.' : withoutAlt.length + ' av ' + imgs.length + ' bilder saknar alt-attribut. Tom alt-text: ' + blank.length + '.' + filenames(withoutAlt),
    withoutAlt.length || blank.length ? 'Beskriv vad informativa bilder förmedlar. Dekorativa bilder kan ha tom alt-text.' : '');
  const unsized = imgs.filter(img => !['width','height'].every(key => /^\d+$/.test(attr(img,key)) && Number(attr(img,key)) > 0));
  add('Bildmått', unsized.length ? 'review' : imgs.length ? 'ok' : 'info',
    imgs.length ? unsized.length + ' av ' + imgs.length + ' bilder saknar bredd eller höjd i HTML.' + filenames(unsized) : 'Inga bilder att mäta.',
    unsized.length ? 'Reservera utrymme med width och height eller proportioner i CSS så att innehållet ligger still när bilden laddas.' : '');
  const mixed = elements.filter(n => ['img','audio','video','script','iframe','source'].includes(n.tagName) ||
    (n.tagName === 'link' && rel(n,'stylesheet'))).filter(n => urlOf(attr(n,n.tagName === 'link'?'href':'src'),base)?.protocol === 'http:');
  add('Resurser via HTTPS', mixed.length ? 'review' : 'ok',
    'Bild-, media-, skript-, ram- och stilmallslänkar med HTTP: ' + mixed.length + '.',
    mixed.length ? 'Använd HTTPS-adresser för resurserna och testa att de laddas.' : '');

  section = 'Delning och strukturerade data';
  const blocks = all('script').filter(n => clean(attr(n,'type')).split(';')[0].toLowerCase() === 'application/ld+json');
  const { errors, types } = readSchemas(blocks);
  add('Strukturerade data', errors ? 'review' : types.length ? 'ok' : 'info',
    !blocks.length ? 'Inga JSON-LD-block hittades.' : 'JSON-LD-block: ' + blocks.length + '. Syntaxfel: ' + errors + '.' +
      (types.length ? ' Hittade typer: ' + types.join(', ') + '.' : ''),
    errors ? 'Rätta syntaxfelen och kontrollera att uppgifterna stämmer med innehållet.' : blocks.length ?
      'Vi granskar JSON-syntax och hittar typer. Stöd för specifika sökfunktioner behöver kontrolleras separat.' : '');
  const notShared = ['og:title','og:description','og:image','og:url'].filter(key => !meta(key).some(Boolean));
  add('Länkförhandsvisning', notShared.length ? 'review' : 'ok',
    notShared.length ? 'Följande Open Graph-fält saknas: ' + notShared.join(', ') + '.' : 'Titel, beskrivning, bild och adress finns för delning.',
    notShared.length ? 'Ange de saknade fälten för att styra hur länken visas när någon delar sidan.' : '');

  return {
    url: address.href, host: address.hostname, bytes, wordCount, images: imgs.length,
    title: shorten(title,220), description: shorten(description,360), phraseResult, checks,
    offer: {
      headline: shorten(primary,180), tel, mail, contact,
      price: /\d\s*(?:kr\b|sek\b|kronor\b)/iu.test(body),
      examples: /\b(?:kundcase|kunduppdrag|referenser|kundprojekt|kundberättelser|referensprojekt)\b/iu.test(body),
    },
  };
}
