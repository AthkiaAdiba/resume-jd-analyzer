import { describe, expect, it } from 'vitest';

import type { AnalysisDraft } from '../llm/analysis.schema';
import type { AnalysisSelection } from '../llm/analysis.selection.schema';

import { scoreRequirements } from './analysis.scoring';
import { createExcerpts, resolveEvidence } from './analysis.excerpts';
import {
  AnalysisEvidenceError,
  assertAnalysisEvidence,
} from './analysis.evidence';

type Requirement = AnalysisDraft['requirements'][number];

const matched: Requirement = {
  requirement: 'React',
  category: 'skills',
  importance: 'required',
  status: 'matched',
  jobQuote: 'Experience with React is required.',
  cvQuote: 'Built applications using React.',
  reason: 'The CV demonstrates React experience.',
};

const missing: Requirement = {
  requirement: 'Docker',
  category: 'skills',
  importance: 'desirable',
  status: 'missing',
  jobQuote: 'Docker experience is desirable.',
  cvQuote: null,
  reason: 'No Docker experience was identified.',
};

const input = {
  resumeText: 'Built applications using React.',
  jobDescription:
    'Experience with React is required. Docker experience is desirable.',
};

const draft: AnalysisDraft = {
  role: 'Frontend Developer',
  requirements: [matched, missing],
};

const selection: AnalysisSelection = {
  role: 'Frontend Developer',
  requirements: [
    {
      requirement: 'React',
      category: 'skills',
      importance: 'required',
      status: 'matched',
      jobEvidenceId: 1,
      cvEvidenceId: 1,
      reason: 'The CV demonstrates React experience.',
    },
    {
      requirement: 'Docker',
      category: 'skills',
      importance: 'desirable',
      status: 'missing',
      jobEvidenceId: 2,
      cvEvidenceId: null,
      reason: 'No Docker experience was identified.',
    },
  ],
};

// 1. Deterministic scoring

describe('scoreRequirements', () => {
  it('gives required requirements twice the weight', () => {
    const result = scoreRequirements([matched, missing]);

    expect(result).toEqual({
      breakdown: {
        skills: 67,
        experience: null,
        education: null,
      },
      estimatedScore: 67,
    });
  });

  it('awards half credit for partial matches', () => {
    const result = scoreRequirements([{ ...matched, status: 'partial' }]);

    expect(result.estimatedScore).toBe(50);
  });

  it('excludes categories without requirements', () => {
    const result = scoreRequirements([
      matched,
      {
        ...missing,
        category: 'experience',
      },
    ]);

    expect(result).toEqual({
      breakdown: {
        skills: 100,
        experience: 0,
        education: null,
      },
      estimatedScore: 59,
    });
  });

  it('supports the minimum and maximum scores', () => {
    expect(scoreRequirements([missing]).estimatedScore).toBe(0);

    expect(scoreRequirements([matched]).estimatedScore).toBe(100);
  });

  it('rejects an empty requirement list', () => {
    expect(() => scoreRequirements([])).toThrow('No requirements to score.');
  });
});

// 2. Excerpt extraction

describe('createExcerpts', () => {
  it('separates document lines and bullet points', () => {
    const result = createExcerpts('Technical Skills\n● React ● TypeScript');

    expect(result).toEqual([
      { id: 1, text: 'Technical Skills' },
      { id: 2, text: '● React' },
      { id: 3, text: '● TypeScript' },
    ]);
  });

  it('limits excerpts to 240 characters', () => {
    const text = 'React '.repeat(100);
    const result = createExcerpts(text);

    expect(result.length).toBeGreaterThan(1);

    expect(result.every((excerpt) => excerpt.text.length <= 240)).toBe(true);
  });
});

// 3. Evidence resolution

describe('resolveEvidence', () => {
  it('resolves source IDs into original quotations', () => {
    const cv = createExcerpts(input.resumeText);
    const job = createExcerpts(input.jobDescription);

    expect(resolveEvidence(selection, cv, job)).toEqual(draft);
  });

  it('rejects invalid source IDs', () => {
    const cv = createExcerpts(input.resumeText);
    const job = createExcerpts(input.jobDescription);

    const invalidSelection: AnalysisSelection = {
      ...selection,
      requirements: [
        {
          ...selection.requirements[0],
          cvEvidenceId: 999,
        },
      ],
    };

    expect(() => resolveEvidence(invalidSelection, cv, job)).toThrow(
      AnalysisEvidenceError,
    );
  });
});

// 4. Evidence validation

describe('assertAnalysisEvidence', () => {
  it('accepts valid quotations and rejects fabricated evidence', () => {
    expect(() => assertAnalysisEvidence(draft, input)).not.toThrow();

    const invalidDraft: AnalysisDraft = {
      ...draft,
      requirements: [
        {
          ...matched,
          cvQuote: 'Five years of Azure experience.',
        },
      ],
    };

    expect(() => assertAnalysisEvidence(invalidDraft, input)).toThrow(
      AnalysisEvidenceError,
    );
  });

  it('rejects duplicate requirements', () => {
    const duplicateDraft: AnalysisDraft = {
      ...draft,
      requirements: [matched, { ...matched, requirement: 'react' }],
    };

    expect(() => assertAnalysisEvidence(duplicateDraft, input)).toThrow(
      'Duplicate requirement',
    );
  });
});
