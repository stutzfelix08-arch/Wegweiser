/**
 * Platzhalter in den Vorlagen stehen in eckigen Klammern und beginnen mit
 * einem festen Stichwort, z. B. „[z. B. play.meinserver.de]“ oder
 * „[Hinweis: …]“. So bleiben echte Klammern wie Rang-Präfixe „[VIP]“ erhalten.
 */
export const PLACEHOLDER_PATTERN =
  /\[\s*(?:z\.\s*B\.|Beispiel|Hinweis|eintragen|ausfüllen|Platzhalter)[^\]]*\]/giu;

export function containsPlaceholder(text: string): boolean {
  return new RegExp(PLACEHOLDER_PATTERN.source, 'iu').test(text);
}

/**
 * Liefert nur das tatsächlich hinterlegte Wissen: Platzhalter werden entfernt,
 * Zeilen, die danach leer sind oder nur noch aus einer Bezeichnung bestehen
 * (z. B. „Server-IP:“ oder „- “), fallen weg.
 */
export function effectiveKnowledge(text: string | undefined): string {
  if (!text) return '';
  const lines: string[] = [];
  for (const rawLine of text.replace(/\r\n?/g, '\n').split('\n')) {
    const hadPlaceholder = containsPlaceholder(rawLine);
    const line = rawLine.replace(PLACEHOLDER_PATTERN, '').replace(/\s+$/u, '');
    if (hadPlaceholder) {
      // Aufzählungszeichen und Nummerierung („- “, „1. “) abziehen
      const content = line.replace(/^[\s\-*•·]*(?:\d+[.)]\s*)?/u, '').trim();
      // Nur noch eine Bezeichnung übrig („Server-IP:“, „Rang nicht erhalten?“) → kein Wissen
      if (content === '' || /^[^\n]{0,80}[:?]$/u.test(content)) continue;
    }
    lines.push(line);
  }
  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function hasKnowledge(text: string | undefined): boolean {
  return effectiveKnowledge(text).length > 0;
}
