import { loadConfig } from './config.js';
import { createAppServer } from './server.js';

const config = loadConfig();
const server = createAppServer(config);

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
