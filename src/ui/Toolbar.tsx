import { useRef, type ReactNode } from 'react';
import styles from './App.module.css';

export function Toolbar({ onUpload, onSample, onDownload, status, ready }: {
  onUpload: (file: File) => void;
  onSample: () => void;
  onDownload: () => void;
  status: ReactNode;
  ready: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <header className={styles.topbar}>
      <div className={styles.identity}>
        <span className={styles.logo} aria-hidden="true"><i /></span>
        <div>
          <h1>Resume Builder</h1>
          <p>JSON to resume PDF</p>
        </div>
      </div>
      <div className={styles.actions}>
        {status}
        <input ref={inputRef} aria-label="Upload resume JSON" type="file" accept=".json,application/json" hidden onChange={event => {
          const file = event.currentTarget.files?.[0];
          if (file) onUpload(file);
          event.currentTarget.value = '';
        }} />
        <button type="button" className={styles.button} onClick={() => inputRef.current?.click()}>Upload JSON</button>
        <button type="button" className={styles.button} onClick={onSample}>Load sample</button>
        <button type="button" className={`${styles.button} ${styles.primary}`} onClick={onDownload} disabled={!ready}>
          Download PDF
        </button>
      </div>
    </header>
  );
}
