import type { AnalysisInput } from '@/lib/analysis';
import { analysisReportSchema } from '@/lib/analysis/analysis.report';

export async function requestAnalysis(input: AnalysisInput) {
  const response = await fetch('/api/analyses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof body === 'object' &&
      body !== null &&
      'error' in body &&
      typeof body.error === 'string'
        ? body.error
        : 'Analysis request failed. Try again.';

    throw new Error(message);
  }

  const result = analysisReportSchema.safeParse(body);

  if (!result.success || result.data.kind !== 'live') {
    throw new Error('Unexpected analysis response.');
  }

  return result.data;
}