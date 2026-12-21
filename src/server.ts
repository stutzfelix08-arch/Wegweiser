import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { verifyKey } from 'discord-interactions';
import type { Config } from './config.js';
import { handleInteraction, type Deps } from './interactions/handler.js';
import type { Interaction } from './interactions/types.js';
import { isQuestionJob, type QuestionJob } from './tasks/dispatcher.js';
import type { TaskVerifier } from './tasks/oidc.js';

/** Worker-Endpunkt: nur mit gültigem OIDC-Token von Cloud Tasks erreichbar. */
export interface WorkerEndpoint {
  verify: TaskVerifier;
  run: (job: QuestionJob) => Promise<void>;
}

const MAX_WORKER_BODY_BYTES = 16 * 1024;

/** Discord-Interaktionen sind klein; alles darüber wird abgelehnt. */
export const MAX_BODY_BYTES = 256 * 1024;

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

class BodyTooLargeError extends Error {}

async function readRawBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = chunk as Buffer;
    size += buf.length;
    if (size > limit) throw new BodyTooLargeError();
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

function header(req: IncomingMessage, name: string): string | undefined {
  const v = req.headers[name];
  return Array.isArray(v) ? v[0] : v;
}

/**
 * HTTP-Einstiegspunkt.
 *   GET  /health        – Gesundheitsprüfung
 *   POST /interactions  – Discord-Interaktionen (Signatur wird geprüft)
 *   POST /worker        – KI-Antwort erzeugen (nur Cloud Tasks mit OIDC-Token)
 */
export function createRequestHandler(config: Config, deps: Deps, worker?: WorkerEndpoint) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const url = new URL(req.url ?? '/', 'http://localhost');

    if (req.method === 'GET' && url.pathname === '/health') {
      sendJson(res, 200, { status: 'ok' });
      return;
    }

    if (url.pathname === '/interactions') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Methode nicht erlaubt' });
        return;
      }

      let rawBody: Buffer;
      try {
        rawBody = await readRawBody(req, MAX_BODY_BYTES);
      } catch (err) {
        if (err instanceof BodyTooLargeError) {
          sendJson(res, 413, { error: 'Anfrage zu groß' });
          return;
        }
        throw err;
      }

      const signature = header(req, 'x-signature-ed25519');
      const timestamp = header(req, 'x-signature-timestamp');
      const valid =
        !!signature &&
        !!timestamp &&
        (await verifyKey(rawBody, signature, timestamp, config.publicKey).catch(() => false));
      if (!valid) {
        sendJson(res, 401, { error: 'Ungültige Signatur' });
        return;
      }

      let interaction: Interaction;
      try {
        interaction = JSON.parse(rawBody.toString('utf8')) as Interaction;
      } catch {
        sendJson(res, 400, { error: 'Ungültiges JSON' });
        return;
      }

      const response = await handleInteraction(interaction, deps);
      sendJson(res, 200, response);
      return;
    }

    if (url.pathname === '/worker') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Methode nicht erlaubt' });
        return;
      }
      // Erst das Token prüfen, dann überhaupt etwas lesen.
      if (!worker || !(await worker.verify(header(req, 'authorization')))) {
        sendJson(res, 401, { error: 'Nicht autorisiert' });
        return;
      }
      let job: unknown;
      try {
        job = JSON.parse((await readRawBody(req, MAX_WORKER_BODY_BYTES)).toString('utf8'));
      } catch {
        sendJson(res, 400, { error: 'Ungültiger Auftrag' });
        return;
      }
      if (!isQuestionJob(job)) {
        sendJson(res, 400, { error: 'Ungültiger Auftrag' });
        return;
      }
      await worker.run(job);
      sendJson(res, 200, { status: 'ok' });
      return;
    }

    sendJson(res, 404, { error: 'Nicht gefunden' });
  };
}

export function createAppServer(config: Config, deps: Deps, worker?: WorkerEndpoint): Server {
  const handler = createRequestHandler(config, deps, worker);
  return createServer((req, res) => {
    handler(req, res).catch((err: unknown) => {
      // Bewusst nur die Fehlermeldung loggen – niemals Anfrageinhalte oder Tokens.
      console.error('Unerwarteter Fehler:', err instanceof Error ? err.message : String(err));
      if (!res.headersSent) sendJson(res, 500, { error: 'Interner Fehler' });
      else res.end();
    });
  });
}
