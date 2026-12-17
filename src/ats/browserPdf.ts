import type { PDFDocumentLoadingTask, PDFWorker } from 'pdfjs-dist';

let engine: Promise<{ pdfjs: typeof import('pdfjs-dist'); worker: PDFWorker }> | undefined;

export async function openPdf(bytes: ArrayBuffer): Promise<PDFDocumentLoadingTask> {
  const { pdfjs, worker } = await (engine ??= import('pdfjs-dist').then(pdfjs => ({
    pdfjs,
    worker: pdfjs.PDFWorker.create({
      port: new Worker(new URL('./pdfjs.worker.ts', import.meta.url), { type: 'module' }),
    }),
  })));
  return pdfjs.getDocument({
    data: bytes.slice(0),
    worker,
    useSystemFonts: false,
    disableFontFace: true,
    isEvalSupported: false,
  });
}
