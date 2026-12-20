export type ApplicationStatus =
  | 'saved'
  | 'applied'
  | 'assessment'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'withdrawn';

export type WorkMode = 'remote' | 'hybrid' | 'onsite';

export type StipendPeriod = 'month' | 'hour' | 'week' | 'total';

export type StipendCurrency = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD';

export type WorkAuthorizationStatus = 'citizen_pr' | 'requires_sponsorship' | 'student_visa_cpt';

export type EligibilityVerdict = 'eligible' | 'partial' | 'ineligible';

export interface InternshipPosting {
  id: string;
  company: string;
  role: string;
  location: string;
  workMode: WorkMode;
  season: string;
  deadline: string; // YYYY-MM-DD
  stipendAmount: number; // 0 for unpaid
  stipendCurrency: StipendCurrency;
  stipendPeriod: StipendPeriod;
  durationWeeks: number;
  requiredSkills: string[];
  minGpa: number | null; // null if not specified
  eligibleGradYears: number[]; // empty if open to all
  eligibleDegrees: string[]; // empty if open to all
  offersSponsorship: boolean;
  status: ApplicationStatus;
  postingUrl: string;
  recruiterContact: string;
  appliedDate: string | null; // YYYY-MM-DD
  notes: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface EligibilityProfile {
  fullName: string;
  university: string;
  degree: string;
  graduationYear: number;
  gpa: number;
  gpaScale: number;
  workAuthorization: WorkAuthorizationStatus;
  preferredWorkModes: WorkMode[];
  skills: string[];
  updatedAt: string;
}

export interface EligibilityCheck {
  id: string;
  label: string;
  state: 'pass' | 'fail' | 'info';
  detail: string;
}

export interface EligibilityResult {
  verdict: EligibilityVerdict;
  verdictLabel: string;
  matchedSkills: string[];
  missingSkills: string[];
  skillMatchRatio: number; // 0..1
  hardRequirementsMet: boolean;
  checks: EligibilityCheck[];
  summary: string;
}

export type ActiveTab = 'postings' | 'deadlines' | 'skills' | 'profile';

export type PostingsViewMode = 'table' | 'board';

export type SortField = 'deadline' | 'stipend' | 'skills' | 'company' | 'updated';

export type SortDirection = 'asc' | 'desc';

export const STATUS_OPTIONS: Array<{
  value: ApplicationStatus;
  label: string;
  shortLabel: string;
  textClass: string;
  dotClass: string;
  surfaceClass: string;
  isActive: boolean;
}> = [
  {
    value: 'saved',
    label: 'Saved',
    shortLabel: 'Saved',
    textClass: 'text-slate-700',
    dotClass: 'bg-slate-400',
    surfaceClass: 'bg-slate-100',
    isActive: true,
  },
  {
    value: 'applied',
    label: 'Applied',
    shortLabel: 'Applied',
    textClass: 'text-blue-700',
    dotClass: 'bg-blue-600',
    surfaceClass: 'bg-blue-50',
    isActive: true,
  },
  {
    value: 'assessment',
    label: 'Assessment',
    shortLabel: 'OA / Test',
    textClass: 'text-amber-700',
    dotClass: 'bg-amber-500',
    surfaceClass: 'bg-amber-50',
    isActive: true,
  },
  {
    value: 'interview',
    label: 'Interview',
    shortLabel: 'Interview',
    textClass: 'text-indigo-700',
    dotClass: 'bg-indigo-600',
    surfaceClass: 'bg-indigo-50',
    isActive: true,
  },
  {
    value: 'offer',
    label: 'Offer',
    shortLabel: 'Offer',
    textClass: 'text-emerald-700',
    dotClass: 'bg-emerald-600',
    surfaceClass: 'bg-emerald-50',
    isActive: true,
  },
  {
    value: 'rejected',
    label: 'Rejected',
    shortLabel: 'Rejected',
    textClass: 'text-red-700',
    dotClass: 'bg-red-600',
    surfaceClass: 'bg-red-50',
    isActive: false,
  },
  {
    value: 'withdrawn',
    label: 'Withdrawn',
    shortLabel: 'Withdrawn',
    textClass: 'text-slate-500',
    dotClass: 'bg-slate-300',
    surfaceClass: 'bg-slate-100',
    isActive: false,
  },
];

export const STATUS_MAP: Record<ApplicationStatus, (typeof STATUS_OPTIONS)[number]> =
  Object.fromEntries(STATUS_OPTIONS.map((opt) => [opt.value, opt])) as Record<
    ApplicationStatus,
    (typeof STATUS_OPTIONS)[number]
  >;

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  remote: 'Remote',
  hybrid: 'Hybrid',
  onsite: 'On-site',
};

export const WORK_AUTH_LABELS: Record<WorkAuthorizationStatus, string> = {
  citizen_pr: 'Citizen / Permanent Resident',
  student_visa_cpt: 'Student Visa (CPT / OPT Eligible)',
  requires_sponsorship: 'Requires Visa Sponsorship',
};

export const STIPEND_PERIOD_LABELS: Record<StipendPeriod, string> = {
  month: '/mo',
  hour: '/hr',
  week: '/wk',
  total: ' total',
};

export const CURRENCY_SYMBOLS: Record<StipendCurrency, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  CAD: 'CA$',
};

export const COMMON_DEGREES = [
  'Computer Science',
  'Software Engineering',
  'Data Science',
  'Electrical Engineering',
  'Information Systems',
  'Mathematics',
  'Design / HCI',
  'Business / Analytics',
];

export const GRAD_YEAR_OPTIONS = [2025, 2026, 2027, 2028, 2029, 2030];

export interface TrackerExportPayload {
  schemaVersion: 1;
  exportedAt: string;
  profile: EligibilityProfile;
  postings: InternshipPosting[];
}

export type PostingFormValues = Omit<InternshipPosting, 'id' | 'createdAt' | 'updatedAt'>;
