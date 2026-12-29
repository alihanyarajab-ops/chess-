import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateFirebaseProfile,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  appleProvider,
  auth,
  db,
  githubProvider,
  googleProvider,
  handleFirestoreError,
  microsoftProvider,
  OperationType,
  twitterProvider,
} from './config';
import {
  generateFallbackUsername,
  toUsernameKey,
  validateUsername,
} from './usernameUtils';

export type SocialAuthProviderId = 'google' | 'github' | 'microsoft' | 'apple' | 'twitter';
export type PlayerPlanTier = 'free' | 'starter' | 'gold' | 'academy';

export const STARTING_ELO = 100;
export const ADMIN_EMAIL = 'ali.hany.a.rajab@gmail.com';

export interface PlayerPublicProfile {
  uid: string;
  username: string;
  usernameKey: string;
  avatarLetter: string;
  eloRapid: number;
  eloBlitz: number;
  eloBullet: number;
  eloPuzzles: number;
  wins: number;
  losses: number;
  draws: number;
  countryCode?: string;
  plan?: PlayerPlanTier;
  banned?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UsernameChangeResult {
  ok: boolean;
  errorAr?: string;
  errorEn?: string;
}

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  isGuest: boolean;
  isAdmin: boolean;
  isAdminEmailMatch: boolean;
  playerProfile: PlayerPublicProfile | null;
  loadingProfile: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithProvider: (providerId: SocialAuthProviderId) => Promise<{ needsVerification: boolean }>;
  signInAsGuest: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<{ needsVerification: boolean }>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  checkUsernameAvailable: (rawName: string) => Promise<{ available: boolean; errorAr?: string; errorEn?: string }>;
  updateUsername: (rawName: string) => Promise<UsernameChangeResult>;
  updateCountry: (countryCode: string) => Promise<void>;
  applyLocalProfilePatch: (patch: Partial<PlayerPublicProfile>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getAvatarLetter(username: string): string {
  const ch = username.trim().slice(0, 1);
  return ch ? ch.toUpperCase() : 'A';
}

function normalizePlanTier(raw: unknown): PlayerPlanTier {
  if (raw === 'starter' || raw === 'gold' || raw === 'academy') return raw;
  return 'free';
}

function normalizeCountryCode(raw: unknown): string {
  if (typeof raw === 'string' && /^[A-Z]{2,4}$/.test(raw.toUpperCase())) {
    return raw.toUpperCase();
  }
  return 'SA';
}

function buildInitialUniqueCandidate(firebaseUser: User): string {
  const raw = (firebaseUser.displayName || '').replace(/\s+/g, '_').slice(0, 15);
  const check = validateUsername(raw);
  if (check.valid) return check.normalized;
  return generateFallbackUsername(firebaseUser.uid);
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [playerProfile, setPlayerProfile] = useState<PlayerPublicProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const normalizedEmail = (
    user?.email ||
    user?.providerData.find((p) => p.email)?.email ||
    ''
  )
    .trim()
    .toLowerCase();

  const isAdminEmailMatch = Boolean(user && !user.isAnonymous && normalizedEmail === ADMIN_EMAIL);

  const isAdmin = Boolean(isAdminEmailMatch && user?.emailVerified);

  const mapDocToProfile = useCallback((uid: string, data: Partial<PlayerPublicProfile>): PlayerPublicProfile => {
    const username = data.username || generateFallbackUsername(uid);
    return {
      uid,
      username,
      usernameKey: data.usernameKey || '',
      avatarLetter: data.avatarLetter || getAvatarLetter(username),
      eloRapid: Math.max(STARTING_ELO, data.eloRapid || STARTING_ELO),
      eloBlitz: Math.max(STARTING_ELO, data.eloBlitz || STARTING_ELO),
      eloBullet: Math.max(STARTING_ELO, data.eloBullet || STARTING_ELO),
      eloPuzzles: Math.max(STARTING_ELO, data.eloPuzzles || STARTING_ELO),
      wins: data.wins || 0,
      losses: data.losses || 0,
      draws: data.draws || 0,
      countryCode: normalizeCountryCode(data.countryCode),
      plan: normalizePlanTier(data.plan),
      banned: Boolean(data.banned),
    };
  }, []);

  const ensurePlayerProfile = useCallback(async (firebaseUser: User) => {
    setLoadingProfile(true);
    setAuthError(null);
    const uid = firebaseUser.uid;
    const playerRef = doc(db, 'players', uid);
    const privateRef = doc(db, 'users', uid, 'private', 'account');

    try {
      let snap;
      try {
        snap = await getDoc(playerRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `players/${uid}`);
      }

      if (snap.exists()) {
        const data = snap.data() as Partial<PlayerPublicProfile>;
        let username = data.username || generateFallbackUsername(uid);
        let usernameKey = data.usernameKey || '';

        if (!usernameKey) {
          const check = validateUsername(username);
          let candidate = check.valid ? check.normalized : generateFallbackUsername(uid);
          let key = toUsernameKey(candidate);
          try {
            const claimSnap = await getDoc(doc(db, 'usernames', key));
            if (claimSnap.exists() && claimSnap.data().uid !== uid) {
              candidate = generateFallbackUsername(uid);
              key = toUsernameKey(candidate);
            }
            const batch = writeBatch(db);
            batch.set(doc(db, 'usernames', key), {
              uid,
              username: candidate,
              usernameKey: key,
              createdAt: serverTimestamp(),
            });
            batch.update(playerRef, {
              username: candidate,
              usernameKey: key,
              avatarLetter: getAvatarLetter(candidate),
              updatedAt: serverTimestamp(),
            });
            await batch.commit();
            username = candidate;
            usernameKey = key;
          } catch (err) {
            console.warn('Legacy username migration skipped:', err);
          }
        }

        setPlayerProfile(mapDocToProfile(uid, { ...data, username, usernameKey }));
      } else {
        let username = buildInitialUniqueCandidate(firebaseUser);
        let usernameKey = toUsernameKey(username);

        try {
          const existingClaim = await getDoc(doc(db, 'usernames', usernameKey));
          if (existingClaim.exists()) {
            username = generateFallbackUsername(uid);
            usernameKey = toUsernameKey(username);
          }
        } catch {
          username = generateFallbackUsername(uid);
          usernameKey = toUsernameKey(username);
        }

        const avatarLetter = getAvatarLetter(username);
        const now = serverTimestamp();

        const newPublic: PlayerPublicProfile = {
          uid,
          username,
          usernameKey,
          avatarLetter,
          eloRapid: STARTING_ELO,
          eloBlitz: STARTING_ELO,
          eloBullet: STARTING_ELO,
          eloPuzzles: STARTING_ELO,
          wins: 0,
          losses: 0,
          draws: 0,
          countryCode: 'SA',
          plan: 'free',
          banned: false,
          createdAt: now,
          updatedAt: now,
        };

        const batch = writeBatch(db);
        batch.set(doc(db, 'usernames', usernameKey), {
          uid,
          username,
          usernameKey,
          createdAt: now,
        });
        batch.set(playerRef, newPublic);
        batch.set(privateRef, {
          uid,
          email: (firebaseUser.email || '').slice(0, 160),
          createdAt: now,
          updatedAt: now,
        });

        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `players/${uid}`);
        }

        setPlayerProfile({
          ...newPublic,
          createdAt: undefined,
          updatedAt: undefined,
        });
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setAuthError(msg);
      throw error;
    } finally {
      setLoadingProfile(false);
    }
  }, [mapDocToProfile]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        if (firebaseUser.isAnonymous) {
          setPlayerProfile(null);
        } else if (firebaseUser.emailVerified) {
          void ensurePlayerProfile(firebaseUser).catch((err) => {
            console.error('Failed to ensure player profile:', err);
          });
        } else {
          setPlayerProfile(null);
        }
      } else {
        setPlayerProfile(null);
      }
    });
    return unsubscribe;
  }, [ensurePlayerProfile]);

  // Live listener for the signed-in user's own profile so admin plan activation / ban reflects immediately
  useEffect(() => {
    if (!user || user.isAnonymous || !user.emailVerified) return;
    const ref = doc(db, 'players', user.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          setPlayerProfile(mapDocToProfile(user.uid, snap.data() as Partial<PlayerPublicProfile>));
        }
      },
      (err) => {
        console.warn('Live profile sync warning:', err);
      }
    );
    return unsub;
  }, [user, mapDocToProfile]);

  const signInWithProvider = useCallback(
    async (providerId: SocialAuthProviderId): Promise<{ needsVerification: boolean }> => {
      setAuthError(null);
      const map: Record<SocialAuthProviderId, AuthProvider> = {
        google: googleProvider,
        github: githubProvider,
        microsoft: microsoftProvider,
        apple: appleProvider,
        twitter: twitterProvider,
      };
      try {
        const result = await signInWithPopup(auth, map[providerId]);
        if (result.user) {
          if (result.user.emailVerified) {
            await ensurePlayerProfile(result.user);
            return { needsVerification: false };
          }
          if (result.user.email) {
            try {
              await sendEmailVerification(result.user);
            } catch {
              // ignore rate limit
            }
          }
          return { needsVerification: true };
        }
        return { needsVerification: false };
      } catch (error) {
        const code = (error as { code?: string })?.code;
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          return { needsVerification: false };
        }
        const msg = error instanceof Error ? error.message : String(error);
        setAuthError(msg);
        throw error;
      }
    },
    [ensurePlayerProfile]
  );

  const signInWithGoogle = useCallback(async () => {
    await signInWithProvider('google');
  }, [signInWithProvider]);

  const signInAsGuest = useCallback(async () => {
    setAuthError(null);
    await signInAnonymously(auth);
    setPlayerProfile(null);
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user && cred.user.emailVerified) {
        await ensurePlayerProfile(cred.user);
      }
    },
    [ensurePlayerProfile]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      setAuthError(null);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = displayName.trim().slice(0, 20);
      if (cleanName) {
        await updateFirebaseProfile(cred.user, { displayName: cleanName });
      }
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Ignore rate limit if triggered immediately
      }
      return { needsVerification: !cred.user.emailVerified };
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    setAuthError(null);
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    setPlayerProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
    if (!auth.currentUser.isAnonymous && auth.currentUser.emailVerified) {
      await ensurePlayerProfile(auth.currentUser);
    }
  }, [ensurePlayerProfile]);

  const checkUsernameAvailable = useCallback(
    async (rawName: string): Promise<{ available: boolean; errorAr?: string; errorEn?: string }> => {
      const validation = validateUsername(rawName);
      if (!validation.valid) {
        return { available: false, errorAr: validation.errorAr, errorEn: validation.errorEn };
      }
      if (!auth.currentUser) {
        return {
          available: false,
          errorAr: 'سجّل الدخول أولاً للتحقق من الاسم.',
          errorEn: 'Sign in first to check username availability.',
        };
      }
      if (playerProfile?.usernameKey === validation.key) {
        return { available: true };
      }
      try {
        const snap = await getDoc(doc(db, 'usernames', validation.key));
        if (snap.exists() && snap.data().uid !== auth.currentUser.uid) {
          return {
            available: false,
            errorAr: 'هذا الاسم مأخوذ بالفعل من لاعب آخر! اختر اسماً مختلفاً.',
            errorEn: 'This username is already taken by another player!',
          };
        }
        return { available: true };
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `usernames/${validation.key}`);
      }
    },
    [playerProfile?.usernameKey]
  );

  const updateUsername = useCallback(
    async (rawName: string): Promise<UsernameChangeResult> => {
      if (!auth.currentUser || !playerProfile) {
        return {
          ok: false,
          errorAr: 'يجب تسجيل الدخول أولاً.',
          errorEn: 'Please sign in first.',
        };
      }

      const validation = validateUsername(rawName);
      if (!validation.valid) {
        return { ok: false, errorAr: validation.errorAr, errorEn: validation.errorEn };
      }

      const uid = auth.currentUser.uid;
      const newKey = validation.key;
      const oldKey = playerProfile.usernameKey;

      if (oldKey === newKey && playerProfile.username === validation.normalized) {
        return { ok: true };
      }

      try {
        if (oldKey !== newKey) {
          const snap = await getDoc(doc(db, 'usernames', newKey));
          if (snap.exists() && snap.data().uid !== uid) {
            return {
              ok: false,
              errorAr: 'هذا الاسم مأخوذ بالفعل! جرّب اسماً آخر.',
              errorEn: 'This username is already taken! Please choose another.',
            };
          }
        }

        const batch = writeBatch(db);
        const avatarLetter = getAvatarLetter(validation.normalized);

        if (oldKey !== newKey) {
          batch.set(doc(db, 'usernames', newKey), {
            uid,
            username: validation.normalized,
            usernameKey: newKey,
            createdAt: serverTimestamp(),
          });
          if (oldKey) {
            batch.delete(doc(db, 'usernames', oldKey));
          }
        }

        batch.update(doc(db, 'players', uid), {
          username: validation.normalized,
          usernameKey: newKey,
          avatarLetter,
          updatedAt: serverTimestamp(),
        });

        await batch.commit();
        setPlayerProfile((prev) =>
          prev
            ? {
                ...prev,
                username: validation.normalized,
                usernameKey: newKey,
                avatarLetter,
              }
            : prev
        );
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('Missing or insufficient permissions') || msg.includes('already exists')) {
          return {
            ok: false,
            errorAr: 'هذا الاسم محجوز أو مأخوذ من لاعب آخر.',
            errorEn: 'This username is already taken by another player.',
          };
        }
        handleFirestoreError(error, OperationType.UPDATE, `players/${uid}`);
      }
    },
    [playerProfile]
  );

  const updateCountry = useCallback(
    async (countryCode: string) => {
      const normalized = normalizeCountryCode(countryCode);
      setPlayerProfile((prev) => (prev ? { ...prev, countryCode: normalized } : prev));
      if (!auth.currentUser || auth.currentUser.isAnonymous || !auth.currentUser.emailVerified) return;
      if (playerProfile?.banned) return;
      const uid = auth.currentUser.uid;
      try {
        await updateDoc(doc(db, 'players', uid), {
          countryCode: normalized,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `players/${uid}`);
      }
    },
    [playerProfile?.banned]
  );

  const applyLocalProfilePatch = useCallback((patch: Partial<PlayerPublicProfile>) => {
    setPlayerProfile((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        isGuest: Boolean(user?.isAnonymous),
        isAdmin,
        isAdminEmailMatch,
        playerProfile,
        loadingProfile,
        authError,
        signInWithGoogle,
        signInWithProvider,
        signInAsGuest,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        signOutUser,
        refreshProfile,
        checkUsernameAvailable,
        updateUsername,
        updateCountry,
        applyLocalProfilePatch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside FirebaseProvider');
  }
  return ctx;
}
