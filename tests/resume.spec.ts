import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extractPdf, normalizeText } from '../src/ats/extract';

test('uploads JSON, applies a typography override, and downloads the validated PDF', async ({ page, baseURL }) => {
  const requestErrors: string[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.protocol === 'blob:') return;
    if (url.origin !== new URL(baseURL!).origin || request.method() !== 'GET' || request.postData()
      || request.url().includes('casey@example.com')) {
      requestErrors.push(request.url());
    }
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });

  const coldStart = Date.now();
  await page.goto(baseURL!);
  await expect(page.locator('canvas[data-rendered=true]')).toBeVisible();
  const firstPreview = Date.now() - coldStart;

  const fixture = {
    name: 'Casey Rivera',
    contact: { email: 'casey@example.com', phone: '555-0102' },
    experience: [{
      company: 'Evergreen Studio',
      title: 'Interface Engineer',
      start: '2022-01',
      end: null,
      items: ['Delivered 14 efficient office workflows.'],
    }],
    skills: [{ stack: 'Frontend', tools: ['React', 'CSS'] }],
  };
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Upload JSON' }).click();
  await (await chooser).setFiles({
    name: 'casey.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await expect(page.getByRole('link', { name: 'mailto:casey@example.com' })).toBeVisible();

  const warmStart = Date.now();
  await page.getByRole('spinbutton', { name: 'Name size (pt)' }).fill('27.5');
  await expect(page.getByRole('button', { name: 'Extraction passed' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'mailto:casey@example.com' })).toBeVisible();
  const warmPreview = Date.now() - warmStart;
  console.info(`Preview browser timing: first ${firstPreview} ms, warm edit ${warmPreview} ms including debounce`);

  const editor = page.getByRole('textbox', { name: 'Resume JSON' });
  const editedSummary = 'An edited summary saved in the browser.';
  await editor.fill(JSON.stringify({ ...fixture, summary: editedSummary }));
  await page.reload();
  await expect(editor).toContainText(editedSummary);
  await expect(page.getByRole('spinbutton', { name: 'Name size (pt)' })).toHaveValue('27.5');
  await expect(page.getByRole('link', { name: 'mailto:casey@example.com' })).toBeVisible();

  const result = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const download = await result;
  expect(download.suggestedFilename()).toBe('Casey-Rivera-Resume.pdf');
  const pathname = await download.path();
  expect(pathname).not.toBeNull();

  const task = getDocument({
    data: new Uint8Array(await readFile(pathname!)), useSystemFonts: false, isEvalSupported: false,
  });
  try {
    const pdf = await task.promise;
    expect(pdf.numPages).toBe(1);
    const text = normalizeText((await extractPdf(pdf)).text);
    expect(text).toContain('CASEY RIVERA 555-0102 | casey@example.com');
    expect(text).toContain('EXPERIENCE Evergreen Studio — Interface Engineer Jan 2022 – Present • Delivered 14 efficient office workflows. SKILLS Frontend: React · CSS');
    const pageText = await (await pdf.getPage(1)).getTextContent();
    const name = pageText.items.find(item => 'str' in item && item.str === 'CASEY RIVERA');
    expect(name && 'transform' in name ? name.transform[3] : 0).toBeCloseTo(27.5, 1);
  } finally {
    await task.destroy();
  }

  await editor.fill('{');
  await expect(page.getByText('Showing the last valid PDF')).toBeVisible();
  await expect(page.getByRole('link', { name: 'mailto:casey@example.com' })).toBeVisible();
  await page.getByRole('button', { name: 'Load sample' }).click();
  await page.reload();
  await expect(editor).toContainText('Jane Doe');
  await page.getByRole('button', { name: 'Restore casey.json' }).click();
  await expect(editor).toContainText('Casey Rivera');
  await expect(editor).not.toContainText(editedSummary);
  await expect(page.getByRole('spinbutton', { name: 'Name size (pt)' })).toHaveValue('27.5');
  await expect(page.getByRole('link', { name: 'mailto:casey@example.com' })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  const editTab = page.getByRole('tab', { name: 'Edit' });
  await editTab.focus();
  await editTab.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Preview' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: 'Preview' })).toBeVisible();
  await expect(page.locator('canvas[data-rendered=true]')).toBeVisible();
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('combobox', { name: 'Page size' })).toBeVisible();
  expect(requestErrors).toEqual([]);
  expect(errors).toEqual([]);
});
