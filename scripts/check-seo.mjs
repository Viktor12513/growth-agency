import { toIsoDate } from './article-date.mjs';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { parse } from 'parse5';
import { counties } from '../src/data/municipalities.js';
import { cities } from '../src/data/areas.js';
import { topics } from '../src/data/contact-topics.js';
import { blogPosts } from '../src/data/blogPosts.js';
import { coverPath } from './article-images.mjs';

// Inspect only generated HTML. Every public page must be reachable without JS.
const origin = 'https://www.plasmamedia.se';
const xml = readFileSync('dist/sitemap.xml', 'utf8');
const errors = [];
const sitemap = new Set();
const pages = new Map();
const titles = new Map();
const descriptions = new Map();
const routes = new Map(cities.map(city => ['/webbyra-' + city.slug + '/', city]));
const municipalities = Object.values(counties).flat();
if (municipalities.length !== 290 || new Set(municipalities).size !== 290 ||
    Object.keys(counties).length !== 21 || Object.keys(counties).some(name => !cities.some(city => city.county === name))) {
  errors.push('Municipal directory must cover all 290 municipalities and have a guide in every county');
}
const localCopy = new Map();
const localPhrases = new Map();
const articlePrompts = new Map();
const articleSubjects = new Map();
const articleQuestions = new Map();
const articleDrafts = new Map();
const posts = new Map(blogPosts.map(post => ['/blogg/' + post.slug + '/', post]));
const isCover = node => node.tagName === 'img' && read(node, 'class') === 'journal-cover';
const text = node => node.value ?? (node.childNodes || []).map(text).join('');
const read = (node, key) => node.attrs.find(a => a.name === key)?.value || '';
const clean = str => str.replace(/\s+/g, ' ').trim();

const iconLinks = [
  ...[16, 32, 96].map(size => ['icon', '/icons/plasma-' + size + '.png', size + 'x' + size]),
  ['apple-touch-icon', '/apple-touch-icon.png', '180x180'],
  ['mask-icon', '/icons/plasma-pin.svg', ''],
  ['manifest', '/site.webmanifest', ''],
];
const manifest = JSON.parse(readFileSync('dist/site.webmanifest', 'utf8'));
for (const asset of ['/favicon.ico', '/images/plasma-media-share.png', ...iconLinks.map(entry => entry[1]), ...manifest.icons.map(icon => icon.src)]) {
  if (!existsSync('dist' + asset)) errors.push('Missing brand asset ' + asset);
}

for (const [, value] of xml.matchAll(/<loc>(.*?)<\/loc>/g)) {
  const { pathname } = new URL(value);
  if (sitemap.has(pathname) || value !== origin + pathname) errors.push('Invalid sitemap URL ' + value);
  sitemap.add(pathname);
}
function checkUnique(index, field, values, path) {
  if (values.length !== 1 || !values[0]) errors.push(path + ' missing or multiple ' + field);
  else if (index.has(values[0])) errors.push(path + ' shares ' + field + ' with ' + index.get(values[0]));
  else index.set(values[0], path);
}

// Compare the actual page copy, not the shared menu, contact and footer.
// Ignore the place name so substituting towns in a template cannot pass.
function checkCity(path, city, main, schema) {
  const nodes = [main];
  for (const n of nodes) {
    if (n.tagName && !read(n,'class').split(' ').includes('inquiry')) nodes.push(...(n.childNodes || []));
  }
  const matching = tag => nodes.filter(n=>n.tagName === tag);
  const normalize = s => clean(s).toLowerCase().replaceAll(city.name.toLowerCase(), 'ort').replace(/[^\p{L}\d ]/gu,'');
  const copy = [...matching('h1'), ...matching('summary'), ...matching('p').filter(p=>clean(text(p)).length >= 60)];
  for (const n of copy) checkUnique(localCopy, 'city ' + n.tagName, [normalize(text(n))], path);
  const words = copy.flatMap(n=>normalize(text(n)).split(' '));
  const phrases = new Set(words.slice(4).map((_,i)=>words.slice(i,i+5).join(' ')));
  for (const [other, previous] of localPhrases) {
    const shared = [...phrases].filter(phrase=>previous.has(phrase)).length;
    if (shared > .35 * Math.min(phrases.size,previous.size)) errors.push(path + ' repeats substantial text from ' + other);
  }
  localPhrases.set(path,phrases);
  const service = schema.find(n=>n['@type'] === 'Service');
  if (service?.areaServed?.name !== city.name || service?.provider?.address?.addressLocality !== 'Helsingborg') {
    errors.push(path + ' check service area and actual office address');
  }
  const questions = matching('summary');
  const faq = schema.find(n=>n['@type'] === 'FAQPage')?.mainEntity ?? [];
  if (!questions.length || questions.length !== faq.length) errors.push(path + ' FAQ count mismatch');
  for (const q of questions) {
    const answer = q.parentNode.childNodes.find(n=>n.tagName === 'p');
    const entry = faq.find(f=>f.name === clean(text(q)));
    if (!answer || entry?.acceptedAnswer?.text !== clean(text(answer))) errors.push(path + ' incorrect FAQ markup: ' + text(q));
  }
}

for (const file of readdirSync('dist', { recursive: true }).filter(file => /(^|[\\/])index\.html$/.test(file))) {
  const path = '/' + file.replaceAll('\\', '/').replace(/index\.html$/, '');
  const nodes = [parse(readFileSync('dist/' + file, 'utf8'))];
  for (const node of nodes) if (node.childNodes) nodes.push(...node.childNodes);
  const elements = nodes.filter(node => node.tagName);
  const tags = name => elements.filter(node => node.tagName === name);
  const meta = name => tags('meta').filter(n => read(n,'name').toLowerCase() === name).map(n => clean(read(n,'content')));
  const indexable = !meta('robots').some(value => /\bnoindex\b/i.test(value));
  if (indexable !== sitemap.has(path)) errors.push(path + ' sitemap and robots mismatch');
  if (path !== '/blog/') {
    const viewport = meta('viewport');
    if (viewport.length !== 1 || !viewport[0].includes('width=device-width') || /user-scalable\s*=\s*(no|0)/i.test(viewport[0])) {
      errors.push(path + ' missing mobile viewport or prevents zoom');
    }
    for (const table of tags('table').filter(n => /\b(cluster|data|compare|industry)-table\b/.test(read(n,'class')))) {
      const rows = section => table.childNodes.find(n => n.tagName === section)?.childNodes.filter(n => n.tagName === 'tr') ?? [];
      const headings = rows('thead')[0]?.childNodes.filter(n => n.tagName === 'th').map(n => clean(text(n))) ?? [];
      const body = rows('tbody');
      if (!table.attrs.some(a => a.name === 'data-mobile-rows') || !body.length || body.some(row => {
        const cells = row.childNodes.filter(n => n.tagName === 'td');
        return cells.length !== headings.length || cells.some((cell,i) => i > 0 && clean(read(cell,'data-label')) !== headings[i]);
      })) {
        errors.push(path + ' missing mobile table labels');
      }
    }
  }
  const icons = tags('link').filter(n => /icon|manifest/.test(read(n, 'rel')));
  if (icons.length !== iconLinks.length || iconLinks.some(([rel, href, sizes]) =>
    !icons.some(n => read(n, 'rel') === rel && read(n, 'href') === href && read(n, 'sizes') === sizes))) {
    errors.push(path + ' incorrect or duplicate browser icons');
  }
  if (tags('meta').some(n => read(n,'property') === 'og:image' && read(n,'content').endsWith('/logo.png'))) {
    errors.push(path + ' uses a legacy sharing image');
  }

  if (path !== '/blog/') {
    const hasClass = (node,key) => read(node,'class').split(/\s+/).includes(key);
    const byId = key => elements.filter(n=>read(n,'id') === key);
    // A disabled or delayed module must leave the right artwork in the HTML.
    for (const scene of elements.filter(n => ['sculpture','glass','ai-signal'].some(key => hasClass(n,key)))) {
      const [image, canvas] = scene.childNodes.filter(node => node.tagName);
      const shape = read(scene.parentNode,'data-shape');
      const src = image?.tagName === 'img' && read(image,'src');
      if (!src || !existsSync('dist' + src) || image.attrs.some(a => a.name === 'hidden') ||
          canvas?.tagName !== 'canvas' || !canvas.attrs.some(a => a.name === 'hidden') ||
          (shape && shape !== 'klein' && src !== '/images/shape-' + shape + '.webp')) {
        errors.push(path + ' missing visible still image or initially hidden animation canvas');
      }
    }
    const topic = topics[path.slice(1,-1)];
    const kinds = posts.has(path) ? ['head','side','inline','bar','body'] : topic ? ['head','body'] : ['head'];
    for (const kind of kinds) {
      const groups = elements.filter(n=>hasClass(n,'pm-direct--' + kind));
      if (!groups.length) errors.push(path + ' missing direct contact in ' + kind);
      if (posts.has(path) && groups.length > 1) errors.push(path + ' duplicate contact in ' + kind);
      for (const group of groups) {
        const hrefs = group.childNodes.filter(n=>n.tagName==='a').map(n=>read(n,'href'));
        const mail = hrefs.find(s=>s.startsWith('mailto:albin@plasmamedia.se?'));
        if (!hrefs.includes('tel:+46735365788') || !mail) errors.push(path + ' invalid phone or email link');
        if (topic && mail && new URL(mail).searchParams.get('subject') !== topic[0]) errors.push(path + ' wrong email subject');
        if (posts.has(path) && mail) {
          const draft = new URL(mail).searchParams.get('body') || '';
          if (!draft.startsWith('Hej Albin!\r\n\r\n')) errors.push(path + ' missing draft in ' + kind);
          if (kind === 'inline') checkUnique(articleDrafts, 'email body', [draft], path);
        }
      }
    }
    if (posts.has(path)) {
      const questions = tags('strong').filter(n=>hasClass(n.parentNode,'pm-article-help'));
      checkUnique(articleQuestions, 'inline question', questions.map(n=>clean(text(n))), path);
      const tools = tags('a').filter(n=>read(n,'data-pm-tool'));
      if (tools.length !== 1 || !read(tools[0],'href').startsWith('/verktyg/') ||
          !tags('dialog').some(n=>hasClass(n,'pm-tool-dialog'))) errors.push(path + ' missing article tool');
    }
    for (const link of tags('a').filter(n=>hasClass(n,'pm-ring'))) {
      if (read(link,'href') !== 'tel:+46735365788' || !read(link,'aria-label').includes('073-536 57 88')) {
        errors.push(path + ' incorrect direct number on call button');
      }
    }
    if (topic) {
      checkUnique(articleSubjects,'email subject',[topic[0]],path);
      const headings = byId('pm-inquiry-heading').map(n=>clean(text(n)));
      checkUnique(articlePrompts,'contact heading',headings,path);
      if (headings[0] !== topic[1] || !tags('p').some(p=>clean(text(p)) === topic[2])) errors.push(path + ' missing article invitation');
    }
    if (byId('pm-cookies').length !== 1 || byId('pm-cookie-settings').length !== 1 ||
        !['yes','no'].every(choice=>tags('button').some(n=>read(n,'data-choice')===choice))) errors.push(path + ' missing cookie controls');
    if (tags('script').some(n=>/googletagmanager|\/assets\/analytics\.js/.test(read(n,'src')))) errors.push(path + ' analytics in initial HTML');
  }

  if (indexable) {
    checkUnique(titles, 'title', tags('title').filter(n => n.namespaceURI.endsWith('xhtml')).map(n => clean(text(n))), path);
    checkUnique(descriptions, 'description', meta('description'), path);
    if (tags('h1').length !== 1 || !clean(text(tags('h1')[0]))) errors.push(path + ' needs one main heading');
    const canonical = tags('link').filter(n => read(n,'rel') === 'canonical');
    if (canonical.length !== 1 || read(canonical[0],'href') !== origin + path) errors.push(path + ' invalid canonical URL');
    if (tags('img').some(n => !n.attrs.some(a => a.name === 'alt'))) errors.push(path + ' missing alt attribute');
  }
  const schema = [];
  for (const script of tags('script')) {
    if (read(script,'type') !== 'application/ld+json') continue;
    try {
      const data = JSON.parse(text(script));
      schema.push(...(data['@graph'] || [data]));
    }
    catch { errors.push(path + ' invalid JSON-LD'); }
  }
  if (routes.has(path)) checkCity(path, routes.get(path), tags('main')[0], schema);
  if (path === '/blogg/') {
    const covers = tags('img').filter(isCover);
    if (covers.length !== posts.size) errors.push('Incorrect number of covers in the guide list');
    for (const [url, post] of posts) {
      const card = covers.find(n => read(n.parentNode, 'href') === url);
      if (!card || read(card, 'src') !== coverPath(post) || read(card, 'alt') !== post.imageAlt ||
          !text(card.parentNode.parentNode).includes(post.authorName)) {
        errors.push('Wrong image or byline in listing for ' + url);
      }
    }
  }
  if (posts.has(path)) {
    const post = posts.get(path);
    const article = schema.find(n => n['@type'] === 'BlogPosting');
    const byline = elements.find(n => read(n, 'class') === 'article-meta');
    if (post.updated) {
      if (article?.dateModified !== toIsoDate(post.updated) || article?.headline !== clean(tags('h1').map(text).join(' ')) ||
          article?.headline !== post.title || article?.description !== post.excerpt || meta('description')[0] !== post.excerpt) {
        errors.push(path + ' article data, HTML and structured data disagree after update');
      }
    }
    if (!byline || !text(byline).includes(post.authorName) || meta('author')[0] !== post.authorName ||
        article?.author?.['@type'] !== 'Person' || article.author.name !== post.authorName) {
      errors.push('Inconsistent article byline ' + path);
    }
    const image = coverPath(post);
    const small = image.replace('.webp',post.studioCover ? '-720.webp' : '-640.webp');
    const cover = tags('img').filter(isCover);
    const og = tags('meta').find(n => read(n, 'property') === 'og:image');
    if (cover.length !== 1 || !post.imageAlt || read(cover[0], 'alt') !== post.imageAlt ||
        read(cover[0], 'src') !== image || !read(cover[0], 'srcset').includes(small) ||
        !existsSync('dist' + image) || !existsSync('dist' + small) || !og ||
        read(og, 'content') !== origin + image || meta('twitter:image')[0] !== origin + image ||
        article?.image !== origin + image) errors.push('Inconsistent article cover ' + path);
  }
  if (path === '/webbyra/') {
    for (const [route, city] of routes) {
      const entry = tags('a').find(n => read(n,'href') === route && read(n,'data-county') === city.county);
      if (!entry || !text(entry).includes(city.name) || !text(entry).includes(city.subject)) errors.push('City index mismatch for ' + route);
    }
  }
  const ids = new Set(elements.map(n => read(n,'id')).filter(Boolean));
  const links = tags('a').map(n => read(n,'href')).filter(Boolean)
    .map(href => new URL(href, origin + path)).filter(url => url.origin === origin);
  pages.set(path, { links, ids });
}

let total = 0;
const pageKey = url => url.pathname.replace(/(\/index\.html|\/$)/, '') + '/';
for (const [path, {links}] of pages) {
  for (const url of links) {
    total++;
    const target = pages.get(pageKey(url));
    if (target && url.pathname !== pageKey(url)) {
      errors.push(path + ' links to a noncanonical page address ' + url.pathname);
    }
    if (!target || (url.hash && !target.ids.has(decodeURIComponent(url.hash.slice(1))))) {
      errors.push(path + ' broken link to ' + url.pathname + url.hash);
    }
  }
}
const visited = new Set(['/']);
for (const path of visited) {
  for (const link of pages.get(path)?.links ?? []) {
    const next = pageKey(link);
    if (sitemap.has(next)) visited.add(next);
  }
}
for (const path of sitemap) {
  if (!pages.has(path)) errors.push(path + ' in sitemap but not built');
  else if (!visited.has(path)) errors.push(path + ' unreachable without JavaScript');
}
for (const path of routes.keys()) if (!sitemap.has(path)) errors.push('City missing in sitemap: ' + path);
for (const path of posts.keys()) if (!sitemap.has(path)) errors.push('Article missing in sitemap: ' + path);
for (const slug of Object.keys(topics)) if (!pages.has('/'+slug+'/')) errors.push('Missing topic page ' + slug);
if (errors.length) throw Error([...new Set(errors)].join('\n'));
console.log('Verified %d unique article invitations and email subjects.',articlePrompts.size);
console.log('Verified direct contacts, individual questions, drafts and tools for %d posts.',articleQuestions.size);
console.log('Checked local copy and FAQ markup for %d cities in %d counties.', localPhrases.size, new Set(cities.map(city=>city.county)).size);
console.log('SEO checks passed for %d HTML pages, %d sitemap entries and %d internal links.', pages.size, sitemap.size, total);
