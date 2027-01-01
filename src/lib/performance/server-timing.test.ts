import { describe, expect, it } from 'vitest';

import { createServerTiming } from './server-timing';

describe('createServerTiming', () => {
  it('preserves the operation result', async () => {
    const timing = createServerTiming();

    const result = await timing.measure('calculation', () => 42);

    expect(result).toBe(42);
  });

  it('includes stage and total durations', async () => {
    const timing = createServerTiming();

    await timing.measure('validation', () => true);

    expect(timing.header()).toMatch(
      /^validation;dur=\d+\.\d{2}, total;dur=\d+\.\d{2}$/,
    );
  });

  it('records durations when an operation fails', async () => {
    const timing = createServerTiming();

    await expect(
      timing.measure('generation', async () => {
        throw new Error('Generation failed');
      }),
    ).rejects.toThrow('Generation failed');

    expect(timing.header()).toContain('generation;dur=');
  });
});
