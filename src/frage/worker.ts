import { buildSystemPrompt, buildUserMessage, parseAiReply, type AiResult } from '../ai/prompt.js';
import { DiscordApiError } from '../discord/rest.js';
import type { MessageBody } from '../interactions/messages.js';
import type { QuestionJob } from '../tasks/dispatcher.js';
import { isReady } from './command.js';
import { detectLanguage, t } from './i18n.js';
import { berlinDate, DAILY_QUESTION_LIMIT } from './limits.js';
import { answerBody, limitReachedText, plainBody, unknownBody } from './messages.js';
import type { WorkerDeps } from './types.js';

function logError(prefix: string, err: unknown): void {
  // Nur die Fehlermeldung – niemals Frage, Antwort oder Token.
  console.error(prefix, err instanceof Error ? err.message : String(err));
}

/**
 * Prüft Einrichtung und Tageslimit, erzeugt die Antwort und ersetzt damit die
 * „denkt nach …“-Nachricht. Fehler der KI führen zu einem freundlichen Hinweis
 * statt zu Wiederholungen.
 */
export async function processQuestion(job: QuestionJob, deps: WorkerDeps): Promise<void> {
  const lang = job.lang ?? detectLanguage(job.question);
  const x = t(lang);
  const date = berlinDate(deps.now?.() ?? new Date());
  const config = await deps.store.get(job.guildId);
  let body: MessageBody;

  if (!isReady(config)) {
    body = plainBody(job.question, x.notSetUp, lang);
  } else if (!(await deps.usage.reserveQuestion(job.guildId, date, DAILY_QUESTION_LIMIT)).allowed) {
    body = plainBody(job.question, limitReachedText(config, DAILY_QUESTION_LIMIT, lang), lang);
  } else if (!deps.ai) {
    console.error('KI nicht konfiguriert: AI_MODEL oder ANTHROPIC_API_KEY fehlt.');
    body = plainBody(job.question, x.aiError, lang);
  } else {
    let result: AiResult | undefined;
    try {
      result = parseAiReply(await deps.ai.complete(buildSystemPrompt(config), buildUserMessage(job.question)));
    } catch (err) {
      logError('KI-Aufruf fehlgeschlagen:', err);
    }
    if (!result) {
      body = plainBody(job.question, x.aiError, lang);
    } else if (result.kind === 'answer') {
      body = answerBody(job.question, result.text, lang);
    } else if (result.kind === 'offTopic') {
      body = plainBody(job.question, x.offTopic, lang);
    } else {
      body = unknownBody(job.question, config, lang);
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
