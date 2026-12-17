import { checkExtraction } from '../ats/checks';
import type { RenderRequest, WorkerRequest, WorkerResponse } from './protocol';

const scope: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;
let pending: RenderRequest | undefined;
let rendering = false;

function sendError(id: number, error: unknown) {
  const result: WorkerResponse = { type: 'error', id, error: error instanceof Error ? error.message : String(error) };
  scope.postMessage(result);
}

async function drain() {
  rendering = true;
  while (pending) {
    const { id, resume, settings, fontRoot } = pending;
    pending = undefined;
    try {
      const start = performance.now();
      const { renderResume } = await import('../pdf/render');
      const { instance, checkGlyphs } = renderResume(resume, settings, fontRoot);
      const bytes = await (await instance.toBlob()).arrayBuffer();
      const glyphs = checkGlyphs();
      const result: WorkerResponse = {
        type: 'rendered', id, bytes, glyphs, renderMs: performance.now() - start,
      };
      if (!pending) scope.postMessage(result, [bytes]);
    } catch (error) {
      if (!pending) sendError(id, error);
    }
  }
  rendering = false;
}

scope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type === 'check') {
    const { id, resume, settings, extracted, glyphs } = request;
    try {
      const result: WorkerResponse = {
        type: 'checked', id, check: checkExtraction(resume, settings, extracted, glyphs),
      };
      scope.postMessage(result);
    } catch (error) {
      sendError(id, error);
    }
    return;
  }
  pending = request;
  if (!rendering) void drain();
};
