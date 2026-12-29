export const metrics = [
  ['leads','Unika förfrågningar'],
  ['previousLeads','Förfrågningar föregående månad'],
  ['visits','Besök på hemsidan'],
  ['clicks','Klick från Google Sök'],
  ['impressions','Visningar i Google Sök'],
  ['googleSpend','Google Ads (kr)',true],
  ['metaSpend','Meta Ads (kr)',true],
  ['reviews','Nya omdömen'],
];

export function renderDashboard(root, data) {
  const number = key => String(data[key] ?? '').trim() && Number.isFinite(+data[key]) && +data[key] >= 0 ? +data[key] : null;
  const format = value => value.toLocaleString('sv-SE', { maximumFractionDigits: 2 });
  function add(parent, tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  }
  root.replaceChildren();
  add(root,'p','Månadsrapport · ' + data.period).className = 'label';
  add(root,'h2',data.company).tabIndex = -1;
  const grid = document.createElement('dl');
  function item(label, value, note) {
    const cell = add(grid,'div','');
    add(cell,'dt',label);
    add(cell,'dd',value);
    if (note) add(cell,'dd',note).className = 'report-note';
  }
  for (const [key,label,currency] of metrics) {
    const value = number(key);
    if (value === null || key === 'previousLeads') continue;
    let note;
    if (key === 'leads' && number('previousLeads') !== null) {
      const delta = value - number('previousLeads');
      note = delta === 0 ? 'Samma som förra månaden' :
        format(Math.abs(delta)) + (delta > 0 ? ' fler' : ' färre') + ' än förra månaden';
    }
    item(label.replace(' (kr)',''),format(value) + (currency ? ' kr' : ''), note);
  }
  if (number('impressions') > 0 && number('clicks') !== null) {
    item('Klickfrekvens i sökresultaten', format(100 * number('clicks') / number('impressions')) + ' %');
  }
  if (number('cost') !== null) item('Annonskostnad',format(number('cost')) + ' kr');
  if (number('googleSpend') !== null && number('metaSpend') !== null) {
    item('Google Ads och Meta totalt',format(number('googleSpend') + number('metaSpend')) + ' kr');
  }
  if (grid.childElementCount) root.append(grid);
  for (const [key,title] of [['services','Aktiva tjänster'],['work','Arbete och resultat'],['plan','Nästa steg och mötestid']]) {
    if (!data[key]) continue;
    add(root,'strong',title);
    add(root,'p',data[key]);
  }
}
