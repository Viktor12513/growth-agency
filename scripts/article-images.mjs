export function coverPath(post) {
  return `/images/insikter/${post.slug}.webp`;
}

export function coverImage(post, placement = 'article') {
  const image = coverPath(post);
  const preview = image.replace('.webp', '-640.webp');
  const sizes = {
    card: '(max-width: 680px) 94vw, (max-width: 1040px) 46vw, 390px',
    featured: '(max-width: 880px) 94vw, 590px',
    article: '(max-width: 880px) 94vw, 820px',
  };
  const alt = post.imageAlt.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const priority = placement === 'card' ? 'loading="lazy"' : 'fetchpriority="high"';
  return `<img class="journal-cover" src="${image}" srcset="${preview} 640w, ${image} 1440w" sizes="${sizes[placement]}" width="1440" height="960" alt="${alt}" ${priority} decoding="async">`;
}
