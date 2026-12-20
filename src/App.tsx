import { useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarDays,
  Download,
  LayoutGrid,
  List,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  Plus,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { DeadlinesView } from './components/DeadlinesView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MetricsStrip } from './components/MetricsStrip';
import { PostingDrawer } from './components/PostingDrawer';
import { PostingModal } from './components/PostingModal';
import { PostingsBoard } from './components/PostingsBoard';
import { PostingsTable } from './components/PostingsTable';
import { ProfileView } from './components/ProfileView';
import { SkillsView } from './components/SkillsView';
import { useTrackerStore } from './hooks/useTrackerStore';
import {
  STATUS_OPTIONS,
  WORK_MODE_LABELS,
  type ActiveTab,
  type ApplicationStatus,
  type EligibilityResult,
  type EligibilityVerdict,
  type InternshipPosting,
  type PostingFormValues,
  type PostingsViewMode,
  type SortDirection,
  type SortField,
  type TrackerExportPayload,
  type WorkMode,
} from './types/internship';
import { evaluateEligibility } from './utils/eligibility';
import {
  daysUntilDeadline,
  exportPostingsToCsv,
  normalizeMonthlyStipend,
  parseLocalDate,
  todayDateString,
  triggerDownload,
} from './utils/format';

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: typeof Briefcase;
}> = [
  { id: 'postings', label: 'Postings', icon: Briefcase },
  { id: 'deadlines', label: 'Deadlines', icon: CalendarDays },
  { id: 'skills', label: 'Skills & Fit', icon: ListChecks },
  { id: 'profile', label: 'Eligibility Profile', icon: UserCheck },
];

const TAB_TITLES: Record<ActiveTab, string> = {
  postings: 'Postings',
  deadlines: 'Deadlines',
  skills: 'Skills & Fit',
  profile: 'Eligibility Profile',
};

function TrackerWorkspace() {
  const {
    user,
    authBusy,
    isCloudMode,
    cloudLoading,
    localPostingsCount,
    postings,
    profile,
    storageError,
    notice,
    dismissNotice,
    signInWithGoogle,
    signOutUser,
    syncLocalToCloud,
    addPosting,
    updatePosting,
    updateStatus,
    duplicatePosting,
    deletePosting,
    updateProfile,
    toggleProfileSkill,
    addProfileSkill,
    clearAllPostings,
    loadSampleData,
    importBackup,
  } = useTrackerStore();

  const [activeTab, setActiveTab] = useState<ActiveTab>('postings');
  const [viewMode, setViewMode] = useState<PostingsViewMode>('table');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'all' | 'active'>('all');
  const [eligibilityFilter, setEligibilityFilter] = useState<EligibilityVerdict | 'all'>('all');
  const [workModeFilter, setWorkModeFilter] = useState<WorkMode | 'all'>('all');
  const [dueSoonOnly, setDueSoonOnly] = useState(false);
  const [paidOnly, setPaidOnly] = useState(false);
  const [sortField, setSortField] = useState<SortField>('deadline');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Modal & drawer state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPosting, setEditingPosting] = useState<InternshipPosting | null>(null);
  const [selectedPostingId, setSelectedPostingId] = useState<string | null>(null);

  const evaluations = useMemo(() => {
    const map = new Map<string, EligibilityResult>();
    for (const posting of postings) {
      map.set(posting.id, evaluateEligibility(posting, profile));
    }
    return map;
  }, [postings, profile]);

  const selectedPosting = useMemo(
    () => postings.find((p) => p.id === selectedPostingId) ?? null,
    [postings, selectedPostingId]
  );

  const filteredPostings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = postings.filter((posting) => {
      if (statusFilter === 'active') {
        if (posting.status === 'rejected' || posting.status === 'withdrawn') return false;
      } else if (statusFilter !== 'all' && posting.status !== statusFilter) {
        return false;
      }

      if (eligibilityFilter !== 'all') {
        if (evaluations.get(posting.id)?.verdict !== eligibilityFilter) return false;
      }

      if (workModeFilter !== 'all' && posting.workMode !== workModeFilter) {
        return false;
      }

      if (dueSoonOnly) {
        const days = daysUntilDeadline(posting.deadline);
        if (days === null || days < 0 || days > 14) return false;
      }

      if (paidOnly && posting.stipendAmount <= 0) {
        return false;
      }

      if (query) {
        const haystack = [
          posting.company,
          posting.role,
          posting.location,
          posting.season,
          posting.notes,
          ...posting.requiredSkills,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'deadline': {
          const da = parseLocalDate(a.deadline)?.getTime() ?? Number.MAX_SAFE_INTEGER;
          const db = parseLocalDate(b.deadline)?.getTime() ?? Number.MAX_SAFE_INTEGER;
          cmp = da - db;
          break;
        }
        case 'stipend': {
          const sa = normalizeMonthlyStipend(
            a.stipendAmount,
            a.stipendPeriod,
            a.durationWeeks,
            a.stipendCurrency,
            true
          );
          const sb = normalizeMonthlyStipend(
            b.stipendAmount,
            b.stipendPeriod,
            b.durationWeeks,
            b.stipendCurrency,
            true
          );
          cmp = sa - sb;
          break;
        }
        case 'skills': {
          const ra = evaluations.get(a.id)?.skillMatchRatio ?? 0;
          const rb = evaluations.get(b.id)?.skillMatchRatio ?? 0;
          cmp = ra - rb;
          break;
        }
        case 'company':
          cmp = a.company.localeCompare(b.company);
          break;
        case 'updated':
          cmp = a.updatedAt.localeCompare(b.updatedAt);
          break;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [
    postings,
    evaluations,
    searchQuery,
    statusFilter,
    eligibilityFilter,
    workModeFilter,
    dueSoonOnly,
    paidOnly,
    sortField,
    sortDirection,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    eligibilityFilter !== 'all' ||
    workModeFilter !== 'all' ||
    dueSoonOnly ||
    paidOnly;

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setEligibilityFilter('all');
    setWorkModeFilter('all');
    setDueSoonOnly(false);
    setPaidOnly(false);
  };

  const handleSortChange = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'stipend' || field === 'skills' ? 'desc' : 'asc');
    }
  };

  const handleOpenNewModal = () => {
    setEditingPosting(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (posting: InternshipPosting) => {
    setSelectedPostingId(null);
    setEditingPosting(posting);
    setModalOpen(true);
  };

  const handleModalSubmit = (values: PostingFormValues, editingId: string | null) => {
    if (editingId) {
      updatePosting(editingId, values);
    } else {
      addPosting(values);
    }
  };

  const handleExportCsv = () => {
    const csv = exportPostingsToCsv(postings, (p) => {
      const ev = evaluations.get(p.id);
      return {
        verdictLabel: ev?.verdictLabel ?? 'Unknown',
        missingSkills: ev?.missingSkills ?? [],
      };
    });
    triggerDownload(csv, `internledger-postings-${todayDateString()}.csv`, 'text/csv;charset=utf-8');
  };

  const handleExportJson = () => {
    const payload: TrackerExportPayload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      profile,
      postings,
    };
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `internledger-backup-${todayDateString()}.json`,
      'application/json'
    );
  };

  const upcomingCount = postings.filter((p) => {
    if (p.status !== 'saved') return false;
    const days = daysUntilDeadline(p.deadline);
    return days !== null && days >= 0 && days <= 14;
  }).length;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-surface border-r border-line">
      <div className="h-[60px] px-5 border-b border-line flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setActiveTab('postings');
            setMobileMenuOpen(false);
          }}
          className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
        >
          InternLedger
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-ink-muted hover:text-ink rounded-md"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                active
                  ? 'bg-accent-soft text-accent'
                  : 'text-ink-secondary hover:text-ink hover:bg-surface-muted'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {item.label}
              </span>
              {item.id === 'postings' && postings.length > 0 && (
                <span className="font-mono text-xs tabular-nums text-ink-muted">
                  {postings.length}
                </span>
              )}
              {item.id === 'deadlines' && upcomingCount > 0 && (
                <span className="font-mono text-xs tabular-nums text-amber-700">
                  {upcomingCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-line space-y-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('profile');
            setMobileMenuOpen(false);
          }}
          className="w-full text-left group"
        >
          <p className="text-xs font-medium text-ink truncate group-hover:text-accent transition-colors">
            {profile.fullName || 'Your Profile'}
          </p>
          <p className="mt-0.5 text-[11px] font-mono text-ink-muted tabular-nums truncate">
            GPA {profile.gpa.toFixed(2)}/{profile.gpaScale} · {profile.graduationYear} · {profile.skills.length} skills
          </p>
        </button>

        <button
          type="button"
          onClick={handleExportCsv}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink bg-surface-muted hover:bg-line/70 rounded-md transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export CSV
        </button>

        {isCloudMode && user ? (
          <div className="pt-2 border-t border-line flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-ink truncate">
                {user.displayName || user.email}
              </p>
              <p className="text-[10px] text-emerald-700">Synced with cloud</p>
            </div>
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void signOutUser()}
              aria-label="Sign out"
              className="p-1.5 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-md transition-colors shrink-0 disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void signInWithGoogle()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-accent bg-accent-soft hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
            {authBusy ? 'Signing in...' : 'Sign in with Google'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-ink/40"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="w-[260px] h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb left, 1 primary action right */}
        <header className="h-[60px] bg-surface border-b border-line px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1.5 text-ink-secondary hover:text-ink rounded-md"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-ink-muted whitespace-nowrap">Workspace</span>
              <span className="hidden sm:inline text-line-strong" aria-hidden="true">/</span>
              <h1 className="font-display font-semibold text-ink truncate whitespace-nowrap">
                {TAB_TITLES[activeTab]}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenNewModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Log posting
          </button>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {storageError && (
            <div
              role="alert"
              className="px-4 py-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md"
            >
              {storageError}
            </div>
          )}

          {isCloudMode && !cloudLoading && postings.length === 0 && localPostingsCount > 0 && (
            <div className="px-4 py-3 bg-surface border border-line rounded-md flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-ink-secondary">
                You have <strong className="font-semibold text-ink">{localPostingsCount}</strong> postings saved locally in this browser.
              </p>
              <button
                type="button"
                onClick={syncLocalToCloud}
                className="px-3 py-1.5 text-xs font-medium text-accent bg-accent-soft hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
              >
                Import to cloud account
              </button>
            </div>
          )}

          {activeTab === 'postings' && (
            <>
              <MetricsStrip postings={postings} evaluations={evaluations} />

              {/* Toolbar */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search
                      className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search company, role, location, or skill..."
                      className="w-full pl-9 pr-3 py-2 text-sm text-ink bg-surface border border-line rounded-md focus:border-accent"
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {/* Segmented View Toggle */}
                    <div
                      role="group"
                      aria-label="View mode"
                      className="inline-flex items-center p-1 bg-surface-muted border border-line rounded-md"
                    >
                      <button
                        type="button"
                        onClick={() => setViewMode('table')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          viewMode === 'table'
                            ? 'bg-surface text-ink border border-line'
                            : 'text-ink-secondary hover:text-ink border border-transparent'
                        }`}
                      >
                        <List className="w-3.5 h-3.5" aria-hidden="true" />
                        Table
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('board')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          viewMode === 'board'
                            ? 'bg-surface text-ink border border-line'
                            : 'text-ink-secondary hover:text-ink border border-transparent'
                        }`}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                        Board
                      </button>
                    </div>
                  </div>
                </div>

                {/* Filter Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as ApplicationStatus | 'all' | 'active')
                    }
                    className="text-xs font-medium text-ink-secondary bg-surface border border-line rounded-md px-2.5 py-1.5 focus:border-accent"
                  >
                    <option value="all">All statuses</option>
                    <option value="active">Active only</option>
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by eligibility"
                    value={eligibilityFilter}
                    onChange={(e) =>
                      setEligibilityFilter(e.target.value as EligibilityVerdict | 'all')
                    }
                    className="text-xs font-medium text-ink-secondary bg-surface border border-line rounded-md px-2.5 py-1.5 focus:border-accent"
                  >
                    <option value="all">All eligibility</option>
                    <option value="eligible">Eligible</option>
                    <option value="partial">Partial match</option>
                    <option value="ineligible">Ineligible</option>
                  </select>

                  <select
                    aria-label="Filter by work mode"
                    value={workModeFilter}
                    onChange={(e) => setWorkModeFilter(e.target.value as WorkMode | 'all')}
                    className="text-xs font-medium text-ink-secondary bg-surface border border-line rounded-md px-2.5 py-1.5 focus:border-accent"
                  >
                    <option value="all">All work modes</option>
                    {Object.entries(WORK_MODE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setDueSoonOnly((prev) => !prev)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                      dueSoonOnly
                        ? 'bg-amber-50 border-amber-300 text-amber-800'
                        : 'bg-surface border-line text-ink-secondary hover:text-ink'
                    }`}
                  >
                    Due ≤ 14 days
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaidOnly((prev) => !prev)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                      paidOnly
                        ? 'bg-accent-soft border-accent text-accent'
                        : 'bg-surface border-line text-ink-secondary hover:text-ink'
                    }`}
                  >
                    Paid only
                  </button>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-2 py-1.5 text-xs font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap"
                    >
                      Clear filters
                    </button>
                  )}

                  <span className="ml-auto font-mono text-xs text-ink-muted tabular-nums whitespace-nowrap">
                    {filteredPostings.length} of {postings.length}
                  </span>
                </div>
              </div>

              {cloudLoading ? (
                <div className="bg-surface border border-line rounded-lg divide-y divide-line overflow-hidden">
                  {[0, 1, 2, 3, 4].map((row) => (
                    <div key={row} className="px-5 py-4 flex items-center gap-4 animate-pulse">
                      <div className="h-4 w-44 bg-surface-muted rounded" />
                      <div className="h-4 w-32 bg-surface-muted rounded" />
                      <div className="h-4 w-20 bg-surface-muted rounded ml-auto" />
                      <div className="h-7 w-24 bg-surface-muted rounded" />
                    </div>
                  ))}
                </div>
              ) : viewMode === 'table' ? (
                <PostingsTable
                  postings={filteredPostings}
                  totalCount={postings.length}
                  evaluations={evaluations}
                  sortField={sortField}
                  sortDirection={sortDirection}
                  onSortChange={handleSortChange}
                  onSelectPosting={(p) => setSelectedPostingId(p.id)}
                  onStatusChange={updateStatus}
                  onResetFilters={resetFilters}
                  onOpenNewPosting={handleOpenNewModal}
                  onLoadSampleData={loadSampleData}
                />
              ) : (
                <PostingsBoard
                  postings={filteredPostings}
                  evaluations={evaluations}
                  onSelectPosting={(p) => setSelectedPostingId(p.id)}
                  onStatusChange={updateStatus}
                />
              )}
            </>
          )}

          {activeTab === 'deadlines' && (
            <DeadlinesView
              postings={postings}
              evaluations={evaluations}
              onSelectPosting={(p) => setSelectedPostingId(p.id)}
            />
          )}

          {activeTab === 'skills' && (
            <SkillsView
              postings={postings}
              profile={profile}
              onToggleSkill={toggleProfileSkill}
              onSelectPosting={(p) => setSelectedPostingId(p.id)}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              profile={profile}
              postingsCount={postings.length}
              isCloudMode={isCloudMode}
              onSaveProfile={updateProfile}
              onExportCsv={handleExportCsv}
              onExportJson={handleExportJson}
              onImportBackup={importBackup}
              onLoadSampleData={loadSampleData}
              onClearAllPostings={clearAllPostings}
            />
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <PostingModal
        isOpen={modalOpen}
        initialPosting={editingPosting}
        onClose={() => {
          setModalOpen(false);
          setEditingPosting(null);
        }}
        onSubmit={handleModalSubmit}
      />

      <PostingDrawer
        posting={selectedPosting}
        evaluation={selectedPosting ? (evaluations.get(selectedPosting.id) ?? null) : null}
        onClose={() => setSelectedPostingId(null)}
        onEdit={handleOpenEditModal}
        onDuplicate={duplicatePosting}
        onDelete={deletePosting}
        onStatusChange={updateStatus}
        onUpdateNotes={(id, notes) => updatePosting(id, { notes })}
        onAddSkillToProfile={addProfileSkill}
      />

      {/* Toast Notification */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-ink text-white text-xs font-medium px-4 py-3 rounded-md flex items-center gap-3"
        >
          <span className="leading-snug">{notice.message}</span>
          {notice.undoAction && (
            <button
              type="button"
              onClick={notice.undoAction}
              className="text-blue-300 hover:text-blue-200 underline underline-offset-2 whitespace-nowrap shrink-0"
            >
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={dismissNotice}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TrackerWorkspace />
    </ErrorBoundary>
  );
}
