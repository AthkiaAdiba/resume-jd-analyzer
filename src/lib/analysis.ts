import { z } from 'zod';

export const MAX_CV_LENGTH = 20_000;
export const MAX_JOB_LENGTH = 10_000;

export const analysisInputSchema = z.strictObject({
  resumeText: z
    .string()
    .trim()
    .min(1, 'Paste your CV text.')
    .max(MAX_CV_LENGTH),

  jobDescription: z
    .string()
    .trim()
    .min(1, 'Paste the job description.')
    .max(MAX_JOB_LENGTH),
});

export type AnalysisInput = z.infer<typeof analysisInputSchema>;