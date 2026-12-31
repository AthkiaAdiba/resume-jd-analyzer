import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { AnalysisReportData } from '@/lib/analysis/analysis.report';
import AnalysisScore from './AnalysisScore';
import RequirementCard from './RequirementCard';

type AnalysisReportProps = {
  report: AnalysisReportData;
  onEdit: () => void;
};

export default function AnalysisReport({
  report,
  onEdit,
}: AnalysisReportProps) {
  const sample = report.kind === 'sample';

  const review = report.requirements.filter(
    (item) => item.status !== 'matched',
  );

  const priority =
    review.find((item) => item.importance === 'required') ?? review[0];

  return (
    <section aria-labelledby="report-heading" className="space-y-6">
      <Button type="button" variant="ghost" onClick={onEdit}>
        ← Edit inputs
      </Button>

      <div>
        <h1
          id="report-heading"
          className="text-2xl font-bold sm:text-3xl"
        >
          {report.role}
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          {sample
            ? 'Fictional sample report.'
            : 'AI estimate. Review the evidence and judgments yourself.'}
          {' '}No report was saved.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.375fr)]">
        <div className="min-w-0 space-y-6">
          <AnalysisScore report={report} />

          <Card className="gap-5 rounded-2xl bg-white p-5 sm:p-7">
            <h2 className="text-lg font-bold">
              Requirements and evidence
            </h2>

            {report.requirements.map((item) => (
              <RequirementCard
                key={item.requirement}
                item={item}
              />
            ))}
          </Card>
        </div>

        <Card className="gap-3 rounded-2xl bg-white p-5 sm:p-7">
          <h2 className="font-bold">
            What to improve first
          </h2>

          <p className="text-sm wrap-break-word text-slate-700">
            {priority
              ? `Review ${priority.requirement}. Add evidence only if it reflects your real experience.`
              : 'Review your matches and make your strongest evidence clear.'}
          </p>
        </Card>
      </div>
    </section>
  );
}