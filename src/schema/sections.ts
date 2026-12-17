export const sectionNames = [
  'summary', 'experience', 'skills', 'projects', 'education', 'certifications',
] as const;

export type SectionName = typeof sectionNames[number];
