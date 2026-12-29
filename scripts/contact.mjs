import { topics } from '../src/data/contact-topics.js';
import { albinMail as mail, draft } from '../src/contact-mail.js';
import { articleTopics } from './article-topics.mjs';
import { articleContact } from './article-contact.mjs';
import { cities } from '../src/data/areas.js';

const pages = {
  'varumarkesstrategi': ['Varumärkesstrategi', 'Varför väljer era bästa kunder er?', 'Berätta om en affär ni gärna skulle vinna igen. Vi tittar på vad som avgjorde valet och hur ni kan visa det för fler kunder.'],
  'e-postmarknadsforing': ['E-postmarknadsföring', 'När behöver kunden er igen?', 'Berätta vad som brukar hända efter ett avslutat jobb. Vi hjälper er planera det första mejlet och hur ni följer upp nya bokningar.'],
  'verktyg/konkurrentanalys': ['Jämförelse med en konkurrent', 'Vad skulle få kunden att välja er?', 'Skicka de två sidorna ni jämfört. Vi går igenom var ert erbjudande kan bli tydligare och föreslår en första ändring.'],
  'verktyg/ai-synlighet': ['Synlighet i AI-svar', 'Vilken kundfråga vill ni bli hittade på?', 'Berätta vilken fråga ni provade och vilken källa som dök upp. Vi tittar på vad er egen sida kan förklara bättre.'],
  'verktyg/google-maps': ['Synlighet på Google Maps', 'Vill ni bli lättare att hitta i ert område?', 'Berätta vilken tjänst och ort ni sökte på. Vi tittar på företagsprofilen och vägen från kartan till en bokning.'],
  '': ['Marknadsföring för vårt företag', 'Vilka uppdrag vill ni ha fler av?', 'Berätta om era kunder och vad ni har plats för i kalendern. Vi går igenom var er marknadsföring kan göra störst skillnad.'],
  'kontakt': ['Kontakt med Plasma Media'],
  'blogg': ['Fråga om en guide', 'Vill ni prova något ni läst om?', 'Skicka guiden och en länk till er hemsida. Vi hjälper er ta det första steget.'],
  'faq': ['Fråga till Plasma Media', 'Hittade ni inte svaret ni sökte?', 'Ring eller mejla frågan direkt till oss. Berätta gärna vad ni har provat hittills.'],
  'ai-automation': ['AI och automatisering', 'Vilket arbetsmoment tar för mycket tid?', 'Beskriv vad som händer från första mejlet till skickad offert. Vi hjälper er hitta ett steg att automatisera.'],
  'branscher': ['Marknadsföring i vår bransch', 'Hur hittar kunderna er i dag?', 'Berätta vilka jobb ni helst tar och vilka ni ofta tackar nej till. Vi kan föreslå hur ni når fler av rätt kunder.'],
  'google-ads': ['Annonsering på Google och Meta', 'Vilka uppdrag ska annonserna ge?', 'Vi går igenom målgrupp, annonsbudget och hur ni kan följa vägen från första klick till betald faktura.'],
  'helhetslosningar': ['Extern marknadsavdelning', 'Vad vill ni att vi tar hand om?', 'Berätta vad som fungerar i dag och vad ni saknar tid för. Vi kan samordna arbetet med er hemsida, era kampanjer och er försäljning.'],
  'hemsida': ['Hemsida på abonnemang', 'Behöver ni en ny hemsida?', 'Skicka ett exempel på en sida ni tycker om. Vi pratar igenom vilka funktioner ni behöver och vad ett abonnemang skulle kosta.'],
  'hemsida-foretag-pris': ['Prisförslag för företagshemsida', 'Vill ni räkna på er egen hemsida?', 'Nämn vilka sidor och funktioner som behövs. Vi uppskattar årspriset och visar vad ni skulle betala per månad.'],
  'hemsida-smaforetag': ['Hemsida för småföretag', 'Vad behöver er första hemsida innehålla?', 'Berätta hur en ny kund brukar ta kontakt. Vi föreslår en enkel väg från startsida till bokning.'],
  'kundcases': ['Exempel på upplägg', 'Vilket exempel liknar ert företag?', 'Vi går igenom hur upplägget kan anpassas till er ort, era säsonger och era kunder.'],
  'om-oss': ['Samarbete med Plasma Media', 'Vill ni prata med oss som gör jobbet?', 'Ring eller mejla oss direkt. Vi börjar med det ni helst vill förändra i er marknadsföring.'],
  'priser': ['Fråga om priser och omfattning', 'Vill ni veta vad det kostar för er?', 'Beskriv vad ni behöver hjälp med så skiljer vi på löpande arvode, annonsbudget och eventuella engångskostnader.'],
  'seo': ['SEO och AI-synlighet', 'Vilka sökningar vill ni synas på?', 'Skicka länken till er webbplats och berätta vilka tjänster ni vill sälja mer av. Vi föreslår var ni kan börja.'],
  'sociala-medier': ['Innehåll för sociala medier', 'Vad händer bakom kulisserna hos er?', 'Berätta om ert nästa jobb. Vi ger förslag på vad ni kan fotografera, filma och berätta om i era kanaler.'],
  'verktyg': ['Fråga om analys eller kalkyl', 'Vill ni bolla resultatet med oss?', 'Berätta vilken siffra eller del av analysen ni undrar över. Vi hjälper er välja vad som är värt att göra först.'],
  'webbyra': ['Webbyrå för vår ort', 'Vilken marknad vill ni nå?', 'Vi arbetar digitalt från Helsingborg och hjälper företag i hela Sverige. Berätta var era kunder finns.'],
  'webbyra-skane': ['Uppdrag i Skåne', 'Vill ni växa i fler skånska kommuner?', 'Nämn var ni utgår från och vilka typer av jobb som motiverar en längre resa.'],
  'webbyra-stockholms-lan': ['Marknadsföring i Stockholms län', 'Var i Stockholms län har ni lediga tider?', 'Vi går igenom hur restid och bemanning kan styra var ni annonserar nästa vecka.'],
  'webbyra-vastra-gotaland': ['Marknadsföring i Västra Götaland', 'Vill ni nå fler kunder längs era rutter?', 'Berätta vilka delar av Västra Götaland ni redan arbetar i så tittar vi på närliggande områden.'],
};
const phone = '073-536 57 88';
const phoneHref = 'tel:+46' + phone.replace(/\D/g, '').slice(1);
const callIcon = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7.4 3H4.6C3.6 3 2.9 3.8 3 4.9A18.1 18.1 0 0 0 19.1 21c1.1.1 1.9-.6 1.9-1.6v-2.8c0-.8-.6-1.5-1.4-1.6l-3.1-.7a1.7 1.7 0 0 0-1.6.5l-1.5 1.5a15 15 0 0 1-5.7-5.7l1.5-1.5a1.7 1.7 0 0 0 .5-1.6L9 4.4A1.7 1.7 0 0 0 7.4 3Z"/></svg>';
const mailIcon = '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3.5 6 8.5 7 8.5-7"/></svg>';
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export function contactFor(route) {
  const city = cities.find(c=>'webbyra-' + c.slug === route);
  const cityTopic = city && [
    city.subject + ' i ' + city.name,
    'Ska vi prata om fler uppdrag i ' + city.name + '?',
    'Berätta vilka kunder ni vill nå och hur långt ni kan resa för ett jobb. Vi går igenom hur ni kan synas där uppdragen passar er.',
  ];
  const [subject, heading, prompt] = topics[route] || pages[route] || cityTopic || ['Fråga till Plasma Media'];
  const article = route.startsWith('blogg/') && articleTopics[route.slice(6)];
  if (route.startsWith('blogg/') && !article) throw Error('Missing article contact details for ' + route);
  const href = article ? draft(subject, [
    article[3], '', 'Vår hemsida är …', 'Vi arbetar med …', 'Vi vill nå …',
  ]) : 'mailto:' + mail + '?subject=' + encodeURIComponent(subject);
  function links(kind) {
    const compact = kind === 'head';
    const personal = kind === 'inline' || kind === 'bar';
    return '<div class="pm-direct pm-direct--' + kind + '">' +
      '<a class="pm-ring" href="' + phoneHref + '" aria-label="Ring Albin på ' + phone + '" title="Ring Albin på ' + phone + '">' + callIcon +
      '<span>' + (compact ? 'Ring' : personal ? 'Ring Albin' : 'Ring ' + phone) + '</span></a>' +
      '<a class="pm-mail" href="' + escape(href) + '" aria-label="Mejla Albin på ' + mail + '" title="Mejla ' + mail + '">' + mailIcon +
      '<span>' + (compact ? 'Mejla' : personal ? 'Mejla Albin' : kind === 'hero' ? 'Mejla oss' : mail) + '</span></a></div>';
  }

  function insert(html,template) {
    const partner = {
      'hemsida': 'Kombinera hemsida och SEO med Plasma Partner',
      'seo': 'Samla sökarbetet och webbplatsen hos Plasma Partner',
      'sociala-medier': 'Samordna era kanaler med Plasma Partner',
      'google-ads': 'Från annons till uppföljning med Plasma Partner',
      'e-postmarknadsforing': 'Planera kundresan med Plasma Partner',
      'varumarkesstrategi': 'Omsätt strategin i en årsplan med Plasma Partner',
      'ai-automation': 'Se hur automation ryms i Plasma Partner',
      'branscher': 'Utforska årsplaner för er bransch med Plasma Partner',
      'verktyg': 'Gör Plasma Partners kostnadsjämförelse',
    }[route] || (city ? 'Plasma Partner i ' + city.name + ' · ' + city.subject : route.startsWith('webbyra') ? 'Utforska Plasma Partner i hela Sverige' : '');

    if (!heading) {
      if (route.startsWith('blogg/') || html.includes('<!-- inquiry -->') || html.includes('class="cluster-cta"')) {
        throw Error('Missing contact copy for ' + route);
      }
      return html;
    }
    if (article) {
      const invitation = '<h2 id="pm-inquiry-heading">' + escape(heading) + '</h2><p>' + escape(prompt) + '</p>';
      return articleContact(html, article, links, invitation, escape(subject));
    }
    const block = template.replace('<!-- heading -->',escape(heading)).replace('<!-- prompt -->',escape(prompt)).replace('<!-- partner -->',partner ? '<a class="pp-link" href="/helhetslosningar/' + (route === 'branscher' ? '#arsplan' : route === 'verktyg' ? '#behov' : '') + '">' + escape(partner) + '</a>' : '')
      .replace('<!-- direct -->',links('body'));
    if (html.includes('<!-- inquiry -->')) return html.replace('<!-- inquiry -->',block);
    if (route==='faq') return html.replace('</main>',block + '</main>');
    return html.replace(/<section class="(?:cluster-cta|cta-band|cta-section)">[\s\S]*?<\/section>/,block);
  }
  return {links,insert};
}
