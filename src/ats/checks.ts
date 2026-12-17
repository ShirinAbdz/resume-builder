import { allParagraphs, resumeContent } from '../pdf/content';
import { roleLabels, resolveTheme, type FontFamily, type Role, type Settings } from '../pdf/theme';
import type { Resume } from '../schema/resume';
import { normalizeText, type ExtractedPdf } from './extract';

export type GlyphWarning = { family: FontFamily; role: Role; characters: string[] };
export type CheckResult = {
  passed: boolean;
  missing: string[];
  outOfOrder: string[];
  warnings: string[];
};

const isSeparator = /^(?:[—·|:]|\s)*$/u;
const measurable = /\p{N}|\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|doubled|tripled|halved)\b/iu;

export function checkExtraction(
  resume: Resume, settings: Settings, extracted: ExtractedPdf, glyphWarnings: GlyphWarning[] = [],
): CheckResult {
  const runs = allParagraphs(resumeContent(resume)).flat();
  const expected = runs.filter(run => !isSeparator.test(run.text));
  const lines = extracted.pages.flatMap(page => page.split('\n')).map(normalizeText).filter(Boolean);
  const text = lines.join(' ');
  const lineStarts: number[] = [];
  let length = 0;
  for (const line of lines) {
    lineStarts.push(length);
    length += line.length + 1;
  }
  const missing: string[] = [];
  const outOfOrder: string[] = [];
  const warnings: string[] = [];
  const theme = resolveTheme(settings);
  const usedRoles = new Set(runs.map(run => run.role));
  const smallRoles = [...usedRoles].filter(role => theme.text[role].fontSize < 9);
  if (extracted.pages.length > 2) warnings.push(`The resume is ${extracted.pages.length} pages long.`);
  if (smallRoles.length) warnings.push(`Text below 9 pt appears in ${smallRoles.map(role => roleLabels[role]).join(', ')}.`);
  if (!resume.contact.phone) warnings.push('No phone number is listed.');
  for (const { family, role, characters } of glyphWarnings) {
    const labels = characters.map(char => `“${char}” (U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')})`);
    warnings.push(`${family} lacks characters used in ${roleLabels[role].toLowerCase()} text: ${labels.join(', ')}.`);
  }

  let cursor = 0;
  for (const run of expected) {
    const phrase = normalizeText(run.text);
    const at = text.indexOf(phrase, cursor);
    if (at < 0) {
      if (text.includes(phrase)) outOfOrder.push(run.text);
      else missing.push(run.text);
    } else {
      cursor = at + phrase.length;
    }
    if (run.role !== 'bullet') continue;
    const bullet = run.text.slice(2);
    if (!measurable.test(bullet)) warnings.push(`This bullet has no number or measurable result: “${bullet}”`);
    if (at >= 0) {
      const count = 1 + lineStarts.filter(start => start > at && start < at + phrase.length).length;
      if (count > 2) warnings.push(`This bullet spans ${count} lines: “${bullet}”`);
    }
  }

  return { passed: missing.length === 0 && outOfOrder.length === 0, missing, outOfOrder, warnings };
}
