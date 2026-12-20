import { blogPosts } from '../src/data/blogPosts.js';
import { coverImage } from './article-images.mjs';

function toIsoDate(value) {
  const months = {
    jan: '01', feb: '02', mar: '03', apr: '04', maj: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', okt: '10', nov: '11', dec: '12',
  };
  const [day, month, year] = value.trim().split(/\s+/);
  return `${year}-${months[month]}-${day.padStart(2, '0')}`;
}

function arrowIcon() {
  return '<svg viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';
}

function postUrl(post) {
  return `/blogg/${post.slug}/`;
}

function authorLabel(post) {
  return post.authorName || 'Plasma MEDIA AB';
}

function catClass(post) {
  const map = {
    'google-ads': 'post-cat--ads',
    hemsida: 'post-cat--website',
    'sociala-medier': 'post-cat--social',
    strategi: 'post-cat--strategy',
  };
  return map[post.categoryKey] || '';
}

function renderHero() {
  return `<div class="page-hero guide-cover">
    <img class="studio-photo" src="/images/atelje.webp" srcset="/images/atelje-720.webp 720w, /images/atelje.webp 1536w" sizes="100vw" width="1536" height="1024" alt="" fetchpriority="high" decoding="async">
    <div class="page-hero-inner">
      <span class="section-tag">Insikter</span>
      <h1 class="page-title">Guider för <em>tjänsteföretag.</em></h1>
      <p class="page-lead">Så kan ni planera er marknadsföring, jämföra kostnader och följa upp vilka insatser som leder till nya uppdrag.</p>
    </div>
  </div>`;
}

function renderFilters() {
  const categories = [
    ['alla', 'Alla &auml;mnen'],
    ['seo', 'SEO'],
    ['hemsida', 'Hemsidor'],
    ['google-ads', 'Google Ads'],
    ['sociala-medier', 'Innehåll'],
    ['strategi', 'Strategi'],
  ];

  return `<div class="filter-bar" hidden role="group" aria-label="Filtrera artiklar">
    ${categories.map(([key, label], index) => `<button class="filter-btn${index === 0 ? ' active' : ''}" type="button" aria-pressed="${index === 0}" data-filter="${key}">${label}</button>`).join('')}
  </div>`;
}

function renderFeaturedPost(post) {
  const href = postUrl(post);
  return `<article class="post-featured" data-cat="${post.categoryKey}">
    <a class="post-featured-img" href="${href}" aria-label="L&auml;s ${post.title}">
      ${coverImage(post, 'featured')}
    </a>
    <div class="post-featured-body">
      <div>
        <div class="post-meta">
          <span class="post-cat ${catClass(post)}">${post.category}</span>
          <span class="post-author">Av ${authorLabel(post)}</span>
          <span class="post-date">${post.issue ? 'Utgåva ' : ''}${post.date}</span>
          <span class="post-read">${post.readingTime}</span>
        </div>
        <h2 class="journal-headline"><a href="${href}">${post.title}</a></h2>
        <p class="post-excerpt">${post.excerpt}</p>
      </div>
      <a href="${href}" class="post-link">L&auml;s hela artikeln ${arrowIcon()}</a>
    </div>
  </article>`;
}

function renderPostCard(post) {
  const href = postUrl(post);
  return `<article class="post-card" data-cat="${post.categoryKey}">
    <a class="post-card-thumb" href="${href}" aria-label="L&auml;s ${post.title}">${coverImage(post, 'card')}</a>
    <div class="post-card-body">
      <div class="post-meta">
        <span class="post-cat ${catClass(post)}">${post.category}</span>
        <span class="post-author">Av ${authorLabel(post)}</span>
        <span class="post-date">${post.issue ? 'Utgåva ' : ''}${post.date}</span>
        <span class="post-read">${post.readingTime.replace(/ l(?:&auml;|ä)sning/, '')}</span>
      </div>
      <h2 class="post-card-title"><a href="${href}">${post.title}</a></h2>
      <p class="post-card-excerpt">${post.excerpt}</p>
      <a href="${href}" class="post-card-link">L&auml;s mer ${arrowIcon()}</a>
    </div>
  </article>`;
}

function renderCta() {
  return `<section class="cta-band">
    <div class="container">
      <h2>Vad vill ni förbättra?</h2>
      <p>Boka ett kostnadsfritt samtal om er marknadsföring.</p>
      <a href="/kontakt/#contact-form" class="btn-cta">Boka gratis samtal ${arrowIcon()}</a>
    </div>
  </section>`;
}

export function blogListing() {
  const sortedPosts = [...blogPosts].sort((a, b) => toIsoDate(b.date).localeCompare(toIsoDate(a.date)));
  const featured = sortedPosts.find((post) => post.featured) || sortedPosts[0];
  const rest = sortedPosts.filter((post) => post.slug !== featured.slug);

  return `${renderHero()}${renderFilters()}
    <section class="blog-section" aria-labelledby="blog-heading">
      <div class="container">
        <h2 id="blog-heading" class="screen-reader-only">Blogginl&auml;gg</h2>
        ${renderFeaturedPost(featured)}
        <div class="posts-grid" id="postsGrid">${rest.map(renderPostCard).join('')}</div>
      </div>
    </section>
    <div class="newsletter-band">
      <h2>Få nya guider via mejl</h2>
      <p>Skicka en prenumerationsförfrågan från den adress du vill använda.</p>
      <a class="newsletter-btn" href="mailto:albin@plasmamedia.se?subject=Nyhetsbrev&amp;body=Jag%20vill%20f%C3%A5%20nya%20guider%20fr%C3%A5n%20Plasma%20Media%20via%20mejl.">Öppna mejlprogrammet</a>
    </div>
    ${renderCta()}`;
}
