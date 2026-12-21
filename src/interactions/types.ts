/** Minimal benötigte Felder einer Discord-Interaktion (API v10). */
export interface Interaction {
  id: string;
  application_id: string;
  type: number;
  token: string;
  guild_id?: string;
  channel_id?: string;
  locale?: string;
  data?: {
    id?: string;
    name?: string;
    type?: number;
    custom_id?: string;
    options?: { name: string; type: number; value?: unknown; options?: unknown[] }[];
  };
  member?: { user?: { id: string; username: string; global_name?: string | null }; permissions?: string };
  user?: { id: string; username: string; global_name?: string | null };
}

export interface InteractionResponse {
  type: number;
  data?: Record<string, unknown>;
}
