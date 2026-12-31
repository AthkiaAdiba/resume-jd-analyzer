import type { AnalysisReportData } from '@/lib/analysis/analysis.report';

type Requirement = AnalysisReportData['requirements'][number];

const statusStyles = {
  matched: 'bg-emerald-50 text-emerald-800',
  partial: 'bg-amber-50 text-amber-800',
  missing: 'bg-red-50 text-red-800',
};

const statusLabels = {
  matched: 'Matched',
  partial: 'Partial',
  missing: 'Not evidenced',
};

export default function RequirementCard({ item }: { item: Requirement }) {
  return (
    <article className="space-y-3 border-t border-slate-200 pt-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{item.requirement}</h3>
          <p className="text-xs text-slate-600 capitalize">
            {item.category} · {item.importance}
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[item.status]}`}
        >
          {statusLabels[item.status]}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0 rounded-xl bg-slate-50 p-4">
          <p className="text-xs font-semibold text-slate-600">
            The job asks for
          </p>
          <blockquote className="mt-1 text-sm wrap-break-word">
            {item.jobQuote}
          </blockquote>
        </div>

        <div className="min-w-0 rounded-xl bg-slate-50 p-4">
          <p className="text-xs font-semibold text-slate-600">The CV shows</p>
          <blockquote className="mt-1 text-sm wrap-break-word">
            {item.cvQuote ?? 'No supporting evidence was identified.'}
          </blockquote>
        </div>
      </div>

      <p className="text-sm wrap-break-word text-slate-600">{item.reason}</p>
    </article>
  );
}
