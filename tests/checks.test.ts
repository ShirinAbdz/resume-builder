import { expect, test } from 'vitest';
import { checkExtraction } from '../src/ats/checks';
import type { Resume } from '../src/schema/resume';

const resume: Resume = {
  name: 'Jane Doe',
  contact: { email: 'jane@example.com', phone: '555-0101' },
  experience: [{ company: 'Acme', title: 'Engineer', start: '2024-02', end: null, items: ['Improved 7 screens.'] }],
  skills: [{ stack: 'Web', tools: ['React', 'CSS'] }],
};

const correct = 'JANE DOE\n555-0101 | jane@example.com\nEXPERIENCE\nAcme — Engineer  Feb 2024 – Present\n• Improved 7 screens.\nSKILLS\nWeb: React · CSS';

test('normalizes whitespace and accepts content in reading order', () => {
  expect(checkExtraction(resume, {}, { text: correct, pages: [correct] })).toEqual({
    passed: true, missing: [], outOfOrder: [], warnings: [],
  });
});

test('reports individual missing skills and incorrect order', () => {
  const text = correct.replace('React · CSS', 'React').replace('Acme — Engineer', 'Engineer — Acme');
  const result = checkExtraction(resume, {}, { text, pages: [text] });
  expect(result.passed).toBe(false);
  expect(result.missing).toContain('CSS');
  expect(result.outOfOrder).toContain('Engineer');
});

test('keeps content and layout warnings non-blocking', () => {
  const resume: Resume = {
    name: 'Jane Doe', contact: { email: 'jane@example.com' },
    experience: [{ items: ['Prepared review reports for distribution.'] }],
  };
  const page = 'JANE DOE\njane@example.com\nEXPERIENCE\n• Prepared review\nreports for\ndistribution.';
  const result = checkExtraction(resume, { roles: { bullet: { fontSize: 8 } } }, { text: page, pages: [page, '', ''] },
    [{ family: 'Carlito', role: 'bullet', characters: ['🌸'] }]);
  expect(result.passed).toBe(true);
  expect(result.warnings).toHaveLength(6);
  expect(result.warnings.join(' ')).toContain('spans 3 lines');
  expect(result.warnings.join(' ')).toContain('U+1F338');
});
