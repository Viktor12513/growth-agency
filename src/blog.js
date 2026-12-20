// The list and all article links are included in the initial HTML.
const listing = document.getElementById('blog-app');
const filters = listing.querySelector('.filter-bar');
const articles = listing.querySelectorAll('article[data-cat]');

// Preserve old shared links, but only redirect to an actual article in the list.
const slug = new URLSearchParams(location.search).get('post');
if (slug) {
  const match = [...listing.querySelectorAll('a[href^="/blogg/"]')].find(
    link => link.pathname === '/blogg/' + slug + '/'
  );
  if (match) location.replace(match.pathname + location.hash);
}

filters.hidden = false;
filters.addEventListener('click', event => {
  const selected = event.target.closest('[data-filter]');
  if (!selected) return;

  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button === selected));
    button.classList.toggle('active', button === selected);
  }

  const category = selected.dataset.filter;
  for (const article of articles) {
    const hide = category !== 'alla' && article.dataset.cat !== category;
    article.hidden = hide;
    article.classList.toggle('is-filtered', hide);
  }
});
