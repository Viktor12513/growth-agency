const search = document.getElementById('find-city');
const links = [...document.querySelectorAll('.city-index a')];
const status = document.getElementById('city-status');
const simplify = str => str.toLocaleLowerCase('sv-SE').normalize('NFD').replace(/\p{M}/gu,'');
const index = links.map(a => simplify([a.querySelector('strong').textContent, a.dataset.county, a.querySelector('span').textContent].join(' ')));
function filterCities() {
  const tokens = simplify(search.value.trim()).split(/\s+/);
  let count = 0;
  links.forEach((a,i) => {
    a.hidden = !tokens.every(word => index[i].includes(word));
    if (!a.hidden) count++;
  });
  status.textContent = count ? count + ' av ' + links.length + ' orter' : 'Ingen träff. Vi arbetar över hela Sverige. Kontakta oss gärna om er ort.';
}
search.closest('.city-filter').hidden = false;
search.addEventListener('input', filterCities);
filterCities();
