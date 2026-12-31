import { analysisInputSchema } from '@/lib/analysis';
import { generateAnalysisDraft } from '@/lib/llm/analysis.service';
import { scoreRequirements } from '@/lib/analysis/analysis.scoring';
import { analysisReportSchema } from '@/lib/analysis/analysis.report';
import { APICallError, NoObjectGeneratedError } from 'ai';
import { AnalysisEvidenceError } from '@/lib/analysis/analysis.evidence';

export const runtime = 'nodejs';

function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const input = analysisInputSchema.safeParse(body);

  if (!input.success) {
    return reply(
      { error: input.error.issues[0]?.message ?? 'Check both fields.' },
      400,
    );
  }

  if (
    !process.env.OPENROUTER_API_KEY?.trim() ||
    !process.env.OPENROUTER_MODEL?.trim()
  ) {
    return reply(
      { error: 'Live analysis is not configured. Try the sample instead.' },
      503,
    );
  }

  try {
    const draft = await generateAnalysisDraft(input.data);

    return reply(
      analysisReportSchema.parse({
        ...draft,
        kind: 'live',
        ...scoreRequirements(draft.requirements),
      }),
    );
  } catch (error: unknown) {
  if (error instanceof AnalysisEvidenceError) {
    console.error('[Analysis] Evidence validation failed:', error.message);
  } else if (NoObjectGeneratedError.isInstance(error)) {
    console.error('[Analysis] Structured output failed:', {
      finishReason: error.finishReason,
      cause:
        error.cause instanceof Error
          ? error.cause.name
          : 'Unknown',
    });
  } else if (APICallError.isInstance(error)) {
    console.error('[Analysis] Provider request failed:', {
      statusCode: error.statusCode,
      isRetryable: error.isRetryable,
    });
  } else {
    console.error('[Analysis] Unexpected failure:', {
      name: error instanceof Error ? error.name : 'Unknown',
    });
  }

  return reply(
    {
      error:
        'Could not produce an evidence-checked analysis. Please try again.',
    },
    502,
  );
}
}