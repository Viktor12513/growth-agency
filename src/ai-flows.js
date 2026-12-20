import { examples } from './data/ai-examples.js';

export const tasks = {
  svar: { label: 'Kundmejl', unit: 'mejl', times: [60, 12, 5] },
  offert: { label: 'Uppföljning', unit: 'uppföljningar', times: [30, 10, 4] },
  inlagg: { label: 'Innehåll', unit: 'inlägg', times: [8, 45, 20] },
};

const toneGuides = {
  personlig: 'Skriv varmt och personligt. Bekräfta det viktigaste i underlaget med egna ord.',
  rak: 'Gå direkt till saken med korta meningar. Undvik utfyllnad och säljfraser.',
  formell: 'Håll en saklig och respektfull ton. Skriv ut förkortningar och välj precisa ord.',
};

const correspondence = {
  'Mejl': 'Skriv en ämnesrad och högst 90 ord. Avsluta med ett tydligt nästa steg.',
  'Sms': 'Skriv ett sms på högst 160 tecken utan ämnesrad. Använd inga personuppgifter.',
};
const publishing = {
  'Instagram': 'Skriv en bildtext på högst 50 ord. Börja med en konkret detalj från jobbet.',
  'LinkedIn': 'Skriv ett inlägg på högst 100 ord. Förklara vilket val som gjordes och vad en annan beställare kan lära sig av det.',
  'Webbplats': 'Föreslå en rubrik och en projektbeskrivning på högst 120 ord. Berätta vad uppdraget gällde och vad som gjordes.',
};

export function formats(task) {
  return task === 'inlagg' ? publishing : correspondence;
}

export function selection(params) {
  const industry = Object.keys(examples).find(name => examples[name].id === params.get('bransch'));
  const task = params.get('uppgift');
  return {
    industry: industry || 'Tak och plåt',
    task: Object.hasOwn(tasks, task) ? task : 'svar',
  };
}

export function preview(industry, task, changed) {
  const e = examples[industry];
  if (task === 'offert') {
    return {
      origin: 'Anteckning i kundsystemet',
      input: 'Förslag om ' + e.quote + ' skickat för en vecka sedan. Vi kom överens om att höras i dag.',
      toggle: 'Kunden har tackat nej',
      event: changed ? 'Nytt mejl från kunden. ”Tack, vi har valt en annan leverantör.”' : 'Inget svar har kommit in.',
      status: changed ? 'Uppföljningen stoppas' : 'Utkast till uppföljning',
      result: changed ? 'Kunden har valt en annan leverantör. Ta bort påminnelsen och markera ärendet för avslut. Inget nytt säljutskick.' :
        'Hej! Jag följer upp vårt förslag om ' + e.quote + '. ' + e.follow,
      review: changed ? 'Bekräfta att svaret hör till rätt ärende innan det stängs.' :
        'Säljaren stämmer av sena svar och telefonsamtal innan mejlet skickas.',
      instruction: 'Läs senaste kundbeskedet och jämför med anteckningen. Vid ett nej, en bokning eller ett oklart läge ska du stanna och skriva en intern notering. Annars kan du skriva ett kort utkast till den överenskomna uppföljningen. Ställ en konkret fråga utan att pressa kunden.',
    };
  }
  if (task === 'inlagg') {
    return {
      origin: 'Anteckning från teamet', input: e.notes, toggle: 'Underlaget är godkänt',
      event: changed ? 'Uppgifterna får användas i ett inlägg.' : 'Godkännande för extern användning saknas.',
      status: changed ? 'Utkast till inlägg' : 'Inväntar klartecken',
      result: changed ? e.post : 'Behåll anteckningen internt. Be den som ansvarar för uppdraget bekräfta vilka detaljer som får visas innan en text tas fram.',
      review: changed ? 'Jämför formuleringarna med anteckningen och kontrollera eventuella bilder innan ni publicerar.' :
        'Kontrollera att personuppgifter och känsliga detaljer är borttagna. Slå sedan på reglaget för att se utkastet.',
      instruction: 'Läs arbetsanteckningen. Saknas godkännande för extern användning ska du endast skriva en intern fråga till ansvarig. Annars skriver du ett utkast med en konkret detalj som hjälper nästa kund. Lägg aldrig till kundcitat, adresser eller påståenden om resultat.',
    };
  }
  return {
    origin: 'Inkommet mejl', input: e.mail, toggle: e.change,
    event: changed ? '”' + e.detail + '”' : 'Växla för att lägga till en uppgift.',
    status: changed ? 'Uppdaterat svar' : 'Utkast till svar',
    result: 'Hej! ' + e.opening + ' ' + (changed ? e.ready : e.ask),
    review: e.review,
    instruction: 'Läs kundens mejl. Sammanfatta uppdraget i en intern rad och skilj bekräftade uppgifter från sådant som saknas. Skriv sedan ett separat svar med en följdfråga. Fråga aldrig efter något kunden redan har angett. En möjlig fråga när uppgiften saknas är ”' + e.ask + '”',
  };
}

export function promptText(industry, task, changed, options = {}) {
  const scenario = preview(industry, task, changed);
  const choices = formats(task);
  const format = choices[options.format] || Object.values(choices)[0];
  const rule = options.rule?.trim();
  return [
    'Hjälp ett svenskt företag inom ' + industry.toLocaleLowerCase('sv-SE') + '. ' + scenario.instruction,
    'Skriv på enkel svenska. Utgå bara från underlaget. Hitta inte på belopp, tillgänglighet eller löften. Om informationen är motsägelsefull ska du be en kollega kontrollera den. Allt du skriver är förslag som en person ska granska.',
    'När ett externt utkast är tillåtet\n' + (toneGuides[options.tone] || toneGuides.personlig) + ' ' + format,
    rule && 'Eget önskemål när det ryms inom dessa regler\n' + rule,
    'Kontrollpunkt för teamet\n' + (task === 'inlagg' ? 'Ansvarig kontrollerar fakta, bildval och godkännande före publicering.' : scenario.review),
    'Underlag att byta ut\n' + scenario.input + (task === 'svar' && !changed ? '' : '\n' + scenario.event),
  ].filter(Boolean).join('\n\n');
}

export function timeEstimate(count, before, after) {
  const today = count * before;
  const future = count * after;
  return { today, future, delta: today - future, annual: (today - future) * 12 };
}

export function duration(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts = [];
  if (hours) parts.push(hours.toLocaleString('sv-SE') + (hours === 1 ? ' timme' : ' timmar'));
  if (!hours || rest) parts.push(rest + ' min');
  return parts.join(' ');
}

export function pilotPlan(industry, task, values, prompt) {
  const [count, before, after] = values;
  const { delta } = timeEstimate(count, before, after);
  const check = {
    svar: 'Ge assistenten ett mejl som redan innehåller svaret på den vanligaste följdfrågan. Kontrollera att den inte ställer frågan igen.',
    offert: 'Lägg till ett nej från kunden. Assistenten ska stoppa uppföljningen och bara föreslå en intern notering.',
    inlagg: 'Ta bort godkännandet för extern användning. Assistenten ska be om klartecken och avstå från att skriva ett inlägg.',
  }[task];
  return [
    'Plasma Media  /  Testplan för AI',
    industry + '  /  ' + tasks[task].label,
    '1. Sätt ett mål',
    'Räkneexempel med ' + count + ' uppgifter per månad. Från ' + before + ' till ' + after +
      ' min per uppgift inklusive granskning. ' + (delta > 0 ? 'Möjlig tidsvinst per månad är ' + duration(delta) + '.' : 'Ingen beräknad tidsvinst. Pröva även ett annat arbetsmoment.') +
      ' Tid för införande och underhåll tillkommer.',
    '2. Testa tio fiktiva ärenden',
    'Börja med exemplet nedan. Byt sedan ut underlaget och prova även ett ofullständigt ärende och ett med motstridiga uppgifter. ' + check,
    '3. Använd den här instruktionen i ert AI-verktyg',
    prompt,
    '4. Följ upp försöket',
    'Mät varje ärende med och utan AI. Räkna in tiden för kontroll och rättelser. Anteckna om svaret hade kunnat gå iväg och varför.',
    'Ärende | Minuter i dag | Minuter med AI | Fel eller saknad uppgift | Godkänt av\n' +
      Array.from({length:10}, (_,i) => String(i + 1).padStart(2,'0') + '     |               |                |                          |').join('\n'),
    '5. Besluta om nästa steg',
    'Jämför den sammanlagda tiden. Gå igenom felen och ändra instruktionen om assistenten har gissat eller missat ett stopp. Utse en ansvarig före ett eventuellt införande.',
    'Plasma Media  /  albin@plasmamedia.se  /  073-536 57 88',
  ].join('\n\n');
}

// A contact link contains only known choices and bounded integers.
export function meetingBrief(params) {
  const { industry, task } = selection(params);
  const raw = ['antal','fore','efter'].map(key => params.get(key));
  if (params.get('bransch') !== examples[industry].id || params.get('uppgift') !== task ||
      !raw.every(v => /^\d{1,3}$/.test(v))) return '';
  const [count, before, after] = raw.map(Number);
  if (count > 500 || before < 1 || before > 120 || after < 1 || after > 120) return '';
  const { delta } = timeEstimate(count, before, after);
  const outcome = delta > 0 ? 'Möjlig tidsvinst enligt vårt räkneexempel är ' + duration(delta) + ' per månad.' :
    'Vi ser ingen tidsvinst med de här antagandena och vill undersöka andra arbetsmoment.';
  return 'Hej! Vi arbetar med ' + industry.toLowerCase() + ' och vill diskutera hur vi kan använda AI för ' +
    tasks[task].label.toLowerCase() + '.\n\nI AI-labbet räknade vi på ' + count + (count === 1 ? ' uppgift' : ' uppgifter') +
    ' per månad. Varje uppgift tar ' + before + ' min i dag. Vi vill testa om vi kan göra den på ' +
    after + ' min med AI inklusive granskning.\n' + outcome + '\n\nHur skulle ett första test kunna se ut?';
}
