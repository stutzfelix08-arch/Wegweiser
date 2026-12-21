import Anthropic from '@anthropic-ai/sdk';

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
  private readonly client: Anthropic;

  constructor(
    private readonly model: string,
    client?: Anthropic,
  ) {
    this.client = client ?? new Anthropic({ timeout: 20_000, maxRetries: 1 });
  }

  async complete(system: string, user: string): Promise<string> {
    const response = await this.client.messages.create({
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
