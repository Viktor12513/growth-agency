import { lookup } from 'node:dns/promises';
import { get } from 'node:https';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';
import { analyzePage } from '../src/analyze-page.js';

const attempts = new Map();
const MAX_BYTES = 1_500_000;
const MINUTE = 60_000;

class PageError extends Error {}

function rateLimited(req) {
  const now = Date.now();
  for (const [key, record] of attempts) {
    if (record.expires <= now) attempts.delete(key);
  }
  const key = req.headers['x-real-ip'] || req.socket.remoteAddress;
  const record = attempts.get(key) || { expires: now + MINUTE, count: 0 };
  record.count += 1;
  attempts.set(key, record);
  return record.count > 6;
}

function publicPage(url) {
  return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
    url.hostname.includes('.') && !isIP(url.hostname) && !url.hostname.startsWith('[') &&
    !url.search && !url.hash && url.href.length <= 512;
}

async function download(url, signal, hops = 0) {
  if (!publicPage(url)) throw new Error('Invalid destination');
  if (hops > 3) throw new PageError('Adressen omdirigeras fler än tre gånger. Testa den slutliga HTTPS-adressen direkt.');
  // Resolve each redirect separately and pin the validated public address to
  // the TLS connection so a hostname cannot change address between checks.
  const { address } = await lookup(url.hostname, { family: 4 });
  if (ipaddr.parse(address).range() !== 'unicast') throw new Error('Non-public address');
  const response = await new Promise((resolve, reject) => {
    get(url, {
      signal,
      family: 4,
      agent: false,
      lookup: (_, options, done) => done(null, address, 4),
      headers: { Accept: 'text/html', 'User-Agent': 'PlasmaMedia-Webbanalys/1.0' },
    }, resolve).on('error', reject);
  });
  const { headers, statusCode } = response;
  if ([301, 302, 303, 307, 308].includes(statusCode) && headers.location) {
    response.destroy();
    return download(new URL(headers.location, url), signal, hops + 1);
  }
  if (statusCode !== 200) {
    response.destroy();
    if (statusCode === 404 || statusCode === 410) {
      throw new PageError('Sidan hittades inte (HTTP ' + statusCode + '). Kontrollera adressen eller prova startsidan.');
    }
    if (statusCode === 403 || statusCode === 429) {
      throw new PageError('Webbplatsen tillåter inte hämtningen just nu. Prova igen senare.');
    }
    throw new PageError('Sidan svarade med HTTP ' + statusCode + '. Innehållet kunde inte analyseras.');
  }
  if (!/^text\/html\b/i.test(headers['content-type'])) {
    response.destroy();
    throw new PageError('Adressen leder inte till en HTML-sida. Ange en webbsida i stället för en fil.');
  }
  const tooLarge = 'Sidans HTML är större än 1,5 MB. Prova en mindre undersida.';
  if (Number(headers['content-length']) > MAX_BYTES) {
    response.destroy();
    throw new PageError(tooLarge);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new PageError(tooLarge);
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  const charset = headers['content-type'].match(/charset\s*=\s*["']?([\w-]+)/i)?.[1] ||
    bytes.subarray(0, 1024).toString('latin1').match(/<meta\b[^>]*charset\s*=\s*["']?([\w-]+)/i)?.[1] || 'utf-8';
  let html;
  try { html = new TextDecoder(charset).decode(bytes); }
  catch { html = bytes.toString('utf8'); }
  return { url: url.href, html, headers, bytes: size, redirects: hops };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Använd POST.' });
  if (req.headers['sec-fetch-site'] === 'cross-site' || !/^application\/json\b/.test(req.headers['content-type'] || '')) {
    return res.status(403).json({ error: 'Öppna verktyget hos Plasma Media.' });
  }
  if (rateLimited(req)) return res.status(429).json({ error: 'Vänta en minut och försök igen.' });
  let target;
  try {
    const raw = typeof req.body.url === 'string' ? req.body.url.trim() : '';
    target = new URL(raw.includes('://') ? raw : 'https://' + raw);
    if (!publicPage(target)) throw new Error('Invalid URL');
  } catch {
    return res.status(400).json({ error: 'Ange en publik HTTPS-adress utan parametrar, exempelvis foretag.se.' });
  }
  const phrase = typeof req.body.phrase === 'string' ? req.body.phrase.trim().slice(0, 100) : '';
  try {
    const page = await download(target, AbortSignal.timeout(9000));
    const report = analyzePage({ ...page, phrase });
    return res.status(200).json(report);
  } catch (error) {
    if (error instanceof PageError) return res.status(422).json({ error: error.message });
    if (error.name === 'AbortError') return res.status(504).json({ error: 'Sidan tog för lång tid att hämta. Prova igen senare.' });
    return res.status(422).json({ error: 'Kunde inte läsa sidan. Kontrollera adressen och att webbplatsen tillåter automatisk hämtning.' });
  }
}
