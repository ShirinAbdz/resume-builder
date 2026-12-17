export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function downloadJson(value: unknown, filename: string) {
  downloadBlob(new Blob([JSON.stringify(value, null, 2) + '\n'], {
    type: 'application/json',
  }), filename);
}

export function resumeFilename(name: string) {
  const normalized = name.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}'’.-]+/gu, '-').replace(/^[.-]+|[.-]+$/g, '');
  const basename = Array.from(normalized).slice(0, 100).join('');
  return basename ? `${basename}-Resume.pdf` : 'Resume.pdf';
}
