import type { Settings } from '../schema/settings';
export type { Settings, PageSettings, CustomPage, RoleOverride } from '../schema/settings';

export const fontAssets = {
  Carlito: { folder: 'carlito', extension: 'ttf' },
  Inter: { folder: 'inter', extension: 'woff' },
  'Source Sans 3': { folder: 'sourcesans3', extension: 'ttf' },
  Lato: { folder: 'lato', extension: 'ttf' },
  'Source Serif 4': { folder: 'sourceserif4', extension: 'woff' },
  'EB Garamond': { folder: 'ebgaramond', extension: 'woff' },
} as const;
export type FontFamily = keyof typeof fontAssets;
export const fontFamilies = Object.keys(fontAssets) as FontFamily[];
const ptPerMm = 72 / 25.4;

export const roleLabels = {
  name: 'Name',
  headline: 'Headline',
  contact: 'Contact details',
  sectionHeading: 'Section heading',
  summary: 'Summary',
  company: 'Company',
  jobTitle: 'Job title',
  dates: 'Dates',
  jobDescription: 'Job description',
  bullet: 'Bullet',
  skillStack: 'Skill stack',
  skillTools: 'Skill tools',
} as const;
export type Role = keyof typeof roleLabels;
export const roles = Object.keys(roleLabels) as Role[];

type RoleStyle = {
  fontSize: number;
  color: string;
  fontWeight: 400 | 700;
  fontStyle: 'normal' | 'italic';
};

const blue = '#1F3B57';
const ink = '#222222';
const secondary = '#555555';

const roleStyle = (
  fontSize: number, color = ink, fontWeight: RoleStyle['fontWeight'] = 400,
  fontStyle: RoleStyle['fontStyle'] = 'normal',
): RoleStyle => ({ fontSize, color, fontWeight, fontStyle });

export const defaultTheme = {
  fontFamily: 'Carlito' as FontFamily,
  sizeScale: 1,
  lineHeight: 1.16,
  sectionSpacing: 8,
  margins: { top: 28, right: 31, bottom: 28, left: 31 },
  rules: true,
  page: { preset: 'Letter' } as const,
  colors: { email: '#1155CC', link: blue, rule: '#A8B5C2' },
  roles: {
    name: roleStyle(21, blue, 700),
    headline: roleStyle(12),
    contact: roleStyle(9.5, secondary),
    sectionHeading: roleStyle(11, blue, 700),
    summary: roleStyle(10),
    company: roleStyle(10.5, ink, 700),
    jobTitle: roleStyle(10.5, ink, 400, 'italic'),
    dates: roleStyle(10, secondary),
    jobDescription: roleStyle(9.5, secondary, 400, 'italic'),
    bullet: roleStyle(10),
    skillStack: roleStyle(10, ink, 700),
    skillTools: roleStyle(10),
  },
};

export const pagePresets = {
  Letter: [612, 792],
  A4: [210 * ptPerMm, 297 * ptPerMm],
  Legal: [612, 1008],
} as const;

export const dimensionBounds = {
  mm: { min: 100, max: 500, step: 0.1 },
  in: { min: 3.94, max: 19.68, step: 0.01 },
} as const;

export const settingRanges = {
  sizeScale: { min: 0.6, max: 1.6, step: 0.05 },
  lineHeight: { min: 1, max: 1.8, step: 0.01 },
  sectionSpacing: { min: 0, max: 30, step: 0.5 },
  margin: { min: 0, max: 90, step: 0.5 },
  roleSize: { min: 6, max: 32, step: 0.5 },
} as const;

export function resolveTheme(settings: Settings) {
  const page = settings.page ?? defaultTheme.page;
  const [width, height] = page.preset === 'Custom'
    ? [page.width, page.height].map(value => value * (page.unit === 'in' ? 72 : ptPerMm))
    : pagePresets[page.preset];
  const sizeScale = settings.sizeScale ?? defaultTheme.sizeScale;
  const fontFamily = settings.fontFamily ?? defaultTheme.fontFamily;
  const lineHeight = settings.lineHeight ?? defaultTheme.lineHeight;
  const text = Object.fromEntries(roles.map(role => {
    const base = defaultTheme.roles[role];
    return [role, {
      ...base,
      fontFamily,
      fontSize: Math.round(base.fontSize * sizeScale * 100) / 100,
      lineHeight,
      ...settings.roles?.[role],
      linkColor: settings.roles?.[role]?.color,
    }];
  })) as Record<Role, RoleStyle & { fontFamily: FontFamily; lineHeight: number; linkColor?: string }>;

  return {
    page, width, height, sizeScale, fontFamily, text,
    sectionSpacing: settings.sectionSpacing ?? defaultTheme.sectionSpacing,
    margins: { ...defaultTheme.margins, ...settings.margins },
    rules: settings.rules ?? defaultTheme.rules,
    colors: defaultTheme.colors,
  };
}

export type ResolvedTheme = ReturnType<typeof resolveTheme>;
