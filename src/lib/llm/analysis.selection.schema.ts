import { z } from 'zod';

import { analysisDraftSchema, assessmentSchema } from './analysis.schema';

const selectionSchema = assessmentSchema
  .omit({
    jobQuote: true,
    cvQuote: true,
  })
  .extend({
    jobEvidenceId: z.int().positive(),
    cvEvidenceId: z.int().positive().nullable(),
  });

export const analysisSelectionSchema = analysisDraftSchema.extend({
  requirements: z.array(selectionSchema).min(1).max(20),
});

export type AnalysisSelection = z.infer<typeof analysisSelectionSchema>;

export function createAnalysisSelectionSchema(
  cvExcerptCount: number,
  jobExcerptCount: number,
) {
  const baseSchema = selectionSchema.extend({
    jobEvidenceId: z.int().positive().max(jobExcerptCount),
  });

  const supportedRequirement = baseSchema.extend({
    status: z.enum(['matched', 'partial']),

    cvEvidenceId: z.int().positive().max(cvExcerptCount),
  });

  const missingRequirement = baseSchema.extend({
    status: z.literal('missing'),

    cvEvidenceId: z.null(),
  });

  return analysisDraftSchema.extend({
    requirements: z
      .array(z.union([supportedRequirement, missingRequirement]))
      .min(1)
      .max(20),
  });
}
