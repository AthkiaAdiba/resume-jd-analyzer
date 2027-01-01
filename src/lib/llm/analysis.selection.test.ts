import { describe, expect, it } from 'vitest';

import { createAnalysisSelectionSchema } from './analysis.selection.schema';

const schema = createAnalysisSelectionSchema(3, 4);

const requirement = {
  requirement: 'TypeScript',
  category: 'skills',
  importance: 'required',
  status: 'matched',
  jobEvidenceId: 2,
  cvEvidenceId: 1,
  reason: 'The CV demonstrates TypeScript experience.',
};

function createReport(overrides: Record<string, unknown> = {}) {
  return {
    role: 'Software Developer',
    requirements: [
      {
        ...requirement,
        ...overrides,
      },
    ],
  };
}

describe('createAnalysisSelectionSchema', () => {
  it('accepts valid evidence IDs', () => {
    expect(schema.safeParse(createReport()).success).toBe(true);
  });

  it('rejects CV IDs outside the excerpt range', () => {
    expect(schema.safeParse(createReport({ cvEvidenceId: 999 })).success).toBe(
      false,
    );
  });

  it('rejects job IDs outside the excerpt range', () => {
    expect(schema.safeParse(createReport({ jobEvidenceId: 5 })).success).toBe(
      false,
    );
  });

  it('rejects matched requirements without CV evidence', () => {
    expect(schema.safeParse(createReport({ cvEvidenceId: null })).success).toBe(
      false,
    );
  });

  it('rejects partial requirements without CV evidence', () => {
    expect(
      schema.safeParse(
        createReport({
          status: 'partial',
          cvEvidenceId: null,
        }),
      ).success,
    ).toBe(false);
  });

  it('accepts missing requirements with null CV evidence', () => {
    expect(
      schema.safeParse(
        createReport({
          status: 'missing',
          cvEvidenceId: null,
        }),
      ).success,
    ).toBe(true);
  });

  it('rejects missing requirements with a CV evidence ID', () => {
    expect(
      schema.safeParse(
        createReport({
          status: 'missing',
          cvEvidenceId: 1,
        }),
      ).success,
    ).toBe(false);
  });
});
