import { Font } from '@react-pdf/renderer';
import type { GlyphWarning } from '../ats/checks';
import type { Paragraph } from './content';
import type { ResolvedTheme, Role } from './theme';

type GlyphLookup = { hasGlyphForCodePoint(codePoint: number): boolean };

export function findMissingGlyphs(paragraphs: Paragraph[], theme: ResolvedTheme): GlyphWarning[] {
  const warnings = new Map<Role, Set<string>>();
  const fonts = new Map<Role, GlyphLookup | null>();
  for (const run of paragraphs.flat()) {
    if (!fonts.has(run.role)) {
      const data = Font.getFont(theme.text[run.role]).data as GlyphLookup | null;
      fonts.set(run.role, data);
    }
    const font = fonts.get(run.role);
    if (!font) continue;
    for (const character of run.text) {
      if (/\s/u.test(character) || font.hasGlyphForCodePoint(character.codePointAt(0)!)) continue;
      const characters = warnings.get(run.role) ?? new Set<string>();
      characters.add(character);
      warnings.set(run.role, characters);
    }
  }
  return [...warnings].map(([role, characters]) => ({
    role, family: theme.text[role].fontFamily, characters: [...characters],
  }));
}
