import { describe, expect, it } from 'vitest';
import { setTimeout as delay } from 'node:timers/promises';

import { createAnalysisCancellation } from './analysis-cancellation';

describe('createAnalysisCancellation', () => {
  it('starts without cancellation', () => {
    const controller = new AbortController();

    const cancellation = createAnalysisCancellation(controller.signal);

    expect(cancellation.signal.aborted).toBe(false);
    expect(cancellation.getAbortStatus()).toBeNull();
  });

  it('detects client cancellation', () => {
    const controller = new AbortController();

    const cancellation = createAnalysisCancellation(controller.signal);

    controller.abort();

    expect(cancellation.signal.aborted).toBe(true);
    expect(cancellation.getAbortStatus()).toBe(499);
  });

  it('detects generation timeout', async () => {
    const controller = new AbortController();

    const cancellation = createAnalysisCancellation(controller.signal, 10);

    await expect(
      delay(1000, undefined, {
        signal: cancellation.signal,
      }),
    ).rejects.toThrow();

    expect(cancellation.signal.aborted).toBe(true);
    expect(cancellation.getAbortStatus()).toBe(504);
  });
});
