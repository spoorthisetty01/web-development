import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createDefaultProfile, createSamplePostings } from '../data/seedData';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isQuotaExceededError,
} from '../lib/firebase';
import type {
  ApplicationStatus,
  EligibilityProfile,
  InternshipPosting,
  PostingFormValues,
  TrackerExportPayload,
} from '../types/internship';
import { dedupeSkills, normalizeSkill } from '../utils/eligibility';
import {
  buildPostingCreatePayload,
  buildPostingUpdatePayload,
  buildProfileCreatePayload,
  buildProfileUpdatePayload,
  docToPosting,
  docToProfile,
  isValidDocId,
} from '../utils/firestoreSanitize';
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

function makeDocId(): string {
  return crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '');
}

export function useTrackerStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);

  const [localPostings, setLocalPostings] = useState<InternshipPosting[]>(() => {
    const hasInit = window.localStorage.getItem(STORAGE_KEYS.initialized) === '1';
    if (!hasInit) return createSamplePostings();
    const stored = readJson<InternshipPosting[]>(STORAGE_KEYS.postings, []);
    return Array.isArray(stored) ? stored : [];
  });

  const [localProfile, setLocalProfile] = useState<EligibilityProfile>(() => {
    const hasInit = window.localStorage.getItem(STORAGE_KEYS.initialized) === '1';
    if (!hasInit) return createDefaultProfile();
    const stored = readJson<EligibilityProfile | null>(STORAGE_KEYS.profile, null);
    return stored && typeof stored === 'object' ? stored : createDefaultProfile();
  });

  const [cloudPostings, setCloudPostings] = useState<InternshipPosting[]>([]);
  const [cloudProfile, setCloudProfile] = useState<EligibilityProfile>(() =>
    createDefaultProfile()
  );
  const profileExistsRef = useRef(false);

  const [storageError, setStorageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<StorageNotice | null>(null);

  const isCloudMode = Boolean(authReady && user && user.emailVerified);
  const postings = isCloudMode ? cloudPostings : localPostings;
  const profile = isCloudMode ? cloudProfile : localProfile;

  // Save local state only when changed
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.postings, JSON.stringify(localPostings));
      window.localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(localProfile));
      window.localStorage.setItem(STORAGE_KEYS.initialized, '1');
      if (!isCloudMode) setStorageError(null);
    } catch {
      if (!isCloudMode) {
        setStorageError(
          'Could not save changes to browser storage. Export a JSON backup to avoid losing entries.'
        );
      }
    }
  }, [localPostings, localProfile, isCloudMode]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudPostings([]);
        profileExistsRef.current = false;
        setCloudLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // Firestore listeners (gated on authReady + verified user)
  const uid = user?.uid ?? null;
  const emailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified) return;

    setCloudLoading(true);
    setStorageError(null);

    const postingsPath = `users/${uid}/postings`;
    const profilePath = `users/${uid}/profiles/eligibility`;

    // One-time read for eligibility profile (quota-efficient)
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', uid, 'profiles', 'eligibility'));
        if (snap.exists()) {
          profileExistsRef.current = true;
          setCloudProfile(
            docToProfile(snap.data() as Record<string, unknown>, createDefaultProfile())
          );
        } else {
          profileExistsRef.current = false;
          setCloudProfile(createDefaultProfile());
        }
      } catch (error) {
        if (isQuotaExceededError(error)) {
          setStorageError(
            'Firestore daily free-tier quota exceeded. Quota resets at midnight Pacific time.'
          );
        } else {
          handleFirestoreError(error, OperationType.GET, profilePath);
        }
      }
    })();

    // Bounded live listener for postings
    const liveQuery = query(
      collection(db, 'users', uid, 'postings'),
      where('ownerId', '==', uid),
      limit(150)
    );

    const unsubscribe = onSnapshot(
      liveQuery,
      (snapshot) => {
        const items = snapshot.docs.map((d) =>
          docToPosting(d.id, d.data() as Record<string, unknown>)
        );
        setCloudPostings(items);
        setCloudLoading(false);
      },
      (error) => {
        setCloudLoading(false);
        if (isQuotaExceededError(error)) {
          setStorageError(
            'Firestore daily free-tier quota exceeded. Quota resets at midnight Pacific time.'
          );
        } else {
          handleFirestoreError(error, OperationType.LIST, postingsPath);
        }
      }
    );

    return unsubscribe;
  }, [authReady, uid, emailVerified]);

  const dismissNotice = useCallback(() => setNotice(null), []);

  useEffect(() => {
    if (!notice) return;
    const timeoutMs = notice.undoAction ? 6500 : 3800;
    const timer = window.setTimeout(() => setNotice(null), timeoutMs);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleCloudMutationError = useCallback((error: unknown, op: OperationType, path: string) => {
    if (isQuotaExceededError(error)) {
      const msg =
        'Firestore daily free-tier quota exceeded. Quota resets at midnight Pacific time.';
      setStorageError(msg);
      setNotice({ type: 'error', message: msg });
      return;
    }
    handleFirestoreError(error, op, path);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified) {
        setNotice({
          type: 'error',
          message: 'Your Google account email must be verified to sync with Firestore.',
        });
      } else {
        setNotice({
          type: 'success',
          message: `Signed in as ${cred.user.displayName || cred.user.email}. Cloud sync active.`,
        });
      }
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setNotice({
        type: 'error',
        message: 'Could not complete Google Sign-In. Please allow pop-ups and try again.',
      });
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setNotice({ type: 'info', message: 'Signed out. Switched back to local browser storage.' });
    } catch {
      setNotice({ type: 'error', message: 'Failed to sign out. Please try again.' });
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const persistProfile = useCallback(
    async (next: EligibilityProfile, onlySkills = false) => {
      const cleanProfile: EligibilityProfile = {
        ...next,
        skills: dedupeSkills(next.skills),
        updatedAt: new Date().toISOString(),
      };

      if (!isCloudMode || !uid) {
        setLocalProfile(cleanProfile);
        return;
      }

      setCloudProfile(cleanProfile);
      const path = `users/${uid}/profiles/eligibility`;
      const ref = doc(db, 'users', uid, 'profiles', 'eligibility');
      try {
        if (!profileExistsRef.current) {
          await setDoc(ref, buildProfileCreatePayload(cleanProfile, uid));
          profileExistsRef.current = true;
        } else if (onlySkills) {
          await updateDoc(ref, {
            skills: cleanProfile.skills.slice(0, 60).map((s) => s.slice(0, 60)),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, buildProfileUpdatePayload(cleanProfile));
        }
      } catch (error) {
        handleCloudMutationError(
          error,
          profileExistsRef.current ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    },
    [isCloudMode, uid, handleCloudMutationError]
  );

  const addPosting = useCallback(
    (values: PostingFormValues): InternshipPosting => {
      const id = makeDocId();
      const now = new Date().toISOString();
      const record: InternshipPosting = {
        ...values,
        id,
        requiredSkills: dedupeSkills(values.requiredSkills),
        appliedDate:
          values.status !== 'saved' && !values.appliedDate ? todayDateString() : values.appliedDate,
        createdAt: now,
        updatedAt: now,
      };

      if (!isCloudMode || !uid) {
        setLocalPostings((prev) => [record, ...prev]);
        setNotice({ type: 'success', message: `Logged ${record.company} — ${record.role}.` });
        return record;
      }

      const path = `users/${uid}/postings/${id}`;
      void (async () => {
        try {
          await setDoc(
            doc(db, 'users', uid, 'postings', id),
            buildPostingCreatePayload(record, uid)
          );
          setNotice({ type: 'success', message: `Logged ${record.company} — ${record.role}.` });
        } catch (error) {
          handleCloudMutationError(error, OperationType.CREATE, path);
        }
      })();
      return record;
    },
    [isCloudMode, uid, handleCloudMutationError]
  );

  const updatePosting = useCallback(
    (id: string, patch: Partial<PostingFormValues>) => {
      if (!isCloudMode || !uid) {
        const now = new Date().toISOString();
        setLocalPostings((prev) =>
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
        return;
      }

      const current = cloudPostings.find((p) => p.id === id);
      if (!current || !isValidDocId(id)) return;

      const merged: PostingFormValues = {
        ...current,
        ...patch,
        requiredSkills: patch.requiredSkills
          ? dedupeSkills(patch.requiredSkills)
          : current.requiredSkills,
        appliedDate:
          patch.appliedDate !== undefined
            ? patch.appliedDate
            : (patch.status ?? current.status) !== 'saved' && !current.appliedDate
              ? todayDateString()
              : current.appliedDate,
      };

      const isNotesOnly =
        Object.keys(patch).length === 1 && Object.prototype.hasOwnProperty.call(patch, 'notes');
      const path = `users/${uid}/postings/${id}`;

      void (async () => {
        try {
          if (isNotesOnly) {
            await updateDoc(doc(db, 'users', uid, 'postings', id), {
              notes: (merged.notes || '').slice(0, 3000),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(
              doc(db, 'users', uid, 'postings', id),
              buildPostingUpdatePayload(merged)
            );
          }
        } catch (error) {
          handleCloudMutationError(error, OperationType.UPDATE, path);
        }
      })();
    },
    [isCloudMode, uid, cloudPostings, handleCloudMutationError]
  );

  const updateStatus = useCallback(
    (id: string, status: ApplicationStatus) => {
      if (!isCloudMode || !uid) {
        const now = new Date().toISOString();
        setLocalPostings((prev) =>
          prev.map((item) => {
            if (item.id !== id) return item;
            return {
              ...item,
              status,
              appliedDate:
                status !== 'saved' && !item.appliedDate ? todayDateString() : item.appliedDate,
              updatedAt: now,
            };
          })
        );
        return;
      }

      const current = cloudPostings.find((p) => p.id === id);
      if (!current || !isValidDocId(id) || current.status === status) return;
      const nextAppliedDate =
        status !== 'saved' && !current.appliedDate ? todayDateString() : current.appliedDate;
      const path = `users/${uid}/postings/${id}`;

      void (async () => {
        try {
          await updateDoc(doc(db, 'users', uid, 'postings', id), {
            status,
            appliedDate: nextAppliedDate,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleCloudMutationError(error, OperationType.UPDATE, path);
        }
      })();
    },
    [isCloudMode, uid, cloudPostings, handleCloudMutationError]
  );

  const duplicatePosting = useCallback(
    (id: string) => {
      const target = postings.find((item) => item.id === id);
      if (!target) return;
      const newId = makeDocId();
      const now = new Date().toISOString();
      const copy: InternshipPosting = {
        ...target,
        id: newId,
        role: `${target.role} (Copy)`,
        status: 'saved',
        appliedDate: null,
        createdAt: now,
        updatedAt: now,
      };

      if (!isCloudMode || !uid) {
        setLocalPostings((prev) => [copy, ...prev]);
        setNotice({ type: 'info', message: `Duplicated ${target.company} posting.` });
        return;
      }

      const path = `users/${uid}/postings/${newId}`;
      void (async () => {
        try {
          await setDoc(
            doc(db, 'users', uid, 'postings', newId),
            buildPostingCreatePayload(copy, uid)
          );
          setNotice({ type: 'info', message: `Duplicated ${target.company} posting.` });
        } catch (error) {
          handleCloudMutationError(error, OperationType.CREATE, path);
        }
      })();
    },
    [postings, isCloudMode, uid, handleCloudMutationError]
  );

  const deletePosting = useCallback(
    (id: string) => {
      if (!isCloudMode || !uid) {
        setLocalPostings((prev) => {
          const index = prev.findIndex((item) => item.id === id);
          if (index === -1) return prev;
          const removed = prev[index];
          setNotice({
            type: 'info',
            message: `Removed ${removed.company} — ${removed.role}.`,
            undoAction: () => {
              setLocalPostings((current) => {
                if (current.some((item) => item.id === removed.id)) return current;
                const restored = [...current];
                restored.splice(Math.min(index, restored.length), 0, removed);
                return restored;
              });
              setNotice({ type: 'success', message: `Restored ${removed.company}.` });
            },
          });
          return prev.filter((item) => item.id !== id);
        });
        return;
      }

      const removed = cloudPostings.find((item) => item.id === id);
      if (!removed || !isValidDocId(id)) return;
      const path = `users/${uid}/postings/${id}`;

      void (async () => {
        try {
          await deleteDoc(doc(db, 'users', uid, 'postings', id));
          setNotice({
            type: 'info',
            message: `Removed ${removed.company} — ${removed.role}.`,
            undoAction: () => {
              void (async () => {
                try {
                  await setDoc(
                    doc(db, 'users', uid, 'postings', removed.id),
                    buildPostingCreatePayload(removed, uid)
                  );
                  setNotice({ type: 'success', message: `Restored ${removed.company}.` });
                } catch (error) {
                  handleCloudMutationError(error, OperationType.CREATE, path);
                }
              })();
            },
          });
        } catch (error) {
          handleCloudMutationError(error, OperationType.DELETE, path);
        }
      })();
    },
    [isCloudMode, uid, cloudPostings, handleCloudMutationError]
  );

  const updateProfile = useCallback(
    (next: EligibilityProfile) => {
      void persistProfile(next, false).then(() => {
        setNotice({ type: 'success', message: 'Eligibility profile saved and roles re-evaluated.' });
      });
    },
    [persistProfile]
  );

  const toggleProfileSkill = useCallback(
    (skill: string) => {
      const targetKey = normalizeSkill(skill);
      const exists = profile.skills.some((s) => normalizeSkill(s) === targetKey);
      const nextSkills = exists
        ? profile.skills.filter((s) => normalizeSkill(s) !== targetKey)
        : dedupeSkills([...profile.skills, skill.trim()]);

      void persistProfile({ ...profile, skills: nextSkills }, true).then(() => {
        setNotice({
          type: 'info',
          message: exists
            ? `Removed "${skill}" from your skills.`
            : `Added "${skill}" to your skills. Eligibility updated.`,
        });
      });
    },
    [profile, persistProfile]
  );

  const addProfileSkill = useCallback(
    (skill: string) => {
      const cleaned = skill.trim();
      if (!cleaned) return;
      const key = normalizeSkill(cleaned);
      if (profile.skills.some((s) => normalizeSkill(s) === key)) return;
      const nextSkills = dedupeSkills([...profile.skills, cleaned]);
      void persistProfile({ ...profile, skills: nextSkills }, true).then(() => {
        setNotice({ type: 'success', message: `Added "${cleaned}" to your profile skills.` });
      });
    },
    [profile, persistProfile]
  );

  const clearAllPostings = useCallback(() => {
    if (!isCloudMode || !uid) {
      setLocalPostings((prev) => {
        if (prev.length === 0) return prev;
        const snapshot = prev;
        setNotice({
          type: 'info',
          message: `Cleared ${snapshot.length} tracked postings.`,
          undoAction: () => {
            setLocalPostings(snapshot);
            setNotice({ type: 'success', message: 'Restored cleared postings.' });
          },
        });
        return [];
      });
      return;
    }

    if (cloudPostings.length === 0) return;
    const path = `users/${uid}/postings`;
    void (async () => {
      try {
        const batch = writeBatch(db);
        for (const p of cloudPostings) {
          if (isValidDocId(p.id)) {
            batch.delete(doc(db, 'users', uid, 'postings', p.id));
          }
        }
        await batch.commit();
        setNotice({
          type: 'info',
          message: `Cleared ${cloudPostings.length} tracked postings from cloud storage.`,
        });
      } catch (error) {
        handleCloudMutationError(error, OperationType.DELETE, path);
      }
    })();
  }, [isCloudMode, uid, cloudPostings, handleCloudMutationError]);

  const loadSampleData = useCallback(() => {
    const samples = createSamplePostings();
    const defaultProf = createDefaultProfile();

    if (!isCloudMode || !uid) {
      setLocalPostings(samples);
      setLocalProfile(defaultProf);
      setNotice({ type: 'success', message: 'Loaded 9 sample internship postings and demo profile.' });
      return;
    }

    const path = `users/${uid}/postings`;
    void (async () => {
      try {
        const batch = writeBatch(db);
        const profileRef = doc(db, 'users', uid, 'profiles', 'eligibility');
        if (!profileExistsRef.current) {
          batch.set(profileRef, buildProfileCreatePayload(defaultProf, uid));
          profileExistsRef.current = true;
        }
        for (const item of samples) {
          batch.set(
            doc(db, 'users', uid, 'postings', item.id),
            buildPostingCreatePayload(item, uid)
          );
        }
        await batch.commit();
        setCloudProfile(defaultProf);
        setNotice({ type: 'success', message: 'Loaded 9 sample internship postings to your cloud account.' });
      } catch (error) {
        handleCloudMutationError(error, OperationType.WRITE, path);
      }
    })();
  }, [isCloudMode, uid, handleCloudMutationError]);

  const syncLocalToCloud = useCallback(() => {
    if (!isCloudMode || !uid || localPostings.length === 0) return;
    const path = `users/${uid}/postings`;
    void (async () => {
      try {
        const existingIds = new Set(cloudPostings.map((p) => p.id));
        const toUpload = localPostings.filter((p) => !existingIds.has(p.id)).slice(0, 100);
        const batch = writeBatch(db);
        if (!profileExistsRef.current) {
          batch.set(
            doc(db, 'users', uid, 'profiles', 'eligibility'),
            buildProfileCreatePayload(localProfile, uid)
          );
          profileExistsRef.current = true;
        }
        for (const item of toUpload) {
          const safeId = isValidDocId(item.id) ? item.id : makeDocId();
          batch.set(
            doc(db, 'users', uid, 'postings', safeId),
            buildPostingCreatePayload(item, uid)
          );
        }
        await batch.commit();
        setNotice({
          type: 'success',
          message: `Synced ${toUpload.length} local posting${toUpload.length === 1 ? '' : 's'} to your cloud account.`,
        });
      } catch (error) {
        handleCloudMutationError(error, OperationType.WRITE, path);
      }
    })();
  }, [isCloudMode, uid, localPostings, localProfile, cloudPostings, handleCloudMutationError]);

  const importBackup = useCallback(
    (payload: TrackerExportPayload, mode: 'replace' | 'merge') => {
      if (!isCloudMode || !uid) {
        setLocalProfile({
          ...payload.profile,
          skills: dedupeSkills(payload.profile.skills),
          updatedAt: new Date().toISOString(),
        });
        if (mode === 'replace') {
          setLocalPostings(payload.postings);
          setNotice({
            type: 'success',
            message: `Imported ${payload.postings.length} postings and profile.`,
          });
        } else {
          setLocalPostings((prev) => {
            const existingIds = new Set(prev.map((p) => p.id));
            const additions = payload.postings.filter((p) => !existingIds.has(p.id));
            setNotice({
              type: 'success',
              message: `Merged ${additions.length} new posting${additions.length === 1 ? '' : 's'} into your tracker.`,
            });
            return [...additions, ...prev];
          });
        }
        return;
      }

      const path = `users/${uid}/postings`;
      void (async () => {
        try {
          const batch = writeBatch(db);
          const profileRef = doc(db, 'users', uid, 'profiles', 'eligibility');
          if (!profileExistsRef.current) {
            batch.set(profileRef, buildProfileCreatePayload(payload.profile, uid));
            profileExistsRef.current = true;
          } else {
            batch.update(profileRef, buildProfileUpdatePayload(payload.profile));
          }

          if (mode === 'replace') {
            for (const existingItem of cloudPostings) {
              if (isValidDocId(existingItem.id)) {
                batch.delete(doc(db, 'users', uid, 'postings', existingItem.id));
              }
            }
            for (const item of payload.postings.slice(0, 100)) {
              const safeId = isValidDocId(item.id) ? item.id : makeDocId();
              batch.set(
                doc(db, 'users', uid, 'postings', safeId),
                buildPostingCreatePayload(item, uid)
              );
            }
            await batch.commit();
            setNotice({
              type: 'success',
              message: `Imported ${payload.postings.length} postings and profile to cloud storage.`,
            });
          } else {
            const existingIds = new Set(cloudPostings.map((p) => p.id));
            const additions = payload.postings
              .filter((p) => !existingIds.has(p.id))
              .slice(0, 100);
            for (const item of additions) {
              const safeId = isValidDocId(item.id) ? item.id : makeDocId();
              batch.set(
                doc(db, 'users', uid, 'postings', safeId),
                buildPostingCreatePayload(item, uid)
              );
            }
            await batch.commit();
            setNotice({
              type: 'success',
              message: `Merged ${additions.length} new posting${additions.length === 1 ? '' : 's'} into your cloud account.`,
            });
          }
          setCloudProfile(payload.profile);
        } catch (error) {
          handleCloudMutationError(error, OperationType.WRITE, path);
        }
      })();
    },
    [isCloudMode, uid, cloudPostings, handleCloudMutationError]
  );

  return {
    user,
    authReady,
    authBusy,
    isCloudMode,
    cloudLoading,
    localPostingsCount: localPostings.length,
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
  };
}
