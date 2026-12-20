// Swedish search examples, briefing questions, proof and qualification by service.
export const trades = [
  {
    label: 'Tak och plåt', match: /\b(tak\b|taktvatt|taklag|takpann|takbyte|takarbete|takfirm|takforetag|takrenov|plat(slaga|tak|firma|arbete)|plat\b)/,
    service: 'takbyte', related: 'plåtslagare', ask: 'typ av tak, ungefärlig yta och önskat startdatum',
    proof: 'ett takbyte med bilder på underlag, plåtdetaljer och färdigt tak',
    split: 'Ge akuta takläckor en egen kontaktväg så att de inte blandas med planerade omläggningar.',
  },
  {
    label: 'Elinstallation', match: /\b(el\b|elfirm|elektrik|elinstall|elforetag|laddbox|elbolag|elservice|elcentral)/,
    service: 'elektriker', related: 'installera laddbox', ask: 'fastighetstyp, antal laddpunkter och postnummer',
    proof: 'en installation där kunden ser vad som ingick i material och arbete',
    split: 'Skilj mellan felsökning, nya installationer och laddboxar redan i sökannonserna.',
  },
  {
    label: 'VVS och värme', match: /\b(vvs|rormok|rorlagg|rorfirm|varmepump|bergvarme|fjarrvarme)/,
    service: 'rörmokare', related: 'installera värmepump', ask: 'typ av anläggning, problem och hur bråttom det är',
    proof: 'ett byte av värmesystem med tydlig omfattning och tid för driftstopp',
    split: 'Ge akut VVS-service en ringknapp under bemannade tider och större byten en bokningsväg.',
  },
  {
    label: 'Lås och säkerhet', match: /\b(las\b|lasjour|lassmed|lasfirm|passersystem|lasservice|lasbyte)/,
    service: 'låssmed', related: 'byta lås', ask: 'område, typ av fastighet och önskad tid',
    proof: 'ett anonymiserat serviceuppdrag utan känsliga detaljer om fastigheten',
    split: 'Håll jour och planerade passersystem åtskilda och visa när telefonen är bemannad.',
  },
  {
    label: 'Trädvård', match: /\b(arborist|tradfall|tradbeska|tradvard|stubbfras)/,
    service: 'trädfällning', related: 'arborist', ask: 'antal träd, åtkomst för maskiner och behov av bortforsling',
    proof: 'en dokumenterad beskärning där kunden ser hur ni skyddade omgivningen',
    split: 'Separera enstaka villaträd från inventering och återkommande trädvård åt föreningar.',
  },
  {
    label: 'Trädgård och utemiljö', match: /\b(tradgard|hackklipp|grasklipp|gronskotsel|snoskott)/,
    service: 'trädgårdsskötsel', related: 'häckklippning', ask: 'ytans storlek, typ av skötsel och önskat intervall',
    proof: 'en trädgård före och efter säsongens första insats',
    split: 'Planera återkommande skötsel kvartersvis och marknadsför tillgängliga tider i samma område.',
  },
  {
    label: 'Flytt', match: /\b(flytt(?!stad)|bohagsflytt|foretagsflytt|transport)/,
    service: 'flyttfirma', related: 'bohagsflytt', ask: 'flyttdatum, från- och tillort, våning och tillgång till hiss',
    proof: 'en flytt där packning, bärhjälp och transport framgår var för sig',
    split: 'Håll kontorsflytt och bohagsflytt åtskilda och anpassa trycket efter lediga flyttdatum.',
  },
  {
    label: 'Städ och hemservice', match: /\b(stad(foretag|firma|ning|bolag|tjanst|service|bransch)|hemstad|flyttstad|kontorsstad|lokalvard|fonsterputs|hemservice|rut\b)/,
    service: 'städfirma', related: 'hemstädning', ask: 'antal kvadratmeter, postnummer och önskat intervall',
    proof: 'ett konkret städschema med vad som ingår i varje besök',
    split: 'Följ upp återkommande städavtal för sig så att engångsstädning inte döljer kundvärdet över tid.',
  },
  {
    label: 'Juridik', match: /\b(juri|advokat|familjeratt|affarsratt|arvsratt|rattsbyra)/,
    service: 'jurist', related: 'juridisk rådgivning', ask: 'rättsområde och önskad kontaktväg, utan känsliga ärendeuppgifter',
    proof: 'en beskrivning av första mötet, vem som tar det och hur arvodet bestäms',
    split: 'Skapa egna ingångar per rättsområde och följ upp bokade rådgivningar separat.',
  },
  {
    label: 'Markentreprenad', match: /\b(draner|markarbete|markentre|gravfirm|anlaggn|stenlagg)/,
    service: 'markarbete', related: 'dränering', ask: 'tomtens läge, åtkomst och ungefärlig sträcka',
    proof: 'ett markarbete i tre etapper med återställning av ytan',
    split: 'Skilj mellan platsbesök inför större arbeten och små uppdrag som går att prissätta direkt.',
  },
  {
    label: 'Bygg och renovering', match: /\b(bygg|renover|snick|maler|malare|fasad|hantverk|badrum|rot\b)/,
    service: 'byggfirma', related: 'renovering', ask: 'fastighetstyp, omfattning och önskad byggstart',
    proof: 'ett projekt från första skiss till slutbesiktning med ett tydligt tidsspann',
    split: 'Visa vilka projektstorlekar ni tar så att mindre servicejobb hamnar hos rätt person.',
  },
  {
    label: 'Industri', match: /\b(industri|tillverk|cnc|verkstad|svets|metallbearbet)/,
    service: 'industriservice', related: 'legotillverkning', ask: 'material, volym och önskad leveranstid',
    proof: 'ett produktionsfall med toleranser, seriestorlek och ledtid',
    split: 'Låt inköpare välja mellan prototyp och serie och följ vägen från offertunderlag till order.',
  },
  {
    label: 'Ekonomi', match: /\b(redovis|revisor|bokfor|ekonomibyr)/,
    service: 'redovisningsbyrå', related: 'hjälp med bokslut', ask: 'bolagsform, antal anställda och önskade tjänster',
    proof: 'en tidsplan för hur ett byte av redovisningsbyrå går till',
    split: 'Skilj hjälp vid bokslut från löpande redovisning och följ upp värdet per nytt avtal.',
  },
  {
    label: 'Fastighetsservice', match: /\b(fastighets|fastighetsskot|forvalt|stugservice|gastbyt)/,
    service: 'fastighetsservice', related: 'fastighetsskötsel', ask: 'antal fastigheter, återkommande behov och avtalsstart',
    proof: 'en underhållsplan med exempel på en återrapportering till beställaren',
    split: 'Dela upp felanmälningar från befintliga kunder och nya önskemål om serviceavtal.',
  },
  {
    label: 'E-handel', match: /\b(e-?handel|webb(shop|butik)|shopify|woocommerce|e-butik|natbutik|produktflode)/,
    service: 'webbutik', related: 'beställa online', ask: 'vilken produkt, variant och leverans som efterfrågas',
    proof: 'en produktsida där storlek, lagerstatus, frakt och returer syns före köp',
    split: 'Följ upp köp efter returer och marginal per produktgrupp innan ni höjer annonsbudgeten.',
  },
  {
    label: 'Konsulttjänster', match: /\b(konsult|radgiv|it-bolag|teknikbyra)/,
    service: 'konsult', related: 'rådgivning', ask: 'mål, tidplan och vem som ansvarar för beslutet',
    proof: 'ett kunduppdrag där ni visar utgångsläge, leverans och vad beställaren kunde göra sedan',
    split: 'Skilj förstudier från större uppdrag och mät vilka första möten som leder till offert.',
  },
];

export const general = {
  label: 'Tjänsteföretag', service: 'er viktigaste tjänst', related: 'offert',
  ask: 'typ av uppdrag, område och önskad tid', proof: 'ett tidigare uppdrag med omfattning, arbetsgång och resultat',
  split: 'Skilj engångsuppdrag från återkommande avtal när ni mäter vad en ny kund är värd.',
};
