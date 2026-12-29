import type { AnalysisDraft } from '../llm/analysis.schema';

type EvidenceInput = {
  resumeText: string;
  jobDescription: string;
};

export class AnalysisEvidenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AnalysisEvidenceError';
  }
}

function normalize(text: string) {
  return text.normalize('NFC').replace(/\s+/gu, ' ').trim();
}

function hasQuote(source: string, quote: string) {
  const normalizedQuote = normalize(quote);

  return (
    normalizedQuote.length > 0 &&
    source.includes(normalizedQuote)
  );
}

export function assertAnalysisEvidence(
  draft: AnalysisDraft,
  input: EvidenceInput,
) {
  const resume = normalize(input.resumeText);
  const job = normalize(input.jobDescription);

  const seen = new Set<string>();

  for (const [index, item] of draft.requirements.entries()) {
    const key = normalize(item.requirement).toLowerCase();

    if (!key) {
      throw new AnalysisEvidenceError('Empty requirement.');
    }

    if (seen.has(key)) {
      throw new AnalysisEvidenceError(
        `Duplicate requirement at index ${index}.`,
      );
    }

    if (!hasQuote(job, item.jobQuote)) {
      throw new AnalysisEvidenceError(
        `Invalid job quotation at index ${index}.`,
      );
    }

    seen.add(key);

    if (item.status === 'missing') {
      if (item.cvQuote !== null) {
        throw new AnalysisEvidenceError(
          `Unexpected CV evidence at index ${index}.`,
        );
      }
    } else {
      if (!item.cvQuote || !hasQuote(resume, item.cvQuote)) {
        throw new AnalysisEvidenceError(
          `Invalid CV quotation at index ${index}.`,
        );
      }
    }
  }
}