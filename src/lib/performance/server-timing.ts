export function createServerTiming() {
  const startedAt = performance.now();

  const metrics: string[] = [];

  async function measure<T>(
    name: string,
    operation: () => T | Promise<T>,
  ): Promise<T> {
    const start = performance.now();

    try {
      return await operation();
    } finally {
      const duration = performance.now() - start;

      metrics.push(`${name};dur=${duration.toFixed(2)}`);
    }
  }

  function header(): string {
    const total = performance.now() - startedAt;

    return [...metrics, `total;dur=${total.toFixed(2)}`].join(', ');
  }

  return { measure, header };
}
