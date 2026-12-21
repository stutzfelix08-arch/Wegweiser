/** Die sechs Wissensbereiche, die ein Server-Betreiber ausfüllen kann. */
export const AREA_IDS = [
  'allgemein',
  'regeln',
  'raenge_shop',
  'bann_einspruch',
  'whitelist_beitritt',
  'sonstiges',
] as const;

export type AreaId = (typeof AREA_IDS)[number];

export const AREA_LABELS: Record<AreaId, string> = {
  allgemein: 'Allgemein',
  regeln: 'Regeln',
  raenge_shop: 'Ränge & Shop',
  bann_einspruch: 'Bann & Einspruch',
  whitelist_beitritt: 'Whitelist & Beitritt',
  sonstiges: 'Sonstiges',
};

/** Maximale Länge eines Wissensbereichs (Zeichen). */
export const MAX_AREA_LENGTH = 4000;

export function isAreaId(value: unknown): value is AreaId {
  return typeof value === 'string' && (AREA_IDS as readonly string[]).includes(value);
}

export const GAMES = ['minecraft', 'hytale'] as const;
export type Game = (typeof GAMES)[number];
export const GAME_LABELS: Record<Game, string> = { minecraft: 'Minecraft', hytale: 'Hytale' };

export function isGame(value: unknown): value is Game {
  return typeof value === 'string' && (GAMES as readonly string[]).includes(value);
}
