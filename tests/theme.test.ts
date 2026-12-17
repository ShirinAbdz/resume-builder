import { expect, test } from 'vitest';
import { defaultTheme, resolveTheme } from '../src/pdf/theme';
import { settingsSchema } from '../src/schema/settings';

test('resolves default, global and per-role styles in order', () => {
  expect(resolveTheme({}).text.name).toMatchObject({ fontFamily: 'Carlito', fontSize: 21, color: '#1F3B57' });
  const result = resolveTheme({
    fontFamily: 'Inter', sizeScale: 1.2, margins: { top: 20 },
    roles: { name: { fontFamily: 'Lato', fontSize: 19.5, color: '#212121' } },
  });
  expect(result.text.name).toMatchObject({ fontFamily: 'Lato', fontSize: 19.5, color: '#212121', fontWeight: 700 });
  expect(result.text.summary).toMatchObject({ fontFamily: 'Inter', fontSize: 12 });
  expect(result.margins).toEqual({ ...defaultTheme.margins, top: 20 });
});

test('validates role size increments and physical custom dimensions', () => {
  expect(settingsSchema.safeParse({ roles: { name: { fontSize: 22.25 } } }).success).toBe(false);
  expect(settingsSchema.safeParse({ page: { preset: 'Custom', unit: 'mm', width: 70, height: 210 } }).success).toBe(false);
  const page = { preset: 'Custom', unit: 'in', width: 8.5, height: 11 } as const;
  expect(resolveTheme(settingsSchema.parse({ page }))).toMatchObject({ width: 612, height: 792 });
});
