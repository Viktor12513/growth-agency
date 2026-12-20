export const localPrice = 3995;
export const widePrice = 5995;
export const format = (n, digits = 2) => n.toLocaleString('sv-SE', { maximumFractionDigits: digits });
export const money = n => format(n) + ' kr';

export function estimate({ value, margin, leads, rate, budget, ads, websiteAnnual = 0 }) {
  const websiteMonthly = websiteAnnual / 12;
  const cost = budget + ads + websiteMonthly;
  const won = leads * rate / 100;
  const sales = value * won;
  const perJob = value * margin / 100;
  const gross = leads * rate * value * margin / 10000;
  const net = gross - cost;
  const jobs = perJob > 0 ? Math.ceil(cost * 100 / (value * margin)) : null;
  const inquiries = jobs !== null && rate > 0 ? Math.ceil(jobs * 100 / rate) : null;
  return { cost, websiteMonthly, sales, won, perJob, gross, net, roi: cost ? net * 100 / cost : null, jobs, inquiries };
}
