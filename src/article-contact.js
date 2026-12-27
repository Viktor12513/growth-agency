import './article-contact.css';

const article = document.querySelector('#main-content article');
const finish = document.querySelector('.pm-finish');
const bar = document.querySelector('.pm-article-bar');
const inline = document.querySelector('.pm-direct--inline');
const header = document.querySelector('.pm-head');
const mobile = matchMedia('(max-width: 1060px)');

let pending = false;
function updateBar() {
  pending = false;
  if (!mobile.matches) {
    bar.hidden = true;
    return;
  }
  const start = article.getBoundingClientRect().top;
  const end = finish.getBoundingClientRect().top;
  const top = header.offsetHeight;
  const buttons = inline.getBoundingClientRect();
  const inlineVisible = buttons.top >= top && buttons.bottom <= window.innerHeight;
  bar.hidden = top - start < (end - start) * .2 || end <= window.innerHeight || inlineVisible;
}
function scheduleUpdate() {
  if (!pending) {
    pending = true;
    requestAnimationFrame(updateBar);
  }
}
window.addEventListener('scroll', () => { if (mobile.matches) scheduleUpdate(); }, { passive: true });
window.addEventListener('resize', scheduleUpdate);
window.addEventListener('pageshow', scheduleUpdate);
updateBar();

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const approach = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    approach.disconnect();
    // The static glass image remains in place if WebGL or the module is unavailable.
    import('./sculpture.js').catch(() => {});
  }, { rootMargin: '480px' });
  approach.observe(finish);
}

const launch = document.querySelector('[data-pm-tool]');
const dialog = document.querySelector('.pm-tool-dialog');
async function loadTool(key) {
  if (key === 'analys') return import('./audit.js');
  if (key === 'kalkyl') return import('./returns.js');
  if (key === 'behov') return import('./tools.js');
  return Promise.all([import('./visibility.css'), import('./visibility.js')]);
}

if (dialog.showModal) {
  launch.setAttribute('aria-haspopup', 'dialog');
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  launch.addEventListener('click', async event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
    event.preventDefault();
    dialog.showModal();
    const template = dialog.querySelector('template');
    if (!template) return;
    const tool = template.content.firstElementChild;
    tool.hidden = true;
    template.replaceWith(tool);
    const label = dialog.querySelector('.pm-tool-toolbar span');
    label.textContent = 'Laddar verktyget …';
    try {
      await loadTool(launch.dataset.pmTool);
      tool.hidden = false;
      label.textContent = 'Kostnadsfritt verktyg';
    } catch {
      launch.removeAttribute('aria-haspopup');
      label.textContent = 'Verktyget kunde inte öppnas';
      const fallback = document.createElement('a');
      fallback.href = launch.href;
      fallback.textContent = 'Öppna verktyget på en egen sida';
      fallback.className = 'action';
      tool.replaceWith(fallback);
    }
  });
}
