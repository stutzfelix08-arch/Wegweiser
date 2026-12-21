import { loadConfig } from './config.js';
import { createAppServer } from './server.js';
import { FirestoreGuildStore } from './store/firestoreStore.js';
import { MemoryGuildStore } from './store/memoryStore.js';

const config = loadConfig();
const store = config.store === 'memory' ? new MemoryGuildStore() : FirestoreGuildStore.create(config.projectId);
if (config.store === 'memory') console.warn('Achtung: Daten werden nur im Arbeitsspeicher gehalten (STORE=memory).');
const server = createAppServer(config, { store });

server.listen(config.port, () => {
  console.log(`Wegweiser läuft auf Port ${config.port}`);
});

function shutdown(signal: string): void {
  console.log(`${signal} empfangen, fahre herunter …`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
