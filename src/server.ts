import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Config } from './config.js';

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

/**
 * HTTP-Einstiegspunkt. Phase 0: nur Gesundheitsprüfung.
 * Phase 1 ergänzt POST /interactions mit Signaturprüfung.
 */
export function createRequestHandler(_config: Config) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const url = new URL(req.url ?? '/', 'http://localhost');

    if (req.method === 'GET' && url.pathname === '/health') {
      sendJson(res, 200, { status: 'ok' });
      return;
    }

    sendJson(res, 404, { error: 'Nicht gefunden' });
  };
}

export function createAppServer(config: Config): Server {
  const handler = createRequestHandler(config);
  return createServer((req, res) => {
    handler(req, res).catch((err: unknown) => {
      console.error('Unerwarteter Fehler:', err instanceof Error ? err.message : err);
      if (!res.headersSent) sendJson(res, 500, { error: 'Interner Fehler' });
      else res.end();
    });
  });
}
