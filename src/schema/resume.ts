import { z } from 'zod';

import { sectionNames } from './sections';

const text = z.string().trim();
const requiredText = (message: string) => text.min(1, message);
const month = text.regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM with a month from 01 to 12.');
const yearOrMonth = text.regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, 'Use YYYY or YYYY-MM.');
const webUrl = text.regex(/^https?:\/\//i, 'Enter an HTTP or HTTPS URL.')
  .url('Enter a valid URL.');
const items = z.array(text).optional();

const experienceSchema = z.object({
  company: text.optional(),
  title: text.optional(),
  start: month.optional(),
  end: month.nullable().optional(),
  location: text.optional(),
  description: text.optional(),
  items,
});

export const resumeSchema = z.object({
  name: requiredText('Enter your name.'),
  headline: text.optional(),
  contact: z.object({
    phone: text.optional(),
    email: text.email('Enter a valid email address.'),
    location: text.optional(),
    links: z.array(z.object({ label: text.optional(), url: webUrl.optional() })).optional(),
    languages: z.array(text).optional(),
  }, { error: 'Enter a contact object with an email address.' }),
  summary: text.optional(),
  experience: z.array(experienceSchema).optional(),
  skills: z.array(z.object({ stack: text.optional(), tools: z.array(text).optional() })).optional(),
  projects: z.array(z.object({
    name: text.optional(), url: webUrl.optional(), description: text.optional(), items,
  })).optional(),
  education: z.array(z.object({
    school: text.optional(), degree: text.optional(),
    start: yearOrMonth.optional(), end: yearOrMonth.optional(), items,
  })).optional(),
  certifications: z.array(z.object({
    name: text.optional(), issuer: text.optional(), date: yearOrMonth.optional(),
  })).optional(),
  sectionOrder: z.array(z.enum(sectionNames)).optional(),
});

export type Resume = z.infer<typeof resumeSchema>;
export const resumeJsonSchema = z.toJSONSchema(resumeSchema, {
  target: 'draft-2020-12',
  io: 'input',
});
resumeJsonSchema.title = 'Resume';
resumeJsonSchema.description = 'Single-column resume data. Include a name and a contact email.';

type Path = readonly PropertyKey[];
export type JsonIssue = { path: string; message: string };

export function jsonPath(path: Path) {
  return path.reduce<string>((result, segment) => {
    if (typeof segment === 'number') return `${result}[${segment}]`;
    const key = String(segment);
    return /^[a-zA-Z_$][\w$]*$/.test(key)
      ? `${result}.${key}`
      : `${result}[${JSON.stringify(key)}]`;
  }, '$');
}

type SchemaNode = NonNullable<typeof resumeJsonSchema.properties>[string];

function unknownKeys(value: unknown, shape: SchemaNode, path: Path = []): JsonIssue[] {
  if (typeof shape === 'boolean') return [];
  if (Array.isArray(value) && shape.items && !Array.isArray(shape.items)) {
    const itemShape = shape.items;
    return value.flatMap((item, index) => unknownKeys(item, itemShape, [...path, index]));
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) || !shape.properties) return [];
  const properties = shape.properties;
  return Object.entries(value).flatMap(([key, child]) => {
    const childPath = [...path, key];
    return Object.hasOwn(properties, key)
      ? unknownKeys(child, properties[key], childPath)
      : [{ path: jsonPath(childPath), message: 'Unknown field. It won’t appear in the PDF.' }];
  });
}

export function parseResume(source: string) {
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch (error) {
    return {
      resume: null,
      errors: [{ path: '$', message: error instanceof SyntaxError ? error.message : 'Enter valid JSON.' }],
      warnings: [],
    };
  }
  const parsed = resumeSchema.safeParse(data);
  return {
    resume: parsed.success ? parsed.data : null,
    errors: parsed.success ? [] : parsed.error.issues.map(issue => ({
      path: jsonPath(issue.path), message: issue.message,
    })),
    warnings: unknownKeys(data, resumeJsonSchema),
  };
}
