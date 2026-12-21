import type { CommandDefinition } from './definitions.js';

export const DISCORD_API = 'https://discord.com/api/v10';

export type RegisterScope = { kind: 'guild'; guildId: string } | { kind: 'global' };

/** Discord-IDs (Snowflakes) sind reine Ziffernfolgen mit 17–20 Stellen. */
export function isSnowflake(value: string): boolean {
  return /^\d{17,20}$/.test(value);
}

export function commandsUrl(applicationId: string, scope: RegisterScope): string {
  if (!isSnowflake(applicationId)) throw new Error('Ungültige Application-ID.');
  if (scope.kind === 'guild') {
    if (!isSnowflake(scope.guildId)) throw new Error('Ungültige Server-ID (Guild-ID).');
    return `${DISCORD_API}/applications/${applicationId}/guilds/${scope.guildId}/commands`;
  }
  return `${DISCORD_API}/applications/${applicationId}/commands`;
}

/**
 * Liest die Kommandozeile: `--global` oder `--guild <id>`.
 * Ohne Angabe wird DISCORD_GUILD_ID verwendet (Test-Server).
 */
export function parseScope(argv: string[], env: NodeJS.ProcessEnv): RegisterScope {
  if (argv.includes('--global')) return { kind: 'global' };
  const idx = argv.indexOf('--guild');
  const guildId = idx >= 0 ? argv[idx + 1] : env.DISCORD_GUILD_ID;
  if (!guildId) {
    throw new Error(
      'Keine Server-ID angegeben. Nutze `--guild <ID>`, setze DISCORD_GUILD_ID oder verwende `--global`.',
    );
  }
  return { kind: 'guild', guildId };
}

/**
 * Überschreibt alle Befehle im gewählten Bereich (PUT = Bulk-Overwrite).
 * Der Token wird nur im Authorization-Header verwendet und nie ausgegeben.
 */
export async function registerCommands(opts: {
  applicationId: string;
  botToken: string;
  scope: RegisterScope;
  commands: CommandDefinition[];
  fetchImpl?: typeof fetch;
}): Promise<{ name: string; id: string }[]> {
  const doFetch = opts.fetchImpl ?? fetch;
  const res = await doFetch(commandsUrl(opts.applicationId, opts.scope), {
    method: 'PUT',
    headers: {
      Authorization: `Bot ${opts.botToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(opts.commands),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Discord lehnte die Registrierung ab (HTTP ${res.status}): ${text.slice(0, 500)}`);
  }
  const data = (await res.json()) as { name: string; id: string }[];
  return data.map(({ name, id }) => ({ name, id }));
}
