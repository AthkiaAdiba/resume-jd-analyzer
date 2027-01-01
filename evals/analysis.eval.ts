import { describe, expect, it } from 'vitest';
import { evaluationDataset } from './analysis.dataset';
import { analysisReportSchema } from '../src/lib/analysis/analysis.report';
import { assertAnalysisEvidence } from '../src/lib/analysis/analysis.evidence';

function normalize(text: string) {
  return text.normalize('NFC').replace(/\s+/gu, ' ').trim();
}

describe('Live LLM evaluation', () => {
  for (const evaluation of evaluationDataset) {
    it(evaluation.id, async () => {
      const input = {
        resumeText: evaluation.resumeText,
        jobDescription: evaluation.jobDescription,
      };

      const startedAt = performance.now();

      const response = await fetch('http://localhost:3000/api/analyses', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(input),

        signal: AbortSignal.timeout(90_000),
      });

      const body: unknown = await response.json();

      const latencyMs = Math.round(performance.now() - startedAt);

      console.log(
        `[${evaluation.id}] HTTP ${response.status} | ${latencyMs}ms`,
      );

      expect(response.status).toBe(200);

      const report = analysisReportSchema.parse(body);

      expect(report.kind).toBe('live');

      const results = evaluation.expectedRequirements.map((expected) => {
        const actual = report.requirements.find(
          (requirement) =>
            normalize(requirement.jobQuote) === normalize(expected.jobQuote),
        );

        return {
          requirement: expected.jobQuote,
          actualRequirement: actual?.requirement ?? 'Not extracted',
          found: Boolean(actual),
          categoryCorrect: actual?.category === expected.category,
          importanceCorrect: actual?.importance === expected.importance,
          statusCorrect: actual?.status === expected.status,
          evidenceCorrect: actual?.cvQuote === expected.cvQuote,
          actualStatus: actual?.status ?? 'Not extracted',
          actualEvidence: actual?.cvQuote ?? null,
        };
      });

      console.table(results);

      const percentage = (
        key:
          | 'found'
          | 'categoryCorrect'
          | 'importanceCorrect'
          | 'statusCorrect'
          | 'evidenceCorrect',
      ) =>
        Math.round(
          (results.filter((result) => result[key]).length / results.length) *
            100,
        );

      console.table({
        requirementCoverage: percentage('found'),
        categoryAccuracy: percentage('categoryCorrect'),
        importanceAccuracy: percentage('importanceCorrect'),
        statusAccuracy: percentage('statusCorrect'),
        evidenceAccuracy: percentage('evidenceCorrect'),

        expectedScore: evaluation.expectedScore,
        actualScore: report.estimatedScore,

        latencyMs,
      });

      expect
        .soft(normalize(report.role).toLowerCase())
        .toBe(normalize(evaluation.expectedRole).toLowerCase());

      expect
        .soft(report.requirements)
        .toHaveLength(evaluation.expectedRequirements.length);

      for (const result of results) {
        expect.soft(result.found, result.requirement).toBe(true);

        expect
          .soft(result.categoryCorrect, `Category: ${result.requirement}`)
          .toBe(true);

        expect
          .soft(result.importanceCorrect, `Importance: ${result.requirement}`)
          .toBe(true);

        expect
          .soft(result.statusCorrect, `Status: ${result.requirement}`)
          .toBe(true);

        expect
          .soft(result.evidenceCorrect, `Evidence: ${result.requirement}`)
          .toBe(true);
      }

      expect.soft(report.estimatedScore).toBe(evaluation.expectedScore);

      expect(() => assertAnalysisEvidence(report, input)).not.toThrow();
    });
  }
});
