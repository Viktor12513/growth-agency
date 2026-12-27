import { relative, resolve } from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { blogListing } from './scripts/blog-list.mjs';
import { pageSchema } from './scripts/page-schema.mjs';
import { guideIndex } from './scripts/guide-index.mjs';
import { contactFor } from './scripts/contact.mjs';
import { labelMobileTables } from './scripts/mobile-tables.mjs';

const excludedInputDirs = new Set([
  '.git',
  '.pnpm-store',
  'api',
  'assets',
  'dist',
  'images',
  'node_modules',
  'public',
  'scripts',
  'src',
  'quiz',
]);

function toInputName(route: string) {
  if (!route) return 'main';
  return route
    .split(/[\\/]+/)
    .filter(Boolean)
    .map((part, index) => {
      const clean = part.replace(/[^a-zA-Z0-9]+(.)?/g, (_, char = '') => char.toUpperCase());
      return index === 0 ? clean : clean.charAt(0).toUpperCase() + clean.slice(1);
    })
    .join('');
}

function collectHtmlInputs(dir = __dirname, route = ''): Record<string, string> {
  const entries = readdirSync(dir, { withFileTypes: true });
  const inputs: Record<string, string> = {};

  if (entries.some((entry) => entry.isFile() && entry.name === 'index.html')) {
    inputs[toInputName(route)] = resolve(dir, 'index.html');
  }

  for (const entry of entries) {
    if (!entry.isDirectory() || excludedInputDirs.has(entry.name) || entry.name.startsWith('.')) continue;
    Object.assign(inputs, collectHtmlInputs(resolve(dir, entry.name), route ? `${route}/${entry.name}` : entry.name));
  }

  return inputs;
}

export default defineConfig({
  base: '/',
  plugins: [{
    name: 'plasma-layout',
    resolveId(id) {
      if (id === 'virtual:plasma-guides') return '\0' + id;
    },
    load(id) {
      if (id === '\0virtual:plasma-guides') {
        return 'export default ' + JSON.stringify(guideIndex());
      }
    },
    configureServer(server) {
      // Local equivalents of the two Vercel functions used by the forms.
      server.middlewares.use(async (req, res, next) => {
        if (req.url !== '/api/analyze' && req.url !== '/api/contact') return next();
        try {
          const handler = await server.ssrLoadModule(req.url + '.js');
          const chunks: Buffer[] = [];
          let length = 0;
          for await (const chunk of req) {
            length += chunk.length;
            if (length > 12 * 1024 * 1024) return res.writeHead(413).end();
            chunks.push(chunk);
          }
          const body = JSON.parse(Buffer.concat(chunks).toString() || '{}');
          await handler.default(Object.assign(req, { body }), {
            setHeader: res.setHeader.bind(res),
            status(code: number) {
              return { json: (data: unknown) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(data)) };
            },
          });
        } catch (error) {
          if (error instanceof SyntaxError) return res.writeHead(400).end();
          next(error);
        }
      });
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        const partial = (name: string) => readFileSync(resolve(__dirname, 'src/layout', name + '.html'), 'utf8');
        // Use the same icon URLs for all templates, including the legacy redirect.
        html = html.replace(/<link rel="(?:alternate )?icon"[^>]*>\s*/gi, '')
          .replace(/<meta name="theme-color"[^>]*>\s*/gi, '')
          .replace('</head>', () => partial('icons') + '\n</head>');
        const studio = html.includes('<body class="studio">');
        if (!studio && !html.includes('<header role="banner">')) return html;
        if (html.includes('<table')) html = labelMobileTables(html);
        if (html.includes('<!-- guides -->')) html = html.replace('<!-- guides -->', blogListing);
        // Emit the same crawlable navigation in Vite development and every built page.
        const route = relative(__dirname, context.filename).replaceAll('\\', '/').replace(/\/?index\.html$/, '');
        const contact = contactFor(route);
        html = contact.insert(html,partial('inquiry')).replace('<!-- direct-hero -->',contact.links('hero'));
        const header = partial('header').replace('<!-- direct -->',contact.links('head')) + partial('cookies');
        const footer = partial('footer');
        const common = `<link rel="stylesheet" href="/src/studio.css">
<link rel="stylesheet" href="/src/contact.css">
<script type="module" src="/src/studio.js"></script>`;
        // Defer optional analytics until the visitor has opted in.
        html = html.replace(/<script async src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-ML4E8DFP54"><\/script>\s*<script>[^<]*gtag\('config'[^<]*<\/script>/g, '')
          .replace(/<script src="\/assets\/analytics\.js" defer><\/script>/g, '')
          .replace('</head>', () => pageSchema(html) + common + '\n</head>');
        if (studio) {
          return html.replace('<body class="studio">', '<body class="studio"><a class="pm-skip" href="#main-content">Hoppa till innehållet</a>' + header)
            .replace('<!-- industries -->', () => partial('industries'))
            .replace('<!-- calculator -->', () => partial('calculator'))
            .replace('<!-- team -->', () => partial('team'))
            .replace('<!-- sculpture -->', () => {
              const shape = html.match(/data-shape="([a-z]+)"/)?.[1];
              if (!shape) throw new Error('Missing sculpture type on ' + route);
              return partial('sculpture').replace('{{shape}}', shape);
            })
            .replace('<!-- reporting -->', () => context.server ? partial('reporting') : '')
            .replace('</body>', footer + '\n</body>');
        }
        return html.replace(/<header role="banner">[\s\S]*?<\/header>/, header)
          .replace(/<footer role="contentinfo"[^>]*>[\s\S]*?<\/footer>/, footer);
      },
    },
  }],
  build: {
    rollupOptions: {
      input: collectHtmlInputs(),
    },
  },
});
