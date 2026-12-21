/**
 * Registriert die Slash-Befehle bei Discord.
 *
 *   Test-Server:  npm run register -- --guild <SERVER-ID>
 *   Global:       npm run register -- --global
 *
 * Der Bot-Token wird aus DISCORD_BOT_TOKEN gelesen. Er wird NICHT in einer
 * Datei abgelegt, sondern direkt aus dem Secret Manager geholt, z. B.:
 *
 *   DISCORD_BOT_TOKEN="$(gcloud secrets versions access latest \
 *     --secret=DISCORD_BOT_TOKEN --project=support-bot-518405)" \
 *     npm run register -- --guild <SERVER-ID>
 */
import { DEFAULT_APPLICATION_ID } from '../src/config.js';
import { commands } from '../src/commands/definitions.js';
import { parseScope, registerCommands } from '../src/commands/register.js';

async function main(): Promise<void> {
  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!botToken) {
    throw new Error('DISCORD_BOT_TOKEN fehlt. Siehe Kopfkommentar dieses Skripts bzw. README.');
  }
  const applicationId = process.env.DISCORD_APPLICATION_ID || DEFAULT_APPLICATION_ID;
  const scope = parseScope(process.argv.slice(2), process.env);
  const ziel = scope.kind === 'global' ? 'global (alle Server, Verbreitung kann bis zu 1 Std. dauern)' : `Server ${scope.guildId}`;

  console.log(`Registriere ${commands.length} Befehl(e) – Ziel: ${ziel}`);
  const result = await registerCommands({ applicationId, botToken, scope, commands });
  for (const cmd of result) console.log(`  ✔ /${cmd.name} (${cmd.id})`);
  console.log('Fertig.');
}

main().catch((err: unknown) => {
  console.error('Fehler:', err instanceof Error ? err.message : err);
  process.exit(1);
});
