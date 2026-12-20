import type { EligibilityResult, InternshipPosting } from '../types/internship';
import { daysUntilDeadline, formatUsdMonthly, normalizeMonthlyStipend } from '../utils/format';

interface MetricsStripProps {
  postings: InternshipPosting[];
  evaluations: Map<string, EligibilityResult>;
}

export function MetricsStrip({ postings, evaluations }: MetricsStripProps) {
  const activePostings = postings.filter(
    (p) => p.status !== 'rejected' && p.status !== 'withdrawn'
  );

  const eligibleActive = activePostings.filter(
    (p) => evaluations.get(p.id)?.verdict === 'eligible'
  );
  const eligibleUnapplied = eligibleActive.filter((p) => p.status === 'saved');

  const upcomingSaved = postings
    .filter((p) => p.status === 'saved')
    .map((p) => ({ posting: p, days: daysUntilDeadline(p.deadline) }))
    .filter((item): item is { posting: InternshipPosting; days: number } => item.days !== null)
    .sort((a, b) => a.days - b.days);

  const dueWithin14 = upcomingSaved.filter((item) => item.days >= 0 && item.days <= 14);
  const overdueCount = upcomingSaved.filter((item) => item.days < 0).length;
  const nextDeadline = dueWithin14[0];

  const paidMonthlyValues = activePostings
    .filter((p) => p.stipendAmount > 0)
    .map((p) =>
      normalizeMonthlyStipend(
        p.stipendAmount,
        p.stipendPeriod,
        p.durationWeeks,
        p.stipendCurrency,
        true
      )
    );

  const avgMonthly =
    paidMonthlyValues.length > 0
      ? paidMonthlyValues.reduce((sum, val) => sum + val, 0) / paidMonthlyValues.length
      : 0;

  const interviewOrOfferCount = activePostings.filter(
    (p) => p.status === 'interview' || p.status === 'offer'
  ).length;

  return (
    <section
      aria-label="Pipeline summary"
      className="bg-surface border border-line rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-line"
    >
      <div className="px-5 py-4 border-r lg:border-r-0 border-line">
        <p className="text-xs font-medium text-ink-muted">Tracked roles</p>
        <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums tracking-tight">
          {postings.length}
        </p>
        <p className="mt-1 text-xs text-ink-secondary tabular-nums">
          {activePostings.length} active
          <span aria-hidden="true" className="mx-1.5 text-line-strong">·</span>
          {interviewOrOfferCount} late-stage
        </p>
      </div>

      <div className="px-5 py-4">
        <p className="text-xs font-medium text-ink-muted">Fully eligible</p>
        <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums tracking-tight">
          {eligibleActive.length}
        </p>
        <p className="mt-1 text-xs text-ink-secondary tabular-nums">
          {eligibleUnapplied.length} ready to apply
          <span aria-hidden="true" className="mx-1.5 text-line-strong">·</span>
          {activePostings.length > 0
            ? `${Math.round((eligibleActive.length / activePostings.length) * 100)}% of active`
            : 'No active roles'}
        </p>
      </div>

      <div className="px-5 py-4 border-r lg:border-r-0 border-line">
        <p className="text-xs font-medium text-ink-muted">Due in 14 days</p>
        <p
          className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums tracking-tight ${
            dueWithin14.length > 0 || overdueCount > 0 ? 'text-amber-700' : 'text-ink'
          }`}
        >
          {dueWithin14.length}
        </p>
        <p className="mt-1 text-xs text-ink-secondary truncate tabular-nums">
          {overdueCount > 0
            ? `${overdueCount} overdue`
            : nextDeadline
              ? `Next in ${nextDeadline.days === 0 ? 'today' : `${nextDeadline.days}d`} (${nextDeadline.posting.company})`
              : 'No urgent saved deadlines'}
        </p>
      </div>

      <div className="px-5 py-4">
        <p className="text-xs font-medium text-ink-muted">Avg. monthly stipend</p>
        <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums tracking-tight">
          {paidMonthlyValues.length > 0 ? formatUsdMonthly(avgMonthly) : '—'}
        </p>
        <p className="mt-1 text-xs text-ink-secondary tabular-nums">
          {paidMonthlyValues.length} paid role{paidMonthlyValues.length === 1 ? '' : 's'}
          <span aria-hidden="true" className="mx-1.5 text-line-strong">·</span>
          USD est.
        </p>
      </div>
    </section>
  );
}
