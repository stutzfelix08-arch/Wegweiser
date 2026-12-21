/** Minimal benötigte Felder einer Discord-Interaktion (API v10). */
export interface DiscordUser {
  id: string;
  username: string;
  global_name?: string | null;
}

export interface ModalComponent {
  type: number;
  custom_id?: string;
  value?: string;
  components?: ModalComponent[];
  component?: ModalComponent;
}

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
    component_type?: number;
    values?: string[];
    options?: CommandOption[];
    components?: ModalComponent[];
  };
  /** Bei Komponenten und bei Modals, die aus einer Nachricht geöffnet wurden. */
  message?: { id: string; content?: string };
  member?: { user?: DiscordUser; permissions?: string };
  user?: DiscordUser;
}

export interface CommandOption {
  name: string;
  type: number;
  value?: string | number | boolean;
  options?: CommandOption[];
}

export interface InteractionResponse {
  type: number;
  data?: Record<string, unknown>;
}
