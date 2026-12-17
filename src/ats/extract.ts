import type { PDFDocumentProxy } from 'pdfjs-dist';

export type ExtractedPdf = { pages: string[]; text: string };

export async function extractPdf(document: PDFDocumentProxy): Promise<ExtractedPdf> {
  const pages = await Promise.all(Array.from({ length: document.numPages }, async (_, index) => {
    const page = await document.getPage(index + 1);
    const content = await page.getTextContent();
    return content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join('').trim();
  }));
  return { pages, text: pages.join('\n\n') };
}

export function normalizeText(text: string) {
  return text.normalize('NFKC').replace(/\s+/gu, ' ').trim();
}
