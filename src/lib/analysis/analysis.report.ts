import { z } from 'zod';
import { analysisDraftSchema } from '../llm/analysis.schema';

const rating = z.number().int().min(0).max(100);

export const analysisReportSchema = analysisDraftSchema.extend({
  kind: z.enum(['sample', 'live']),

  estimatedScore: rating,

  breakdown: z.object({
    skills: rating.nullable(),
    experience: rating.nullable(),
    education: rating.nullable(),
  }),
});

export type AnalysisReportData = z.infer<typeof analysisReportSchema>;