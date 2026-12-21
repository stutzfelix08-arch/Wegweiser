import type Anthropic from '@anthropic-ai/sdk';

/** Antwort-Obergrenze laut Bauauftrag (Kostenbremse). */
export const MAX_ANSWER_TOKENS = 400;

export interface AiClient {
  /** Liefert den Antworttext der KI (leer, wenn sie ablehnt). */
  complete(system: string, user: string): Promise<string>;
}

/**
 * Aufruf der Anthropic Messages API. Der Schlüssel kommt aus der
 * Umgebungsvariablen ANTHROPIC_API_KEY (auf Cloud Run aus dem Secret Manager),
 * das Modell aus AI_MODEL.
 */
export class AnthropicAiClient implements AiClient {
  private client?: Promise<Anthropic>;

  constructor(
    private readonly model: string,
    client?: Anthropic,
  ) {
    if (client) this.client = Promise.resolve(client);
  }

  /** Das SDK wird erst beim ersten Aufruf geladen – so bleibt der Kaltstart kurz. */
  private getClient(): Promise<Anthropic> {
    this.client ??= import('@anthropic-ai/sdk').then(({ default: Sdk }) => new Sdk({ timeout: 20_000, maxRetries: 1 }));
    return this.client;
  }

  async complete(system: string, user: string): Promise<string> {
    const client = await this.getClient();
    const response = await client.messages.create({
      model: this.model,
      max_tokens: MAX_ANSWER_TOKENS,
      // Kein Nachdenken: kurze Faktenantworten, die 400 Tokens gehören ganz der Antwort.
      thinking: { type: 'disabled' },
      system,
      messages: [{ role: 'user', content: user }],
    });
    // Abgelehnte Anfragen gelten als „nicht beantwortbar“.
    if (response.stop_reason === 'refusal') return '';
    return response.content
      .map((block) => (block.type === 'text' ? block.text : ''))
      .join('')
      .trim();
  }
}
