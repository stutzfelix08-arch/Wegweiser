import { Permission } from './discord.js';
import type { Interaction } from './types.js';

/** Prüft serverseitig „Server verwalten“ (oder Administrator) – zusätzlich zu default_member_permissions. */
export function isAdmin(interaction: Interaction): boolean {
  const raw = interaction.member?.permissions;
  if (!raw || !/^\d+$/.test(raw)) return false;
  const perms = BigInt(raw);
  return (perms & Permission.Administrator) !== 0n || (perms & Permission.ManageGuild) !== 0n;
}

export const NO_PERMISSION_TEXT =
  'Dafür brauchst du die Berechtigung **Server verwalten**.';
export const GUILD_ONLY_TEXT = 'Das funktioniert nur auf einem Server, nicht in Direktnachrichten.';
