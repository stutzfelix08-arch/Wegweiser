/** Konstanten der Discord-API v10, die discord-interactions nicht (vollständig) exportiert. */
export const ComponentType = {
  ActionRow: 1,
  Button: 2,
  StringSelect: 3,
  TextInput: 4,
  ChannelSelect: 8,
  Label: 18,
} as const;

export const ButtonStyle = { Primary: 1, Secondary: 2, Success: 3, Danger: 4 } as const;
export const TextInputStyle = { Short: 1, Paragraph: 2 } as const;

/** Kanaltypen: 0 = Text, 5 = Ankündigung, 15 = Forum */
export const ChannelType = { Text: 0, Announcement: 5, Forum: 15 } as const;

export const ResponseType = {
  Pong: 1,
  ChannelMessage: 4,
  DeferredChannelMessage: 5,
  UpdateMessage: 7,
  Modal: 9,
} as const;

export const InteractionKind = {
  Ping: 1,
  Command: 2,
  Component: 3,
  Autocomplete: 4,
  ModalSubmit: 5,
} as const;

export const EPHEMERAL = 64;

/** Berechtigungsbits */
export const Permission = {
  Administrator: 1n << 3n,
  ManageGuild: 1n << 5n,
} as const;
