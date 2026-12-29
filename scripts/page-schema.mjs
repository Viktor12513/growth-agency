import { parse } from 'parse5';

const base = 'https://www.plasmamedia.se';
const organization = {
  '@type': 'Organization', '@id': base + '/#organization', name: 'Plasma Media AB',
  url: base + '/', logo: base + '/icons/plasma-512.png',
};
const services = new Map([
  ['/branscher/vvs/', 'SEO för VVS-företag och rörmokare'],
  ['/branscher/byggforetag/', 'Hemsida för byggföretag'],
  ['/branscher/elektriker/', 'Marknadsföring för elektriker'],
  ['/branscher/las/', 'Digital marknadsföring för låssmeder'],
  ['/branscher/arborister/', 'SEO och hemsidor för arborister'],
  ['/branscher/tradgard/', 'Marknadsföring för trädgårdsföretag'],
  ['/branscher/flyttfirmor/', 'SEO och annonsering för flyttfirmor'],
  ['/branscher/stadforetag/', 'Marknadsföring för städföretag'],
  ['/branscher/markentreprenad/', 'Hemsidor för markentreprenörer'],
  ['/branscher/redovisning/', 'Marknadsföring för redovisningsbyråer'],
  ['/branscher/fastighetsservice/', 'Marknadsföring för fastighetsservice'],
  ['/branscher/e-handel/', 'SEO och marknadsföring för e-handel'],
  ['/branscher/konsulter/', 'Digital marknadsföring för konsultföretag'],
  ['/branscher/solskydd/', 'Marknadsföring för solskyddsföretag'],
  ['/branscher/rekrytering/', 'SEO för rekryteringsföretag'],
  ['/hemsida/', 'Webbdesign och hemsida på abonnemang'],
  ['/hemsida-smaforetag/', 'Hemsida för småföretag'],
  ['/seo/', 'Sökmotoroptimering och AI-synlighet'],
  ['/seo-byra-smaforetag/', 'Sökmotoroptimering för småföretag'],
  ['/google-ads/', 'Google Ads och Meta Ads'],
  ['/sociala-medier/', 'Sociala medier och innehållsproduktion'],
  ['/varumarkesstrategi/', 'Varumärkesstrategi och positionering'],
  ['/e-postmarknadsforing/', 'E-postmarknadsföring och nyhetsbrev'],
  ['/ai-automation/', 'AI-assistenter, AI-agenter och automatisering för företag'],
  ['/helhetslosningar/', 'Plasma Partner som extern marknadsavdelning'],
]);
const pageTypes = new Map([
  ['/om-oss/', 'AboutPage'],
  ['/kontakt/', 'ContactPage'],
  ['/blogg/', 'Blog'],
  ['/branscher/', 'CollectionPage'],
  ['/verktyg/', 'CollectionPage'],
]);

// Build the page description from the same head that is shipped to the browser.
// Existing article and regional schemas are maintained in their source HTML.
export function pageSchema(html) {
  if (html.includes('application/ld+json')) return '';
  const tree = parse(html.slice(0, html.indexOf('</head>')));
  const root = tree.childNodes.find(node => node.tagName === 'html');
  const head = root.childNodes.find(node => node.tagName === 'head').childNodes;
  const attr = (node, key) => node?.attrs?.find(item => item.name === key)?.value;
  const meta = name => attr(head.find(node => attr(node, 'name') === name), 'content');
  if (/\bnoindex\b/i.test(meta('robots') || '')) return '';
  const url = attr(head.find(node => attr(node, 'rel') === 'canonical'), 'href');
  if (!url?.startsWith(base + '/')) return '';
  const path = new URL(url).pathname;
  const name = head.find(node => node.tagName === 'title')?.childNodes[0]?.value;
  const description = meta('description');
  const data = {
    '@context': 'https://schema.org',
    '@type': pageTypes.get(path) || 'WebPage',
    name, description, url,
    inLanguage: 'sv-SE',
    publisher: organization,
    isPartOf: { '@type': 'WebSite', '@id': base + '/#website', url: base + '/' },
  };
  if (services.has(path)) {
    data.mainEntity = {
      '@type': 'Service', '@id': url + '#service',
      name: services.get(path), url, description,
      provider: { '@id': organization['@id'] },
      areaServed: { '@type': 'Country', name: 'Sverige' },
    };
  }
  return '<script type="application/ld+json">' + JSON.stringify(data).replaceAll('<', '\\u003c') + '</script>\n';
}
