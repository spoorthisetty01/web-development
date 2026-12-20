import { useMemo } from 'react';
import { Check, Plus } from 'lucide-react';
import type { EligibilityProfile, InternshipPosting } from '../types/internship';
import { computeSkillGaps } from '../utils/eligibility';
import { formatStipend, formatUsdMonthly, normalizeMonthlyStipend } from '../utils/format';

interface SkillsViewProps {
  postings: InternshipPosting[];
  profile: EligibilityProfile;
  onToggleSkill: (skill: string) => void;
  onSelectPosting: (posting: InternshipPosting) => void;
}

export function SkillsView({
  postings,
  profile,
  onToggleSkill,
  onSelectPosting,
}: SkillsViewProps) {
  const skillGaps = useMemo(() => computeSkillGaps(postings, profile), [postings, profile]);

  const missingSkills = skillGaps.filter((s) => !s.hasSkill);
  const matchedSkills = skillGaps.filter((s) => s.hasSkill);
  const maxDemand = skillGaps.reduce((max, s) => Math.max(max, s.count), 1);

  const stipendComparison = useMemo(() => {
    return postings
      .filter((p) => p.stipendAmount > 0 && p.status !== 'rejected' && p.status !== 'withdrawn')
      .map((posting) => ({
        posting,
        monthlyUsd: normalizeMonthlyStipend(
          posting.stipendAmount,
          posting.stipendPeriod,
          posting.durationWeeks,
          posting.stipendCurrency,
          true
        ),
      }))
      .sort((a, b) => b.monthlyUsd - a.monthlyUsd);
  }, [postings]);

  const maxMonthlyUsd = stipendComparison.reduce((max, item) => Math.max(max, item.monthlyUsd), 1);

  if (postings.length === 0) {
    return (
      <div className="bg-surface border border-line rounded-lg px-6 py-16 text-center">
        <h3 className="text-base font-semibold text-ink">No skill demand data yet</h3>
        <p className="mt-1.5 text-sm text-ink-secondary max-w-md mx-auto">
          Log internship postings with required skills and stipends to see which missing skills unlock the most roles and compare monthly compensation.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Skill Gap Priorities */}
      <div className="xl:col-span-7 space-y-6">
        <section className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-baseline justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Missing skills across postings</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Ranked by how many tracked roles require them. Add any skill you already know to recalculate eligibility immediately.
              </p>
            </div>
            <span className="font-mono text-xs text-ink-muted tabular-nums shrink-0">
              {missingSkills.length} missing
            </span>
          </div>

          {missingSkills.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-emerald-700">
              Your profile covers every required skill across all tracked postings.
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {missingSkills.map((item) => {
                const widthPct = Math.max(6, Math.round((item.count / maxDemand) * 100));
                return (
                  <li
                    key={item.key}
                    className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-surface-muted/40 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-medium text-ink truncate">{item.skill}</span>
                        <span className="font-mono text-xs text-ink-muted tabular-nums shrink-0">
                          {item.count} role{item.count === 1 ? '' : 's'}
                          {item.activeCount !== item.count && ` (${item.activeCount} active)`}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-600 rounded-full"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleSkill(item.skill)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-accent bg-accent-soft hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      I have this
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-baseline justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Matched skills in your profile</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Skills appearing in your tracked postings that you already meet.
              </p>
            </div>
            <span className="font-mono text-xs text-ink-muted tabular-nums shrink-0">
              {matchedSkills.length} matched
            </span>
          </div>

          {matchedSkills.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-ink-muted">
              No overlapping skills found yet. Update your eligibility profile to add your skills.
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {matchedSkills.map((item) => {
                const widthPct = Math.max(6, Math.round((item.count / maxDemand) * 100));
                return (
                  <li
                    key={item.key}
                    className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-surface-muted/40 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-medium text-ink truncate inline-flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                          {item.skill}
                        </span>
                        <span className="font-mono text-xs text-ink-muted tabular-nums shrink-0">
                          {item.count} role{item.count === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleSkill(item.skill)}
                      className="px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-red-700 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Stipend Comparison */}
      <section className="xl:col-span-5 bg-surface border border-line rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-line">
          <h2 className="text-sm font-semibold text-ink">Stipend comparison (active roles)</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Normalized to estimated monthly USD equivalents (40 hrs/week for hourly roles). Approximate FX used for non-USD currencies.
          </p>
        </div>

        {stipendComparison.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-ink-muted">
            No active paid postings logged yet.
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {stipendComparison.map(({ posting, monthlyUsd }) => {
              const widthPct = Math.max(8, Math.round((monthlyUsd / maxMonthlyUsd) * 100));
              return (
                <li key={posting.id}>
                  <button
                    type="button"
                    onClick={() => onSelectPosting(posting)}
                    className="w-full px-5 py-3.5 text-left hover:bg-surface-muted/50 transition-colors"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-sm font-medium text-ink">{posting.company}</span>
                        <span aria-hidden="true" className="mx-1.5 text-line-strong">·</span>
                        <span className="text-xs text-ink-muted">{posting.role}</span>
                      </div>
                      <span className="font-mono text-xs font-semibold text-ink tabular-nums shrink-0">
                        {formatUsdMonthly(monthlyUsd)}/mo
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent rounded-full"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-ink-muted tabular-nums">
                      Listed: {formatStipend(posting.stipendAmount, posting.stipendCurrency, posting.stipendPeriod)}
                      {posting.durationWeeks ? ` · ${posting.durationWeeks} weeks` : ''}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
