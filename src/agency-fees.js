import { localPrice, widePrice, money } from './marketing-math.js';

// Only the first two levels are published starting prices. The remaining
// thresholds select examples, without changing the amount in the calculation.
export const feeLevels = [
  {
    amount: localPrice,
    published: true,
    title: 'Lokal SEO',
    description: 'Vi börjar på ' + money(localPrice) + ' i månaden. Vi ser över er företagsprofil på Google och de tjänster kunder söker efter på er ort.',
  },
  {
    amount: widePrice,
    published: true,
    title: 'SEO för större marknader',
    description: 'Vi börjar på ' + money(widePrice) + ' i månaden. Vi anpassar tjänstesidorna för flera orter och följer upp vilka områden som ger förfrågningar.',
  },
  {
    amount: 9995,
    title: 'Rikstäckande SEO',
    description: 'Vi kan utveckla tjänstesidor och guider för sökningar i hela Sverige och följa upp vilka regioner som ger nya kunder.',
  },
  {
    amount: 15000,
    title: 'SEO och Google Ads',
    description: 'Vi kan kombinera SEO med sökannonser för era viktigaste tjänster. Ange det ni betalar till Google i reglaget för annonsbudget.',
  },
  {
    amount: 25000,
    title: 'SEO, Google Ads och Meta Ads',
    description: 'Vi kan testa annonser på Google, Facebook och Instagram och jämföra vad det kostar att vinna en kund i varje kanal.',
  },
  {
    amount: 35000,
    title: 'Kampanjer och innehåll',
    description: 'Vi kan ta fram landningssidor, korta filmer och inlägg från era uppdrag och använda dem i kampanjer inför nästa säsong.',
  },
  {
    amount: 50000,
    title: 'Marknadsföring och automation',
    description: 'Vi kan koppla kampanjer och formulär till ert kundsystem, automatisera uppföljningen och se vilka förfrågningar som blir affärer.',
  },
  {
    amount: 75000,
    title: 'Extern marknadsavdelning',
    description: 'Vi kan samordna SEO, annonsering, webb, innehåll och automation. Varje månad prioriterar vi de tjänster och områden där ni vill växa.',
  },
  {
    amount: 100000,
    title: 'Kampanjer på flera marknader',
    description: 'Vi kan driva flera kampanjer parallellt, anpassa innehållet för varje region och fördela arbetet efter lönsamhet och ledig kapacitet.',
  },
];

export function feeOptions(amount) {
  const index = feeLevels.findLastIndex(level => amount >= level.amount);
  if (index < 0 || amount > feeLevels.at(-1).amount) return {};
  const level = feeLevels[index];
  // Between two examples, the left arrow goes to the nearer lower amount.
  const previous = amount > level.amount ? level : feeLevels[index - 1];
  return { level, previous, next: feeLevels[index + 1] };
}
