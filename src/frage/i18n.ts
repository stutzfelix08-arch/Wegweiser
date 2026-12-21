/**
 * Feste Texte von /frage auf Deutsch und Englisch. Die KI antwortet ohnehin in
 * der Sprache der Frage; diese Texte folgen ihr, damit eine Antwort nicht
 * mitten in der Nachricht die Sprache wechselt.
 */
export type Lang = 'de' | 'en';

const DE_WORDS = new Set(
  'der die das den dem des ist sind wie wo was wer wann warum welche welcher welches ich du man mein meine gibt es kann können darf und oder ein eine einen auf mit für nicht kein keine bei zum zur im ins habe hat wird werden muss gibts'.split(' '),
);
const EN_WORDS = new Set(
  'the is are how where what who when why which i you my me there can could do does did and or a an on with for not no to of have has will be must get'.split(' '),
);

/**
 * Erkennt Deutsch oder Englisch anhand häufiger Wörter. Bei Gleichstand
 * entscheidet die Discord-Sprache des Nutzers, sonst Deutsch.
 */
export function detectLanguage(text: string, locale?: string): Lang {
  let de = /[äöüß]/i.test(text) ? 2 : 0;
  let en = 0;
  for (const word of text.toLowerCase().match(/[a-zäöüß']+/g) ?? []) {
    if (DE_WORDS.has(word)) de++;
    if (EN_WORDS.has(word)) en++;
  }
  if (en > de) return 'en';
  if (de > en) return 'de';
  return locale && !locale.toLowerCase().startsWith('de') ? 'en' : 'de';
}

export const TEXTS = {
  de: {
    questionPrefix: '❓ **Deine Frage:** ',
    unknown: 'Das weiß ich leider nicht.',
    offTopic: 'Dazu kann ich leider nichts sagen – ich beantworte nur Fragen zu diesem Server.',
    aiError: 'Ich konnte deine Frage gerade nicht beantworten. Bitte versuche es in einer Minute noch einmal.',
    notSetUp: 'Wegweiser ist auf diesem Server noch nicht eingerichtet. Ein Admin kann das mit `/setup` in wenigen Minuten erledigen.',
    notReady: 'Die Fragefunktion ist gerade noch nicht verfügbar. Bitte versuche es später noch einmal.',
    error: 'Da ist leider etwas schiefgelaufen. Bitte versuche es gleich noch einmal.',
    emptyQuestion: 'Bitte gib eine Frage ein, z. B. `/frage text: Wie lautet die Server-IP?`',
    cooldown: (s: number) =>
      `Nicht so schnell 🙂 Bitte warte noch ${s} ${s === 1 ? 'Sekunde' : 'Sekunden'}, bevor du die nächste Frage stellst.`,
    limitReached: (limit: number) =>
      `Für heute sind die Fragen an Wegweiser auf diesem Server aufgebraucht (${limit} pro Tag). Ab Mitternacht geht es weiter.`,
    limitTicket: (ch: string) => `Bei dringenden Fragen öffne bitte ein Ticket in <#${ch}>.`,
    limitTeam: 'Bei dringenden Fragen wende dich bitte direkt an das Server-Team.',
    hintTicket: (ch: string) => `Öffne am besten ein Ticket in <#${ch}> – dort hilft dir das Team weiter.`,
    hintForward: 'Ich kann deine Frage an das Server-Team weiterleiten.',
    hintNone: 'Wende dich bitte direkt an das Server-Team.',
    helpful: 'Hat geholfen',
    notHelpful: 'Hilft nicht',
    forward: 'An das Team weiterleiten',
    thanks: '-# Danke für dein Feedback! 👍',
    sorry: 'Schade!',
    forwarded: '✅ Deine Frage wurde an das Server-Team weitergeleitet.',
    forwardFailed: 'Das Weiterleiten hat leider nicht geklappt. Bitte wende dich direkt an das Server-Team.',
  },
  en: {
    questionPrefix: '❓ **Your question:** ',
    unknown: "Sorry, I don't know that.",
    offTopic: "I can't help with that – I only answer questions about this server.",
    aiError: "I couldn't answer your question right now. Please try again in a minute.",
    notSetUp: "Wegweiser hasn't been set up on this server yet. An admin can do that with `/setup` in a few minutes.",
    notReady: "Questions aren't available right now. Please try again later.",
    error: 'Something went wrong. Please try again in a moment.',
    emptyQuestion: 'Please enter a question, e.g. `/frage text: What is the server IP?`',
    cooldown: (s: number) => `Not so fast 🙂 Please wait ${s} more ${s === 1 ? 'second' : 'seconds'} before asking again.`,
    limitReached: (limit: number) =>
      `Today's questions for Wegweiser on this server are used up (${limit} per day). It resets at midnight (German time).`,
    limitTicket: (ch: string) => `For urgent questions, please open a ticket in <#${ch}>.`,
    limitTeam: 'For urgent questions, please contact the server team directly.',
    hintTicket: (ch: string) => `Your best bet is to open a ticket in <#${ch}> – the team will help you there.`,
    hintForward: 'I can forward your question to the server team.',
    hintNone: 'Please contact the server team directly.',
    helpful: 'Helpful',
    notHelpful: 'Not helpful',
    forward: 'Forward to the team',
    thanks: '-# Thanks for your feedback! 👍',
    sorry: 'Sorry about that!',
    forwarded: '✅ Your question has been forwarded to the server team.',
    forwardFailed: "Forwarding didn't work. Please contact the server team directly.",
  },
} as const;

export type Texts = (typeof TEXTS)[Lang];

export function t(lang: Lang): Texts {
  return TEXTS[lang];
}
