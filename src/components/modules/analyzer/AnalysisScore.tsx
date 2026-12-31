import { Card } from '@/components/ui/card';
import type { AnalysisReportData } from '@/lib/analysis/analysis.report';
import { categoryWeights } from '@/lib/analysis/analysis.scoring';

const categories = [
  { key: 'skills', label: 'Skills match' },
  { key: 'experience', label: 'Experience' },
  { key: 'education', label: 'Education' },
] as const;

export default function AnalysisScore({
  report,
}: {
  report: AnalysisReportData;
}) {
  const reviewCount = report.requirements.filter(
    (item) => item.status !== 'matched',
  ).length;

  return (
    <Card className="gap-5 rounded-2xl bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-center gap-6">
        <div
          className="grid size-28 shrink-0 place-items-center rounded-full p-2"
          style={{
            background: `conic-gradient(#4F46E5 ${report.estimatedScore}%, #E5E7EB 0)`,
          }}
        >
          <div className="grid size-full place-content-center rounded-full bg-white text-center">
            <span className="text-3xl font-bold">{report.estimatedScore}%</span>
            <span className="text-xs text-slate-600">Estimated match</span>
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold">{reviewCount} to review</h2>
          <p className="text-sm text-slate-600">
            Review partial and missing evidence.
          </p>
        </div>
      </div>

      <div className="space-y-4 border-t border-slate-200 pt-5">
        {categories.map(({ key, label }) => {
          const value = report.breakdown[key];

          return (
            <div key={key}>
              <div className="flex justify-between gap-2 text-sm">
                <span>
                  {label} ({categoryWeights[key]}% base weight)
                </span>
                <span className="font-semibold">
                  {value === null ? 'Not assessed' : `${value}%`}
                </span>
              </div>

              {value !== null && (
                <div className="mt-2 h-2 rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-indigo-600"
                    style={{ width: `${value}%` }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
