import { Timestamp, serverTimestamp, type FieldValue } from 'firebase/firestore';
import type {
  ApplicationStatus,
  EligibilityProfile,
  InternshipPosting,
  PostingFormValues,
  StipendCurrency,
  StipendPeriod,
  WorkAuthorizationStatus,
  WorkMode,
} from '../types/internship';
import { dedupeSkills } from './eligibility';
import { isValidHttpUrl, todayDateString } from './format';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_WORK_MODES = new Set<WorkMode>(['remote', 'hybrid', 'onsite']);
const VALID_CURRENCIES = new Set<StipendCurrency>(['USD', 'EUR', 'GBP', 'INR', 'CAD']);
const VALID_PERIODS = new Set<StipendPeriod>(['month', 'hour', 'week', 'total']);
const VALID_STATUSES = new Set<ApplicationStatus>([
  'saved',
  'applied',
  'assessment',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
]);
const VALID_AUTH = new Set<WorkAuthorizationStatus>([
  'citizen_pr',
  'student_visa_cpt',
  'requires_sponsorship',
]);

function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function clampStringArray(items: string[], maxItems: number, maxLen: number): string[] {
  return dedupeSkills(items)
    .map((s) => s.trim().slice(0, maxLen))
    .filter((s) => s.length >= 1)
    .slice(0, maxItems);
}

export function isValidDocId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function buildProfileCreatePayload(
  profile: EligibilityProfile,
  ownerId: string
): Record<string, unknown> {
  const gpaScale = profile.gpaScale === 5 || profile.gpaScale === 10 ? profile.gpaScale : 4;
  const gpa = Math.min(Math.max(Number(profile.gpa) || 0, 0), gpaScale);
  const graduationYear = Math.min(Math.max(Math.round(Number(profile.graduationYear) || 2027), 2024), 2035);
  const preferredWorkModes = profile.preferredWorkModes
    .filter((m): m is WorkMode => VALID_WORK_MODES.has(m))
    .slice(0, 3);

  return {
    ownerId,
    fullName: clampString(profile.fullName || '', 120),
    university: clampString(profile.university || '', 160),
    degree: clampString(profile.degree || 'Computer Science', 120) || 'Computer Science',
    graduationYear,
    gpa,
    gpaScale,
    workAuthorization: VALID_AUTH.has(profile.workAuthorization)
      ? profile.workAuthorization
      : 'citizen_pr',
    preferredWorkModes: [...new Set(preferredWorkModes)],
    skills: clampStringArray(profile.skills, 60, 60),
    createdAt: serverTimestamp() as FieldValue,
    updatedAt: serverTimestamp() as FieldValue,
  };
}

export function buildProfileUpdatePayload(
  profile: EligibilityProfile
): Record<string, unknown> {
  const gpaScale = profile.gpaScale === 5 || profile.gpaScale === 10 ? profile.gpaScale : 4;
  const gpa = Math.min(Math.max(Number(profile.gpa) || 0, 0), gpaScale);
  const graduationYear = Math.min(Math.max(Math.round(Number(profile.graduationYear) || 2027), 2024), 2035);
  const preferredWorkModes = profile.preferredWorkModes
    .filter((m): m is WorkMode => VALID_WORK_MODES.has(m))
    .slice(0, 3);

  return {
    fullName: clampString(profile.fullName || '', 120),
    university: clampString(profile.university || '', 160),
    degree: clampString(profile.degree || 'Computer Science', 120) || 'Computer Science',
    graduationYear,
    gpa,
    gpaScale,
    workAuthorization: VALID_AUTH.has(profile.workAuthorization)
      ? profile.workAuthorization
      : 'citizen_pr',
    preferredWorkModes: [...new Set(preferredWorkModes)],
    skills: clampStringArray(profile.skills, 60, 60),
    updatedAt: serverTimestamp() as FieldValue,
  };
}

export function buildPostingFields(values: PostingFormValues): Record<string, unknown> {
  const deadline = DATE_RE.test(values.deadline) ? values.deadline : todayDateString();
  const appliedDate =
    values.appliedDate && DATE_RE.test(values.appliedDate)
      ? values.appliedDate
      : values.status !== 'saved'
        ? todayDateString()
        : null;
  const stipendAmount = Math.min(Math.max(Number(values.stipendAmount) || 0, 0), 10_000_000);
  const durationWeeks = Math.min(Math.max(Math.round(Number(values.durationWeeks) || 12), 1), 52);
  const minGpa =
    values.minGpa !== null && Number.isFinite(values.minGpa)
      ? Math.min(Math.max(Number(values.minGpa), 0), 4)
      : null;
  const eligibleGradYears = values.eligibleGradYears
    .filter((y) => Number.isInteger(y) && y >= 2020 && y <= 2040)
    .slice(0, 15);
  const postingUrl =
    values.postingUrl && isValidHttpUrl(values.postingUrl)
      ? clampString(values.postingUrl, 500)
      : '';

  return {
    company: clampString(values.company, 120) || 'Untitled Company',
    role: clampString(values.role, 140) || 'Internship',
    location: clampString(values.location || '', 120),
    workMode: VALID_WORK_MODES.has(values.workMode) ? values.workMode : 'hybrid',
    season: clampString(values.season || 'Summer 2027', 60),
    deadline,
    stipendAmount,
    stipendCurrency: VALID_CURRENCIES.has(values.stipendCurrency) ? values.stipendCurrency : 'USD',
    stipendPeriod: VALID_PERIODS.has(values.stipendPeriod) ? values.stipendPeriod : 'month',
    durationWeeks,
    requiredSkills: clampStringArray(values.requiredSkills, 30, 60),
    minGpa,
    eligibleGradYears,
    eligibleDegrees: clampStringArray(values.eligibleDegrees, 15, 60),
    offersSponsorship: Boolean(values.offersSponsorship),
    status: VALID_STATUSES.has(values.status) ? values.status : 'saved',
    postingUrl,
    recruiterContact: clampString(values.recruiterContact || '', 160),
    appliedDate,
    notes: (values.notes || '').slice(0, 3000),
  };
}

export function buildPostingCreatePayload(
  values: PostingFormValues,
  ownerId: string
): Record<string, unknown> {
  return {
    ownerId,
    ...buildPostingFields(values),
    createdAt: serverTimestamp() as FieldValue,
    updatedAt: serverTimestamp() as FieldValue,
  };
}

export function buildPostingUpdatePayload(values: PostingFormValues): Record<string, unknown> {
  return {
    ...buildPostingFields(values),
    updatedAt: serverTimestamp() as FieldValue,
  };
}

export function docToPosting(id: string, data: Record<string, unknown>): InternshipPosting {
  return {
    id,
    company: typeof data.company === 'string' ? data.company : '',
    role: typeof data.role === 'string' ? data.role : '',
    location: typeof data.location === 'string' ? data.location : '',
    workMode: VALID_WORK_MODES.has(data.workMode as WorkMode) ? (data.workMode as WorkMode) : 'hybrid',
    season: typeof data.season === 'string' ? data.season : 'Summer 2027',
    deadline: typeof data.deadline === 'string' ? data.deadline : todayDateString(),
    stipendAmount: typeof data.stipendAmount === 'number' ? data.stipendAmount : 0,
    stipendCurrency: VALID_CURRENCIES.has(data.stipendCurrency as StipendCurrency)
      ? (data.stipendCurrency as StipendCurrency)
      : 'USD',
    stipendPeriod: VALID_PERIODS.has(data.stipendPeriod as StipendPeriod)
      ? (data.stipendPeriod as StipendPeriod)
      : 'month',
    durationWeeks: typeof data.durationWeeks === 'number' ? data.durationWeeks : 12,
    requiredSkills: Array.isArray(data.requiredSkills)
      ? data.requiredSkills.filter((s): s is string => typeof s === 'string')
      : [],
    minGpa: typeof data.minGpa === 'number' ? data.minGpa : null,
    eligibleGradYears: Array.isArray(data.eligibleGradYears)
      ? data.eligibleGradYears.filter((y): y is number => typeof y === 'number')
      : [],
    eligibleDegrees: Array.isArray(data.eligibleDegrees)
      ? data.eligibleDegrees.filter((d): d is string => typeof d === 'string')
      : [],
    offersSponsorship: Boolean(data.offersSponsorship),
    status: VALID_STATUSES.has(data.status as ApplicationStatus)
      ? (data.status as ApplicationStatus)
      : 'saved',
    postingUrl: typeof data.postingUrl === 'string' ? data.postingUrl : '',
    recruiterContact: typeof data.recruiterContact === 'string' ? data.recruiterContact : '',
    appliedDate: typeof data.appliedDate === 'string' ? data.appliedDate : null,
    notes: typeof data.notes === 'string' ? data.notes : '',
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function docToProfile(
  data: Record<string, unknown>,
  fallback: EligibilityProfile
): EligibilityProfile {
  return {
    fullName: typeof data.fullName === 'string' ? data.fullName : fallback.fullName,
    university: typeof data.university === 'string' ? data.university : fallback.university,
    degree: typeof data.degree === 'string' ? data.degree : fallback.degree,
    graduationYear:
      typeof data.graduationYear === 'number' ? data.graduationYear : fallback.graduationYear,
    gpa: typeof data.gpa === 'number' ? data.gpa : fallback.gpa,
    gpaScale:
      data.gpaScale === 4 || data.gpaScale === 5 || data.gpaScale === 10
        ? data.gpaScale
        : fallback.gpaScale,
    workAuthorization: VALID_AUTH.has(data.workAuthorization as WorkAuthorizationStatus)
      ? (data.workAuthorization as WorkAuthorizationStatus)
      : fallback.workAuthorization,
    preferredWorkModes: Array.isArray(data.preferredWorkModes)
      ? data.preferredWorkModes.filter((m): m is WorkMode => VALID_WORK_MODES.has(m as WorkMode))
      : fallback.preferredWorkModes,
    skills: Array.isArray(data.skills)
      ? data.skills.filter((s): s is string => typeof s === 'string')
      : fallback.skills,
    updatedAt: toIsoString(data.updatedAt),
  };
}
