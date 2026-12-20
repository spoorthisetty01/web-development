import { useCallback, useEffect, useState } from 'react';
import { createDefaultProfile, createSamplePostings } from '../data/seedData';
import type {
  ApplicationStatus,
  EligibilityProfile,
  InternshipPosting,
  PostingFormValues,
  TrackerExportPayload,
} from '../types/internship';
import { dedupeSkills, normalizeSkill } from '../utils/eligibility';
import { todayDateString } from '../utils/format';

const STORAGE_KEYS = {
  postings: 'internledger_postings_v1',
  profile: 'internledger_profile_v1',
  initialized: 'internledger_initialized_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface StorageNotice {
  type: 'success' | 'error' | 'info';
  message: string;
  undoAction?: () => void;
}

export function useTrackerStore() {
  const [postings, setPostings] = useState<InternshipPosting[]>(() => {
    const hasInit = window.localStorage.getItem(STORAGE_KEYS.initialized) === '1';
    if (!hasInit) {
      return createSamplePostings();
    }
    const stored = readJson<InternshipPosting[]>(STORAGE_KEYS.postings, []);
    return Array.isArray(stored) ? stored : [];
  });

  const [profile, setProfile] = useState<EligibilityProfile>(() => {
    const hasInit = window.localStorage.getItem(STORAGE_KEYS.initialized) === '1';
    if (!hasInit) {
      return createDefaultProfile();
    }
    const stored = readJson<EligibilityProfile | null>(STORAGE_KEYS.profile, null);
    return stored && typeof stored === 'object' ? stored : createDefaultProfile();
  });

  const [storageError, setStorageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<StorageNotice | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.postings, JSON.stringify(postings));
      window.localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
      window.localStorage.setItem(STORAGE_KEYS.initialized, '1');
      setStorageError(null);
    } catch {
      setStorageError(
        'Could not save changes to browser storage (storage may be full or disabled). Export a JSON backup to avoid losing entries.'
      );
    }
  }, [postings, profile]);

  const dismissNotice = useCallback(() => setNotice(null), []);

  useEffect(() => {
    if (!notice) return;
    const timeoutMs = notice.undoAction ? 6500 : 3800;
    const timer = window.setTimeout(() => setNotice(null), timeoutMs);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const addPosting = useCallback((values: PostingFormValues): InternshipPosting => {
    const now = new Date().toISOString();
    const record: InternshipPosting = {
      ...values,
      id: crypto.randomUUID(),
      requiredSkills: dedupeSkills(values.requiredSkills),
      appliedDate:
        values.status !== 'saved' && !values.appliedDate ? todayDateString() : values.appliedDate,
      createdAt: now,
      updatedAt: now,
    };
    setPostings((prev) => [record, ...prev]);
    setNotice({ type: 'success', message: `Logged ${record.company} — ${record.role}.` });
    return record;
  }, []);

  const updatePosting = useCallback((id: string, patch: Partial<PostingFormValues>) => {
    const now = new Date().toISOString();
    setPostings((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextStatus = patch.status ?? item.status;
        const nextAppliedDate =
          patch.appliedDate !== undefined
            ? patch.appliedDate
            : nextStatus !== 'saved' && !item.appliedDate
              ? todayDateString()
              : item.appliedDate;
        return {
          ...item,
          ...patch,
          requiredSkills: patch.requiredSkills
            ? dedupeSkills(patch.requiredSkills)
            : item.requiredSkills,
          appliedDate: nextAppliedDate,
          updatedAt: now,
        };
      })
    );
  }, []);

  const updateStatus = useCallback((id: string, status: ApplicationStatus) => {
    const now = new Date().toISOString();
    setPostings((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          status,
          appliedDate: status !== 'saved' && !item.appliedDate ? todayDateString() : item.appliedDate,
          updatedAt: now,
        };
      })
    );
  }, []);

  const duplicatePosting = useCallback((id: string) => {
    setPostings((prev) => {
      const target = prev.find((item) => item.id === id);
      if (!target) return prev;
      const now = new Date().toISOString();
      const copy: InternshipPosting = {
        ...target,
        id: crypto.randomUUID(),
        role: `${target.role} (Copy)`,
        status: 'saved',
        appliedDate: null,
        createdAt: now,
        updatedAt: now,
      };
      setNotice({ type: 'info', message: `Duplicated ${target.company} posting.` });
      return [copy, ...prev];
    });
  }, []);

  const deletePosting = useCallback((id: string) => {
    setPostings((prev) => {
      const index = prev.findIndex((item) => item.id === id);
      if (index === -1) return prev;
      const removed = prev[index];
      const next = prev.filter((item) => item.id !== id);
      setNotice({
        type: 'info',
        message: `Removed ${removed.company} — ${removed.role}.`,
        undoAction: () => {
          setPostings((current) => {
            if (current.some((item) => item.id === removed.id)) return current;
            const restored = [...current];
            restored.splice(Math.min(index, restored.length), 0, removed);
            return restored;
          });
          setNotice({ type: 'success', message: `Restored ${removed.company}.` });
        },
      });
      return next;
    });
  }, []);

  const updateProfile = useCallback((next: EligibilityProfile) => {
    setProfile({
      ...next,
      skills: dedupeSkills(next.skills),
      updatedAt: new Date().toISOString(),
    });
    setNotice({ type: 'success', message: 'Eligibility profile saved and roles re-evaluated.' });
  }, []);

  const toggleProfileSkill = useCallback((skill: string) => {
    const targetKey = normalizeSkill(skill);
    setProfile((prev) => {
      const exists = prev.skills.some((s) => normalizeSkill(s) === targetKey);
      const nextSkills = exists
        ? prev.skills.filter((s) => normalizeSkill(s) !== targetKey)
        : dedupeSkills([...prev.skills, skill.trim()]);
      setNotice({
        type: 'info',
        message: exists
          ? `Removed "${skill}" from your skills.`
          : `Added "${skill}" to your skills. Eligibility updated.`,
      });
      return {
        ...prev,
        skills: nextSkills,
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const addProfileSkill = useCallback((skill: string) => {
    const cleaned = skill.trim();
    if (!cleaned) return;
    setProfile((prev) => {
      const key = normalizeSkill(cleaned);
      if (prev.skills.some((s) => normalizeSkill(s) === key)) {
        return prev;
      }
      setNotice({
        type: 'success',
        message: `Added "${cleaned}" to your profile skills.`,
      });
      return {
        ...prev,
        skills: dedupeSkills([...prev.skills, cleaned]),
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const clearAllPostings = useCallback(() => {
    setPostings((prev) => {
      if (prev.length === 0) return prev;
      const snapshot = prev;
      setNotice({
        type: 'info',
        message: `Cleared ${snapshot.length} tracked postings.`,
        undoAction: () => {
          setPostings(snapshot);
          setNotice({ type: 'success', message: 'Restored cleared postings.' });
        },
      });
      return [];
    });
  }, []);

  const loadSampleData = useCallback(() => {
    setPostings(createSamplePostings());
    setProfile(createDefaultProfile());
    setNotice({ type: 'success', message: 'Loaded 9 sample internship postings and demo profile.' });
  }, []);

  const importBackup = useCallback((payload: TrackerExportPayload, mode: 'replace' | 'merge') => {
    setProfile({
      ...payload.profile,
      skills: dedupeSkills(payload.profile.skills),
      updatedAt: new Date().toISOString(),
    });
    if (mode === 'replace') {
      setPostings(payload.postings);
      setNotice({
        type: 'success',
        message: `Imported ${payload.postings.length} postings and profile.`,
      });
    } else {
      setPostings((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const additions = payload.postings.filter((p) => !existingIds.has(p.id));
        setNotice({
          type: 'success',
          message: `Merged ${additions.length} new posting${additions.length === 1 ? '' : 's'} into your tracker.`,
        });
        return [...additions, ...prev];
      });
    }
  }, []);

  return {
    postings,
    profile,
    storageError,
    notice,
    dismissNotice,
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
  };
}
