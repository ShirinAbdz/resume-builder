import { useId, useRef, useState, type ReactNode } from 'react';
import { useAtom } from 'jotai';
import {
  defaultTheme, dimensionBounds, fontFamilies, pagePresets, resolveTheme, roleLabels, roles, settingRanges,
  type CustomPage, type FontFamily, type PageSettings, type Role, type RoleOverride, type Settings,
} from '../pdf/theme';
import { jsonPath } from '../schema/resume';
import { settingsSchema } from '../schema/settings';
import { settingsAtom } from '../state/atoms';
import { downloadJson } from './download';
import styles from './SettingsPanel.module.css';

type Bounds = { min: number; max: number; step: number };

function NumberField({ label, value, bounds, onChange, strictStep }: {
  label: string;
  value: number;
  bounds: Bounds;
  onChange: (value: number) => void;
  strictStep?: boolean;
}) {
  const hint = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const { min, max, step } = bounds;
  function valid(text: string) {
    const number = Number(text);
    return text.trim() !== '' && number >= min && number <= max
      && (!strictStep || Number.isInteger(number / step));
  }
  const invalid = draft !== null && !valid(draft);

  return (
    <label className={styles.field}>
      <span>{label}</span>
      <input
        type="number" aria-label={label} value={draft ?? value} min={min} max={max} step={step}
        aria-invalid={invalid || undefined} aria-describedby={invalid ? hint : undefined}
        onBlur={() => setDraft(null)}
        onChange={event => {
          const value = event.currentTarget.value;
          setDraft(value);
          if (valid(value)) onChange(Number(value));
        }}
      />
      {invalid && <small id={hint} className={styles.invalid}>Use {min}–{max}{strictStep ? ` in steps of ${step}` : ''}.</small>}
    </label>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={styles.field}><span>{label}</span>{children}</label>;
}

function FontOptions() {
  return fontFamilies.map(font => <option key={font} value={font}>{font}</option>);
}

function switchUnit(page: CustomPage, unit: CustomPage['unit']): CustomPage {
  if (page.unit === unit) return page;
  const factor = unit === 'in' ? 1 / 25.4 : 25.4;
  const { min, max } = dimensionBounds[unit];
  const convert = (value: number) => Math.min(max, Math.max(min, Math.round(value * factor * 100) / 100));
  return { preset: 'Custom', unit, width: convert(page.width), height: convert(page.height) };
}

const customDefault: CustomPage = { preset: 'Custom', unit: 'mm', width: 215.9, height: 279.4 };

export function SettingsPanel() {
  const [settings, setSettings] = useAtom(settingsAtom);
  const [role, setRole] = useState<Role>('name');
  const [importStatus, setImportStatus] = useState({ message: '', error: false });
  const inputRef = useRef<HTMLInputElement>(null);
  const importId = useRef(0);
  const theme = resolveTheme(settings);
  const currentRole = theme.text[role];
  const override = settings.roles?.[role];
  const page = theme.page;
  const savedCustom = useRef<CustomPage>(page.preset === 'Custom' ? page : customDefault);

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings(previous => ({ ...previous, [key]: value }));
  }

  function updateRole(value?: Partial<RoleOverride>) {
    setSettings(previous => {
      const updated = value ? { ...previous.roles?.[role], ...value } : undefined;
      const fields = updated && Object.values(updated).some(item => item !== undefined) ? updated : undefined;
      const overrides = { ...previous.roles, [role]: fields };
      return { ...previous, roles: Object.values(overrides).some(Boolean) ? overrides : undefined };
    });
  }

  function setPage(value: PageSettings) {
    if (value.preset === 'Custom') savedCustom.current = value;
    update('page', value.preset === defaultTheme.page.preset ? undefined : value);
  }

  async function importSettings(file: File) {
    const id = ++importId.current;
    try {
      const input: unknown = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
      if (id !== importId.current) return;
      const result = settingsSchema.safeParse(input);
      if (!result.success) {
        const first = result.error.issues[0];
        setImportStatus({ error: true, message: `${jsonPath(first.path)} ${first.message}` });
        return;
      }
      if (result.data.page?.preset === 'Custom') savedCustom.current = result.data.page;
      setSettings(result.data);
      setImportStatus({ error: false, message: 'Settings imported.' });
    } catch {
      if (id === importId.current) setImportStatus({ error: true, message: 'Choose a valid settings JSON file.' });
    }
  }

  return (
    <div className={styles.panel}>
      <section className={styles.group} aria-labelledby="page-settings">
        <h3 id="page-settings">Page layout</h3>
        <Field label="Page size">
          <select aria-label="Page size" value={page.preset} onChange={event => {
            const preset = event.currentTarget.value as PageSettings['preset'];
            setPage(preset === 'Custom' ? savedCustom.current : { preset });
          }}>
            {[...Object.keys(pagePresets), 'Custom'].map(preset => <option key={preset}>{preset}</option>)}
          </select>
        </Field>
        {page.preset === 'Custom' && (
          <>
            <Field label="Page units">
              <select aria-label="Page units" value={page.unit} onChange={event => setPage(switchUnit(page, event.currentTarget.value as CustomPage['unit']))}>
                <option value="mm">Millimeters (mm)</option>
                <option value="in">Inches (in)</option>
              </select>
            </Field>
            <div className={styles.columns} key={page.unit}>
              <NumberField label={`Width (${page.unit})`} value={page.width} bounds={dimensionBounds[page.unit]} onChange={width => setPage({ ...page, width })} />
              <NumberField label={`Height (${page.unit})`} value={page.height} bounds={dimensionBounds[page.unit]} onChange={height => setPage({ ...page, height })} />
            </div>
          </>
        )}
        <NumberField label="Section spacing (pt)" value={theme.sectionSpacing} bounds={settingRanges.sectionSpacing}
          onChange={value => update('sectionSpacing', value === defaultTheme.sectionSpacing ? undefined : value)} />
        <details className={styles.margins}>
          <summary>Margins (pt)</summary>
          <div className={styles.columns}>
            {(['top', 'right', 'bottom', 'left'] as const).map(side => (
              <NumberField key={side} label={side[0].toUpperCase() + side.slice(1)} value={theme.margins[side]}
                bounds={settingRanges.margin} onChange={value => {
                  const margin = value === defaultTheme.margins[side] ? undefined : value;
                  const margins = { ...settings.margins, [side]: margin };
                  update('margins', Object.values(margins).some(item => item !== undefined) ? margins : undefined);
                }} />
            ))}
          </div>
        </details>
        <label className={styles.check}>
          <span>Divider rules</span>
          <input type="checkbox" checked={theme.rules}
            onChange={event => update('rules', event.currentTarget.checked === defaultTheme.rules ? undefined : event.currentTarget.checked)} />
        </label>
      </section>
      <section className={styles.group} aria-labelledby="typography-settings">
        <h3 id="typography-settings">Typography</h3>
        <Field label="Base font">
          <select aria-label="Base font" value={theme.fontFamily} onChange={event => {
            const family = event.currentTarget.value as FontFamily;
            update('fontFamily', family === defaultTheme.fontFamily ? undefined : family);
          }}><FontOptions /></select>
        </Field>
        <div className={styles.columns}>
          <NumberField label="Size scale" value={theme.sizeScale} bounds={settingRanges.sizeScale}
            onChange={value => update('sizeScale', value === defaultTheme.sizeScale ? undefined : value)} />
          <NumberField label="Line height" value={currentRole.lineHeight} bounds={settingRanges.lineHeight}
            onChange={value => update('lineHeight', value === defaultTheme.lineHeight ? undefined : value)} />
        </div>
      </section>
      <section className={styles.group} aria-labelledby="role-settings">
        <div className={styles.groupTitle}>
          <h3 id="role-settings">Text roles</h3>
          <button type="button" className={styles.textButton} disabled={!override} onClick={() => updateRole()}>Reset role</button>
        </div>
        <Field label="Text role">
          <select aria-label="Text role" value={role} onChange={event => setRole(event.currentTarget.value as Role)}>
            {roles.map(item => <option key={item} value={item}>{roleLabels[item]}</option>)}
          </select>
        </Field>
        <div className={styles.roleCard}>
          <Field label="Role font">
            <select aria-label="Role font" value={override?.fontFamily ?? ''} onChange={event => updateRole({
              fontFamily: (event.currentTarget.value || undefined) as FontFamily | undefined,
            })}>
              <option value="">Base font ({theme.fontFamily})</option>
              <FontOptions />
            </select>
          </Field>
          <div className={styles.columns}>
            <NumberField key={role} label={`${roleLabels[role]} size (pt)`} value={currentRole.fontSize}
              bounds={settingRanges.roleSize} strictStep onChange={fontSize => updateRole({ fontSize })} />
            <label className={styles.field}>
              <span>Color</span>
              <span className={styles.colorControl}>
                <input type="color" aria-label={`${roleLabels[role]} color`} value={currentRole.color}
                  onChange={event => updateRole({ color: event.currentTarget.value })} />
                <span aria-hidden="true">{currentRole.color.toUpperCase()}</span>
              </span>
            </label>
          </div>
        </div>
      </section>
      <section className={styles.group} aria-labelledby="settings-file">
        <div className={styles.groupTitle}>
          <h3 id="settings-file">Settings file</h3>
          <button type="button" className={styles.textButton} onClick={() => {
            importId.current += 1;
            savedCustom.current = customDefault;
            setSettings({});
            setImportStatus({ error: false, message: 'Settings reset.' });
          }}>Reset all</button>
        </div>
        <div className={styles.columns}>
          <input ref={inputRef} aria-label="Import settings JSON" type="file" accept=".json,application/json" hidden
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              if (file) void importSettings(file);
              event.currentTarget.value = '';
            }} />
          <button type="button" className={styles.fileButton} onClick={() => inputRef.current?.click()}>Import JSON</button>
          <button type="button" className={styles.fileButton} onClick={() => downloadJson(settings, 'resume-settings.json')}>Export JSON</button>
        </div>
        {importStatus.message && <p className={importStatus.error ? styles.invalid : styles.feedback} role="status">{importStatus.message}</p>}
      </section>
    </div>
  );
}
