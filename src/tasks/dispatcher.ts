import { GoogleAuth } from 'google-auth-library';

/** Auftrag an den Worker. Enthält nur, was für die eine Antwort nötig ist. */
export interface QuestionJob {
  /** Interaktions-Token (15 Minuten gültig) zum Bearbeiten der Antwort */
  token: string;
  guildId: string;
  question: string;
  /** Sprache für die festen Texte */
  lang?: 'de' | 'en';
}

export interface Dispatcher {
  dispatch(job: QuestionJob): Promise<void>;
}

export function isQuestionJob(value: unknown): value is QuestionJob {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.token === 'string' &&
    v.token.length > 0 &&
    v.token.length <= 1000 &&
    typeof v.guildId === 'string' &&
    /^\d{17,20}$/.test(v.guildId) &&
    typeof v.question === 'string' &&
    v.question.length > 0 &&
    v.question.length <= 1000 &&
    (v.lang === undefined || v.lang === 'de' || v.lang === 'en')
  );
}

export interface CloudTasksOptions {
  projectId: string;
  location: string;
  queue: string;
  /** Öffentliche URL des Workers, zugleich Audience des OIDC-Tokens */
  workerUrl: string;
  /** Dienstkonto, mit dem Cloud Tasks das OIDC-Token signiert */
  serviceAccountEmail: string;
}

/**
 * Legt pro Frage einen Cloud Task an. Cloud Tasks ruft den Worker mit einem
 * von Google signierten OIDC-Token auf; ohne gültiges Token lehnt er ab.
 */
export class CloudTasksDispatcher implements Dispatcher {
  private readonly auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });

  constructor(
    private readonly opts: CloudTasksOptions,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  /** Holt das Zugriffstoken schon beim Start, damit die erste /frage nicht darauf warten muss. */
  warmup(): void {
    this.auth.getAccessToken().catch(() => undefined);
  }

  async dispatch(job: QuestionJob): Promise<void> {
    const { projectId, location, queue, workerUrl, serviceAccountEmail } = this.opts;
    const accessToken = await this.auth.getAccessToken();
    if (!accessToken) throw new Error('Kein Zugriffstoken für Cloud Tasks');
    const url = `https://cloudtasks.googleapis.com/v2/projects/${projectId}/locations/${location}/queues/${queue}/tasks`;
    const res = await this.fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: {
          dispatchDeadline: '60s',
          httpRequest: {
            url: workerUrl,
            httpMethod: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: Buffer.from(JSON.stringify(job)).toString('base64'),
            oidcToken: { serviceAccountEmail, audience: workerUrl },
          },
        },
      }),
      signal: AbortSignal.timeout(2_000),
    });
    if (!res.ok) throw new Error(`Cloud Tasks antwortete mit ${res.status}`);
  }
}

/** Nur für die lokale Entwicklung (STORE=memory): verarbeitet die Frage direkt im Prozess. */
export class InlineDispatcher implements Dispatcher {
  constructor(private readonly run: (job: QuestionJob) => Promise<void>) {}

  async dispatch(job: QuestionJob): Promise<void> {
    setImmediate(() => {
      this.run(job).catch((err: unknown) =>
        console.error('Worker-Fehler:', err instanceof Error ? err.message : String(err)),
      );
    });
  }
}
