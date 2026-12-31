import type { AnalysisDraft } from '../llm/analysis.schema';
import type { AnalysisSelection } from '../llm/analysis.selection.schema';
import { AnalysisEvidenceError } from './analysis.evidence';

const MAX_EXCERPT_LENGTH = 240;

export function createExcerpts(text: string) {
  const excerpts: string[] = [];

  const blocks = text
    .normalize('NFC')
    .split(/\r\n?|\n|(?=[●•▪‣])/u);

  for (const block of blocks) {
    const normalized = block
      .replace(/\s+/gu, ' ')
      .trim();

    if (!normalized) continue;

    const sentences = normalized.split(
      /(?<=[.!?])\s+/u,
    );

    for (const sentence of sentences) {
      let remaining = sentence;

      while (remaining.length > MAX_EXCERPT_LENGTH) {
        const space = remaining.lastIndexOf(
          ' ',
          MAX_EXCERPT_LENGTH,
        );

        const end =
          space > 0 ? space : MAX_EXCERPT_LENGTH;

        excerpts.push(remaining.slice(0, end));

        remaining = remaining.slice(end).trimStart();
      }

      if (remaining) {
        excerpts.push(remaining);
      }
    }
  }

  return excerpts.map((text, index) => ({
    id: index + 1,
    text,
  }));
}

type Excerpts = ReturnType<typeof createExcerpts>;

export function resolveEvidence(
  selection: AnalysisSelection,
  cv: Excerpts,
  job: Excerpts,
): AnalysisDraft {
  const cvById = new Map(
    cv.map(({ id, text }) => [id, text]),
  );

  const jobById = new Map(
    job.map(({ id, text }) => [id, text]),
  );

  return {
    role: selection.role,

    requirements: selection.requirements.map(
      ({ jobEvidenceId, cvEvidenceId, ...assessment }, index) => {
        const jobQuote = jobById.get(jobEvidenceId);

        if (!jobQuote) {
          throw new AnalysisEvidenceError(
            `Invalid job evidence ID at index ${index}.`,
          );
        }

        const cvQuote =
          cvEvidenceId === null
            ? null
            : cvById.get(cvEvidenceId);

        if (
          cvQuote === undefined ||
          (assessment.status === 'missing'
            ? cvQuote !== null
            : cvQuote === null)
        ) {
          throw new AnalysisEvidenceError(
            `Invalid CV evidence ID at index ${index}.`,
          );
        }

        return {
          ...assessment,
          jobQuote,
          cvQuote,
        };
      },
    ),
  };
}