import { z } from 'zod';

export const assessmentSchema = z.object({
  requirement: z.string().min(1).max(160),

  category: z.enum([
    'skills',
    'experience',
    'education',
  ]),

  importance: z.enum([
    'required',
    'desirable',
  ]),

  status: z.enum([
    'matched',
    'partial',
    'missing',
  ]),

  jobQuote: z.string().min(1).max(300),

  cvQuote: z.string().min(1).max(300).nullable(),

  reason: z.string().min(1).max(300),
});

export const analysisDraftSchema = z.object({
  role: z.string().min(1).max(120),

  requirements: z.array(assessmentSchema).min(1).max(20),
});

export type AnalysisDraft = z.infer<typeof analysisDraftSchema>;