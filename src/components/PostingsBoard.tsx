import { useState, type DragEvent } from 'react';
import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import {
  STATUS_OPTIONS,
  type ApplicationStatus,
  type EligibilityResult,
  type InternshipPosting,
} from '../types/internship';
import { formatDeadlineRelative, formatShortDate, formatStipend } from '../utils/format';

interface PostingsBoardProps {
  postings: InternshipPosting[];
  evaluations: Map<string, EligibilityResult>;
  onSelectPosting: (posting: InternshipPosting) => void;
  onStatusChange: (id: string, status: ApplicationStatus) => void;
}

const BOARD_COLUMNS: Array<{
  id: ApplicationStatus;
  title: string;
}> = [
  { id: 'saved', title: 'Saved' },
  { id: 'applied', title: 'Applied' },
  { id: 'assessment', title: 'Assessment' },
  { id: 'interview', title: 'Interview' },
  { id: 'offer', title: 'Offer' },
  { id: 'rejected', title: 'Rejected' },
];

export function PostingsBoard({
  postings,
  evaluations,
  onSelectPosting,
  onStatusChange,
}: PostingsBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [hoverColumn, setHoverColumn] = useState<ApplicationStatus | null>(null);

  const handleDragStart = (e: DragEvent<HTMLDivElement>, id: string) => {
    setDraggingId(id);
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, col: ApplicationStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (hoverColumn !== col) setHoverColumn(col);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, targetStatus: ApplicationStatus) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggingId;
    if (id) {
      onStatusChange(id, targetStatus);
    }
    setDraggingId(null);
    setHoverColumn(null);
  };

  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid grid-cols-6 gap-3 min-w-[1040px]">
        {BOARD_COLUMNS.map((col) => {
          const items = postings.filter((p) => p.status === col.id);
          const isOver = hoverColumn === col.id;

          return (
            <div
              key={col.id}
              onDragOver={(e) => handleDragOver(e, col.id)}
              onDragLeave={() => setHoverColumn((prev) => (prev === col.id ? null : prev))}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`rounded-lg border p-3 min-h-[380px] transition-colors ${
                isOver
                  ? 'bg-accent-soft border-accent'
                  : 'bg-surface-muted/70 border-line'
              }`}
            >
              <div className="flex items-center justify-between mb-3 px-0.5">
                <h3 className="text-xs font-semibold text-ink">{col.title}</h3>
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  {items.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {items.length === 0 ? (
                  <p className="text-xs text-ink-muted text-center py-8 px-2">
                    Drop a posting here
                  </p>
                ) : (
                  items.map((posting) => {
                    const ev = evaluations.get(posting.id);
                    const deadlineMeta = formatDeadlineRelative(posting.deadline, posting.status);

                    return (
                      <div
                        key={posting.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, posting.id)}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setHoverColumn(null);
                        }}
                        onClick={() => onSelectPosting(posting)}
                        className={`bg-surface border border-line rounded-md p-3 cursor-pointer hover:border-line-strong transition-colors ${
                          draggingId === posting.id ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-ink truncate">
                            {posting.company}
                          </span>
                          {ev && ev.verdict === 'eligible' && (
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5"
                              aria-label="Eligible"
                            />
                          )}
                          {ev && ev.verdict === 'partial' && (
                            <AlertCircle
                              className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5"
                              aria-label="Partial match"
                            />
                          )}
                          {ev && ev.verdict === 'ineligible' && (
                            <XCircle
                              className="w-3.5 h-3.5 text-red-700 shrink-0 mt-0.5"
                              aria-label="Ineligible"
                            />
                          )}
                        </div>

                        <p className="mt-0.5 text-xs text-ink-secondary line-clamp-2">
                          {posting.role}
                        </p>

                        <div className="mt-2.5 pt-2.5 border-t border-line flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                          <span
                            className={
                              deadlineMeta.tone === 'overdue'
                                ? 'text-red-700 font-medium'
                                : deadlineMeta.tone === 'urgent'
                                  ? 'text-amber-700 font-medium'
                                  : 'text-ink-muted'
                            }
                          >
                            {formatShortDate(posting.deadline)}
                          </span>
                          <span className="text-ink-secondary truncate">
                            {formatStipend(
                              posting.stipendAmount,
                              posting.stipendCurrency,
                              posting.stipendPeriod
                            )}
                          </span>
                        </div>

                        <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                          <select
                            aria-label={`Move ${posting.company} status`}
                            value={posting.status}
                            onChange={(e) =>
                              onStatusChange(posting.id, e.target.value as ApplicationStatus)
                            }
                            className="w-full text-[11px] text-ink-secondary bg-surface-muted/60 border border-line rounded px-1.5 py-1 focus:border-accent"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                Move to: {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
