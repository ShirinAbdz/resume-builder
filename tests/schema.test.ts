import { expect, test } from 'vitest';
import { parseResume, resumeJsonSchema } from '../src/schema/resume';
import { sampleJson } from '../src/schema/sample';
import { resumeContent } from '../src/pdf/content';

test('validates the full sample and a minimal resume', () => {
  expect(parseResume(sampleJson).errors).toEqual([]);
  const result = parseResume('{"name":"Jane Doe","contact":{"email":"jane@example.com"}}');
  expect(result.errors).toEqual([]);
  expect(resumeContent(result.resume!).sections).toEqual([]);
  expect(resumeJsonSchema.required).toEqual(['name', 'contact']);
});

test('reports invalid JSON and nested validation paths', () => {
  expect(parseResume('{').errors[0].path).toBe('$');
  const result = parseResume(JSON.stringify({
    name: '', contact: { email: 'invalid' }, experience: [{ start: '2024-13' }],
    projects: [{ url: 'javascript:alert(1)' }],
  }));
  expect(result.resume).toBeNull();
  expect(result.errors.map(error => error.path)).toEqual([
    '$.name', '$.contact.email', '$.experience[0].start', '$.projects[0].url',
  ]);
});

test('warns about unknown keys and appends populated sections once', () => {
  const result = parseResume(JSON.stringify({
    name: 'Jane Doe', extra: true, contact: { email: 'jane@example.com', links: [{ custom: true }] },
    sectionOrder: ['skills', 'skills', 'education'], summary: 'Summary text',
    skills: [{ tools: ['React'] }], experience: [{}],
  }));
  expect(result.warnings.map(issue => issue.path)).toEqual(['$.extra', '$.contact.links[0].custom']);
  expect(resumeContent(result.resume!).sections.map(section => section.name)).toEqual(['skills', 'summary']);
});
