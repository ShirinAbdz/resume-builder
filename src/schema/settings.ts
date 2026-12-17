import { z } from 'zod';
import { dimensionBounds, fontFamilies, roles, settingRanges } from '../pdf/theme';

const fontFamily = z.enum(fontFamilies);

const customPageSchema = z.strictObject({
  preset: z.literal('Custom'),
  unit: z.enum(['mm', 'in']),
  width: z.number(),
  height: z.number(),
}).superRefine((page, context) => {
  const { min, max } = dimensionBounds[page.unit];
  for (const axis of ['width', 'height'] as const) {
    if (page[axis] >= min && page[axis] <= max) continue;
    context.addIssue({
      code: 'custom', path: [axis], message: `Enter a value from ${min} to ${max} ${page.unit}.`,
    });
  }
});
const pageSchema = z.discriminatedUnion('preset', [
  z.strictObject({ preset: z.enum(['Letter', 'A4', 'Legal']) }),
  customPageSchema,
]);

function bounded({ min, max }: { min: number; max: number }) {
  return z.number().min(min).max(max);
}

const roleOverride = z.strictObject({
  fontFamily: fontFamily.optional(),
  fontSize: bounded(settingRanges.roleSize).multipleOf(0.5).optional(),
  color: z.string().regex(/^#[\da-f]{6}$/i, 'Enter a six-digit hex color.').optional(),
});

export const settingsSchema = z.strictObject({
  fontFamily: fontFamily.optional(),
  sizeScale: bounded(settingRanges.sizeScale).optional(),
  lineHeight: bounded(settingRanges.lineHeight).optional(),
  sectionSpacing: bounded(settingRanges.sectionSpacing).optional(),
  margins: z.partialRecord(z.enum(['top', 'right', 'bottom', 'left']), bounded(settingRanges.margin)).optional(),
  rules: z.boolean().optional(),
  page: pageSchema.optional(),
  roles: z.partialRecord(z.enum(roles), roleOverride).optional(),
});
export type Settings = z.infer<typeof settingsSchema>;
export type PageSettings = NonNullable<Settings['page']>;
export type CustomPage = Extract<PageSettings, { preset: 'Custom' }>;
export type RoleOverride = z.infer<typeof roleOverride>;
