import { describe, expect, it } from 'vitest';
import { AREA_IDS, MAX_AREA_LENGTH } from '../src/knowledge/areas.js';
import { containsPlaceholder, effectiveKnowledge, hasKnowledge } from '../src/knowledge/placeholders.js';
import { isUntouchedTemplate, TEMPLATES } from '../src/knowledge/templates.js';

describe('Platzhalter', () => {
  it('erkennt Vorlagen-Platzhalter, aber keine Rang-Präfixe', () => {
    expect(containsPlaceholder('IP: [z. B. play.test.de]')).toBe(true);
    expect(containsPlaceholder('[Hinweis: bitte ausfüllen]')).toBe(true);
    expect(containsPlaceholder('[VIP] kostet 5 €')).toBe(false);
  });

  it('entfernt Zeilen, die nur aus Bezeichnung und Platzhalter bestehen', () => {
    const text = [
      '[Hinweis: Alles ersetzen]',
      'Servername: [z. B. Blockwelt]',
      'Server-IP: play.echt.de',
      '1. [z. B. Keine Hacks]',
      '- [z. B. Kein Spam]',
      'Rang nicht erhalten? [z. B. Ticket öffnen]',
      'Ränge: [VIP] für 5 €',
    ].join('\n');
    expect(effectiveKnowledge(text)).toBe('Server-IP: play.echt.de\nRänge: [VIP] für 5 €');
  });

  it('behält ersetzte Inhalte, auch wenn ein Rest-Platzhalter dahinter steht', () => {
    expect(effectiveKnowledge('Server-IP: play.echt.de [z. B. play.blockwelt.de]')).toBe('Server-IP: play.echt.de');
  });

  it('leere Eingaben sind kein Wissen', () => {
    expect(hasKnowledge(undefined)).toBe(false);
    expect(hasKnowledge('   \n ')).toBe(false);
    expect(hasKnowledge('Wir haben keine Whitelist.')).toBe(true);
  });
});

describe('Vorlagen', () => {
  for (const game of ['minecraft', 'hytale'] as const) {
    describe(game, () => {
      it('füllt alle sechs Bereiche', () => {
        expect(Object.keys(TEMPLATES[game]).sort()).toEqual([...AREA_IDS].sort());
      });

      it('enthält unverändert KEIN Wissen (keine erfundenen Antworten aus Beispielen)', () => {
        for (const area of AREA_IDS) {
          expect(effectiveKnowledge(TEMPLATES[game][area]), `${game}/${area}`).toBe('');
        }
      });

      it('passt in das Formular (max. 4.000 Zeichen)', () => {
        for (const area of AREA_IDS) expect(TEMPLATES[game][area].length).toBeLessThanOrEqual(MAX_AREA_LENGTH);
      });

      it('hat keine verschachtelten eckigen Klammern', () => {
        for (const area of AREA_IDS) expect(TEMPLATES[game][area]).not.toMatch(/\[[^\]\n]*\[/);
      });
    });
  }

  it('erkennt unveränderte Vorlagen', () => {
    expect(isUntouchedTemplate(TEMPLATES.minecraft.regeln)).toBe(true);
    expect(isUntouchedTemplate(TEMPLATES.minecraft.regeln + ' geändert')).toBe(false);
    expect(isUntouchedTemplate(undefined)).toBe(false);
  });
});
