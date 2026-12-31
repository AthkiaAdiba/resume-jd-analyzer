import { analysisReportSchema } from './analysis.report';
import { scoreRequirements } from './analysis.scoring';
import type { AnalysisDraft } from '../llm/analysis.schema';

const sampleDraft: AnalysisDraft = {
  role: 'Junior Full-Stack Developer',
  requirements: [
    {
      requirement: 'REST APIs',
      category: 'skills',
      importance: 'required',
      status: 'matched',
      jobQuote: 'Build and maintain REST APIs.',
      cvQuote: 'Built and maintained REST APIs.',
      reason: 'The CV describes REST API development.',
    },
    {
      requirement: 'PostgreSQL',
      category: 'skills',
      importance: 'required',
      status: 'matched',
      jobQuote: 'Work with PostgreSQL.',
      cvQuote: 'Designed a PostgreSQL schema.',
      reason: 'The CV describes PostgreSQL schema design.',
    },
    {
      requirement: 'CI/CD pipelines',
      category: 'skills',
      importance: 'desirable',
      status: 'missing',
      jobQuote: 'Experience with CI/CD pipelines is desirable.',
      cvQuote: null,
      reason: 'The CV does not mention CI/CD.',
    },
  ],
};

export const sampleReport = analysisReportSchema.parse({
  ...sampleDraft,
  kind: 'sample',
  ...scoreRequirements(sampleDraft.requirements),
});