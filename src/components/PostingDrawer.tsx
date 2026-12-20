import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  STATUS_MAP,
  STATUS_OPTIONS,
  WORK_MODE_LABELS,
  type ApplicationStatus,
  type EligibilityResult,
  type InternshipPosting,
} from '../types/internship';
import {
  formatDeadlineRelative,
  formatShortDate,
  formatStipend,
  formatUsdMonthly,
  isValidHttpUrl,
  normalizeMonthlyStipend,
} from '../utils/format';

interface PostingDrawerProps {
  posting: InternshipPosting | null;
  evaluation: EligibilityResult | null;
  onClose: () => void;
  onEdit: (posting: InternshipPosting) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string, status: ApplicationStatus) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onAddSkillToProfile: (skill: string) => void;
}

export function PostingDrawer({
  posting,
  evaluation,
  onClose,
  onEdit,
  onDuplicate,
  onDelete,
  onStatusChange,
  onUpdateNotes,
  onAddSkillToProfile,
}: PostingDrawerProps) {
  const [notesDraft, setNotesDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setNotesDraft(posting?.notes ?? '');
    setConfirmDelete(false);
  }, [posting]);

  useEffect(() => {
    if (!posting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [posting, onClose]);

  if (!posting) return null;

  const deadlineMeta = formatDeadlineRelative(posting.deadline, posting.status);
  const monthlyUsd = normalizeMonthlyStipend(
    posting.stipendAmount,
    posting.stipendPeriod,
    posting.durationWeeks,
    posting.stipendCurrency,
    true
  );
  const statusMeta = STATUS_MAP[posting.status];
  const hasNotesChange = notesDraft !== posting.notes;
  const safePostingUrl =
    posting.postingUrl && isValidHttpUrl(posting.postingUrl) ? posting.postingUrl : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${posting.company} ${posting.role} details`}
      className="fixed inset-0 z-40 flex justify-end bg-ink/30 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg h-full bg-surface border-l border-line flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-line flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-ink truncate">{posting.company}</h2>
            <p className="text-sm text-ink-secondary truncate mt-0.5">{posting.role}</p>
            <p className="text-xs text-ink-muted mt-1">
              {posting.location}
              <span aria-hidden="true" className="mx-1.5 text-line-strong">·</span>
              {WORK_MODE_LABELS[posting.workMode]}
              <span aria-hidden="true" className="mx-1.5 text-line-strong">·</span>
              {posting.season}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="p-1.5 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-md transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Status & Link Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-line">
            <div className="flex items-center gap-2.5">
              <label htmlFor="drawer-status" className="text-xs font-medium text-ink-muted">
                Status
              </label>
              <select
                id="drawer-status"
                value={posting.status}
                onChange={(e) =>
                  onStatusChange(posting.id, e.target.value as ApplicationStatus)
                }
                className={`text-xs font-medium rounded-md border border-line px-3 py-1.5 focus:border-accent ${statusMeta.surfaceClass} ${statusMeta.textClass}`}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-white text-ink">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {safePostingUrl && (
              <a
                href={safePostingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-accent-hover transition-colors whitespace-nowrap"
              >
                Open posting
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          {/* Key Figures */}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <div>
              <dt className="text-xs text-ink-muted">Deadline</dt>
              <dd className="mt-1 font-mono font-medium text-ink tabular-nums">
                {formatShortDate(posting.deadline)}
              </dd>
              <dd
                className={`text-xs font-medium mt-0.5 tabular-nums ${
                  deadlineMeta.tone === 'overdue'
                    ? 'text-red-700'
                    : deadlineMeta.tone === 'urgent'
                      ? 'text-amber-700'
                      : 'text-ink-muted'
                }`}
              >
                {deadlineMeta.text}
              </dd>
            </div>

            <div>
              <dt className="text-xs text-ink-muted">Stipend</dt>
              <dd className="mt-1 font-mono font-medium text-ink tabular-nums">
                {formatStipend(
                  posting.stipendAmount,
                  posting.stipendCurrency,
                  posting.stipendPeriod
                )}
              </dd>
              {posting.stipendAmount > 0 && (
                <dd className="text-xs font-mono text-ink-muted mt-0.5 tabular-nums">
                  ≈ {formatUsdMonthly(monthlyUsd)}/mo · {posting.durationWeeks} wks
                </dd>
              )}
            </div>

            {posting.appliedDate && (
              <div>
                <dt className="text-xs text-ink-muted">Applied on</dt>
                <dd className="mt-1 font-mono text-xs text-ink tabular-nums">
                  {formatShortDate(posting.appliedDate)}
                </dd>
              </div>
            )}

            {posting.recruiterContact && (
              <div>
                <dt className="text-xs text-ink-muted">Recruiter contact</dt>
                <dd className="mt-1 text-xs text-ink break-all">{posting.recruiterContact}</dd>
              </div>
            )}
          </dl>

          {/* Eligibility Breakdown */}
          {evaluation && (
            <section className="pt-5 border-t border-line">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-semibold text-ink">Eligibility check</h3>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    evaluation.verdict === 'eligible'
                      ? 'text-emerald-700'
                      : evaluation.verdict === 'ineligible'
                        ? 'text-red-700'
                        : 'text-amber-700'
                  }`}
                >
                  {evaluation.verdict === 'eligible' && (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {evaluation.verdict === 'partial' && (
                    <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {evaluation.verdict === 'ineligible' && (
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {evaluation.verdictLabel}
                </span>
              </div>

              <ul className="divide-y divide-line border border-line rounded-md overflow-hidden">
                {evaluation.checks.map((check) => (
                  <li key={check.id} className="px-3.5 py-2.5 flex items-start gap-2.5 text-xs">
                    {check.state === 'pass' ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : check.state === 'fail' ? (
                      <XCircle
                        className="w-3.5 h-3.5 text-red-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertCircle
                        className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <span className="font-medium text-ink">{check.label}</span>
                      <p className="text-ink-muted mt-0.5 leading-relaxed">{check.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Required Skills */}
          {posting.requiredSkills.length > 0 && evaluation && (
            <section className="pt-5 border-t border-line">
              <div className="flex items-baseline justify-between mb-3">
                <h3 className="text-xs font-semibold text-ink">Required skills</h3>
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  {evaluation.matchedSkills.length}/{posting.requiredSkills.length} matched
                </span>
              </div>

              <div className="space-y-1.5">
                {evaluation.matchedSkills.map((skill) => (
                  <div
                    key={`m-${skill}`}
                    className="flex items-center justify-between text-xs py-1 border-b border-line/60"
                  >
                    <span className="inline-flex items-center gap-1.5 text-ink">
                      <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                      {skill}
                    </span>
                    <span className="text-emerald-700 font-medium">In profile</span>
                  </div>
                ))}

                {evaluation.missingSkills.map((skill) => (
                  <div
                    key={`x-${skill}`}
                    className="flex items-center justify-between text-xs py-1 border-b border-line/60"
                  >
                    <span className="text-ink-secondary">{skill}</span>
                    <button
                      type="button"
                      onClick={() => onAddSkillToProfile(skill)}
                      className="inline-flex items-center gap-1 text-accent hover:text-accent-hover font-medium whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      Add to profile
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Notes */}
          <section className="pt-5 border-t border-line">
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="drawer-notes" className="text-xs font-semibold text-ink">
                Notes
              </label>
              {hasNotesChange && (
                <button
                  type="button"
                  onClick={() => onUpdateNotes(posting.id, notesDraft)}
                  className="text-xs font-medium text-accent hover:text-accent-hover"
                >
                  Save notes
                </button>
              )}
            </div>
            <textarea
              id="drawer-notes"
              rows={4}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              onBlur={() => {
                if (hasNotesChange) onUpdateNotes(posting.id, notesDraft);
              }}
              placeholder="Track interview feedback, referral contacts, or prep items..."
              className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent resize-y"
            />
          </section>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 bg-surface-muted/60 border-t border-line flex items-center justify-between gap-2 shrink-0">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Delete
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onDelete(posting.id);
                  onClose();
                }}
                className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors whitespace-nowrap"
              >
                Confirm delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDuplicate(posting.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink bg-surface border border-line hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              Duplicate
            </button>
            <button
              type="button"
              onClick={() => onEdit(posting)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Edit
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
