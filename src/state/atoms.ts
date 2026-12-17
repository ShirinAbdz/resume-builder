import { atomWithStorage, createJSONStorage } from 'jotai/utils';
import { sampleJson } from '../schema/sample';
import { settingsSchema, type Settings } from '../schema/settings';

const storage = createJSONStorage<unknown>(() => ({
  getItem(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
  },
  setItem(key, value) {
    try { window.localStorage.setItem(key, value); } catch { /* The in-memory atom still updates. */ }
  },
  removeItem(key) {
    try { window.localStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
  },
}));

function validatedStorage<T>(valid: (value: unknown) => value is T) {
  function read(value: unknown, fallback: T) {
    return valid(value) ? value : fallback;
  }
  return {
    getItem: (key: string, fallback: T) => read(storage.getItem(key, fallback), fallback),
    setItem: (key: string, value: T) => storage.setItem(key, value),
    removeItem: storage.removeItem,
    subscribe: (key: string, callback: (value: T) => void, fallback: T) =>
      storage.subscribe?.(key, value => callback(read(value, fallback)), fallback),
  };
}

export const sourceAtom = atomWithStorage('resume-builder.source.v1', sampleJson,
  validatedStorage((value): value is string => typeof value === 'string'),
  { getOnInit: true },
);

type LastUpload = { name: string; source: string };

export const lastUploadAtom = atomWithStorage<LastUpload | null>('resume-builder.last-upload.v1', null,
  validatedStorage((value): value is LastUpload | null =>
    value === null || (
      typeof value === 'object' && 'name' in value && typeof value.name === 'string'
      && 'source' in value && typeof value.source === 'string'
    ),
  ),
  { getOnInit: true },
);

export const settingsAtom = atomWithStorage<Settings>('resume-builder.settings.v1', {},
  validatedStorage((value): value is Settings => settingsSchema.safeParse(value).success),
  { getOnInit: true },
);
