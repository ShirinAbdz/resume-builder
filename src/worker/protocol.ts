import type { CheckResult, GlyphWarning } from '../ats/checks';
import type { ExtractedPdf } from '../ats/extract';
import type { Settings } from '../pdf/theme';
import type { Resume } from '../schema/resume';

export type RenderRequest = {
  type: 'render';
  id: number;
  resume: Resume;
  settings: Settings;
  fontRoot: string;
};

type CheckRequest = {
  type: 'check';
  id: number;
  resume: Resume;
  settings: Settings;
  extracted: ExtractedPdf;
  glyphs: GlyphWarning[];
};

export type WorkerRequest = RenderRequest | CheckRequest;

export type WorkerResponse =
  | { type: 'rendered'; id: number; bytes: ArrayBuffer; renderMs: number; glyphs: GlyphWarning[] }
  | { type: 'checked'; id: number; check: CheckResult }
  | { type: 'error'; id: number; error: string };
