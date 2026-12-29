export function coverPath(post) {
  if (post.studioCover) return `/images/${post.studioCover}.webp`;
  return `/images/insikter/${post.slug}.webp`;
}

export function coverImage(post, placement = 'article') {
  const image = coverPath(post);
  const width = post.studioCover ? 1536 : 1440;
  const small = post.studioCover ? 720 : 640;
  const preview = image.replace('.webp', '-' + small + '.webp');
  const sizes = {
    card: '(max-width: 680px) 94vw, (max-width: 1040px) 46vw, 390px',
    featured: '(max-width: 880px) 94vw, 590px',
    article: '(max-width: 880px) 94vw, 820px',
  };
  const alt = post.imageAlt.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const priority = placement === 'card' ? 'loading="lazy"' : 'fetchpriority="high"';
  return `<img class="journal-cover" src="${image}" srcset="${preview} ${small}w, ${image} ${width}w" sizes="${sizes[placement]}" width="${width}" height="${width * 2 / 3}" alt="${alt}" ${priority} decoding="async">`;
}
