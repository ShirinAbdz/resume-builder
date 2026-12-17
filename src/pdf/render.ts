import { pdf } from '@react-pdf/renderer';
import type { Resume } from '../schema/resume';
import { allParagraphs, resumeContent } from './content';
import { registerFonts } from './fonts';
import { findMissingGlyphs } from './glyphs';
import { ResumeDocument } from './ResumeDocument';
import { resolveTheme, type Settings } from './theme';

export function renderResume(resume: Resume, settings: Settings, fontRoot: string) {
  const theme = resolveTheme(settings);
  const content = resumeContent(resume);
  const paragraphs = allParagraphs(content);
  registerFonts(paragraphs.flatMap(runs => runs.map(run => theme.text[run.role].fontFamily)), fontRoot);
  return {
    instance: pdf(ResumeDocument({ resume, theme, content })),
    checkGlyphs: () => findMissingGlyphs(paragraphs, theme),
  };
}
