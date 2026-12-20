import { parse } from 'parse5';
import { readFileSync } from 'node:fs';
import { blogPosts } from '../src/data/blogPosts.js';

const content = n => n.value ?? (n.childNodes || []).map(content).join('');
const plain = n => content(n).replace(/\s+/g,' ').trim();

// Index only article text. Deduplicate boilerplate across the guides and keep
// numbers in pricing and performance answers under editorial control.
export function guideIndex() {
  const usage = new Map();
  const articles = blogPosts.map(({slug}) => {
    const doc = parse(readFileSync(new URL('../blogg/' + slug + '/index.html', import.meta.url), 'utf8'));
    let title, heading = '';
    const sections = new Map();
    function visit(node, active) {
      if (node.tagName === 'article') active = true;
      if (node.tagName === 'h1') title = plain(node);
      if (active && ['h2','h3'].includes(node.tagName)) heading = plain(node);
      if (active && node.tagName === 'p') {
        const value = plain(node);
        if (value.length < 72 || value.length > 420 || /[0-9%]|kronor|plasma media|den här guiden|i den här artikeln|läs (mer|också)|^vi |https?:/i.test(value)) return;
        if (!sections.has(value)) {
          usage.set(value, (usage.get(value) ?? 0) + 1);
          sections.set(value, heading);
        }
      }
      for (const child of node.childNodes ?? []) visit(child, active);
    }
    visit(doc, false);
    return {slug, title, sections};
  });
  return articles.map(({slug,title,sections}) => ({
    slug, title, passages: [...sections].filter(([p]) => usage.get(p) === 1).slice(0, 20),
  }));
}
