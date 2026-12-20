import { useEffect, useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import {
  COMMON_DEGREES,
  GRAD_YEAR_OPTIONS,
  STATUS_OPTIONS,
  type ApplicationStatus,
  type InternshipPosting,
  type PostingFormValues,
  type StipendCurrency,
  type StipendPeriod,
  type WorkMode,
} from '../types/internship';
import { dedupeSkills, normalizeSkill } from '../utils/eligibility';
import { addDaysDateString, isValidHttpUrl } from '../utils/format';

interface PostingModalProps {
  isOpen: boolean;
  initialPosting: InternshipPosting | null;
  onClose: () => void;
  onSubmit: (values: PostingFormValues, editingId: string | null) => void;
}

function buildInitialValues(posting: InternshipPosting | null): PostingFormValues {
  if (posting) {
    return {
      company: posting.company,
      role: posting.role,
      location: posting.location,
      workMode: posting.workMode,
      season: posting.season,
      deadline: posting.deadline,
      stipendAmount: posting.stipendAmount,
      stipendCurrency: posting.stipendCurrency,
      stipendPeriod: posting.stipendPeriod,
      durationWeeks: posting.durationWeeks,
      requiredSkills: [...posting.requiredSkills],
      minGpa: posting.minGpa,
      eligibleGradYears: [...posting.eligibleGradYears],
      eligibleDegrees: [...posting.eligibleDegrees],
      offersSponsorship: posting.offersSponsorship,
      status: posting.status,
      postingUrl: posting.postingUrl,
      recruiterContact: posting.recruiterContact,
      appliedDate: posting.appliedDate,
      notes: posting.notes,
    };
  }

  return {
    company: '',
    role: '',
    location: '',
    workMode: 'hybrid',
    season: 'Summer 2027',
    deadline: addDaysDateString(14),
    stipendAmount: 6000,
    stipendCurrency: 'USD',
    stipendPeriod: 'month',
    durationWeeks: 12,
    requiredSkills: [],
    minGpa: null,
    eligibleGradYears: [],
    eligibleDegrees: [],
    offersSponsorship: true,
    status: 'saved',
    postingUrl: '',
    recruiterContact: '',
    appliedDate: null,
    notes: '',
  };
}

export function PostingModal({
  isOpen,
  initialPosting,
  onClose,
  onSubmit,
}: PostingModalProps) {
  const [values, setValues] = useState<PostingFormValues>(() =>
    buildInitialValues(initialPosting)
  );
  const [minGpaText, setMinGpaText] = useState<string>(
    initialPosting?.minGpa !== null && initialPosting?.minGpa !== undefined
      ? String(initialPosting.minGpa)
      : ''
  );
  const [skillInput, setSkillInput] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setValues(buildInitialValues(initialPosting));
    setMinGpaText(
      initialPosting?.minGpa !== null && initialPosting?.minGpa !== undefined
        ? String(initialPosting.minGpa)
        : ''
    );
    setSkillInput('');
    setErrors({});
  }, [isOpen, initialPosting]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const addSkillsFromInput = () => {
    if (!skillInput.trim()) return;
    const parsed = skillInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setValues((prev) => ({
      ...prev,
      requiredSkills: dedupeSkills([...prev.requiredSkills, ...parsed]),
    }));
    setSkillInput('');
  };

  const removeSkill = (skill: string) => {
    const key = normalizeSkill(skill);
    setValues((prev) => ({
      ...prev,
      requiredSkills: prev.requiredSkills.filter((s) => normalizeSkill(s) !== key),
    }));
  };

  const toggleGradYear = (year: number) => {
    setValues((prev) => ({
      ...prev,
      eligibleGradYears: prev.eligibleGradYears.includes(year)
        ? prev.eligibleGradYears.filter((y) => y !== year)
        : [...prev.eligibleGradYears, year].sort((a, b) => a - b),
    }));
  };

  const toggleDegree = (degree: string) => {
    setValues((prev) => ({
      ...prev,
      eligibleDegrees: prev.eligibleDegrees.includes(degree)
        ? prev.eligibleDegrees.filter((d) => d !== degree)
        : [...prev.eligibleDegrees, degree],
    }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!values.company.trim()) nextErrors.company = 'Company name is required.';
    if (!values.role.trim()) nextErrors.role = 'Role title is required.';
    if (!values.deadline) nextErrors.deadline = 'Application deadline is required.';

    if (!Number.isFinite(values.stipendAmount) || values.stipendAmount < 0) {
      nextErrors.stipendAmount = 'Stipend must be 0 or greater.';
    }

    if (
      !Number.isFinite(values.durationWeeks) ||
      values.durationWeeks < 1 ||
      values.durationWeeks > 52
    ) {
      nextErrors.durationWeeks = 'Duration must be between 1 and 52 weeks.';
    }

    let parsedMinGpa: number | null = null;
    if (minGpaText.trim() !== '') {
      const n = Number(minGpaText);
      if (!Number.isFinite(n) || n < 0 || n > 4) {
        nextErrors.minGpa = 'Min GPA must be between 0.0 and 4.0.';
      } else {
        parsedMinGpa = n;
      }
    }

    if (!isValidHttpUrl(values.postingUrl)) {
      nextErrors.postingUrl = 'Enter a valid http:// or https:// URL.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    // Include any pending text typed into the skill box
    const pendingSkills = skillInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onSubmit(
      {
        ...values,
        company: values.company.trim(),
        role: values.role.trim(),
        location: values.location.trim() || 'Not specified',
        season: values.season.trim() || 'Summer 2027',
        postingUrl: values.postingUrl.trim(),
        recruiterContact: values.recruiterContact.trim(),
        minGpa: parsedMinGpa,
        requiredSkills: dedupeSkills([...values.requiredSkills, ...pendingSkills]),
      },
      initialPosting?.id ?? null
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="posting-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-surface border border-line rounded-lg flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-4 shrink-0">
          <h2 id="posting-modal-title" className="text-base font-semibold text-ink">
            {initialPosting ? 'Edit internship posting' : 'Log internship posting'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-md transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1">
          <div className="p-6 space-y-5">
            {/* Core Posting Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="form-company" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Company *
                </label>
                <input
                  id="form-company"
                  type="text"
                  value={values.company}
                  onChange={(e) => setValues({ ...values, company: e.target.value })}
                  placeholder="e.g., Stripe"
                  className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                />
                {errors.company && (
                  <p className="mt-1 text-xs text-red-700">{errors.company}</p>
                )}
              </div>

              <div>
                <label htmlFor="form-role" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Role title *
                </label>
                <input
                  id="form-role"
                  type="text"
                  value={values.role}
                  onChange={(e) => setValues({ ...values, role: e.target.value })}
                  placeholder="e.g., Software Engineering Intern"
                  className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                />
                {errors.role && <p className="mt-1 text-xs text-red-700">{errors.role}</p>}
              </div>

              <div>
                <label htmlFor="form-location" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Location
                </label>
                <input
                  id="form-location"
                  type="text"
                  value={values.location}
                  onChange={(e) => setValues({ ...values, location: e.target.value })}
                  placeholder="e.g., Seattle, WA or Remote"
                  className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="form-mode" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Work mode
                  </label>
                  <select
                    id="form-mode"
                    value={values.workMode}
                    onChange={(e) => setValues({ ...values, workMode: e.target.value as WorkMode })}
                    className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                  >
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">On-site</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="form-season" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Term / season
                  </label>
                  <input
                    id="form-season"
                    type="text"
                    value={values.season}
                    onChange={(e) => setValues({ ...values, season: e.target.value })}
                    placeholder="Summer 2027"
                    className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                  />
                </div>
              </div>
            </div>

            {/* Deadline, Stipend, Status */}
            <div className="pt-4 border-t border-line grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="form-deadline" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Deadline *
                </label>
                <input
                  id="form-deadline"
                  type="date"
                  value={values.deadline}
                  onChange={(e) => setValues({ ...values, deadline: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono text-ink bg-surface border border-line rounded-md focus:border-accent tabular-nums"
                />
                {errors.deadline && (
                  <p className="mt-1 text-xs text-red-700">{errors.deadline}</p>
                )}
              </div>

              <div>
                <label htmlFor="form-status" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Application status
                </label>
                <select
                  id="form-status"
                  value={values.status}
                  onChange={(e) =>
                    setValues({ ...values, status: e.target.value as ApplicationStatus })
                  }
                  className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="form-duration" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Duration (weeks)
                </label>
                <input
                  id="form-duration"
                  type="number"
                  min={1}
                  max={52}
                  value={values.durationWeeks}
                  onChange={(e) =>
                    setValues({
                      ...values,
                      durationWeeks: e.target.value === '' ? 12 : Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono text-ink bg-surface border border-line rounded-md focus:border-accent tabular-nums"
                />
                {errors.durationWeeks && (
                  <p className="mt-1 text-xs text-red-700">{errors.durationWeeks}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="form-stipend" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Stipend amount (0 = unpaid)
                </label>
                <input
                  id="form-stipend"
                  type="number"
                  min={0}
                  step="any"
                  value={values.stipendAmount}
                  onChange={(e) =>
                    setValues({
                      ...values,
                      stipendAmount: e.target.value === '' ? 0 : Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono text-ink bg-surface border border-line rounded-md focus:border-accent tabular-nums"
                />
                {errors.stipendAmount && (
                  <p className="mt-1 text-xs text-red-700">{errors.stipendAmount}</p>
                )}
              </div>
              <div>
                <label htmlFor="form-currency" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Currency
                </label>
                <select
                  id="form-currency"
                  value={values.stipendCurrency}
                  onChange={(e) =>
                    setValues({ ...values, stipendCurrency: e.target.value as StipendCurrency })
                  }
                  className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="CAD">CAD (CA$)</option>
                  <option value="INR">INR (₹)</option>
                </select>
              </div>
              <div>
                <label htmlFor="form-period" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Pay cadence
                </label>
                <select
                  id="form-period"
                  value={values.stipendPeriod}
                  onChange={(e) =>
                    setValues({ ...values, stipendPeriod: e.target.value as StipendPeriod })
                  }
                  className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                >
                  <option value="month">Per month</option>
                  <option value="hour">Per hour</option>
                  <option value="week">Per week</option>
                  <option value="total">Total stipend</option>
                </select>
              </div>
            </div>

            {/* Required Skills */}
            <div className="pt-4 border-t border-line">
              <label htmlFor="form-skills" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Required skills
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="form-skills"
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSkillsFromInput();
                    }
                  }}
                  placeholder="Type skills separated by commas (e.g., TypeScript, React, SQL)"
                  className="flex-1 px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                />
                <button
                  type="button"
                  onClick={addSkillsFromInput}
                  className="inline-flex items-center gap-1 px-3.5 py-2 text-sm font-medium text-ink bg-surface-muted hover:bg-line/70 border border-line rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add
                </button>
              </div>
              {values.requiredSkills.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-x-3.5 gap-y-2">
                  {values.requiredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1 text-xs font-medium text-ink border-b border-line pb-0.5"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => removeSkill(skill)}
                        aria-label={`Remove ${skill}`}
                        className="text-ink-muted hover:text-red-700"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Eligibility Rules */}
            <div className="pt-4 border-t border-line space-y-4">
              <h3 className="text-xs font-semibold text-ink">Eligibility requirements</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label htmlFor="form-gpa" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Minimum GPA (4.0 scale, leave blank if none)
                  </label>
                  <input
                    id="form-gpa"
                    type="number"
                    step="0.05"
                    min={0}
                    max={4}
                    value={minGpaText}
                    onChange={(e) => setMinGpaText(e.target.value)}
                    placeholder="e.g., 3.2"
                    className="w-full px-3 py-2 text-sm font-mono text-ink bg-surface border border-line rounded-md focus:border-accent tabular-nums"
                  />
                  {errors.minGpa && <p className="mt-1 text-xs text-red-700">{errors.minGpa}</p>}
                </div>

                <label className="flex items-center gap-2.5 py-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={values.offersSponsorship}
                    onChange={(e) =>
                      setValues({ ...values, offersSponsorship: e.target.checked })
                    }
                    className="w-4 h-4 accent-accent rounded border-line"
                  />
                  <span className="text-sm text-ink">Offers visa sponsorship</span>
                </label>
              </div>

              <div>
                <span className="block text-xs font-medium text-ink-secondary mb-2">
                  Eligible graduation years (leave empty if open to all)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {GRAD_YEAR_OPTIONS.map((yr) => {
                    const active = values.eligibleGradYears.includes(yr);
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => toggleGradYear(yr)}
                        className={`px-3 py-1 text-xs font-mono font-medium rounded-md border transition-colors tabular-nums ${
                          active
                            ? 'bg-accent-soft border-accent text-accent'
                            : 'bg-surface border-line text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {yr}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-ink-secondary mb-2">
                  Target degrees (leave empty if open to all)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_DEGREES.map((deg) => {
                    const active = values.eligibleDegrees.includes(deg);
                    return (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => toggleDegree(deg)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-accent-soft border-accent text-accent'
                            : 'bg-surface border-line text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {deg}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Links & Notes */}
            <div className="pt-4 border-t border-line space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="form-url" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Posting URL
                  </label>
                  <input
                    id="form-url"
                    type="url"
                    value={values.postingUrl}
                    onChange={(e) => setValues({ ...values, postingUrl: e.target.value })}
                    placeholder="https://company.com/careers/intern"
                    className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                  />
                  {errors.postingUrl && (
                    <p className="mt-1 text-xs text-red-700">{errors.postingUrl}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="form-recruiter" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Recruiter / contact
                  </label>
                  <input
                    id="form-recruiter"
                    type="text"
                    value={values.recruiterContact}
                    onChange={(e) =>
                      setValues({ ...values, recruiterContact: e.target.value })
                    }
                    placeholder="Name or email"
                    className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="form-notes" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Notes
                </label>
                <textarea
                  id="form-notes"
                  rows={3}
                  value={values.notes}
                  onChange={(e) => setValues({ ...values, notes: e.target.value })}
                  placeholder="Referral details, OA prep reminders, or interview notes..."
                  className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent resize-y"
                />
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-surface-muted/60 border-t border-line flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-ink-secondary hover:text-ink border border-line bg-surface rounded-md transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap"
            >
              {initialPosting ? 'Save changes' : 'Log posting'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
