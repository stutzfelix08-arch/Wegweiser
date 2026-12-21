/**
 * Nicht-geheime Konfiguration. Geheimnisse (Bot-Token, API-Schlüssel) werden
 * zur Laufzeit von Cloud Run aus dem Secret Manager als Umgebungsvariablen
 * eingespielt und hier bewusst NICHT mit Standardwerten versehen.
 */
export const DEFAULT_APPLICATION_ID = '1584447524322938952';
export const DEFAULT_PUBLIC_KEY =
  '75c8921ac2ca9e38f6eeb3e679e9bc0fe4f4c7cdb2cd72a50cb7ec37150c43dd';

export interface Config {
  port: number;
  applicationId: string;
  publicKey: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = Number.parseInt(env.PORT ?? '8080', 10);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`Ungültiger PORT: ${env.PORT}`);
  }
  return {
    port,
    applicationId: env.DISCORD_APPLICATION_ID || DEFAULT_APPLICATION_ID,
    publicKey: env.DISCORD_PUBLIC_KEY || DEFAULT_PUBLIC_KEY,
  };
}
