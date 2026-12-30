import './ask.css';

const path = location.pathname;
const prompts = [
  [/^\/blogg\/.+/, 'Vill du ha hjälp att använda råden i artikeln?'],
  [/google-maps|lokal-seo/, 'Hur syns ni i Google Maps?'],
  [/google-ads/, 'Får ni klick men för få samtal?'],
  [/hemsida|webbyra/, 'Vad behöver er hemsida kosta?'],
  [/seo/, 'Vilka sökningar kan ge er fler kunder?'],
  [/priser|helhetslosningar/, 'Vad ryms i er månadsbudget?'],
];
const question = prompts.find(([pattern]) => pattern.test(path))?.[1] || 'Vilka uppdrag vill ni ha fler av?';
const host = document.createElement('div');
host.id = 'pm-ask';
host.innerHTML = `
  <div class="ask-hint" hidden><button type="button"></button><button type="button" aria-label="Dölj hälsningen">×</button></div>
  <button type="button" class="ask-open" aria-haspopup="dialog">
    <svg viewBox="0 0 42 46" width="32" height="36" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <path d="M6 36C6 24 11 22 11 15C11 -2 36 0 36 15C36 24 23 22 23 36C23 41 16 41 16 36C16 20 30 18 30 15C30 7 17 7 17 15C17 23 33 23 33 36C33 46 6 46 6 36Z" fill="#e2c99820"/>
      <ellipse cx="19.5" cy="36" rx="13.5" ry="5"/><path d="M11 16Q12 18 17 16M14 23Q18 25 23 22M8 29Q18 34 31 29" opacity=".65"/>
    </svg>Fråga oss
  </button>`;
document.body.append(host);
const hint = host.firstElementChild;
const launch = host.lastElementChild;
const dismiss = () => {
  hint.hidden = true;
  try { sessionStorage.setItem('pm-greeted','1'); } catch { /* Optional preference */ }
};
hint.firstElementChild.textContent = question;
hint.lastElementChild.onclick = dismiss;
setTimeout(() => {
  try { if (sessionStorage.getItem('pm-greeted')) return; } catch { return; }
  if (!document.hidden && !document.querySelector('dialog[open], input:focus, textarea:focus, #pm-cookies:not([hidden])')) hint.hidden = false;
},30000);

let chat;
launch.onclick = hint.firstElementChild.onclick = async () => {
  dismiss();
  if (launch.disabled) return;
  launch.disabled = true;
  try {
    chat ??= (await import('./chat.js')).createChat(question);
    launch.disabled = false;
    launch.focus({preventScroll:true});
    chat.showModal();
  } catch {
    launch.disabled = false;
    hint.hidden = false;
    hint.firstElementChild.textContent = 'Chatten kunde inte laddas. Försök igen.';
  }
};
