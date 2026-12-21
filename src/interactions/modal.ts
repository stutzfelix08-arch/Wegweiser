import type { ModalComponent } from './types.js';

/** Sucht den Wert eines Textfelds – unterstützt Action-Row- und Label-Layout. */
export function findModalValue(components: ModalComponent[] | undefined, customId: string): string | undefined {
  for (const c of components ?? []) {
    if (c.custom_id === customId && typeof c.value === 'string') return c.value;
    const nested = findModalValue([...(c.components ?? []), ...(c.component ? [c.component] : [])], customId);
    if (nested !== undefined) return nested;
  }
  return undefined;
}
