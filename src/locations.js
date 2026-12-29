import { counties } from './data/municipalities.js';

const search = document.getElementById('find-city');
const links = [...document.querySelectorAll('.city-index a')];
const status = document.getElementById('city-status');
const contact = document.getElementById('city-contact');
const list = document.getElementById('municipalities');
const simplify = str => str.toLocaleLowerCase('sv-SE').normalize('NFD').replace(/\p{M}/gu,'');
const towns = Object.entries(counties).flatMap(([county, names]) =>
  names.map(name => ({ name, county, key: simplify(name) })));
towns.sort((a,b) => a.name.localeCompare(b.name, 'sv'));
for (const town of towns) list.append(new Option(town.name, town.name));

const guides = links.map(link => ({
  link,
  city: simplify(link.querySelector('strong').textContent),
  text: simplify(link.querySelector('strong').textContent + ' ' + link.querySelector('span').textContent + ' ' + link.dataset.county),
}));

function filterCities() {
  const raw = search.value.trim().toLocaleLowerCase('sv-SE').replace(/ kommun$/, '');
  const input = simplify(search.value.trim());
  const query = input.replace(/ kommun$/, '');
  const town = towns.find(t => t.name.toLocaleLowerCase('sv-SE') === raw) || towns.find(t => t.key === query) ||
    (input.endsWith('s kommun') && towns.find(t => t.key + 's' === query));
  const direct = guides.some(g => g.city === (town?.key || query));
  const tokens = query.split(/\s+/);
  const matches = !direct && !town && query.length >= 3
    ? towns.filter(t => t.key.startsWith(query)) : [];
  let count = 0;
  for (const { link, city, text } of guides) {
    const visible = direct ? city === (town?.key || query) : town ? town.county === link.dataset.county :
      tokens.every(word => text.includes(word)) || matches.some(t => t.county === link.dataset.county);
    link.hidden = !visible;
    if (visible) count++;
  }
  const label = count === 1 ? 'ortsguide' : 'ortsguider';
  if (town && !direct) {
    status.textContent = town.name + ' · ' + count + ' ' + label + ' i samma län (' + town.county + ').';
  } else if (count) {
    status.textContent = matches.length ? 'Exempel i matchande län. Välj en kommun för att avgränsa.' : count + ' av ' + links.length + ' ortsguider';
  } else {
    status.textContent = 'Ingen egen guide här ännu. Vi hjälper er på distans i hela Sverige.';
  }
  contact.hidden = !town && count > 0;
  contact.textContent = town ? 'Kontakta oss om ' + town.name : 'Berätta var ni arbetar';
  contact.href = '/kontakt/' + (town ? '?kommun=' + encodeURIComponent(town.name) : '') + '#contact-form';
}

search.closest('.city-filter').hidden = false;
search.addEventListener('input', filterCities);
filterCities();
