import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { checkExtraction } from '../src/ats/checks';
import { extractPdf, normalizeText } from '../src/ats/extract';
import { renderResume } from '../src/pdf/render';
import { fontFamilies } from '../src/pdf/theme';
import { sampleResume } from '../src/schema/sample';

const fontRoot = fileURLToPath(new URL('../public/fonts/', import.meta.url));

test('renders the complete sample on one Letter page with ordered selectable text', async () => {
  const { instance } = renderResume(sampleResume, {}, fontRoot);
  const bytes = await (await instance.toBlob()).arrayBuffer();
  if (process.env.RESUME_SAMPLE_PDF) await writeFile(process.env.RESUME_SAMPLE_PDF, new Uint8Array(bytes));
  const task = getDocument({ data: bytes, useSystemFonts: false, isEvalSupported: false });
  try {
    const pdf = await task.promise;
    expect(pdf.numPages).toBe(1);
    expect((await pdf.getPage(1)).view).toEqual([0, 0, 612, 792]);
    const { text } = await extractPdf(pdf);
    const normalized = normalizeText(text);
    expect(normalized).toContain('JANE DOE Senior Software Engineer (Frontend) (+1) 555-010-0100 | jane@example.com');
    expect(normalized).toContain('Acme Studio — Senior Front-End Engineer Feb 2024 – Present');
    expect(normalized).toContain('Frontend: TypeScript · JavaScript · React · CSS');
    const ordered = ['SUMMARY', 'efficient interfaces', 'EXPERIENCE', 'modern office', 'SKILLS', 'PROJECTS', 'EDUCATION', 'CERTIFICATIONS'];
    let cursor = 0;
    for (const phrase of ordered) {
      const match = normalized.indexOf(phrase, cursor);
      expect(match, phrase).toBeGreaterThanOrEqual(cursor);
      cursor = match + phrase.length;
    }
    const { info } = await pdf.getMetadata();
    expect(info).toMatchObject({
      Title: 'Jane Doe — Resume', Author: 'Jane Doe', Subject: sampleResume.headline,
      Language: 'en-US', Keywords: expect.stringContaining('TypeScript'),
    });
  } finally {
    await task.destroy();
  }
});

test.each(fontFamilies.flatMap(fontFamily => (['Letter', 'A4'] as const).map(preset => [fontFamily, preset] as const)))(
  '%s renders ordered text and embedded links on %s',
  async (fontFamily, preset) => {
    const settings = { fontFamily, page: { preset } };
    const { instance, checkGlyphs } = renderResume(sampleResume, settings, fontRoot);
    const bytes = await (await instance.toBlob()).arrayBuffer();
    const task = getDocument({ data: bytes, useSystemFonts: false, isEvalSupported: false });
    try {
      const pdf = await task.promise;
      expect(pdf.numPages).toBe(1);
      const page = await pdf.getPage(1);
      expect(page.view[2]).toBeCloseTo(preset === 'Letter' ? 612 : 595.28, 1);
      const extracted = await extractPdf(pdf);
      expect(checkGlyphs()).toEqual([]);
      expect(checkExtraction(sampleResume, settings, extracted).passed).toBe(true);
      const text = normalizeText(extracted.text);
      const ordered = [
        'JANE DOE', sampleResume.contact.email, 'efficient interfaces', 'Acme Studio',
        'Senior Front-End Engineer', 'Feb 2024 – Present', sampleResume.experience[0].items[0],
        'Northstar Labs', 'modern office', sampleResume.experience[1].items[1], 'SKILLS',
        'TypeScript · JavaScript · React · CSS', 'Contrast Kit', 'Westbridge University',
        'Certified Accessibility Specialist',
      ];
      let cursor = 0;
      for (const phrase of ordered) {
        const match = text.indexOf(phrase, cursor);
        expect(match, phrase).toBeGreaterThanOrEqual(cursor);
        cursor = match + phrase.length;
      }
      const links: string[] = (await page.getAnnotations()).map(annotation => annotation.url);
      expect(links).toEqual(expect.arrayContaining([
        'mailto:jane@example.com', 'https://github.com/janedoe', 'https://example.com/contrast-kit',
      ]));
    } finally {
      await task.destroy();
    }
  },
);

test('detects an unsupported glyph in a loaded font face', async () => {
  const { instance, checkGlyphs } = renderResume({ ...sampleResume, summary: 'An unsupported glyph 🌸.' }, {}, fontRoot);
  await instance.toBlob();
  expect(checkGlyphs()).toContainEqual({ family: 'Carlito', role: 'summary', characters: ['🌸'] });
});

test('keeps job leads and complete bullets on a page across a long resume', async () => {
  const resume = {
    ...sampleResume,
    experience: Array.from({ length: 42 }, (_, index) => {
      const job = index + 1;
      return {
        company: `Company ${job}`,
        title: `Frontend Engineer ${job}`,
        start: '2021-01',
        end: '2024-12',
        description: `Team ${job} builds products for an international audience.`,
        items: [
          `Added ${job} accessible workflows for editors, reviewers, and publishing teams that rely on a wide range of devices and assistive technologies.`,
          `Improved ${job} navigation paths and shipped a stable release for partners.`,
        ],
      };
    }),
  };
  const { instance } = renderResume(resume, {}, fontRoot);
  const bytes = await (await instance.toBlob()).arrayBuffer();
  const task = getDocument({ data: bytes, useSystemFonts: false, isEvalSupported: false });
  try {
    const pdf = await task.promise;
    expect(pdf.numPages).toBeGreaterThanOrEqual(3);
    const extracted = await extractPdf(pdf);
    const pages = extracted.pages.map(normalizeText);
    expect(checkExtraction(resume, {}, extracted)).toMatchObject({ passed: true, missing: [], outOfOrder: [] });
    expect(pages.some(page => page.includes('EXPERIENCE Company 1 — Frontend Engineer 1'))).toBe(true);
    for (const job of resume.experience) {
      expect(pages.some(page => page.includes(normalizeText(
        `${job.company} — ${job.title} Jan 2021 – Dec 2024 ${job.description} • ${job.items[0]}`,
      ))), job.company).toBe(true);
      expect(pages.some(page => page.includes(job.items[1])), job.items[1]).toBe(true);
    }
    for (const page of pages) {
      expect(page).not.toMatch(/(?:SUMMARY|EXPERIENCE|SKILLS|PROJECTS|EDUCATION|CERTIFICATIONS)$/);
    }
  } finally {
    await task.destroy();
  }
});

test('rejects a bullet that cannot physically fit on the chosen page', async () => {
  const resume = { ...sampleResume, projects: [{ items: ['An oversized bullet ' + 'with more detail '.repeat(350)] }] };
  const { instance } = renderResume(resume, { page: { preset: 'Custom', unit: 'mm', width: 100, height: 100 } }, fontRoot);
  await expect(instance.toBlob()).rejects.toThrow('cannot fit together on one page');
});

test('flows a long summary onto later pages without clipping or orphaning its heading', async () => {
  const resume = {
    name: sampleResume.name,
    contact: sampleResume.contact,
    summary: Array.from({ length: 170 }, (_, index) => `Line ${index + 1} describes an efficient publishing workflow.`).join(' '),
  };
  const { instance } = renderResume(resume, {}, fontRoot);
  const bytes = await (await instance.toBlob()).arrayBuffer();
  const task = getDocument({ data: bytes, useSystemFonts: false, isEvalSupported: false });
  try {
    const pdf = await task.promise;
    expect(pdf.numPages).toBeGreaterThan(1);
    const extracted = await extractPdf(pdf);
    expect(normalizeText(extracted.pages[0])).toContain('SUMMARY Line 1');
    expect(normalizeText(extracted.text)).toContain(resume.summary);
  } finally {
    await task.destroy();
  }
});
