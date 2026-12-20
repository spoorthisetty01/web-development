import { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  STATUS_MAP,
  type EligibilityResult,
  type InternshipPosting,
} from '../types/internship';
import {
  daysUntilDeadline,
  formatDeadlineRelative,
  formatShortDate,
  formatStipend,
  parseLocalDate,
} from '../utils/format';

interface DeadlinesViewProps {
  postings: InternshipPosting[];
  evaluations: Map<string, EligibilityResult>;
  onSelectPosting: (posting: InternshipPosting) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function DeadlinesView({
  postings,
  evaluations,
  onSelectPosting,
}: DeadlinesViewProps) {
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const byDate = useMemo(() => {
    const map = new Map<string, InternshipPosting[]>();
    for (const p of postings) {
      if (!p.deadline) continue;
      const list = map.get(p.deadline) ?? [];
      list.push(p);
      map.set(p.deadline, list);
    }
    return map;
  }, [postings]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; key: string | null }> = [];

    for (let i = 0; i < firstDayWeekday; i += 1) {
      cells.push({ day: null, key: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const m = String(month + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      cells.push({ day, key: `${year}-${m}-${d}` });
    }
    return cells;
  }, [viewMonth]);

  const sortedSchedule = useMemo(() => {
    const filtered = selectedDayKey
      ? postings.filter((p) => p.deadline === selectedDayKey)
      : postings.filter((p) => p.status !== 'rejected' && p.status !== 'withdrawn');

    return [...filtered].sort((a, b) => {
      const da = parseLocalDate(a.deadline)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const db = parseLocalDate(b.deadline)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return da - db;
    });
  }, [postings, selectedDayKey]);

  const todayKey = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }, []);

  const monthLabel = viewMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
    setSelectedDayKey(null);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Monthly Calendar */}
      <div className="xl:col-span-7 bg-surface border border-line rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ink">{monthLabel}</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="p-1.5 text-ink-secondary hover:text-ink hover:bg-surface-muted rounded-md transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                setSelectedDayKey(null);
              }}
              className="px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="p-1.5 text-ink-secondary hover:text-ink hover:bg-surface-muted rounded-md transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-line bg-surface-muted/50">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-[11px] font-medium text-ink-muted"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {calendarCells.map((cell, idx) => {
            if (!cell.key || !cell.day) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[82px] sm:min-h-[96px] border-b border-r border-line bg-surface-muted/20"
                />
              );
            }

            const dayItems = byDate.get(cell.key) ?? [];
            const isToday = cell.key === todayKey;
            const isSelected = cell.key === selectedDayKey;

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() =>
                  setSelectedDayKey((prev) => (prev === cell.key ? null : cell.key))
                }
                className={`min-h-[82px] sm:min-h-[96px] p-1.5 sm:p-2 border-b border-r border-line text-left align-top transition-colors flex flex-col gap-1 ${
                  isSelected
                    ? 'bg-accent-soft ring-1 ring-inset ring-accent'
                    : 'hover:bg-surface-muted/50'
                }`}
              >
                <span
                  className={`font-mono text-xs tabular-nums inline-flex items-center justify-center w-6 h-6 rounded ${
                    isToday
                      ? 'bg-accent text-white font-semibold'
                      : 'text-ink-secondary'
                  }`}
                >
                  {cell.day}
                </span>

                <div className="space-y-1 w-full overflow-hidden">
                  {dayItems.slice(0, 2).map((item) => {
                    const rel = formatDeadlineRelative(item.deadline, item.status);
                    return (
                      <div
                        key={item.id}
                        className={`text-[11px] leading-tight truncate px-1 py-0.5 rounded ${
                          rel.tone === 'overdue'
                            ? 'bg-red-50 text-red-700'
                            : rel.tone === 'urgent'
                              ? 'bg-amber-50 text-amber-800'
                              : rel.tone === 'closed'
                                ? 'bg-surface-muted text-ink-muted'
                                : 'bg-blue-50 text-blue-800'
                        }`}
                      >
                        {item.company}
                      </div>
                    );
                  })}
                  {dayItems.length > 2 && (
                    <div className="text-[10px] font-mono text-ink-muted px-1">
                      +{dayItems.length - 2} more
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Upcoming Deadlines List */}
      <div className="xl:col-span-5 bg-surface border border-line rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              {selectedDayKey
                ? `Due on ${formatShortDate(selectedDayKey)}`
                : 'Upcoming deadlines'}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {selectedDayKey
                ? `${sortedSchedule.length} posting${sortedSchedule.length === 1 ? '' : 's'} on selected date`
                : 'Active postings ordered chronologically'}
            </p>
          </div>
          {selectedDayKey && (
            <button
              type="button"
              onClick={() => setSelectedDayKey(null)}
              className="text-xs font-medium text-accent hover:text-accent-hover whitespace-nowrap"
            >
              Show all
            </button>
          )}
        </div>

        {sortedSchedule.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-ink-muted">
            {selectedDayKey
              ? 'No internship deadlines fall on this date.'
              : 'No active postings with deadlines.'}
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {sortedSchedule.map((posting) => {
              const rel = formatDeadlineRelative(posting.deadline, posting.status);
              const ev = evaluations.get(posting.id);
              const days = daysUntilDeadline(posting.deadline);
              const statusMeta = STATUS_MAP[posting.status];

              return (
                <li key={posting.id}>
                  <button
                    type="button"
                    onClick={() => onSelectPosting(posting)}
                    className="w-full px-5 py-3.5 text-left hover:bg-surface-muted/50 transition-colors flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="text-sm font-semibold text-ink truncate">
                          {posting.company}
                        </span>
                        <span className={`text-xs font-medium shrink-0 ${statusMeta.textClass}`}>
                          {statusMeta.shortLabel}
                        </span>
                      </div>
                      <p className="text-xs text-ink-secondary truncate mt-0.5">{posting.role}</p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {ev ? ev.verdictLabel : '—'}
                        <span aria-hidden="true" className="mx-1.5 text-line-strong">·</span>
                        <span className="font-mono tabular-nums">
                          {formatStipend(
                            posting.stipendAmount,
                            posting.stipendCurrency,
                            posting.stipendPeriod
                          )}
                        </span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-xs font-medium text-ink tabular-nums">
                        {formatShortDate(posting.deadline)}
                      </div>
                      <div
                        className={`mt-1 text-xs font-medium tabular-nums ${
                          rel.tone === 'overdue'
                            ? 'text-red-700'
                            : rel.tone === 'urgent'
                              ? 'text-amber-700'
                              : rel.tone === 'soon'
                                ? 'text-amber-600'
                                : 'text-ink-muted'
                        }`}
                      >
                        {rel.text}
                        {days !== null && rel.tone === 'closed' && days < 0 ? '' : ''}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
