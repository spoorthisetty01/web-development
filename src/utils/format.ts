import {
  CURRENCY_SYMBOLS,
  STATUS_MAP,
  STIPEND_PERIOD_LABELS,
  WORK_MODE_LABELS,
  type ApplicationStatus,
  type EligibilityProfile,
  type InternshipPosting,
  type StipendCurrency,
  type StipendPeriod,
  type TrackerExportPayload,
  type WorkAuthorizationStatus,
  type WorkMode,
} from '../types/internship';

// Approximate FX rates strictly for normalizing mixed-currency stipends in comparisons.
const FX_TO_USD: Record<StipendCurrency, number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  CAD: 0.72,
  INR: 0.012,
};

export function todayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysDateString(daysFromToday: number): string {
  const dt = new Date();
  dt.setHours(12, 0, 0, 0);
  dt.setDate(dt.getDate() + daysFromToday);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

export function daysUntilDeadline(deadline: string): number | null {
  const target = parseLocalDate(deadline);
  if (!target) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / 86_400_000);
}

export function formatShortDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  if (!dt) return dateStr || '—';
  const sameYear = dt.getFullYear() === new Date().getFullYear();
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export function formatDeadlineRelative(
  deadline: string,
  status: ApplicationStatus
): { text: string; tone: 'urgent' | 'soon' | 'overdue' | 'closed' | 'normal' } {
  const days = daysUntilDeadline(deadline);
  if (days === null) return { text: 'No deadline', tone: 'normal' };

  const isSubmitted =
    status === 'applied' ||
    status === 'assessment' ||
    status === 'interview' ||
    status === 'offer' ||
    status === 'rejected' ||
    status === 'withdrawn';

  if (isSubmitted) {
    return {
      text: days < 0 ? 'Closed' : days === 0 ? 'Today' : `${days}d left`,
      tone: 'closed',
    };
  }

  if (days < 0) return { text: `Overdue ${Math.abs(days)}d`, tone: 'overdue' };
  if (days === 0) return { text: 'Due today', tone: 'urgent' };
  if (days === 1) return { text: 'Due tomorrow', tone: 'urgent' };
  if (days <= 7) return { text: `In ${days} days`, tone: 'urgent' };
  if (days <= 14) return { text: `In ${days} days`, tone: 'soon' };
  return { text: `In ${days} days`, tone: 'normal' };
}

export function normalizeMonthlyStipend(
  amount: number,
  period: StipendPeriod,
  durationWeeks: number,
  currency: StipendCurrency = 'USD',
  convertToUsd = false
): number {
  if (!amount || amount <= 0) return 0;
  let monthly = 0;
  switch (period) {
    case 'month':
      monthly = amount;
      break;
    case 'hour':
      monthly = amount * 40 * 4.33;
      break;
    case 'week':
      monthly = amount * 4.33;
      break;
    case 'total': {
      const months = Math.max(durationWeeks, 4) / 4.33;
      monthly = amount / months;
      break;
    }
  }
  return convertToUsd ? monthly * (FX_TO_USD[currency] ?? 1) : monthly;
}

export function formatStipend(
  amount: number,
  currency: StipendCurrency,
  period: StipendPeriod
): string {
  if (!amount || amount <= 0) return 'Unpaid';
  const symbol = CURRENCY_SYMBOLS[currency] ?? '$';
  const formatted = amount.toLocaleString('en-US', {
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  });
  return `${symbol}${formatted}${STIPEND_PERIOD_LABELS[period]}`;
}

export function formatUsdMonthly(value: number): string {
  if (!value || value <= 0) return '$0';
  return `$${Math.round(value).toLocaleString('en-US')}`;
}

export function isValidHttpUrl(raw: string): boolean {
  if (!raw.trim()) return true;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function exportPostingsToCsv(
  postings: InternshipPosting[],
  getVerdict: (p: InternshipPosting) => { verdictLabel: string; missingSkills: string[] }
): string {
  const headers = [
    'Company',
    'Role',
    'Status',
    'Eligibility',
    'Missing Skills',
    'Deadline',
    'Stipend',
    'Currency',
    'Period',
    'Monthly Est. (USD)',
    'Location',
    'Work Mode',
    'Season',
    'Min GPA',
    'Eligible Grad Years',
    'Sponsorship',
    'Required Skills',
    'Posting URL',
    'Recruiter Contact',
    'Applied Date',
    'Notes',
  ];

  const rows = postings.map((p) => {
    const ev = getVerdict(p);
    const est = Math.round(
      normalizeMonthlyStipend(p.stipendAmount, p.stipendPeriod, p.durationWeeks, p.stipendCurrency, true)
    );
    return [
      p.company,
      p.role,
      STATUS_MAP[p.status]?.label ?? p.status,
      ev.verdictLabel,
      ev.missingSkills.join('; '),
      p.deadline,
      p.stipendAmount,
      p.stipendCurrency,
      p.stipendPeriod,
      est,
      p.location,
      WORK_MODE_LABELS[p.workMode],
      p.season,
      p.minGpa ?? '',
      p.eligibleGradYears.join('; '),
      p.offersSponsorship ? 'Yes' : 'No',
      p.requiredSkills.join('; '),
      p.postingUrl,
      p.recruiterContact,
      p.appliedDate ?? '',
      p.notes,
    ].map(sanitizeCsvCell);
  });

  return [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const VALID_STATUSES = new Set<ApplicationStatus>([
  'saved',
  'applied',
  'assessment',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
]);
const VALID_MODES = new Set<WorkMode>(['remote', 'hybrid', 'onsite']);
const VALID_CURRENCIES = new Set<StipendCurrency>(['USD', 'EUR', 'GBP', 'INR', 'CAD']);
const VALID_PERIODS = new Set<StipendPeriod>(['month', 'hour', 'week', 'total']);
const VALID_AUTH = new Set<WorkAuthorizationStatus>([
  'citizen_pr',
  'student_visa_cpt',
  'requires_sponsorship',
]);

export function parseImportPayload(rawJson: string): {
  data?: TrackerExportPayload;
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { error: 'The selected file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { error: 'Import file must contain a JSON object.' };
  }

  const record = parsed as Record<string, unknown>;
  if (!Array.isArray(record.postings)) {
    return { error: 'Import file is missing a "postings" array.' };
  }

  const nowIso = new Date().toISOString();
  const postings: InternshipPosting[] = [];

  for (let i = 0; i < record.postings.length; i += 1) {
    const item = record.postings[i];
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    const company = typeof p.company === 'string' ? p.company.trim() : '';
    const role = typeof p.role === 'string' ? p.role.trim() : '';
    if (!company || !role) {
      return { error: `Entry #${i + 1} is missing a required company or role title.` };
    }

    const postingUrl =
      typeof p.postingUrl === 'string' && isValidHttpUrl(p.postingUrl) ? p.postingUrl.trim() : '';

    postings.push({
      id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : crypto.randomUUID(),
      company: company.slice(0, 120),
      role: role.slice(0, 140),
      location: typeof p.location === 'string' ? p.location.trim().slice(0, 120) : 'Not specified',
      workMode: VALID_MODES.has(p.workMode as WorkMode) ? (p.workMode as WorkMode) : 'hybrid',
      season: typeof p.season === 'string' ? p.season.trim().slice(0, 40) : 'Summer 2027',
      deadline:
        typeof p.deadline === 'string' && parseLocalDate(p.deadline)
          ? p.deadline
          : addDaysDateString(14),
      stipendAmount:
        typeof p.stipendAmount === 'number' && Number.isFinite(p.stipendAmount) && p.stipendAmount >= 0
          ? p.stipendAmount
          : 0,
      stipendCurrency: VALID_CURRENCIES.has(p.stipendCurrency as StipendCurrency)
        ? (p.stipendCurrency as StipendCurrency)
        : 'USD',
      stipendPeriod: VALID_PERIODS.has(p.stipendPeriod as StipendPeriod)
        ? (p.stipendPeriod as StipendPeriod)
        : 'month',
      durationWeeks:
        typeof p.durationWeeks === 'number' && p.durationWeeks >= 1 && p.durationWeeks <= 52
          ? Math.round(p.durationWeeks)
          : 12,
      requiredSkills: Array.isArray(p.requiredSkills)
        ? p.requiredSkills
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 48))
            .slice(0, 25)
        : [],
      minGpa:
        typeof p.minGpa === 'number' && Number.isFinite(p.minGpa) && p.minGpa >= 0 && p.minGpa <= 4
          ? p.minGpa
          : null,
      eligibleGradYears: Array.isArray(p.eligibleGradYears)
        ? p.eligibleGradYears.filter((y): y is number => typeof y === 'number' && y >= 2024 && y <= 2035)
        : [],
      eligibleDegrees: Array.isArray(p.eligibleDegrees)
        ? p.eligibleDegrees.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
        : [],
      offersSponsorship: Boolean(p.offersSponsorship),
      status: VALID_STATUSES.has(p.status as ApplicationStatus)
        ? (p.status as ApplicationStatus)
        : 'saved',
      postingUrl,
      recruiterContact:
        typeof p.recruiterContact === 'string' ? p.recruiterContact.trim().slice(0, 120) : '',
      appliedDate:
        typeof p.appliedDate === 'string' && parseLocalDate(p.appliedDate) ? p.appliedDate : null,
      notes: typeof p.notes === 'string' ? p.notes.slice(0, 2000) : '',
      createdAt: typeof p.createdAt === 'string' ? p.createdAt : nowIso,
      updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : nowIso,
    });
  }

  let profile: EligibilityProfile | undefined;
  if (record.profile && typeof record.profile === 'object') {
    const pr = record.profile as Record<string, unknown>;
    profile = {
      fullName: typeof pr.fullName === 'string' ? pr.fullName.slice(0, 80) : '',
      university: typeof pr.university === 'string' ? pr.university.slice(0, 120) : '',
      degree: typeof pr.degree === 'string' ? pr.degree.slice(0, 80) : 'Computer Science',
      graduationYear:
        typeof pr.graduationYear === 'number' && pr.graduationYear >= 2024 && pr.graduationYear <= 2035
          ? pr.graduationYear
          : 2027,
      gpa: typeof pr.gpa === 'number' && Number.isFinite(pr.gpa) && pr.gpa >= 0 ? pr.gpa : 3.5,
      gpaScale:
        typeof pr.gpaScale === 'number' && (pr.gpaScale === 4 || pr.gpaScale === 5 || pr.gpaScale === 10)
          ? pr.gpaScale
          : 4,
      workAuthorization: VALID_AUTH.has(pr.workAuthorization as WorkAuthorizationStatus)
        ? (pr.workAuthorization as WorkAuthorizationStatus)
        : 'citizen_pr',
      preferredWorkModes: Array.isArray(pr.preferredWorkModes)
        ? pr.preferredWorkModes.filter((m): m is WorkMode => VALID_MODES.has(m as WorkMode))
        : ['remote', 'hybrid'],
      skills: Array.isArray(pr.skills)
        ? pr.skills
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 48))
        : [],
      updatedAt: typeof pr.updatedAt === 'string' ? pr.updatedAt : nowIso,
    };
  }

  if (!profile) {
    return { error: 'Import file is missing a valid "profile" object.' };
  }

  return {
    data: {
      schemaVersion: 1,
      exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : nowIso,
      profile,
      postings,
    },
  };
}
