import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { classifyExportFailure } from './exportFailure';
import { withTimeout } from './withTimeout';

describe('withTimeout', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('rejects when the work never settles', async () => {
    const result = expect(withTimeout(new Promise(() => {}), 1000, 'too slow')).rejects.toThrow('too slow');
    await vi.advanceTimersByTimeAsync(1000);
    await result;
  });

  it('passes the value or the original error through and leaves no timer behind', async () => {
    await expect(withTimeout(Promise.resolve(7), 1000, 'too slow')).resolves.toBe(7);
    await expect(withTimeout(Promise.reject(new Error('real cause')), 1000, 'too slow')).rejects.toThrow('real cause');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('an engine that never starts is reported as a load failure the user can retry', () => {
    // ffmpegWorker.ts adds the prefix on the standard path; the AI, music and concat paths send the bare error.
    for (const prefix of ['[loadFFmpeg] ', '']) {
      const failure = classifyExportFailure(new Error(`${prefix}Error: The video engine did not start within 45 s`));
      expect(failure).toMatchObject({ stage: 'worker_load', code: 'worker_load_failed', retryable: true });
    }
  });
});
