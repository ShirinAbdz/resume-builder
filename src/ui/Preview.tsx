import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import styles from './App.module.css';

type LinkOverlay = { href: string; left: number; top: number; width: number; height: number };

function safeLink(url: unknown) {
  if (typeof url !== 'string') return null;
  try {
    const parsed = new URL(url);
    return ['https:', 'http:', 'mailto:'].includes(parsed.protocol) ? parsed.href : null;
  } catch {
    return null;
  }
}

function CanvasPage({ pdf, number, width }: {
  pdf: PDFDocumentProxy;
  number: number;
  width: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [links, setLinks] = useState<LinkOverlay[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas || width <= 0) return;
    let cancel: (() => void) | undefined;
    void (async () => {
      const page = await pdf.getPage(number);
      if (!active) return;
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      const viewport = page.getViewport({ scale });
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(viewport.width * pixelRatio);
      canvas.height = Math.ceil(viewport.height * pixelRatio);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      delete canvas.dataset.rendered;
      const render = page.render({
        canvas, viewport, transform: [pixelRatio, 0, 0, pixelRatio, 0, 0],
      });
      cancel = () => render.cancel();
      const [annotations] = await Promise.all([page.getAnnotations(), render.promise]);
      if (!active) return;
      canvas.dataset.rendered = 'true';
      setError(false);
      setLinks(annotations.flatMap(annotation => {
        const href = safeLink(annotation.url);
        if (!href || annotation.subtype !== 'Link' || !Array.isArray(annotation.rect)) return [];
        const [x1, y1, x2, y2] = viewport.convertToViewportRectangle(annotation.rect);
        return [{
          href, left: Math.min(x1, x2), top: Math.min(y1, y2),
          width: Math.abs(x2 - x1), height: Math.abs(y2 - y1),
        }];
      }));
    })().catch(() => {
      if (active) setError(true);
    });
    return () => {
      active = false;
      cancel?.();
    };
  }, [pdf, number, width]);

  return (
    <div className={styles.sheet}>
      <canvas ref={canvasRef} role="img" aria-label={`Resume PDF page ${number}`} />
      {links.map(({ href, ...position }, index) => (
        <a
          key={index} href={href} target={href.startsWith('mailto:') ? undefined : '_blank'}
          rel="noopener noreferrer" aria-label={href} style={position} className={styles.pdfLink}
        />
      ))}
      {error && <p className={styles.canvasError} role="alert">This page could not be displayed.</p>}
    </div>
  );
}

export default function Preview({ pdf, fallback }: { pdf: PDFDocumentProxy | null; fallback: string }) {
  const column = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!column.current) return;
    const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(column.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div className={styles.previewScroll}>
      <div ref={column} className={styles.previewColumn}>
        {pdf ? Array.from({ length: pdf.numPages }, (_, index) => (
          <CanvasPage key={index} pdf={pdf} number={index + 1} width={width} />
        )) : (
          <div className={styles.emptyPreview} role="status"><span className={styles.emptyMark} aria-hidden="true" />{fallback}</div>
        )}
      </div>
    </div>
  );
}
