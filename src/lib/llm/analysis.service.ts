import 'server-only';

import { generateText, NoObjectGeneratedError, Output } from 'ai';

import type { AnalysisInput } from '@/lib/analysis';

import { analysisInstructions } from './analysis.prompt';
import { createAnalysisSelectionSchema } from './analysis.selection.schema';
import { getAnalysisModel } from './openrouter.client';

import {
  AnalysisEvidenceError,
  assertAnalysisEvidence,
} from '../analysis/analysis.evidence';

import { createExcerpts, resolveEvidence } from '../analysis/analysis.excerpts';

type ModelCallMetrics = {
  attempt: number;
  modelId: string;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  costCredits: number | null;
};

function readCost(metadata: unknown): number | null {
  if (
    typeof metadata !== 'object' ||
    metadata === null ||
    !('openrouter' in metadata)
  ) {
    return null;
  }

  const provider = metadata.openrouter;

  if (
    typeof provider !== 'object' ||
    provider === null ||
    !('usage' in provider)
  ) {
    return null;
  }

  const usage = provider.usage;

  if (typeof usage !== 'object' || usage === null || !('cost' in usage)) {
    return null;
  }

  const cost = usage.cost;

  return typeof cost === 'number' && Number.isFinite(cost) && cost >= 0
    ? cost
    : null;
}

function sumKnown(values: (number | null)[]): number | null {
  if (values.length === 0 || values.some((value) => value === null)) {
    return null;
  }

  return values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

export async function generateAnalysisDraft(
  input: AnalysisInput,
  abortSignal?: AbortSignal,
) {
  const requestId = crypto.randomUUID();
  const startedAt = performance.now();

  const model = getAnalysisModel();

  const cv = createExcerpts(input.resumeText);
  const job = createExcerpts(input.jobDescription);

  const selectionSchema = createAnalysisSelectionSchema(cv.length, job.length);

  const prompt = JSON.stringify({ cv, job });

  const modelCalls: ModelCallMetrics[] = [];

  let attempts = 0;
  let outcome: 'success' | 'failure' = 'failure';

  async function generate(instructions: string) {
    abortSignal?.throwIfAborted();

    attempts += 1;

    const attempt = attempts;

    const { output } = await generateText({
      model,
      instructions,
      prompt,
      abortSignal,
      output: Output.object({
        schema: selectionSchema,
      }),

      maxOutputTokens: 4500,
      maxRetries: 0,

      onLanguageModelCallEnd({ modelId, usage, providerMetadata }) {
        modelCalls.push({
          attempt,
          modelId,
          inputTokens: usage.inputTokens ?? null,
          outputTokens: usage.outputTokens ?? null,
          totalTokens: usage.totalTokens ?? null,
          costCredits: readCost(providerMetadata),
        });
      },
    });

    abortSignal?.throwIfAborted();

    const draft = resolveEvidence(output, cv, job);

    assertAnalysisEvidence(draft, input);

    outcome = 'success';

    return draft;
  }

  try {
    try {
      return await generate(analysisInstructions);
    } catch (error: unknown) {
      abortSignal?.throwIfAborted();
      
      if (
        !(error instanceof AnalysisEvidenceError) &&
        !NoObjectGeneratedError.isInstance(error)
      ) {
        throw error;
      }

      const feedback =
        error instanceof AnalysisEvidenceError
          ? error.message
          : 'The previous output did not match the required schema.';

      return await generate(`
        ${analysisInstructions}

        Previous validation failure: ${feedback}

        Check every selected ID, status and requirement before returning.
      `);
    }
  } finally {
    const completeAccounting = modelCalls.length === attempts && attempts > 0;

    console.info(
      JSON.stringify({
        event: 'analysis.generation.completed',
        requestId,
        timestamp: new Date().toISOString(),
        outcome,
        attempts,
        retries: Math.max(0, attempts - 1),
        durationMs: Math.round(performance.now() - startedAt),

        inputTokens: completeAccounting
          ? sumKnown(modelCalls.map((call) => call.inputTokens))
          : null,

        outputTokens: completeAccounting
          ? sumKnown(modelCalls.map((call) => call.outputTokens))
          : null,

        totalTokens: completeAccounting
          ? sumKnown(modelCalls.map((call) => call.totalTokens))
          : null,

        costCredits: completeAccounting
          ? sumKnown(modelCalls.map((call) => call.costCredits))
          : null,

        modelCalls,
      }),
    );
  }
}
