import { Chess } from 'chess.js';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { toUsernameKey } from './usernameUtils';
import { RatingCategory, TimeControl } from '../types/chess';
import { PlayerPublicProfile, STARTING_ELO } from './authContext';
import { auth, db, handleFirestoreError, OperationType } from './config';

export const MAX_ANTI_CHEAT_WARNINGS = 5;

export interface OnlineGameDoc {
  gameId: string;
  code: string;
  status: 'waiting' | 'active' | 'finished' | 'cancelled';
  timeControlId: string;
  initialSeconds: number;
  incrementSeconds: number;
  whiteUid: string;
  whiteName: string;
  whiteElo: number;
  blackUid: string;
  blackName: string;
  blackElo: number;
  fen: string;
  pgn: string;
  turn: 'w' | 'b';
  lastMoveUci: string;
  lastMoveSan: string;
  movesCount: number;
  whiteTimeMs: number;
  blackTimeMs: number;
  whiteWarnings: number;
  blackWarnings: number;
  antiCheatLog: string;
  result: 'ongoing' | 'white' | 'black' | 'draw';
  resultReason: string;
  winnerUid: string;
  isRated?: boolean;
  inviteTargetUid?: string;
  inviteTargetName?: string;
  createdAt?: { toMillis?: () => number };
  updatedAt?: { toMillis?: () => number };
}

function generateGameId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `g_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function generateInternalQueueTag(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getCategoryFromTimeControlId(tcId: string): Exclude<RatingCategory, 'puzzles'> {
  if (tcId.startsWith('bullet')) return 'bullet';
  if (tcId.startsWith('blitz')) return 'blitz';
  return 'rapid';
}

export function getPlayerEloForCategory(
  player: PlayerPublicProfile,
  category: Exclude<RatingCategory, 'puzzles'>
): number {
  if (category === 'bullet') return Math.max(STARTING_ELO, player.eloBullet);
  if (category === 'blitz') return Math.max(STARTING_ELO, player.eloBlitz);
  return Math.max(STARTING_ELO, player.eloRapid);
}

function clampMs(ms: number): number {
  return Math.max(0, Math.min(3600000, Math.round(ms)));
}

function sanitizeName(name: string): string {
  const trimmed = name.trim().slice(0, 24);
  return trimmed.length >= 1 ? trimmed : 'Player';
}

/**
 * One-click instant matchmaking:
 * Finds an open waiting player for the chosen time control and atomically pairs with them.
 * If nobody is waiting yet, creates a new waiting slot and returns matched: false.
 */
export async function findOrCreateMatch(
  player: PlayerPublicProfile,
  tc: TimeControl
): Promise<{ game: OnlineGameDoc; matched: boolean }> {
  try {
    const q = query(
      collection(db, 'games'),
      where('status', '==', 'waiting'),
      limit(25)
    );
    const snap = await getDocs(q);

    // Prefer same timeControlId and newest waiting games, skipping own, targeted friend invites & legacy docs
    const candidates = snap.docs
      .map((d) => d.data() as Partial<OnlineGameDoc>)
      .filter(
        (g): g is OnlineGameDoc =>
          Boolean(g.gameId) &&
          g.status === 'waiting' &&
          g.timeControlId === tc.id &&
          g.whiteUid !== player.uid &&
          (!g.inviteTargetUid || g.inviteTargetUid === '') &&
          typeof g.whiteWarnings === 'number' &&
          typeof g.blackWarnings === 'number' &&
          typeof g.antiCheatLog === 'string'
      )
      .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));

    // Also reuse caller's own public waiting match if they already have one for this TC
    const ownWaiting = snap.docs
      .map((d) => d.data() as Partial<OnlineGameDoc>)
      .find(
        (g): g is OnlineGameDoc =>
          Boolean(g.gameId) &&
          g.status === 'waiting' &&
          g.timeControlId === tc.id &&
          g.whiteUid === player.uid &&
          (!g.inviteTargetUid || g.inviteTargetUid === '') &&
          typeof g.whiteWarnings === 'number'
      );

    for (const candidate of candidates) {
      const gameRef = doc(db, 'games', candidate.gameId);
      const blackElo = getPlayerEloForCategory(player, tc.category);
      try {
        const joined = await runTransaction(db, async (tx) => {
          const freshSnap = await tx.get(gameRef);
          if (!freshSnap.exists()) return null;
          const fresh = freshSnap.data() as OnlineGameDoc;
          if (fresh.status !== 'waiting' || fresh.whiteUid === player.uid) return null;
          tx.update(gameRef, {
            status: 'active',
            blackUid: player.uid,
            blackName: sanitizeName(player.username),
            blackElo,
            updatedAt: serverTimestamp(),
          });
          return {
            ...fresh,
            status: 'active' as const,
            blackUid: player.uid,
            blackName: sanitizeName(player.username),
            blackElo,
          };
        });

        if (joined) {
          return { game: joined, matched: true };
        }
      } catch {
        // Another player may have grabbed this slot simultaneously; try next candidate
      }
    }

    if (ownWaiting) {
      return { game: ownWaiting, matched: false };
    }

    const gameId = generateGameId();
    const initialMs = clampMs(tc.initialSeconds * 1000);
    const whiteElo = getPlayerEloForCategory(player, tc.category);

    const payload: OnlineGameDoc = {
      gameId,
      code: generateInternalQueueTag(),
      status: 'waiting',
      timeControlId: tc.id.slice(0, 32),
      initialSeconds: tc.initialSeconds,
      incrementSeconds: tc.incrementSeconds,
      whiteUid: player.uid,
      whiteName: sanitizeName(player.username),
      whiteElo,
      blackUid: '',
      blackName: '',
      blackElo: 0,
      fen: new Chess().fen(),
      pgn: '',
      turn: 'w',
      lastMoveUci: '',
      lastMoveSan: '',
      movesCount: 0,
      whiteTimeMs: initialMs,
      blackTimeMs: initialMs,
      whiteWarnings: 0,
      blackWarnings: 0,
      antiCheatLog: '',
      result: 'ongoing',
      resultReason: '',
      winnerUid: '',
      isRated: true,
      inviteTargetUid: '',
      inviteTargetName: '',
    };

    await setDoc(doc(db, 'games', gameId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { game: payload, matched: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'games');
  }
}

export async function cancelMatchmakingGame(gameId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'games', gameId), {
      status: 'cancelled',
      resultReason: 'Cancelled search',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `games/${gameId}`);
  }
}

export async function playOnlineMove(
  game: OnlineGameDoc,
  from: string,
  to: string,
  promotion: string | undefined,
  whiteTimeMs: number,
  blackTimeMs: number
): Promise<boolean> {
  const chess = new Chess(game.fen);
  let applied;
  try {
    applied = chess.move({ from, to, promotion });
  } catch {
    return false;
  }
  if (!applied) return false;

  const incMs = game.incrementSeconds * 1000;
  const nextWhiteMs = clampMs(whiteTimeMs + (applied.color === 'w' && game.movesCount > 0 ? incMs : 0));
  const nextBlackMs = clampMs(blackTimeMs + (applied.color === 'b' && game.movesCount > 0 ? incMs : 0));

  const nextChessWithHistory = new Chess();
  if (game.pgn) {
    try {
      nextChessWithHistory.loadPgn(game.pgn);
      nextChessWithHistory.move({ from, to, promotion });
    } catch {
      nextChessWithHistory.load(chess.fen());
    }
  } else {
    nextChessWithHistory.move({ from, to, promotion });
  }

  const nextPgn = nextChessWithHistory.pgn().slice(0, 4000);
  const nextFen = chess.fen().slice(0, 120);
  const lastMoveUci = `${applied.from}${applied.to}${applied.promotion || ''}`.slice(0, 8);
  const lastMoveSan = applied.san.slice(0, 16);
  const nextMovesCount = game.movesCount + 1;

  try {
    if (chess.isGameOver()) {
      let result: 'white' | 'black' | 'draw' = 'draw';
      let resultReason = 'Draw';
      let winnerUid = '';
      if (chess.isCheckmate()) {
        result = applied.color === 'w' ? 'white' : 'black';
        resultReason = 'Checkmate';
        winnerUid = applied.color === 'w' ? game.whiteUid : game.blackUid;
      } else if (chess.isStalemate()) {
        resultReason = 'Stalemate';
      } else if (chess.isInsufficientMaterial()) {
        resultReason = 'Insufficient material';
      } else if (chess.isThreefoldRepetition()) {
        resultReason = 'Threefold repetition';
      }

      await updateDoc(doc(db, 'games', game.gameId), {
        fen: nextFen,
        pgn: nextPgn,
        turn: chess.turn(),
        lastMoveUci,
        lastMoveSan,
        movesCount: nextMovesCount,
        whiteTimeMs: nextWhiteMs,
        blackTimeMs: nextBlackMs,
        status: 'finished',
        result,
        resultReason,
        winnerUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'games', game.gameId), {
        fen: nextFen,
        pgn: nextPgn,
        turn: chess.turn(),
        lastMoveUci,
        lastMoveSan,
        movesCount: nextMovesCount,
        whiteTimeMs: nextWhiteMs,
        blackTimeMs: nextBlackMs,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `games/${game.gameId}`);
  }
}

export async function recordAntiCheatWarning(
  game: OnlineGameDoc,
  myUid: string,
  reason: string,
  whiteTimeMs: number,
  blackTimeMs: number
): Promise<number> {
  if (game.status !== 'active') return 0;
  const iAmWhite = myUid === game.whiteUid;
  const iAmBlack = myUid === game.blackUid;
  if (!iAmWhite && !iAmBlack) return 0;

  const currentCount = iAmWhite ? game.whiteWarnings || 0 : game.blackWarnings || 0;
  const nextCount = Math.min(MAX_ANTI_CHEAT_WARNINGS, currentCount + 1);
  const safeReason = reason.slice(0, 180);

  try {
    if (nextCount >= MAX_ANTI_CHEAT_WARNINGS) {
      // Automatic anti-cheat forfeit
      const result: 'white' | 'black' = iAmWhite ? 'black' : 'white';
      const winnerUid = iAmWhite ? game.blackUid : game.whiteUid;
      await updateDoc(doc(db, 'games', game.gameId), {
        fen: game.fen,
        pgn: game.pgn,
        turn: game.turn,
        lastMoveUci: game.lastMoveUci,
        lastMoveSan: game.lastMoveSan,
        movesCount: game.movesCount,
        whiteTimeMs: clampMs(whiteTimeMs),
        blackTimeMs: clampMs(blackTimeMs),
        ...(iAmWhite ? { whiteWarnings: nextCount } : { blackWarnings: nextCount }),
        antiCheatLog: safeReason,
        status: 'finished',
        result,
        resultReason: 'Anti-cheat forfeit',
        winnerUid,
        updatedAt: serverTimestamp(),
      });
    } else if (nextCount > currentCount) {
      await updateDoc(doc(db, 'games', game.gameId), {
        ...(iAmWhite ? { whiteWarnings: nextCount } : { blackWarnings: nextCount }),
        antiCheatLog: safeReason,
        updatedAt: serverTimestamp(),
      });
    }
    return nextCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `games/${game.gameId}`);
  }
}

export async function resignOnlineGame(
  game: OnlineGameDoc,
  myUid: string,
  whiteTimeMs: number,
  blackTimeMs: number
): Promise<void> {
  if (game.status !== 'active') return;
  const iAmWhite = myUid === game.whiteUid;
  const result: 'white' | 'black' = iAmWhite ? 'black' : 'white';
  const winnerUid = iAmWhite ? game.blackUid : game.whiteUid;

  try {
    await updateDoc(doc(db, 'games', game.gameId), {
      fen: game.fen,
      pgn: game.pgn,
      turn: game.turn,
      lastMoveUci: game.lastMoveUci,
      lastMoveSan: game.lastMoveSan,
      movesCount: game.movesCount,
      whiteTimeMs: clampMs(whiteTimeMs),
      blackTimeMs: clampMs(blackTimeMs),
      status: 'finished',
      result,
      resultReason: 'Resignation',
      winnerUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `games/${game.gameId}`);
  }
}

export async function timeoutOnlineGame(
  game: OnlineGameDoc,
  loserColor: 'w' | 'b'
): Promise<void> {
  if (game.status !== 'active') return;
  const result: 'white' | 'black' = loserColor === 'w' ? 'black' : 'white';
  const winnerUid = loserColor === 'w' ? game.blackUid : game.whiteUid;

  try {
    await updateDoc(doc(db, 'games', game.gameId), {
      fen: game.fen,
      pgn: game.pgn,
      turn: game.turn,
      lastMoveUci: game.lastMoveUci,
      lastMoveSan: game.lastMoveSan,
      movesCount: game.movesCount,
      whiteTimeMs: loserColor === 'w' ? 0 : clampMs(game.whiteTimeMs),
      blackTimeMs: loserColor === 'b' ? 0 : clampMs(game.blackTimeMs),
      status: 'finished',
      result,
      resultReason: 'Timeout',
      winnerUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `games/${game.gameId}`);
  }
}

export async function updatePlayerEloAfterOnlineGame(
  player: PlayerPublicProfile,
  category: Exclude<RatingCategory, 'puzzles'>,
  rawDelta: number,
  outcome: 'win' | 'loss' | 'draw'
): Promise<number> {
  const step = Math.max(-50, Math.min(50, Math.round(rawDelta)));
  const field =
    category === 'bullet' ? 'eloBullet' : category === 'blitz' ? 'eloBlitz' : 'eloRapid';
  const currentElo = getPlayerEloForCategory(player, category);
  const nextElo = Math.max(STARTING_ELO, Math.min(3500, currentElo + step));

  try {
    await updateDoc(doc(db, 'players', player.uid), {
      [field]: nextElo,
      wins: player.wins + (outcome === 'win' ? 1 : 0),
      losses: player.losses + (outcome === 'loss' ? 1 : 0),
      draws: player.draws + (outcome === 'draw' ? 1 : 0),
      updatedAt: serverTimestamp(),
    });
    return nextElo;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${player.uid}`);
  }
}

export async function fetchOnlineLeaderboard(): Promise<PlayerPublicProfile[]> {
  if (!auth.currentUser) return [];
  try {
    const q = query(
      collection(db, 'players'),
      where('eloRapid', '>=', STARTING_ELO),
      orderBy('eloRapid', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PlayerPublicProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'players');
  }
}

export function subscribeWaitingCount(
  cb: (count: number) => void,
  onErr?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'games'),
    where('status', '==', 'waiting'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => cb(snap.size),
    (error) => {
      onErr?.(error);
      handleFirestoreError(error, OperationType.LIST, 'games');
    }
  );
}

export function subscribeMyGames(
  uid: string,
  cb: (games: OnlineGameDoc[]) => void,
  onErr?: (err: unknown) => void
): () => void {
  let whiteGames: OnlineGameDoc[] = [];
  let blackGames: OnlineGameDoc[] = [];

  const emit = () => {
    const byId = new Map<string, OnlineGameDoc>();
    [...whiteGames, ...blackGames].forEach((g) => byId.set(g.gameId, g));
    const merged = Array.from(byId.values())
      .filter((g) => g.status !== 'cancelled')
      .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
    cb(merged);
  };

  const qWhite = query(collection(db, 'games'), where('whiteUid', '==', uid), limit(15));
  const qBlack = query(collection(db, 'games'), where('blackUid', '==', uid), limit(15));

  const u1 = onSnapshot(
    qWhite,
    (snap) => {
      whiteGames = snap.docs.map((d) => d.data() as OnlineGameDoc);
      emit();
    },
    (error) => {
      onErr?.(error);
      handleFirestoreError(error, OperationType.LIST, 'games');
    }
  );

  const u2 = onSnapshot(
    qBlack,
    (snap) => {
      blackGames = snap.docs.map((d) => d.data() as OnlineGameDoc);
      emit();
    },
    (error) => {
      onErr?.(error);
      handleFirestoreError(error, OperationType.LIST, 'games');
    }
  );

  return () => {
    u1();
    u2();
  };
}

export function subscribeGame(
  gameId: string,
  cb: (game: OnlineGameDoc | null) => void,
  onErr?: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'games', gameId),
    (snap) => {
      cb(snap.exists() ? (snap.data() as OnlineGameDoc) : null);
    },
    (error) => {
      onErr?.(error);
      handleFirestoreError(error, OperationType.GET, `games/${gameId}`);
    }
  );
}

/**
 * Look up a real registered player by exact username (case-insensitive via hex usernameKey).
 */
export async function findPlayerByUsername(rawName: string): Promise<PlayerPublicProfile | null> {
  const clean = rawName.trim();
  if (clean.length < 2) return null;
  const key = toUsernameKey(clean);
  try {
    const claimSnap = await getDoc(doc(db, 'usernames', key));
    if (!claimSnap.exists()) return null;
    const claimUid = claimSnap.data().uid as string | undefined;
    if (!claimUid) return null;
    const playerSnap = await getDoc(doc(db, 'players', claimUid));
    if (!playerSnap.exists()) return null;
    return playerSnap.data() as PlayerPublicProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `usernames/${key}`);
  }
}

/**
 * Create a private, strictly UNRATED friend challenge targeting a specific username.
 * Never affects Elo on completion.
 */
export async function createFriendChallenge(
  challenger: PlayerPublicProfile,
  target: PlayerPublicProfile,
  tc: TimeControl
): Promise<OnlineGameDoc> {
  const gameId = generateGameId();
  const initialMs = clampMs(tc.initialSeconds * 1000);
  const whiteElo = getPlayerEloForCategory(challenger, tc.category);

  const payload: OnlineGameDoc = {
    gameId,
    code: generateInternalQueueTag(),
    status: 'waiting',
    timeControlId: tc.id.slice(0, 32),
    initialSeconds: tc.initialSeconds,
    incrementSeconds: tc.incrementSeconds,
    whiteUid: challenger.uid,
    whiteName: sanitizeName(challenger.username),
    whiteElo,
    blackUid: '',
    blackName: '',
    blackElo: 0,
    fen: new Chess().fen(),
    pgn: '',
    turn: 'w',
    lastMoveUci: '',
    lastMoveSan: '',
    movesCount: 0,
    whiteTimeMs: initialMs,
    blackTimeMs: initialMs,
    whiteWarnings: 0,
    blackWarnings: 0,
    antiCheatLog: '',
    result: 'ongoing',
    resultReason: '',
    winnerUid: '',
    isRated: false,
    inviteTargetUid: target.uid,
    inviteTargetName: sanitizeName(target.username),
  };

  try {
    await setDoc(doc(db, 'games', gameId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `games/${gameId}`);
  }
}

export async function acceptFriendChallenge(
  gameId: string,
  accepter: PlayerPublicProfile
): Promise<OnlineGameDoc | null> {
  const gameRef = doc(db, 'games', gameId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(gameRef);
      if (!snap.exists()) return null;
      const fresh = snap.data() as OnlineGameDoc;
      if (fresh.status !== 'waiting') return null;
      if (fresh.inviteTargetUid && fresh.inviteTargetUid !== accepter.uid) return null;
      const cat = getCategoryFromTimeControlId(fresh.timeControlId);
      const blackElo = getPlayerEloForCategory(accepter, cat);
      tx.update(gameRef, {
        status: 'active',
        blackUid: accepter.uid,
        blackName: sanitizeName(accepter.username),
        blackElo,
        updatedAt: serverTimestamp(),
      });
      return {
        ...fresh,
        status: 'active' as const,
        blackUid: accepter.uid,
        blackName: sanitizeName(accepter.username),
        blackElo,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `games/${gameId}`);
  }
}

export async function declineFriendChallenge(gameId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'games', gameId), {
      status: 'cancelled',
      resultReason: 'Challenge declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `games/${gameId}`);
  }
}

export function subscribeIncomingChallenges(
  uid: string,
  cb: (games: OnlineGameDoc[]) => void
): () => void {
  const q = query(
    collection(db, 'games'),
    where('inviteTargetUid', '==', uid),
    where('status', '==', 'waiting'),
    limit(10)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as OnlineGameDoc)
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      cb(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'games');
    }
  );
}

