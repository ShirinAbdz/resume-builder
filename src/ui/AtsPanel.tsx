import { useRef } from 'react';
import type { Snapshot } from './usePdf';
import styles from './App.module.css';

export function AtsPanel({ snapshot, pending, stale }: {
  snapshot: Snapshot | null;
  pending: boolean;
  stale: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const check = snapshot?.check;
  const label = pending
    ? 'Checking extraction…'
    : check ? check.passed ? 'Extraction passed' : 'Extraction failed' : 'Extraction check';
  const warningCount = !pending && check ? check.warnings.length : 0;
  return (
    <>
      <button
        type="button" className={styles.status} data-state={pending || !check ? 'pending' : check.passed ? 'ready' : 'error'}
        aria-haspopup="dialog" aria-controls="ats-dialog" onClick={() => dialog.current?.showModal()}
      >
        <span className={styles.dot} aria-hidden="true" />
        <span aria-live="polite">{label}{warningCount ? ` · ${warningCount} ${warningCount === 1 ? 'warning' : 'warnings'}` : ''}</span>
      </button>
      <dialog ref={dialog} className={styles.atsDialog} id="ats-dialog" aria-labelledby="ats-heading"
        onClick={event => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
            event.currentTarget.close();
          }
        }}>
        <div className={styles.dialogHeader}>
          <div>
            <h2 id="ats-heading">Extraction check</h2>
            <p>Checks the text PDF.js reads from this PDF.</p>
          </div>
          <button type="button" className={styles.button} onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <div className={styles.dialogContent}>
          {!check ? (
            <p>{pending ? 'Checking the first PDF…' : 'Generate a PDF to check its extracted text.'}</p>
          ) : (
            <>
              {stale && <p className={styles.atsStale}>Results for the PDF currently shown in the preview.</p>}
              <p className={check.passed ? styles.checkPass : styles.checkFail}>
                {check.passed ? 'Pass. Expected text appears in reading order.' : 'Fail. Some text is missing or out of order.'}
              </p>
              {check.missing.length > 0 && <FindingList heading="Missing text" entries={check.missing} />}
              {check.outOfOrder.length > 0 && <FindingList heading="Text out of order" entries={check.outOfOrder} />}
              {check.warnings.length > 0 && <FindingList heading="Warnings" entries={check.warnings} />}
              <details className={styles.extracted}>
                <summary>View extracted text</summary>
                <pre>{snapshot.extracted.text}</pre>
              </details>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}

function FindingList({ heading, entries }: { heading: string; entries: string[] }) {
  return (
    <section className={styles.findings}>
      <h3>{heading}</h3>
      <ul>{entries.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
    </section>
  );
}
