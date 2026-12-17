import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import { openPdf } from '../ats/browserPdf';
import type { CheckResult } from '../ats/checks';
import { extractPdf, type ExtractedPdf } from '../ats/extract';
import type { Settings } from '../pdf/theme';
import type { Resume } from '../schema/resume';
import type { WorkerRequest, WorkerResponse } from '../worker/protocol';

export type Snapshot = {
  id: number;
  bytes: ArrayBuffer;
  resume: Resume;
  settings: Settings;
  document: PDFDocumentProxy;
  extracted: ExtractedPdf;
  check: CheckResult;
};

type Failure = { resume: Resume; settings: Settings; message: string };

export function usePdf(resume: Resume | null, settings: Settings) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const idRef = useRef(0);

  useEffect(() => () => {
    workerRef.current?.terminate();
    workerRef.current = null;
  }, []);

  useLayoutEffect(() => {
    const id = ++idRef.current;
    if (!resume) return;
    let active = true;
    let task: PDFDocumentLoadingTask | undefined;
    let next: Omit<Snapshot, 'check'> | undefined;
    let published = false;
    let unbind: (() => void) | undefined;

    function reportError(message: string) {
      if (!active || !resume) return;
      setFailure({ resume, settings, message });
      if (task && !published) void task.destroy().catch(() => undefined);
    }

    async function receive(worker: Worker, event: MessageEvent<WorkerResponse>) {
      const result = event.data;
      if (!active || result.id !== id || !resume) return;
      if (result.type === 'error') {
        reportError(result.error);
        return;
      }
      if (result.type === 'checked') {
        if (!next) return;
        published = true;
        setSnapshot({ ...next, check: result.check });
        setFailure(null);
        return;
      }
      try {
        task = await openPdf(result.bytes);
        if (!active) {
          await task.destroy();
          return;
        }
        const document = await task.promise;
        const extracted = await extractPdf(document);
        if (!active) return;
        if (import.meta.env.DEV) console.debug(`[resume] PDF rendered in ${result.renderMs.toFixed(1)} ms`);
        next = { id, bytes: result.bytes, resume, settings, document, extracted };
        const request: WorkerRequest = { type: 'check', id, resume, settings, extracted, glyphs: result.glyphs };
        worker.postMessage(request);
      } catch (error) {
        reportError(error instanceof Error ? error.message : String(error));
      }
    }

    const timer = window.setTimeout(() => {
      try {
        const worker = workerRef.current ??= new Worker(
          new URL('../worker/render.worker.ts', import.meta.url), { type: 'module' },
        );
        const onMessage = (event: MessageEvent<WorkerResponse>) => { void receive(worker, event); };
        const onError = (event: ErrorEvent) => {
          worker.terminate();
          if (workerRef.current === worker) workerRef.current = null;
          reportError(event.message || 'The PDF worker could not start.');
        };
        worker.addEventListener('message', onMessage);
        worker.addEventListener('error', onError);
        unbind = () => {
          worker.removeEventListener('message', onMessage);
          worker.removeEventListener('error', onError);
        };
        const request: WorkerRequest = {
          type: 'render', id, resume, settings,
          fontRoot: new URL(`${import.meta.env.BASE_URL}fonts/`, document.baseURI).href,
        };
        worker.postMessage(request);
      } catch (error) {
        reportError(error instanceof Error ? error.message : String(error));
      }
    }, id === 1 ? 0 : 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
      unbind?.();
      if (task && !published) void task.destroy().catch(() => undefined);
    };
  }, [resume, settings]);

  const publishedDocument = snapshot?.document;
  useEffect(() => () => {
    if (publishedDocument) void publishedDocument.destroy().catch(() => undefined);
  }, [publishedDocument]);

  const error = failure?.resume === resume && failure.settings === settings ? failure.message : null;
  const current = snapshot?.resume === resume && snapshot.settings === settings;
  return { snapshot, error, pending: Boolean(resume && !error && !current) };
}
