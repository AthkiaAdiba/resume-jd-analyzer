import 'server-only';

import { generateText, NoObjectGeneratedError, Output } from 'ai';
import type { z } from 'zod';
import type { analysisInputSchema } from '@/lib/analysis';
import { analysisInstructions } from './analysis.prompt';
import { analysisDraftSchema } from './analysis.schema';
import { getAnalysisModel } from './openrouter.client';
import {
  AnalysisEvidenceError,
  assertAnalysisEvidence,
} from '../analysis/analysis.evidence';

type AnalysisInput = z.infer<typeof analysisInputSchema>;

export async function generateAnalysisDraft(input: AnalysisInput) {
  const model = getAnalysisModel();
  const prompt = JSON.stringify(input);

  const generate = async (instructions: string) => {
    const { output } = await generateText({
      model,
      instructions,
      prompt,
      output: Output.object({ schema: analysisDraftSchema }),
      maxOutputTokens: 4500,
      maxRetries: 0,
    });

    assertAnalysisEvidence(output, input);

    return output;
  };

  try {
    return await generate(analysisInstructions);
  } catch (error: unknown) {
    const retryable =
      NoObjectGeneratedError.isInstance(error) ||
      error instanceof AnalysisEvidenceError;

    if (!retryable) {
      throw error;
    }

    return generate(`
    ${analysisInstructions}

    Check every requirement before returning your response.
    Do not repeat requirement labels.
    Copy quotations exactly from the supplied documents.
    Keep quotations short and continuous.
    Use null when CV evidence is missing.
  `);
  }
}
