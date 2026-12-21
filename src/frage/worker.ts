import { buildSystemPrompt, buildUserMessage, parseAiReply, type AiResult } from '../ai/prompt.js';
import { DiscordApiError } from '../discord/rest.js';
import type { MessageBody } from '../interactions/messages.js';
import type { QuestionJob } from '../tasks/dispatcher.js';
import { isReady } from './command.js';
import { berlinDate } from './limits.js';
import { AI_ERROR_TEXT, answerBody, NOT_SET_UP_TEXT, OFF_TOPIC_TEXT, plainBody, unknownBody } from './messages.js';
import type { WorkerDeps } from './types.js';

function logError(prefix: string, err: unknown): void {
  // Nur die Fehlermeldung – niemals Frage, Antwort oder Token.
  console.error(prefix, err instanceof Error ? err.message : String(err));
}

/**
 * Erzeugt die Antwort auf eine Frage und ersetzt damit die „denkt nach …“-Nachricht.
 * Fehler der KI führen zu einem freundlichen Hinweis statt zu Wiederholungen.
 */
export async function processQuestion(job: QuestionJob, deps: WorkerDeps): Promise<void> {
  const config = await deps.store.get(job.guildId);
  let body: MessageBody;

  if (!isReady(config)) {
    body = plainBody(job.question, NOT_SET_UP_TEXT);
  } else if (!deps.ai) {
    console.error('KI nicht konfiguriert: AI_MODEL oder ANTHROPIC_API_KEY fehlt.');
    body = plainBody(job.question, AI_ERROR_TEXT);
  } else {
    let result: AiResult | undefined;
    try {
      result = parseAiReply(await deps.ai.complete(buildSystemPrompt(config), buildUserMessage(job.question)));
    } catch (err) {
      logError('KI-Aufruf fehlgeschlagen:', err);
    }
    if (!result) {
      body = plainBody(job.question, AI_ERROR_TEXT);
    } else if (result.kind === 'answer') {
      body = answerBody(job.question, result.text);
    } else if (result.kind === 'offTopic') {
      body = plainBody(job.question, OFF_TOPIC_TEXT);
    } else {
      body = unknownBody(job.question, config);
      const date = berlinDate(deps.now?.() ?? new Date());
      await deps.usage.increment(job.guildId, date, 'unanswered').catch((err: unknown) => logError('Zähler:', err));
    }
  }

  try {
    await deps.discord.editOriginal(deps.applicationId, job.token, body);
  } catch (err) {
    // 4xx (Token abgelaufen, Nachricht gelöscht): Wiederholen bringt nichts.
    if (err instanceof DiscordApiError && err.status >= 400 && err.status < 500) {
      logError('Antwort konnte nicht gesendet werden:', err);
      return;
    }
    throw err;
  }
}
