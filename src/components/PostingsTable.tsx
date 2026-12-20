import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronRight,
  Plus,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  STATUS_MAP,
  STATUS_OPTIONS,
  WORK_MODE_LABELS,
  type ApplicationStatus,
  type EligibilityResult,
  type InternshipPosting,
  type SortDirection,
  type SortField,
} from '../types/internship';
import {
  formatDeadlineRelative,
  formatShortDate,
  formatStipend,
  formatUsdMonthly,
  normalizeMonthlyStipend,
} from '../utils/format';

interface PostingsTableProps {
  postings: InternshipPosting[];
  totalCount: number;
  evaluations: Map<string, EligibilityResult>;
  sortField: SortField;
  sortDirection: SortDirection;
  onSortChange: (field: SortField) => void;
  onSelectPosting: (posting: InternshipPosting) => void;
  onStatusChange: (id: string, status: ApplicationStatus) => void;
  onResetFilters: () => void;
  onOpenNewPosting: () => void;
  onLoadSampleData?: () => void;
}

function VerdictIndicator({ result }: { result: EligibilityResult }) {
  if (result.verdict === 'eligible') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Eligible
      </span>
    );
  }
  if (result.verdict === 'ineligible') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Ineligible
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {result.verdictLabel}
    </span>
  );
}

export function PostingsTable({
  postings,
  totalCount,
  evaluations,
  sortField,
  sortDirection,
  onSortChange,
  onSelectPosting,
  onStatusChange,
  onResetFilters,
  onOpenNewPosting,
  onLoadSampleData,
}: PostingsTableProps) {
  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return null;
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-ink shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-ink shrink-0" aria-hidden="true" />
    );
  };

  if (totalCount === 0) {
    return (
      <div className="bg-surface border border-line rounded-lg px-6 py-16 text-center">
        <h3 className="text-base font-semibold text-ink">No internship postings logged yet</h3>
        <p className="mt-1.5 text-sm text-ink-secondary max-w-md mx-auto">
          Add a posting with its deadline, stipend, and required skills to automatically check your eligibility and track each application step.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenNewPosting}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Log first posting
          </button>
          {onLoadSampleData && (
            <button
              type="button"
              onClick={onLoadSampleData}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-ink bg-surface border border-line hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Load sample postings (9)
            </button>
          )}
        </div>
      </div>
    );
  }

  if (postings.length === 0) {
    return (
      <div className="bg-surface border border-line rounded-lg px-6 py-14 text-center">
        <h3 className="text-base font-semibold text-ink">No postings match your filters</h3>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Try clearing your search query or adjusting the status and eligibility filters.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-ink bg-surface border border-line hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset filters
        </button>
      </div>
    );
  }

  return (
    <div className="bg-surface border border-line rounded-lg overflow-hidden">
      {/* Desktop Data Grid */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-line bg-surface-muted/60">
              <th scope="col" className="py-2.5 pl-5 pr-3 text-xs font-medium text-ink-muted">
                <button
                  type="button"
                  onClick={() => onSortChange('company')}
                  className="inline-flex items-center gap-1 hover:text-ink transition-colors whitespace-nowrap"
                >
                  Company & Role
                  {renderSortIcon('company')}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-3 text-xs font-medium text-ink-muted">
                <button
                  type="button"
                  onClick={() => onSortChange('skills')}
                  className="inline-flex items-center gap-1 hover:text-ink transition-colors whitespace-nowrap"
                >
                  Eligibility & Skills
                  {renderSortIcon('skills')}
                </button>
              </th>
              <th scope="col" className="py-2.5 px-3 text-xs font-medium text-ink-muted">
                <button
                  type="button"
                  onClick={() => onSortChange('deadline')}
                  className="inline-flex items-center gap-1 hover:text-ink transition-colors whitespace-nowrap"
                >
                  Deadline
                  {renderSortIcon('deadline')}
                </button>
              </th>
              <th
                scope="col"
                className="py-2.5 px-3 text-xs font-medium text-ink-muted text-right"
              >
                <button
                  type="button"
                  onClick={() => onSortChange('stipend')}
                  className="inline-flex items-center justify-end gap-1 hover:text-ink transition-colors whitespace-nowrap ml-auto"
                >
                  Stipend
                  {renderSortIcon('stipend')}
                </button>
              </th>
              <th scope="col" className="py-2.5 pl-3 pr-5 text-xs font-medium text-ink-muted">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {postings.map((posting) => {
              const ev = evaluations.get(posting.id);
              const deadlineMeta = formatDeadlineRelative(posting.deadline, posting.status);
              const monthlyUsd = normalizeMonthlyStipend(
                posting.stipendAmount,
                posting.stipendPeriod,
                posting.durationWeeks,
                posting.stipendCurrency,
                true
              );
              const statusMeta = STATUS_MAP[posting.status];

              return (
                <tr
                  key={posting.id}
                  onClick={() => onSelectPosting(posting)}
                  className="group hover:bg-surface-muted/50 transition-colors cursor-pointer"
                >
                  <td className="py-3 pl-5 pr-3 align-top max-w-[280px]">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="text-sm font-semibold text-ink truncate group-hover:text-accent transition-colors">
                        {posting.company}
                      </span>
                      <span className="text-xs text-ink-muted whitespace-nowrap shrink-0">
                        {posting.season}
                      </span>
                    </div>
                    <p className="text-sm text-ink-secondary truncate mt-0.5">{posting.role}</p>
                    <p className="text-xs text-ink-muted truncate mt-0.5">
                      {posting.location}
                      <span aria-hidden="true" className="mx-1.5 text-line-strong">·</span>
                      {WORK_MODE_LABELS[posting.workMode]}
                    </p>
                  </td>

                  <td className="py-3 px-3 align-top max-w-[260px]">
                    {ev && (
                      <>
                        <div className="flex items-center gap-2.5">
                          <VerdictIndicator result={ev} />
                          {posting.requiredSkills.length > 0 && (
                            <span className="font-mono text-xs text-ink-muted tabular-nums">
                              {ev.matchedSkills.length}/{posting.requiredSkills.length} skills
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-ink-muted truncate">
                          {ev.missingSkills.length > 0
                            ? `Missing: ${ev.missingSkills.join(', ')}`
                            : ev.hardRequirementsMet
                              ? posting.requiredSkills.length > 0
                                ? posting.requiredSkills.slice(0, 4).join(' · ')
                                : 'All stated requirements met'
                              : ev.summary}
                        </p>
                      </>
                    )}
                  </td>

                  <td className="py-3 px-3 align-top whitespace-nowrap">
                    <div className="font-mono text-xs font-medium text-ink tabular-nums">
                      {formatShortDate(posting.deadline)}
                    </div>
                    <div
                      className={`mt-1 text-xs font-medium tabular-nums ${
                        deadlineMeta.tone === 'overdue'
                          ? 'text-red-700'
                          : deadlineMeta.tone === 'urgent'
                            ? 'text-amber-700'
                            : deadlineMeta.tone === 'soon'
                              ? 'text-amber-600'
                              : 'text-ink-muted'
                      }`}
                    >
                      {deadlineMeta.text}
                    </div>
                  </td>

                  <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                    <div className="font-mono text-xs font-medium text-ink tabular-nums">
                      {formatStipend(
                        posting.stipendAmount,
                        posting.stipendCurrency,
                        posting.stipendPeriod
                      )}
                    </div>
                    {posting.stipendAmount > 0 &&
                      (posting.stipendPeriod !== 'month' || posting.stipendCurrency !== 'USD') && (
                        <div className="mt-1 font-mono text-[11px] text-ink-muted tabular-nums">
                          ≈ {formatUsdMonthly(monthlyUsd)}/mo
                        </div>
                      )}
                  </td>

                  <td
                    className="py-3 pl-3 pr-5 align-top whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <select
                        aria-label={`Application status for ${posting.company} ${posting.role}`}
                        value={posting.status}
                        onChange={(e) =>
                          onStatusChange(posting.id, e.target.value as ApplicationStatus)
                        }
                        className={`text-xs font-medium rounded-md border border-line px-2.5 py-1.5 focus:border-accent transition-colors ${statusMeta.surfaceClass} ${statusMeta.textClass}`}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value} className="bg-white text-ink">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => onSelectPosting(posting)}
                        aria-label={`Open details for ${posting.company}`}
                        className="p-1 text-ink-muted hover:text-ink rounded transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked List */}
      <div className="md:hidden divide-y divide-line">
        {postings.map((posting) => {
          const ev = evaluations.get(posting.id);
          const deadlineMeta = formatDeadlineRelative(posting.deadline, posting.status);
          const statusMeta = STATUS_MAP[posting.status];

          return (
            <div
              key={posting.id}
              onClick={() => onSelectPosting(posting)}
              className="p-4 hover:bg-surface-muted/40 transition-colors cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-ink truncate">{posting.company}</h3>
                  <p className="text-sm text-ink-secondary truncate">{posting.role}</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {posting.location}
                    <span aria-hidden="true" className="mx-1.5 text-line-strong">·</span>
                    {WORK_MODE_LABELS[posting.workMode]}
                  </p>
                </div>
                <span className="font-mono text-xs font-medium text-ink tabular-nums shrink-0">
                  {formatStipend(
                    posting.stipendAmount,
                    posting.stipendCurrency,
                    posting.stipendPeriod
                  )}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 text-xs">
                  {ev && <VerdictIndicator result={ev} />}
                  <span aria-hidden="true" className="text-line-strong">·</span>
                  <span
                    className={`font-mono tabular-nums ${
                      deadlineMeta.tone === 'overdue'
                        ? 'text-red-700 font-medium'
                        : deadlineMeta.tone === 'urgent'
                          ? 'text-amber-700 font-medium'
                          : 'text-ink-muted'
                    }`}
                  >
                    {formatShortDate(posting.deadline)} ({deadlineMeta.text})
                  </span>
                </div>

                <div onClick={(e) => e.stopPropagation()}>
                  <select
                    aria-label={`Application status for ${posting.company}`}
                    value={posting.status}
                    onChange={(e) =>
                      onStatusChange(posting.id, e.target.value as ApplicationStatus)
                    }
                    className={`text-xs font-medium rounded-md border border-line px-2 py-1 min-h-[36px] ${statusMeta.surfaceClass} ${statusMeta.textClass}`}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-white text-ink">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
