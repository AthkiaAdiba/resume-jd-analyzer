import 'server-only';

import {
  generateText,
  NoObjectGeneratedError,
  Output,
} from 'ai';

import type { AnalysisInput } from '@/lib/analysis';

import { analysisInstructions } from './analysis.prompt';
import { analysisSelectionSchema } from './analysis.selection.schema';
import { getAnalysisModel } from './openrouter.client';

import {
  AnalysisEvidenceError,
  assertAnalysisEvidence,
} from '../analysis/analysis.evidence';

import {
  createExcerpts,
  resolveEvidence,
} from '../analysis/analysis.excerpts';

export async function generateAnalysisDraft(input: AnalysisInput) {
  const model = getAnalysisModel();

  const cv = createExcerpts(input.resumeText);
  const job = createExcerpts(input.jobDescription);

  const prompt = JSON.stringify({ cv, job });

  async function generate(instructions: string) {
    const { output } = await generateText({
      model,
      instructions,
      prompt,
      output: Output.object({
        schema: analysisSelectionSchema,
      }),
      maxOutputTokens: 4500,
      maxRetries: 0,
    });

    const draft = resolveEvidence(output, cv, job);

    assertAnalysisEvidence(draft, input);

    return draft;
  }

  try {
    return await generate(analysisInstructions);
  } catch (error: unknown) {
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

    return generate(`
      ${analysisInstructions}

      Previous validation failure: ${feedback}

      Check every selected ID, status and requirement before returning.
    `);
  }
}