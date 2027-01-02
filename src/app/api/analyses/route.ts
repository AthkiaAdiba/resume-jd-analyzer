import { analysisInputSchema } from '@/lib/analysis';
import { generateAnalysisDraft } from '@/lib/llm/analysis.service';
import { scoreRequirements } from '@/lib/analysis/analysis.scoring';
import { analysisReportSchema } from '@/lib/analysis/analysis.report';
import { AnalysisEvidenceError } from '@/lib/analysis/analysis.evidence';
import { createServerTiming } from '@/lib/performance/server-timing';
import { APICallError, NoObjectGeneratedError } from 'ai';
import { createAnalysisCancellation } from '@/lib/performance/analysis-cancellation';
import { checkRateLimit } from '@/lib/security/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const timing = createServerTiming();

  function reply(body: unknown, status = 200, extraHeaders?: HeadersInit) {
    const headers = new Headers(extraHeaders);

    headers.set('Cache-Control', 'no-store');

    if (process.env.NODE_ENV === 'development') {
      headers.set('Server-Timing', timing.header());
    }

    return Response.json(body, {
      status,
      headers,
    });
  }

  const input = await timing.measure('validation', async () => {
    const body: unknown = await request.json().catch(() => null);

    return analysisInputSchema.safeParse(body);
  });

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

  const rateLimit = await timing.measure('rate_limit', () =>
    checkRateLimit(request, 'analysis'),
  );

  if (!rateLimit.allowed) {
    if (rateLimit.status === 429) {
      return reply(
        {
          error:
            'Too many analysis requests. Please try again later or try the sample instead.',
        },
        429,
        {
          'Retry-After': String(rateLimit.retryAfter),
        },
      );
    }

    return reply(
      {
        error:
          'Live analysis is temporarily unavailable. Try the sample instead.',
      },
      503,
    );
  }

  const cancellation = createAnalysisCancellation(request.signal);

  try {
    const draft = await timing.measure('generation', () =>
      generateAnalysisDraft(input.data, cancellation.signal),
    );

    const report = await timing.measure('report', () =>
      analysisReportSchema.parse({
        ...draft,
        kind: 'live',
        ...scoreRequirements(draft.requirements),
      }),
    );

    return reply(report);
  } catch (error: unknown) {
    const abortStatus = cancellation.getAbortStatus();

    if (abortStatus === 504) {
      return reply(
        {
          error: 'The analysis took too long. Please try again.',
        },
        504,
      );
    }

    if (abortStatus === 499) {
      return reply(
        {
          error: 'The analysis was cancelled.',
        },
        499,
      );
    }

    if (error instanceof AnalysisEvidenceError) {
      console.error('[Analysis] Evidence validation failed:', error.message);
    } else if (NoObjectGeneratedError.isInstance(error)) {
      console.error('[Analysis] Structured output failed:', {
        finishReason: error.finishReason,
        cause: error.cause instanceof Error ? error.cause.name : 'Unknown',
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
