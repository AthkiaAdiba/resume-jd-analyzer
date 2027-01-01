export function createAnalysisCancellation(
  requestSignal: AbortSignal,
  timeoutMs = 45_000,
) {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);

  const signal = AbortSignal.any([requestSignal, timeoutSignal]);

  function getAbortStatus(): 504 | 499 | null {
    if (!signal.aborted) {
      return null;
    }

    if (timeoutSignal.aborted && signal.reason === timeoutSignal.reason) {
      return 504;
    }

    return 499;
  }

  return {
    signal,
    getAbortStatus,
  };
}