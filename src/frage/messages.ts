import { ButtonStyle, ComponentType } from '../interactions/discord.js';
import type { MessageBody } from '../interactions/messages.js';
import type { GuildConfig } from '../store/types.js';
import { detectLanguage, type Lang, t, TEXTS } from './i18n.js';

export const FRAGE_PREFIX = 'frage:';
export const HELPFUL_ID = 'frage:ja';
export const NOT_HELPFUL_ID = 'frage:nein';
export const FORWARD_ID = 'frage:weiter';

/** Längste erlaubte Frage (Slash-Befehl-Option). */
export const MAX_QUESTION_LENGTH = 300;
/** Unter 2000 Zeichen, damit Feedback-Zeilen später noch angehängt werden können. */
const MAX_MESSAGE_LENGTH = 1700;

/** Fragen sind einzeilig; Zeilenumbrüche und Mehrfach-Leerzeichen werden zusammengezogen. */
export function normalizeQuestion(raw: unknown): string {
  return typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, MAX_QUESTION_LENGTH) : '';
}

export function questionLine(question: string, lang: Lang): string {
  return t(lang).questionPrefix + normalizeQuestion(question);
}

/**
 * Liest Frage und Sprache aus der eigenen Antwortnachricht zurück (für die
 * Buttons). Gespeichert wird die Frage nirgends.
 */
export function readAnswerMessage(content: string | undefined): { question?: string; lang: Lang } {
  const first = content?.split('\n', 1)[0] ?? '';
  for (const lang of ['de', 'en'] as const) {
    const prefix = TEXTS[lang].questionPrefix;
    if (first.startsWith(prefix)) {
      const q = normalizeQuestion(first.slice(prefix.length));
      return { question: q || undefined, lang };
    }
  }
  return { lang: detectLanguage(content ?? '') };
}

function clamp(text: string): string {
  return text.length <= MAX_MESSAGE_LENGTH ? text : `${text.slice(0, MAX_MESSAGE_LENGTH - 1)}…`;
}

function row(...buttons: unknown[]) {
  return { type: ComponentType.ActionRow, components: buttons };
}

export function feedbackRow(lang: Lang) {
  const x = t(lang);
  return row(
    { type: ComponentType.Button, style: ButtonStyle.Success, label: x.helpful, emoji: { name: '👍' }, custom_id: HELPFUL_ID },
    { type: ComponentType.Button, style: ButtonStyle.Secondary, label: x.notHelpful, emoji: { name: '👎' }, custom_id: NOT_HELPFUL_ID },
  );
}

export function forwardRow(lang: Lang) {
  return row({
    type: ComponentType.Button,
    style: ButtonStyle.Primary,
    label: t(lang).forward,
    emoji: { name: '📨' },
    custom_id: FORWARD_ID,
  });
}

/** Hinweis, wo Spieler weitere Hilfe bekommen – je nach eingestellter Weiterleitung. */
export function routingHint(config: GuildConfig | null, lang: Lang): { text: string; components: unknown[] } {
  const x = t(lang);
  if (config?.routing === 'ticket' && config.ticketChannelId) {
    return { text: x.hintTicket(config.ticketChannelId), components: [] };
  }
  if (config?.routing === 'team' && config.teamChannelId) {
    return { text: x.hintForward, components: [forwardRow(lang)] };
  }
  return { text: x.hintNone, components: [] };
}

export function answerBody(question: string, answer: string, lang: Lang): MessageBody {
  return { content: clamp(`${questionLine(question, lang)}\n\n${answer}`), components: [feedbackRow(lang)] };
}

export function unknownBody(question: string, config: GuildConfig | null, lang: Lang): MessageBody {
  const hint = routingHint(config, lang);
  return { content: clamp(`${questionLine(question, lang)}\n\n${t(lang).unknown} ${hint.text}`), components: hint.components };
}

export function plainBody(question: string, text: string, lang: Lang): MessageBody {
  return { content: clamp(`${questionLine(question, lang)}\n\n${text}`), components: [] };
}

export function limitReachedText(config: GuildConfig | null, limit: number, lang: Lang): string {
  const x = t(lang);
  const where =
    config?.routing === 'ticket' && config.ticketChannelId ? x.limitTicket(config.ticketChannelId) : x.limitTeam;
  return `${x.limitReached(limit)} ${where}`;
}

/** Nachricht im Team-Kanal (Sprache des Teams: Deutsch): Frage und Discord-Name, ohne jemanden anzupingen. */
export function teamForwardBody(question: string, userId: string, displayName: string): MessageBody {
  return {
    content: clamp(
      `📨 **Unbeantwortete Frage** von <@${userId}> (${displayName})\n> ${normalizeQuestion(question)}\n-# Weitergeleitet von Wegweiser`,
    ),
  };
}
