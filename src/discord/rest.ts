import type { MessageBody } from '../interactions/messages.js';

export const DISCORD_API = 'https://discord.com/api/v10';

export class DiscordApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface DiscordRest {
  /** Bearbeitet die (zurückgestellte) Antwort einer Interaktion über den Interaktions-Webhook. */
  editOriginal(applicationId: string, interactionToken: string, body: MessageBody): Promise<void>;
  /** Schreibt als Bot in einen Kanal (braucht DISCORD_BOT_TOKEN). */
  createMessage(channelId: string, body: MessageBody): Promise<void>;
}

type FetchLike = typeof fetch;

/** Schlanker Client für die zwei benötigten Discord-Aufrufe. Tokens werden nie geloggt. */
export class FetchDiscordRest implements DiscordRest {
  constructor(
    private readonly botToken: string | undefined,
    private readonly fetchImpl: FetchLike = fetch,
  ) {}

  async editOriginal(applicationId: string, interactionToken: string, body: MessageBody): Promise<void> {
    const url = `${DISCORD_API}/webhooks/${applicationId}/${encodeURIComponent(interactionToken)}/messages/@original`;
    await this.send('PATCH', url, body, false);
  }

  async createMessage(channelId: string, body: MessageBody): Promise<void> {
    if (!this.botToken) throw new DiscordApiError(0, 'DISCORD_BOT_TOKEN fehlt');
    await this.send('POST', `${DISCORD_API}/channels/${channelId}/messages`, body, true);
  }

  private async send(method: string, url: string, body: MessageBody, auth: boolean): Promise<void> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (auth) headers.Authorization = `Bot ${this.botToken}`;
    const res = await this.fetchImpl(url, {
      method,
      headers,
      body: JSON.stringify({ ...body, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      // Nur den Status melden – die URL enthält bei Webhooks das Interaktions-Token.
      throw new DiscordApiError(res.status, `Discord antwortete mit ${res.status} (${method})`);
    }
  }
}
