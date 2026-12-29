import type { AnalysisDraft } from '../llm/analysis.schema';

export const categoryWeights = {
  skills: 50,
  experience: 35,
  education: 15,
} as const;

const credit = {
  matched: 1,
  partial: 0.5,
  missing: 0,
} as const;

type Category = keyof typeof categoryWeights;

export function scoreRequirements(
  requirements: AnalysisDraft['requirements'],
) {
  const categories = Object.keys(categoryWeights) as Category[];

  const breakdown: Record<Category, number | null> = {
    skills: null,
    experience: null,
    education: null,
  };

  let weighted = 0;
  let applicableWeight = 0;

  for (const category of categories) {
    const items = requirements.filter(
      (item) => item.category === category,
    );

    if (!items.length) continue;

    const possible = items.reduce(
      (sum, item) =>
        sum + (item.importance === 'required' ? 2 : 1),
      0,
    );

    const earned = items.reduce(
      (sum, item) =>
        sum +
        credit[item.status] *
          (item.importance === 'required' ? 2 : 1),
      0,
    );

    const score = (100 * earned) / possible;

    breakdown[category] = Math.round(score);

    weighted += score * categoryWeights[category];
    applicableWeight += categoryWeights[category];
  }

  if (!applicableWeight) {
    throw new Error('No requirements to score.');
  }

  return {
    breakdown,
    estimatedScore: Math.round(weighted / applicableWeight),
  };
}