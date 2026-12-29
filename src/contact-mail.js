export const albinMail = 'albin@plasmamedia.se';

export function draft(subject, lines) {
  return 'mailto:' + albinMail + '?subject=' + encodeURIComponent(subject) +
    '&body=' + encodeURIComponent(['Hej Albin!', '', ...lines].join('\r\n'));
}

// Keep the report in the browser until the visitor chooses to open a draft.
export function resultDraft(subject, summary) {
  const topic = document.querySelector('.pm-tool-dialog')?.dataset.subject;
  return draft(topic ? topic + ' (' + subject + ')' : subject, [
    'Jag har använt ert verktyg. Vad skulle du prioritera utifrån det här resultatet?', '',
    ...summary, '', 'Min fråga är …',
  ]);
}

export function resultMail(subject, summary) {
  const link = document.createElement('a');
  link.className = 'action pm-result-mail';
  link.textContent = 'Mejla resultatet till Albin';
  link.href = resultDraft(subject, summary);
  return link;
}

export function partnerLink() {
  const link = document.createElement('a');
  link.href = '/helhetslosningar/#behov';
  link.textContent = 'Utforska Plasma Partner';
  link.className = 'inline';
  return link;
}
