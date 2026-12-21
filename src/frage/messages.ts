import { ButtonStyle, ComponentType } from '../interactions/discord.js';
import type { MessageBody } from '../interactions/messages.js';
import type { GuildConfig } from '../store/types.js';

export const FRAGE_PREFIX = 'frage:';
export const HELPFUL_ID = 'frage:ja';
export const NOT_HELPFUL_ID = 'frage:nein';
export const FORWARD_ID = 'frage:weiter';

/** Längste erlaubte Frage (Slash-Befehl-Option). */
export const MAX_QUESTION_LENGTH = 300;
/** Unter 2000 Zeichen, damit Feedback-Zeilen später noch angehängt werden können. */
const MAX_MESSAGE_LENGTH = 1700;

export const UNKNOWN_TEXT = 'Das weiß ich leider nicht.';
export const OFF_TOPIC_TEXT = 'Dazu kann ich leider nichts sagen – ich beantworte nur Fragen zu diesem Server.';
export const AI_ERROR_TEXT = 'Ich konnte deine Frage gerade nicht beantworten. Bitte versuche es in einer Minute noch einmal.';
export const NOT_SET_UP_TEXT =
  'Wegweiser ist auf diesem Server noch nicht eingerichtet. Ein Admin kann das mit `/setup` in wenigen Minuten erledigen.';

const QUESTION_LINE_PREFIX = '❓ **Deine Frage:** ';

/** Fragen sind einzeilig; Zeilenumbrüche und Mehrfach-Leerzeichen werden zusammengezogen. */
export function normalizeQuestion(raw: unknown): string {
  return typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, MAX_QUESTION_LENGTH) : '';
}

export function questionLine(question: string): string {
  return QUESTION_LINE_PREFIX + normalizeQuestion(question);
}

/** Liest die Frage aus der eigenen Antwortnachricht zurück (für die Weiterleitung). Gespeichert wird sie nirgends. */
export function extractQuestion(content: string | undefined): string | undefined {
  const first = content?.split('\n', 1)[0];
  if (!first?.startsWith(QUESTION_LINE_PREFIX)) return undefined;
  const q = normalizeQuestion(first.slice(QUESTION_LINE_PREFIX.length));
  return q || undefined;
}

function clamp(text: string): string {
  return text.length <= MAX_MESSAGE_LENGTH ? text : `${text.slice(0, MAX_MESSAGE_LENGTH - 1)}…`;
}

function row(...buttons: unknown[]) {
  return { type: ComponentType.ActionRow, components: buttons };
}

export const feedbackRow = row(
  { type: ComponentType.Button, style: ButtonStyle.Success, label: 'Hat geholfen', emoji: { name: '👍' }, custom_id: HELPFUL_ID },
  { type: ComponentType.Button, style: ButtonStyle.Secondary, label: 'Hilft nicht', emoji: { name: '👎' }, custom_id: NOT_HELPFUL_ID },
);

export const forwardRow = row({
  type: ComponentType.Button,
  style: ButtonStyle.Primary,
  label: 'An das Team weiterleiten',
  emoji: { name: '📨' },
  custom_id: FORWARD_ID,
});

/** Hinweis, wo Spieler weitere Hilfe bekommen – je nach eingestellter Weiterleitung. */
export function routingHint(config: GuildConfig | null): { text: string; components: unknown[] } {
  if (config?.routing === 'ticket' && config.ticketChannelId) {
    return { text: `Öffne am besten ein Ticket in <#${config.ticketChannelId}> – dort hilft dir das Team weiter.`, components: [] };
  }
  if (config?.routing === 'team' && config.teamChannelId) {
    return { text: 'Ich kann deine Frage an das Server-Team weiterleiten.', components: [forwardRow] };
  }
  return { text: 'Wende dich bitte direkt an das Server-Team.', components: [] };
}

export function answerBody(question: string, answer: string): MessageBody {
  return { content: clamp(`${questionLine(question)}\n\n${answer}`), components: [feedbackRow] };
}

export function unknownBody(question: string, config: GuildConfig | null): MessageBody {
  const hint = routingHint(config);
  return { content: clamp(`${questionLine(question)}\n\n${UNKNOWN_TEXT} ${hint.text}`), components: hint.components };
}

export function plainBody(question: string, text: string): MessageBody {
  return { content: clamp(`${questionLine(question)}\n\n${text}`), components: [] };
}

export function limitReachedText(config: GuildConfig | null, limit: number): string {
  const where =
    config?.routing === 'ticket' && config.ticketChannelId
      ? `Bei dringenden Fragen öffne bitte ein Ticket in <#${config.ticketChannelId}>.`
      : 'Bei dringenden Fragen wende dich bitte direkt an das Server-Team.';
  return `Für heute sind die Fragen an Wegweiser auf diesem Server aufgebraucht (${limit} pro Tag). Ab Mitternacht geht es weiter. ${where}`;
}

/** Nachricht im Team-Kanal: Frage und Discord-Name, ohne jemanden anzupingen. */
export function teamForwardBody(question: string, userId: string, displayName: string): MessageBody {
  return {
    content: clamp(
      `📨 **Unbeantwortete Frage** von <@${userId}> (${displayName})\n> ${normalizeQuestion(question)}\n-# Weitergeleitet von Wegweiser`,
    ),
  };
}
