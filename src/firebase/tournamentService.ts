import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { TimeControl } from '../types/chess';
import { PlayerPublicProfile } from './authContext';
import { db, handleFirestoreError, OperationType } from './config';
import { getCategoryFromTimeControlId, getPlayerEloForCategory } from './onlineService';

export type TournamentFormat = 'arena' | 'swiss';
export type TournamentStatus = 'open' | 'active' | 'finished';

export interface TournamentDoc {
  tournamentId: string;
  title: string;
  description: string;
  format: TournamentFormat;
  status: TournamentStatus;
  timeControlId: string;
  initialSeconds: number;
  incrementSeconds: number;
  durationMinutes: number;
  maxPlayers: number;
  creatorUid: string;
  creatorName: string;
  participantsCount: number;
  createdAt?: { toMillis?: () => number };
  updatedAt?: { toMillis?: () => number };
}

export interface TournamentParticipantDoc {
  uid: string;
  username: string;
  elo: number;
  score: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  joinedAt?: { toMillis?: () => number };
  updatedAt?: { toMillis?: () => number };
}

function generateTournamentId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `t_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeName(name: string): string {
  const t = name.trim().slice(0, 24);
  return t.length >= 1 ? t : 'Player';
}

export function subscribeTournaments(
  onUpdate: (items: TournamentDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'tournaments'),
    where('status', 'in', ['open', 'active', 'finished']),
    orderBy('updatedAt', 'desc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as TournamentDoc);
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'tournaments');
      onError?.(err);
    }
  );
}

export function subscribeTournamentParticipants(
  tournamentId: string,
  onUpdate: (items: TournamentParticipantDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'tournaments', tournamentId, 'participants'),
    orderBy('score', 'desc'),
    limit(64)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as TournamentParticipantDoc);
      items.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.elo - a.elo;
      });
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(
        err,
        OperationType.LIST,
        `tournaments/${tournamentId}/participants`
      );
      onError?.(err);
    }
  );
}

export interface CreateTournamentInput {
  title: string;
  description: string;
  format: TournamentFormat;
  timeControl: TimeControl;
  durationMinutes: number;
  maxPlayers: number;
}

export async function createTournament(
  player: PlayerPublicProfile,
  input: CreateTournamentInput
): Promise<TournamentDoc> {
  const tournamentId = generateTournamentId();
  const title = input.title.trim().slice(0, 48);
  const description = input.description.trim().slice(0, 180);
  const durationMinutes = Math.max(10, Math.min(180, Math.round(input.durationMinutes)));
  const maxPlayers = Math.max(4, Math.min(128, Math.round(input.maxPlayers)));
  const category = getCategoryFromTimeControlId(input.timeControl.id);
  const elo = getPlayerEloForCategory(player, category);

  const tournamentRef = doc(db, 'tournaments', tournamentId);
  const participantRef = doc(db, 'tournaments', tournamentId, 'participants', player.uid);

  const tournamentPayload = {
    tournamentId,
    title,
    description,
    format: input.format,
    status: 'open' as TournamentStatus,
    timeControlId: input.timeControl.id,
    initialSeconds: Math.max(30, Math.min(3600, Math.round(input.timeControl.initialSeconds))),
    incrementSeconds: Math.max(0, Math.min(60, Math.round(input.timeControl.incrementSeconds))),
    durationMinutes,
    maxPlayers,
    creatorUid: player.uid,
    creatorName: sanitizeName(player.username),
    participantsCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const participantPayload = {
    uid: player.uid,
    username: sanitizeName(player.username),
    elo,
    score: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(tournamentRef, tournamentPayload);
    batch.set(participantRef, participantPayload);
    await batch.commit();
    return {
      ...tournamentPayload,
      createdAt: undefined,
      updatedAt: undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tournaments/${tournamentId}`);
    throw err;
  }
}

export async function joinTournament(
  player: PlayerPublicProfile,
  tournamentId: string
): Promise<void> {
  const tournamentRef = doc(db, 'tournaments', tournamentId);
  const participantRef = doc(db, 'tournaments', tournamentId, 'participants', player.uid);

  try {
    await runTransaction(db, async (tx) => {
      const tSnap = await tx.get(tournamentRef);
      if (!tSnap.exists()) {
        throw new Error('Tournament not found');
      }
      const tData = tSnap.data() as TournamentDoc;
      if (tData.status === 'finished') {
        throw new Error('Tournament already finished');
      }
      const pSnap = await tx.get(participantRef);
      if (pSnap.exists()) {
        return; // Already joined
      }
      if (tData.participantsCount >= tData.maxPlayers) {
        throw new Error('Tournament is full');
      }
      const category = getCategoryFromTimeControlId(tData.timeControlId);
      const elo = getPlayerEloForCategory(player, category);

      tx.set(participantRef, {
        uid: player.uid,
        username: sanitizeName(player.username),
        elo,
        score: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        streak: 0,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(tournamentRef, {
        participantsCount: tData.participantsCount + 1,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tournaments/${tournamentId}`);
    throw err;
  }
}

export async function leaveTournament(
  uid: string,
  tournamentId: string
): Promise<void> {
  const tournamentRef = doc(db, 'tournaments', tournamentId);
  const participantRef = doc(db, 'tournaments', tournamentId, 'participants', uid);

  try {
    await runTransaction(db, async (tx) => {
      const tSnap = await tx.get(tournamentRef);
      if (!tSnap.exists()) return;
      const tData = tSnap.data() as TournamentDoc;
      if (tData.status !== 'open') {
        throw new Error('Cannot leave an active or finished tournament');
      }
      const pSnap = await tx.get(participantRef);
      if (!pSnap.exists()) return;

      tx.delete(participantRef);
      tx.update(tournamentRef, {
        participantsCount: Math.max(0, tData.participantsCount - 1),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tournaments/${tournamentId}/participants/${uid}`);
    throw err;
  }
}

export async function updateTournamentStatus(
  tournamentId: string,
  status: 'active' | 'finished'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'tournaments', tournamentId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `tournaments/${tournamentId}`);
    throw err;
  }
}

export async function recordTournamentResult(
  uid: string,
  tournamentId: string,
  outcome: 'win' | 'draw' | 'loss'
): Promise<void> {
  const participantRef = doc(db, 'tournaments', tournamentId, 'participants', uid);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(participantRef);
      if (!snap.exists()) return;
      const data = snap.data() as TournamentParticipantDoc;
      const nextStreak = outcome === 'win' ? data.streak + 1 : 0;
      const bonus = outcome === 'win' ? (nextStreak >= 3 ? 3 : 2) : outcome === 'draw' ? 1 : 0;
      tx.update(participantRef, {
        score: Math.min(500, data.score + bonus),
        wins: Math.min(200, data.wins + (outcome === 'win' ? 1 : 0)),
        draws: Math.min(200, data.draws + (outcome === 'draw' ? 1 : 0)),
        losses: Math.min(200, data.losses + (outcome === 'loss' ? 1 : 0)),
        streak: Math.min(100, nextStreak),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `tournaments/${tournamentId}/participants/${uid}`);
    throw err;
  }
}
