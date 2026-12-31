import { z } from 'zod';
import {
  analysisDraftSchema,
  assessmentSchema,
} from './analysis.schema';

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

export type AnalysisSelection = z.infer<
  typeof analysisSelectionSchema
>;