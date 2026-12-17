import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { useAtom } from 'jotai';
import { resolveTheme } from '../pdf/theme';
import { parseResume, resumeJsonSchema } from '../schema/resume';
import { sampleJson } from '../schema/sample';
import { lastUploadAtom, settingsAtom, sourceAtom } from '../state/atoms';
import { downloadBlob, downloadJson, resumeFilename } from './download';
import { Toolbar } from './Toolbar';
import { AtsPanel } from './AtsPanel';
import { SettingsPanel } from './SettingsPanel';
import { usePdf } from './usePdf';
import styles from './App.module.css';

const Editor = lazy(() => import('./Editor'));
const Preview = lazy(() => import('./Preview'));
const tabs = ['Edit', 'Preview', 'Settings'] as const;
type Tab = typeof tabs[number];
const compactLayout = window.matchMedia('(max-width: 950px)');

function subscribeCompact(change: () => void) {
  compactLayout.addEventListener('change', change);
  return () => compactLayout.removeEventListener('change', change);
}

export default function App() {
  const [source, setSource] = useAtom(sourceAtom);
  const [lastUpload, setLastUpload] = useAtom(lastUploadAtom);
  const [settings] = useAtom(settingsAtom);
  const [tab, setTab] = useState<Tab>('Edit');
  const compact = useSyncExternalStore(subscribeCompact, () => compactLayout.matches);
  const tabButtons = useRef<Array<HTMLButtonElement | null>>([]);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState('');
  const interaction = useRef(0);
  const parsed = useMemo(() => parseResume(source), [source]);
  const { snapshot, pending, error } = usePdf(parsed.resume, settings);
  const pageSize = resolveTheme(snapshot?.settings ?? settings).page.preset;

  const changeSource = useCallback((value: string) => {
    interaction.current += 1;
    setFileError('');
    setSource(value);
  }, [setSource]);

  const upload = useCallback(async (file: File) => {
    const id = ++interaction.current;
    if (!/\.json$/i.test(file.name)) {
      setFileError('Choose a file with the .json extension.');
      return;
    }
    try {
      const content = (await file.text()).replace(/^\uFEFF/, '');
      if (id === interaction.current) {
        setLastUpload({ name: file.name, source: content });
        changeSource(content);
        setTab('Edit');
      }
    } catch {
      if (id === interaction.current) setFileError(`Could not read ${file.name}.`);
    }
  }, [changeSource, setLastUpload]);

  useEffect(() => {
    let dragDepth = 0;
    function enter(event: DragEvent) {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      dragDepth += 1;
      setDragging(true);
    }
    function over(event: DragEvent) {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    }
    function leave() {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) setDragging(false);
    }
    function drop(event: DragEvent) {
      dragDepth = 0;
      setDragging(false);
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      const files = Array.from(event.dataTransfer.files);
      const file = files.find(item => /\.json$/i.test(item.name)) ?? files[0];
      if (file) void upload(file);
    }
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [upload]);

  const errors = [...parsed.errors, ...(fileError ? [{ path: '', message: fileError }] : [])];
  const previewNote = parsed.errors.length || error
    ? snapshot ? 'Showing the last valid PDF' : error ? 'Could not generate the PDF.' : 'Enter valid JSON to generate a PDF.'
    : pending ? 'Generating PDF…' : '';
  const count = snapshot?.document.numPages;


  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setTab(tabs[next]);
    tabButtons.current[next]?.focus();
  }

  return (
    <div className={styles.app}>
      <Toolbar
        onUpload={upload} onSample={() => changeSource(sampleJson)} status={<AtsPanel snapshot={snapshot} pending={pending} stale={Boolean(previewNote)} />}
        ready={Boolean(snapshot)} onDownload={() => {
          if (snapshot) downloadBlob(new Blob([snapshot.bytes], { type: 'application/pdf' }), resumeFilename(snapshot.resume.name));
        }}
      />
      {compact && (
        <div className={styles.tabs} role="tablist" aria-label="Workspace">
          {tabs.map((name, index) => (
            <button type="button" key={name} id={`tab-${name}`} role="tab" aria-selected={tab === name}
              aria-controls={`panel-${name}`} tabIndex={tab === name ? 0 : -1}
              ref={button => { tabButtons.current[index] = button; }}
              onClick={() => setTab(name)} onKeyDown={event => moveTab(event, index)}>
              {name}
            </button>
          ))}
        </div>
      )}
      <main className={styles.workspace} data-settings={settingsOpen ? 'open' : 'closed'} data-tab={tab}>
        <section id="panel-Edit" className={styles.editor} role={compact ? 'tabpanel' : undefined}
          aria-labelledby={compact ? 'tab-Edit' : 'editor-heading'}>
          <div className={styles.panelHeading}>
            <div className={styles.panelTitle}>
              <span className={styles.codeIcon} aria-hidden="true">{'{ }'}</span>
              <h2 id="editor-heading">JSON editor</h2>
            </div>
            <span className={styles.editorBadge} data-state={parsed.errors.length ? 'error' : 'ready'}>
              <span className={styles.dot} />{parsed.errors.length ? 'Invalid JSON' : 'Valid JSON'}
            </span>
          </div>
          {Boolean(errors.length || parsed.warnings.length) && (
            <div className={styles.issues} aria-live="polite">
              {errors.length > 0 && <ul className={styles.errorList}>{errors.map(({ path, message }, index) => (
                <li key={index}>{path && <code>{path}</code>}{message}</li>
              ))}</ul>}
              {parsed.warnings.length > 0 && <ul className={styles.warningList}>{parsed.warnings.map(({ path, message }) => (
                <li key={path}><code>{path}</code>{message}</li>
              ))}</ul>}
            </div>
          )}
          <Suspense fallback={<div className={styles.codeHost} />}>
            <Editor source={source} onChange={changeSource} />
          </Suspense>
          <div className={styles.editorFooter}>
            {lastUpload ? (
              <button type="button" className={styles.restoreUpload} onClick={() => changeSource(lastUpload.source)}>
                Restore {lastUpload.name}
              </button>
            ) : <span>Drop a JSON file anywhere</span>}
            <button type="button" onClick={() => downloadJson(resumeJsonSchema, 'resume.schema.json')}>Download JSON Schema</button>
          </div>
        </section>

        <section id="panel-Preview" className={styles.preview} role={compact ? 'tabpanel' : undefined}
          aria-labelledby={compact ? 'tab-Preview' : 'preview-heading'}>
          <div className={styles.panelHeading}>
            <div className={styles.panelTitle}>
              <span className={styles.pageIcon} aria-hidden="true" />
              <h2 id="preview-heading">PDF preview</h2>
            </div>
            <div className={styles.previewActions}>
              <span className={styles.paperTag}>{pageSize}{count ? ` · ${count} ${count === 1 ? 'page' : 'pages'}` : ''}</span>
              <button
                type="button" className={`${styles.settingsToggle} ${settingsOpen ? styles.toggleOpen : ''}`}
                onClick={() => setSettingsOpen(value => !value)}
                aria-expanded={settingsOpen} aria-controls="panel-Settings" aria-label="Toggle settings"
              ><span aria-hidden="true">☷</span></button>
            </div>
          </div>
          {snapshot && previewNote && <div className={styles.previewNote} role="status">{previewNote}</div>}
          {error && <div className={styles.previewNote} role="alert">{error}</div>}
          <Suspense fallback={<div className={styles.previewScroll}><div className={styles.emptyPreview}>Loading preview…</div></div>}>
            <Preview key={snapshot?.id ?? 'empty'} pdf={snapshot?.document ?? null} fallback={previewNote || 'Waiting for PDF…'} />
          </Suspense>
        </section>

        <aside id="panel-Settings" className={styles.settings} role={compact ? 'tabpanel' : undefined}
          aria-labelledby={compact ? 'tab-Settings' : 'settings-heading'}>
          <div className={styles.panelHeading}>
            <div className={styles.panelTitle}>
              <span className={styles.settingsIcon} aria-hidden="true">☷</span>
              <h2 id="settings-heading">Settings</h2>
            </div>
          </div>
          <SettingsPanel />
        </aside>
      </main>
      {dragging && <div className={styles.dropOverlay}><div>Drop your resume JSON</div></div>}
    </div>
  );
}
