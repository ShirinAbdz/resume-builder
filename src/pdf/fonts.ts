import { Font } from '@react-pdf/renderer';
import { fontAssets, type FontFamily } from './theme';

const registered = new Map<FontFamily, string>();
const faces = [
  ['regular', 400, 'normal'],
  ['bold', 700, 'normal'],
  ['italic', 400, 'italic'],
  ['bold-italic', 700, 'italic'],
] as const;

Font.registerHyphenationCallback(word => [word]);

export function registerFonts(families: Iterable<FontFamily>, fontRoot: string) {
  for (const family of new Set(families)) {
    if (registered.get(family) === fontRoot) continue;
    if (registered.has(family)) throw new Error(`The font source changed for ${family}.`);
    const { folder, extension } = fontAssets[family];
    Font.register({
      family,
      fonts: faces.map(([file, fontWeight, fontStyle]) => ({
        src: `${fontRoot}${folder}/${file}.${extension}`,
        fontWeight, fontStyle,
      })),
    });
    registered.set(family, fontRoot);
  }
}
