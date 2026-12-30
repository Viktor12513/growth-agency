import './cookies.js';
import './ask.js';

const menu = document.getElementById('pm-menu');
const toggle = document.querySelector('.pm-menu-toggle');
const dropdowns = [...menu.querySelectorAll('details')];

function openDeepLink() {
  const section = document.getElementById(location.hash.slice(1));
  if (section?.matches('.sectors details')) section.open = true;
}
openDeepLink();
window.addEventListener('hashchange', openDeepLink);

function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Stäng meny' : 'Öppna meny');
  menu.classList.toggle('expanded', open);
  if (!open) dropdowns.forEach(item => item.open = false);
}

toggle.addEventListener('click', event => {
  const open = !menu.classList.contains('expanded');
  setMenu(open);
  if (open) {
    menu.scrollTop = 0;
    // The trigger follows the menu in the DOM. A keyboard user needs a way in.
    if (event.detail === 0) menu.querySelector('summary').focus();
  }
});
matchMedia('(max-width: 940px)').addEventListener('change', () => setMenu(false));
dropdowns.forEach(item => item.addEventListener('toggle', () => {
  if (item.open) dropdowns.filter(other => other !== item).forEach(other => other.open = false);
}));

document.addEventListener('click', event => {
  if (!event.target.closest('.pm-head') || event.target.closest('a')) setMenu(false);
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.pm-head')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const openGroup = dropdowns.find(item => item.open);
  if (openGroup) {
    openGroup.open = false;
    openGroup.querySelector('summary').focus();
  } else if (menu.classList.contains('expanded')) {
    setMenu(false);
    toggle.focus();
  }
});
for (const link of menu.querySelectorAll('a')) {
  if (link.pathname === location.pathname && !link.hash) link.setAttribute('aria-current', 'page');
}

const motion = matchMedia('(prefers-reduced-motion: reduce)');
if (!motion.matches && 'IntersectionObserver' in window) {
  const reveals = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || motion.matches) continue;
      target.animate([{ opacity: 0.1, transform: 'translateY(17px)' }, { opacity: 1, transform: 'none' }],
        { duration: 650, easing: 'cubic-bezier(.15,.55,.3,1)' });
      reveals.unobserve(target);
    }
  });
  document.querySelectorAll('.studio main section:not(:first-child) h2, .editorial img').forEach(el => reveals.observe(el));
}

// Each service opens the linework into a different silhouette.
const contours = document.querySelector('.contours');
if (contours) {
  const links = contours.closest('.split').querySelectorAll('.lines a');
  for (let i = 0; i < 29; i++) {
    const ring = document.createElement('i');
    ring.style.setProperty('--step', String(i - 14));
    contours.appendChild(ring);
  }
  const setShape = index => {
    const shapes = [[3.8,0],[-2.2,1.2],[1.65,-1.6],[-4.4,.6],[5.2,-1.1],[-3.4,-1.2],[2.5,1.5]];
    const [angle, rise] = shapes[index % shapes.length];
    contours.style.setProperty('--angle', angle + 'deg');
    contours.style.setProperty('--rise', rise + '%');
  };
  links.forEach((link, index) => {
    link.addEventListener('pointerenter', () => setShape(index));
    link.addEventListener('focus', () => setShape(index));
  });
  if ('IntersectionObserver' in window) {
    const once = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      contours.classList.add('visible');
      once.disconnect();
    }, {threshold: .33});
    once.observe(contours);
  }
}

function showChange(element) {
  if (!motion.matches) element.animate(
    [{ opacity: .35, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }],
    { duration: 360, easing: 'ease-out' }
  );
}

document.querySelectorAll('.switch').forEach(group => {
  group.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    group.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    if (button.hasAttribute('data-period')) {
      const monthly = button.dataset.period === '1';
      document.querySelectorAll('[data-year]').forEach(rate => {
        const price = Number(rate.dataset.year) / (monthly ? 12 : 1);
        rate.textContent = 'Från ' + price.toLocaleString('sv-SE') + (monthly ? ' kr/mån' : ' kr/år');
        showChange(rate);
      });
    }
    if (button.hasAttribute('data-tab')) {
      group.parentElement.querySelectorAll('[data-panel]').forEach((panel, i) => {
        panel.hidden = i !== Number(button.dataset.tab);
        if (!panel.hidden) showChange(panel);
      });
    }
  });
});

const inquiry = document.querySelector('.studio #contact-form');
if (inquiry) {
  const { day, time, service, message } = inquiry.elements;
  const params = new URLSearchParams(location.search);
  const city = params.get('kommun');
  if (city && !inquiry.elements.city.value && /^[\p{L} -]{1,60}$/u.test(city)) inquiry.elements.city.value = city;
  const type = params.get('service');
  if (type && !params.has('cart') && [...service.options].some(option => option.value === type)) {
    service.value = type;
  }
  if (['analys','plasma-ai'].includes(params.get('source')) && !message.value) {
    const key = params.get('source') === 'plasma-ai' ? 'pm-chat-brief' : 'pm-recommendation';
    try {
      message.value = sessionStorage.getItem(key) || '';
      sessionStorage.removeItem(key);
    } catch {
      // Private browsing can disable storage. The form still works without prefilling.
    }
  }
  if (type === 'automation' && params.get('source') === 'ai-labbet') {
    import('./ai-flows.js').then(({ meetingBrief }) => {
      if (!message.value && service.value === type) message.value = meetingBrief(params);
    });
  }
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' });
  const next = new Date(today + 'T00:00:00Z');
  do {
    next.setUTCDate(next.getUTCDate() + 1);
  } while ([0, 6].includes(next.getUTCDay()));
  day.min = next.toISOString().slice(0, 10);
  time.addEventListener('change', () => { day.required = Boolean(time.value); });
  day.addEventListener('input', () => {
    const weekend = [0, 6].includes(day.valueAsDate?.getUTCDay());
    day.setCustomValidity(weekend ? 'Välj en vardag.' : '');
  });
}
