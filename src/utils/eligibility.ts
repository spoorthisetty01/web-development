import type {
  EligibilityCheck,
  EligibilityProfile,
  EligibilityResult,
  InternshipPosting,
} from '../types/internship';

const SKILL_ALIASES: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  node: 'node.js',
  nodejs: 'node.js',
  reactjs: 'react',
  'react.js': 'react',
  nextjs: 'next.js',
  postgres: 'postgresql',
  psql: 'postgresql',
  k8s: 'kubernetes',
  golang: 'go',
  cpp: 'c++',
  csharp: 'c#',
  tailwind: 'tailwindcss',
  'tailwind css': 'tailwindcss',
  'rest api': 'rest apis',
  restful: 'rest apis',
  ml: 'machine learning',
  ai: 'artificial intelligence',
  'ci/cd': 'cicd',
  cicd: 'cicd',
  aws: 'aws',
  gcp: 'google cloud',
};

export function normalizeSkill(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  return SKILL_ALIASES[cleaned] ?? cleaned;
}

export function dedupeSkills(skills: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of skills) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = normalizeSkill(trimmed);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

export function evaluateEligibility(
  posting: InternshipPosting,
  profile: EligibilityProfile
): EligibilityResult {
  const userSkillKeys = new Set(profile.skills.map(normalizeSkill));
  const reqSkills = dedupeSkills(posting.requiredSkills);

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const skill of reqSkills) {
    if (userSkillKeys.has(normalizeSkill(skill))) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const skillMatchRatio = reqSkills.length === 0 ? 1 : matchedSkills.length / reqSkills.length;
  const checks: EligibilityCheck[] = [];
  let hardFail = false;

  // 1. GPA check
  if (posting.minGpa !== null && posting.minGpa > 0) {
    const normalizedUserGpa =
      profile.gpaScale > 0 ? (profile.gpa / profile.gpaScale) * 4.0 : profile.gpa;
    const passesGpa = normalizedUserGpa + 1e-9 >= posting.minGpa;
    if (!passesGpa) hardFail = true;

    const gpaDisplay =
      profile.gpaScale !== 4
        ? `${profile.gpa.toFixed(2)}/${profile.gpaScale} (≈ ${normalizedUserGpa.toFixed(2)}/4.0)`
        : `${profile.gpa.toFixed(2)}`;

    checks.push({
      id: 'gpa',
      label: 'Minimum GPA',
      state: passesGpa ? 'pass' : 'fail',
      detail: passesGpa
        ? `Your GPA ${gpaDisplay} meets the ${posting.minGpa.toFixed(2)} threshold.`
        : `Requires ${posting.minGpa.toFixed(2)} GPA; your profile lists ${gpaDisplay}.`,
    });
  } else {
    checks.push({
      id: 'gpa',
      label: 'Minimum GPA',
      state: 'info',
      detail: 'No minimum GPA requirement listed.',
    });
  }

  // 2. Graduation year check
  if (posting.eligibleGradYears.length > 0) {
    const passesYear = posting.eligibleGradYears.includes(profile.graduationYear);
    if (!passesYear) hardFail = true;
    const yearsStr = [...posting.eligibleGradYears].sort((a, b) => a - b).join(', ');

    checks.push({
      id: 'grad-year',
      label: 'Graduation Cohort',
      state: passesYear ? 'pass' : 'fail',
      detail: passesYear
        ? `Class of ${profile.graduationYear} matches eligible cohort (${yearsStr}).`
        : `Open to ${yearsStr}; your profile lists ${profile.graduationYear}.`,
    });
  } else {
    checks.push({
      id: 'grad-year',
      label: 'Graduation Cohort',
      state: 'info',
      detail: 'Open to all graduation years.',
    });
  }

  // 3. Work authorization check
  if (profile.workAuthorization === 'requires_sponsorship') {
    const passesAuth = posting.offersSponsorship;
    if (!passesAuth) hardFail = true;
    checks.push({
      id: 'work-auth',
      label: 'Work Authorization',
      state: passesAuth ? 'pass' : 'fail',
      detail: passesAuth
        ? 'Posting indicates visa sponsorship is available.'
        : 'Posting does not offer visa sponsorship.',
    });
  } else if (profile.workAuthorization === 'student_visa_cpt') {
    checks.push({
      id: 'work-auth',
      label: 'Work Authorization',
      state: 'pass',
      detail: posting.offersSponsorship
        ? 'Supports CPT/OPT and sponsorship.'
        : 'Eligible under CPT/OPT authorization (verify employer policy).',
    });
  } else {
    checks.push({
      id: 'work-auth',
      label: 'Work Authorization',
      state: 'pass',
      detail: 'No sponsorship required.',
    });
  }

  // 4. Degree check
  if (posting.eligibleDegrees.length > 0) {
    const userDegreeNorm = profile.degree.trim().toLowerCase();
    const degreeMatch = posting.eligibleDegrees.some((deg) => {
      const target = deg.trim().toLowerCase();
      return (
        userDegreeNorm === target ||
        userDegreeNorm.includes(target) ||
        target.includes(userDegreeNorm)
      );
    });
    if (!degreeMatch) hardFail = true;
    checks.push({
      id: 'degree',
      label: 'Academic Track',
      state: degreeMatch ? 'pass' : 'fail',
      detail: degreeMatch
        ? `${profile.degree || 'Your degree'} matches listed tracks.`
        : `Targets ${posting.eligibleDegrees.join(', ')}; profile lists ${profile.degree || 'unspecified'}.`,
    });
  }

  // 5. Required skills check
  if (reqSkills.length > 0) {
    const allMatched = missingSkills.length === 0;
    checks.push({
      id: 'skills',
      label: 'Required Skills',
      state: allMatched ? 'pass' : matchedSkills.length > 0 ? 'info' : 'fail',
      detail: allMatched
        ? `All ${reqSkills.length} listed skills present in your profile.`
        : `${matchedSkills.length} of ${reqSkills.length} matched · Missing: ${missingSkills.join(', ')}`,
    });
  }

  let verdict: EligibilityResult['verdict'];
  let verdictLabel: string;
  let summary: string;

  if (hardFail) {
    verdict = 'ineligible';
    verdictLabel = 'Ineligible';
    const failedLabels = checks
      .filter((c) => c.state === 'fail' && c.id !== 'skills')
      .map((c) => c.label);
    summary =
      failedLabels.length > 0
        ? `Blocked by: ${failedLabels.join(', ')}`
        : 'Does not meet stated criteria';
  } else if (missingSkills.length === 0) {
    verdict = 'eligible';
    verdictLabel = 'Eligible';
    summary =
      reqSkills.length > 0
        ? `Meets all criteria & ${reqSkills.length}/${reqSkills.length} skills`
        : 'Meets all eligibility criteria';
  } else if (skillMatchRatio >= 0.5) {
    verdict = 'partial';
    verdictLabel = 'Partial Match';
    summary = `Criteria met · Missing ${missingSkills.length} skill${missingSkills.length === 1 ? '' : 's'}`;
  } else {
    verdict = 'partial';
    verdictLabel = 'Skill Gap';
    summary = `Criteria met · ${matchedSkills.length}/${reqSkills.length} skills matched`;
  }

  return {
    verdict,
    verdictLabel,
    matchedSkills,
    missingSkills,
    skillMatchRatio,
    hardRequirementsMet: !hardFail,
    checks,
    summary,
  };
}

export interface AggregatedSkillGap {
  skill: string;
  key: string;
  count: number;
  activeCount: number;
  hasSkill: boolean;
  postingIds: string[];
}

export function computeSkillGaps(
  postings: InternshipPosting[],
  profile: EligibilityProfile
): AggregatedSkillGap[] {
  const userKeys = new Set(profile.skills.map(normalizeSkill));
  const map = new Map<string, AggregatedSkillGap>();

  for (const posting of postings) {
    const isActive = posting.status !== 'rejected' && posting.status !== 'withdrawn';
    for (const rawSkill of dedupeSkills(posting.requiredSkills)) {
      const key = normalizeSkill(rawSkill);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (isActive) existing.activeCount += 1;
        existing.postingIds.push(posting.id);
      } else {
        map.set(key, {
          skill: rawSkill,
          key,
          count: 1,
          activeCount: isActive ? 1 : 0,
          hasSkill: userKeys.has(key),
          postingIds: [posting.id],
        });
      }
    }
  }

  return [...map.values()].sort((a, b) => {
    if (b.activeCount !== a.activeCount) return b.activeCount - a.activeCount;
    if (b.count !== a.count) return b.count - a.count;
    return a.skill.localeCompare(b.skill);
  });
}
