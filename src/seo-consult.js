import {localPrice,widePrice,money} from './marketing-math.js';

export function seoConsult(q, ctx, previous, pricing) {
  const prior = previous.review;
  const explicit = /bedom mitt seo-behov|seo[- ]?pris|kostar seo|seo.*(?:dyr|billig|konkurrens|svarare|budget|pris|kostnad)|(?:dyr|billig|svar|kostnad|pris|konkurrens).*seo/.test(q);
  const related = ctx.service === 'SEO' && (pricing || /billigare|dyrare|konkurrens/.test(q)) ||
    ctx.trade && !ctx.service && /dyrare|billigare|tuff konkurrens|svarare med seo/.test(q);
  if (/google ads|meta ads|seo eller|per lead|per klick|hemsida och seo|kalkyl|30.dagarsplan|plasma partner|kontakt|offert|skriv en annons|sokord|vad kostar (?:en )?hemsid/.test(q)) return;
  const review = q === 'bedom mitt seo-behov' ? {} : {...prior};
  const known = prior && (ctx.trade !== previous.trade || ctx.place !== previous.place || ctx.spend !== previous.spend);
  const scope = /flera ort|hela landet|hela sverige|nationell|rikstack/.test(q) ? 'wide' :
    /en ort|lokalt|lokal seo|bara en stad/.test(q) ? 'local' : '';
  const competition = /fa konkurrenter|lag konkurrens|liten konkurrens|svag konkurrens/.test(q) ? 'low' :
    /manga konkurrenter|hard konkurrens|tuff konkurrens|hog konkurrens|starka konkurrenter/.test(q) ? 'high' : '';
  const site = /saknar hemsida|ingen (?:hemsida|sajt)|har ingen sida/.test(q) ? 'none' :
    /tappat trafik|trafiken har minskat|indexeras inte|tekniska problem|manga filter|dubbletter/.test(q) ? 'issues' :
    /fungerar bra|fungerar fint|bra hemsida|inga problem/.test(q) ? 'ready' : '';
  const unsure = /vet inte|osaker|svar[t]? att saga/.test(q);
  if (!explicit && !related && !(pricing && ctx.trade && !ctx.service) &&
      !(prior && (known || scope || competition || site || unsure || q === 'annan bransch'))) return;

  ctx.service = 'SEO';
  if (scope) ctx.national = scope === 'wide';
  if (ctx.trade !== previous.trade) delete review.site;
  if (scope || ctx.place !== previous.place || ctx.trade !== previous.trade) delete review.competition;
  if (competition) review.competition = competition;
  if (site) review.site = site;
  if (unsure && prior?.next) review[prior.next] = 'unknown';
  if (q === 'annan bransch') review.trade = 'unknown';
  if (scope || ctx.place || ctx.national) review.scope = 'known';
  ctx.review = review;
  const base = ctx.national ? widePrice : localPrice;
  const price = (ctx.national ? 'Bredare SEO' : 'Lokal SEO') + ' börjar på ' + money(base) + ' per månad exklusive moms.';
  const industry = ctx.trade === 'Juridik' ?
    'För en juristbyrå kan flera rättsområden kräva egna sidor och tid för faktagranskning. Att börja med exempelvis bodelning på en ort kan hålla nere kostnaden.' :
    ctx.trade === 'E-handel' ?
      'I en webbutik kan filter och produktvarianter skapa flera adresser för samma innehåll. Vi skulle kontrollera kategorierna innan vi föreslår nya texter.' :
      'En tjänst med få konkurrenter och en välfungerande sida kan ligga nära frånpriset. Hård konkurrens eller tekniska hinder kan kräva mer arbete.';
  const answer = (next,title,intro,suggestions,steps=[]) => {
    review.next = next;
    return {title,intro,steps,context:ctx,suggestions,link:['Så bedömer vi SEO-priset','/seo-pris/#bransch']};
  };
  if (!ctx.trade && !review.trade) return answer('trade','Vilken bransch gäller det?',price+' '+industry,['Juristbyrå','E-handel','Annan bransch']);
  if (!review.scope) return answer('scope','Var vill ni hitta kunder?',industry+' Lokal SEO börjar på '+money(localPrice)+' och bredare SEO på '+money(widePrice)+' per månad exklusive moms.',['En ort','Flera orter','Hela Sverige']);
  if (!review.competition) return answer('competition','Hur ser konkurrensen ut'+(ctx.place?' i '+ctx.place:'')+'?',price+' '+industry,['Få konkurrenter','Hård konkurrens','Vet inte']);
  if (!review.site) return answer('site','Hur fungerar hemsidan i dag?', 'Har ni tappat trafik eller finns det sidor som Google inte hittar? Välj det som passar bäst.', ['Fungerar bra','Tekniska problem','Ingen hemsida','Vet inte']);

  const steps = [];
  if (review.site === 'none') steps.push(ctx.trade === 'E-handel' ? 'Räkna först på en webbutik. E-handel får en separat offert utifrån sortiment, betalning och leverans.' : 'Börja med en hemsida som förklarar tjänsten och visar hur kunden bokar. Webb kostar separat från 1 250 kr i månaden exklusive moms.');
  if (review.site === 'issues') steps.push('Börja med en teknisk genomgång. Kontrollera indexering, länkar och eventuella ändringar när trafiken föll. Be om ett separat pris för tekniska åtgärder.');
  if (review.site === 'unknown') steps.push('Kontrollera först om Google hittar rätt tjänstesida. Vi kan gå igenom den med er kostnadsfritt.');
  if (review.competition === 'high') steps.push('Med den konkurrens ni beskriver kan arbetet kosta mer än frånpriset. Välj ett specifikt uppdrag och jämför er sida med de första träffarna innan ni breddar satsningen.');
  if (review.competition === 'unknown') steps.push('Sök på den tjänst ni helst vill sälja och jämför de tre första företagen. Vilken fråga från kunden kan ni besvara bättre?');
  if (review.competition === 'low') steps.push('Börja smalt. Förbättra en tjänstesida och följ hur många relevanta samtal den ger innan ni lägger till fler sidor.');
  if (ctx.spend && !ctx.spend.media) steps.push(ctx.spend.sum < base ? 'Er budget ligger under frånpriset. Börja med egna förbättringar och be oss prioritera dem.' : 'Er budget på '+money(ctx.spend.sum)+' i månaden täcker frånpriset. Vi behöver se sidan för att bedöma hela kostnaden.');
  steps.push('Bedömningen bygger på era svar. Albin bekräftar omfattning och pris i en offert.');
  return answer('',review.competition === 'low' && review.site === 'ready' ? 'Ett mindre upplägg kan räcka' : 'Så skulle vi börja',price+' '+industry,['Gör en 30-dagarsplan','Vad ingår i Plasma Partner?'],steps);
}
