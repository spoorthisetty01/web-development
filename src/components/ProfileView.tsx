import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, Plus, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import {
  COMMON_DEGREES,
  GRAD_YEAR_OPTIONS,
  WORK_AUTH_LABELS,
  WORK_MODE_LABELS,
  type EligibilityProfile,
  type TrackerExportPayload,
  type WorkAuthorizationStatus,
  type WorkMode,
} from '../types/internship';
import { dedupeSkills, normalizeSkill } from '../utils/eligibility';
import { parseImportPayload } from '../utils/format';

interface ProfileViewProps {
  profile: EligibilityProfile;
  postingsCount: number;
  onSaveProfile: (profile: EligibilityProfile) => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onImportBackup: (payload: TrackerExportPayload, mode: 'replace' | 'merge') => void;
  onLoadSampleData: () => void;
  onClearAllPostings: () => void;
  isCloudMode?: boolean;
}

export function ProfileView({
  profile,
  postingsCount,
  onSaveProfile,
  onExportCsv,
  onExportJson,
  onImportBackup,
  onLoadSampleData,
  onClearAllPostings,
  isCloudMode = false,
}: ProfileViewProps) {
  const [draft, setDraft] = useState<EligibilityProfile>(profile);
  const [skillInput, setSkillInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<TrackerExportPayload | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const handleAddSkills = () => {
    if (!skillInput.trim()) return;
    const parts = skillInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setDraft((prev) => ({
      ...prev,
      skills: dedupeSkills([...prev.skills, ...parts]),
    }));
    setSkillInput('');
  };

  const handleRemoveSkill = (skill: string) => {
    const key = normalizeSkill(skill);
    setDraft((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => normalizeSkill(s) !== key),
    }));
  };

  const handleToggleMode = (mode: WorkMode) => {
    setDraft((prev) => {
      const exists = prev.preferredWorkModes.includes(mode);
      return {
        ...prev,
        preferredWorkModes: exists
          ? prev.preferredWorkModes.filter((m) => m !== mode)
          : [...prev.preferredWorkModes, mode],
      };
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(draft.gpa) || draft.gpa < 0 || draft.gpa > draft.gpaScale) {
      setFormError(`GPA must be between 0 and ${draft.gpaScale}.`);
      return;
    }
    if (!draft.degree.trim()) {
      setFormError('Please specify your degree or major.');
      return;
    }
    setFormError(null);
    onSaveProfile({
      ...draft,
      degree: draft.degree.trim(),
      fullName: draft.fullName.trim(),
      university: draft.university.trim(),
      skills: dedupeSkills(draft.skills),
    });
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setPendingImport(null);

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseImportPayload(text);
      if (result.error || !result.data) {
        setImportError(result.error ?? 'Failed to parse backup file.');
      } else {
        setPendingImport(result.data);
      }
    };
    reader.onerror = () => {
      setImportError('Unable to read the selected file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Eligibility Profile Form */}
      <form
        onSubmit={handleSubmit}
        className="xl:col-span-8 bg-surface border border-line rounded-lg overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-line">
          <h2 className="text-sm font-semibold text-ink">Eligibility profile</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Every logged internship is checked automatically against your GPA, graduation cohort, work authorization, degree, and skills.
          </p>
        </div>

        <div className="p-5 space-y-5">
          {formError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-name" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Full name
              </label>
              <input
                id="profile-name"
                type="text"
                value={draft.fullName}
                onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                placeholder="e.g., Jordan Lee"
                className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
              />
            </div>

            <div>
              <label htmlFor="profile-university" className="block text-xs font-medium text-ink-secondary mb-1.5">
                University / institution
              </label>
              <input
                id="profile-university"
                type="text"
                value={draft.university}
                onChange={(e) => setDraft({ ...draft, university: e.target.value })}
                placeholder="e.g., University of Washington"
                className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
              />
            </div>

            <div>
              <label htmlFor="profile-degree" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Degree / major
              </label>
              <input
                id="profile-degree"
                type="text"
                list="common-degrees-list"
                value={draft.degree}
                onChange={(e) => setDraft({ ...draft, degree: e.target.value })}
                placeholder="Computer Science"
                className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
              />
              <datalist id="common-degrees-list">
                {COMMON_DEGREES.map((deg) => (
                  <option key={deg} value={deg} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="profile-grad" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Graduation year
              </label>
              <select
                id="profile-grad"
                value={draft.graduationYear}
                onChange={(e) =>
                  setDraft({ ...draft, graduationYear: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent tabular-nums"
              >
                {GRAD_YEAR_OPTIONS.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="profile-gpa" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Cumulative GPA
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="profile-gpa"
                  type="number"
                  step="0.01"
                  min={0}
                  max={draft.gpaScale}
                  value={draft.gpa}
                  onChange={(e) =>
                    setDraft({ ...draft, gpa: e.target.value === '' ? 0 : Number(e.target.value) })
                  }
                  className="flex-1 px-3 py-2 text-sm font-mono text-ink bg-surface border border-line rounded-md focus:border-accent tabular-nums"
                />
                <select
                  aria-label="GPA scale"
                  value={draft.gpaScale}
                  onChange={(e) => {
                    const nextScale = Number(e.target.value);
                    setDraft((prev) => ({
                      ...prev,
                      gpaScale: nextScale,
                      gpa: Math.min(prev.gpa, nextScale),
                    }));
                  }}
                  className="px-3 py-2 text-sm font-mono text-ink-secondary bg-surface border border-line rounded-md focus:border-accent tabular-nums"
                >
                  <option value={4}>/ 4.0</option>
                  <option value={5}>/ 5.0</option>
                  <option value={10}>/ 10.0</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="profile-auth" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Work authorization
              </label>
              <select
                id="profile-auth"
                value={draft.workAuthorization}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    workAuthorization: e.target.value as WorkAuthorizationStatus,
                  })
                }
                className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
              >
                {Object.entries(WORK_AUTH_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-ink-secondary mb-2">
              Preferred work modes
            </span>
            <div className="flex flex-wrap gap-2">
              {(['remote', 'hybrid', 'onsite'] as WorkMode[]).map((mode) => {
                const active = draft.preferredWorkModes.includes(mode);
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleToggleMode(mode)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-accent-soft border-accent text-accent'
                        : 'bg-surface border-line text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {WORK_MODE_LABELS[mode]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Skills Inventory */}
          <div className="pt-4 border-t border-line">
            <label htmlFor="profile-skill-input" className="block text-xs font-medium text-ink-secondary mb-1.5">
              Skills inventory ({draft.skills.length})
            </label>
            <p className="text-xs text-ink-muted mb-2.5">
              Type one or more comma-separated skills (e.g., Docker, Go, GraphQL) and press Add or Enter.
            </p>
            <div className="flex items-center gap-2">
              <input
                id="profile-skill-input"
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSkills();
                  }
                }}
                placeholder="Add skill (e.g., Docker, Kubernetes)"
                className="flex-1 px-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
              />
              <button
                type="button"
                onClick={handleAddSkills}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-ink bg-surface-muted hover:bg-line/70 border border-line rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add
              </button>
            </div>

            {draft.skills.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                {draft.skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 text-xs font-medium text-ink border-b border-line pb-0.5"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill)}
                      aria-label={`Remove ${skill}`}
                      className="text-ink-muted hover:text-red-700 transition-colors p-0.5"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-ink-muted">No skills listed yet.</p>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 bg-surface-muted/60 border-t border-line flex items-center justify-between gap-3">
          <span className="text-xs text-ink-muted">
            {isCloudMode
              ? 'Synced to your Google account in Firestore.'
              : 'Changes are stored locally in this browser.'}
          </span>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Save profile
          </button>
        </div>
      </form>

      {/* Data Management */}
      <aside className="xl:col-span-4 space-y-6">
        <section className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-line">
            <h2 className="text-sm font-semibold text-ink">Export & backup</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Download your {postingsCount} tracked postings as a spreadsheet or portable JSON backup.
            </p>
          </div>
          <div className="p-5 space-y-2.5">
            <button
              type="button"
              onClick={onExportCsv}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-ink bg-surface hover:bg-surface-muted border border-line rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-ink-muted" aria-hidden="true" />
              Export postings CSV
            </button>
            <button
              type="button"
              onClick={onExportJson}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-ink bg-surface hover:bg-surface-muted border border-line rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-ink-muted" aria-hidden="true" />
              Download JSON backup
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-accent bg-accent-soft hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              Import JSON backup
            </button>

            {importError && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-2.5">
                {importError}
              </p>
            )}

            {pendingImport && (
              <div className="p-3 bg-surface-muted border border-line rounded-md space-y-2.5">
                <p className="text-xs text-ink">
                  Ready to import <strong className="font-semibold">{pendingImport.postings.length}</strong> postings and profile from backup.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onImportBackup(pendingImport, 'merge');
                      setPendingImport(null);
                    }}
                    className="flex-1 px-3 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap"
                  >
                    Merge new
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onImportBackup(pendingImport, 'replace');
                      setPendingImport(null);
                    }}
                    className="flex-1 px-3 py-1.5 text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
                  >
                    Replace all
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingImport(null)}
                    className="p-1.5 text-ink-muted hover:text-ink"
                    aria-label="Cancel import"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-line">
            <h2 className="text-sm font-semibold text-ink">Workspace data</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Restore starter sample entries or clear your local ledger.
            </p>
          </div>
          <div className="p-5 space-y-2.5">
            <button
              type="button"
              onClick={onLoadSampleData}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-ink-secondary hover:text-ink bg-surface hover:bg-surface-muted border border-line rounded-md transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reset to sample postings
            </button>

            {!confirmClear ? (
              <button
                type="button"
                disabled={postingsCount === 0}
                onClick={() => setConfirmClear(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Clear all postings
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllPostings();
                    setConfirmClear(false);
                  }}
                  className="flex-1 px-3 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors whitespace-nowrap"
                >
                  Confirm clear ({postingsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-2 text-xs font-medium text-ink-secondary border border-line rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}
