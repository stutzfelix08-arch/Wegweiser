import { AnthropicAiClient, type AiClient } from './ai/client.js';
import { loadConfig } from './config.js';
import { FetchDiscordRest } from './discord/rest.js';
import { Cooldown } from './frage/limits.js';
import type { WorkerDeps } from './frage/types.js';
import { processQuestion } from './frage/worker.js';
import { createAppServer, type WorkerEndpoint } from './server.js';
import { lazyFirestoreStores } from './store/lazyFirestore.js';
import { MemoryGuildStore } from './store/memoryStore.js';
import type { GuildStore } from './store/types.js';
import { MemoryUsageStore, type UsageStore } from './store/usage.js';
import { CloudTasksDispatcher, type Dispatcher, InlineDispatcher, type QuestionJob } from './tasks/dispatcher.js';
import { createTaskVerifier } from './tasks/oidc.js';

const config = loadConfig();

let store: GuildStore;
let usage: UsageStore;
if (config.store === 'memory') {
  console.warn('Achtung: Daten werden nur im Arbeitsspeicher gehalten (STORE=memory).');
  store = new MemoryGuildStore();
  usage = new MemoryUsageStore();
} else {
  ({ store, usage } = lazyFirestoreStores(config.projectId));
}

// Geheimnisse kommen als Umgebungsvariablen aus dem Secret Manager und werden nie geloggt.
const discord = new FetchDiscordRest(process.env.DISCORD_BOT_TOKEN || undefined);
let ai: AiClient | undefined;
if (config.aiModel && process.env.ANTHROPIC_API_KEY) ai = new AnthropicAiClient(config.aiModel);
else console.warn('KI nicht konfiguriert (AI_MODEL / ANTHROPIC_API_KEY) – /frage kann nicht antworten.');

const workerDeps: WorkerDeps = { store, usage, discord, ai, applicationId: config.applicationId };
const runJob = (job: QuestionJob) => processQuestion(job, workerDeps);

let dispatcher: Dispatcher | undefined;
let tasks: CloudTasksDispatcher | undefined;
let worker: WorkerEndpoint | undefined;
if (config.workerUrl) {
  dispatcher = tasks = new CloudTasksDispatcher({
    projectId: config.projectId,
    location: config.tasksLocation,
    queue: config.tasksQueue,
    workerUrl: config.workerUrl,
    serviceAccountEmail: config.tasksServiceAccount,
  });
  worker = {
    verify: createTaskVerifier({ audience: config.workerUrl, serviceAccountEmail: config.tasksServiceAccount }),
    run: runJob,
  };
} else if (config.store === 'memory') {
  dispatcher = new InlineDispatcher(runJob);
} else {
  console.warn('WORKER_URL fehlt – /frage ist deaktiviert.');
}

const server = createAppServer(config, { store, frage: { usage, discord, dispatcher, cooldown: new Cooldown() } }, worker);

server.listen(config.port, () => {
  // Zeit seit Prozessstart – in den Cloud-Run-Logs als Kaltstartzeit ablesbar.
  console.log(`Wegweiser läuft auf Port ${config.port} (bereit nach ${Math.round(process.uptime() * 1000)} ms)`);
  if (process.env.K_SERVICE) tasks?.warmup(); // nur auf Cloud Run (dort gibt es den Metadatendienst)
});

function shutdown(signal: string): void {
  console.log(`${signal} empfangen, fahre herunter …`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
