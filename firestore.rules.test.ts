/**
 * Adversarial Security Rules Specification Tests (Dirty Dozen)
 * Run against Firebase Firestore Emulator with @firebase/rules-unit-testing when testing locally.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'get' | 'list';
  path: string;
  expected: 'PERMISSION_DENIED';
  note: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow field injection on player profile create',
    operation: 'create',
    path: '/players/attackerUid',
    expected: 'PERMISSION_DENIED',
    note: 'Payload includes isAdmin: true which fails hasOnly().',
  },
  {
    id: 2,
    name: 'Spoofed uid on player profile create',
    operation: 'create',
    path: '/players/victimUid',
    expected: 'PERMISSION_DENIED',
    note: 'request.auth.uid != victimUid.',
  },
  {
    id: 3,
    name: 'Unverified email write',
    operation: 'create',
    path: '/players/unverifiedUid',
    expected: 'PERMISSION_DENIED',
    note: 'token.email_verified == false blocked by isVerifiedUser().',
  },
  {
    id: 4,
    name: 'Forged Elo jump > 50 or Elo < 100',
    operation: 'update',
    path: '/players/attackerUid',
    expected: 'PERMISSION_DENIED',
    note: 'Blocked by validEloStep(next, prev) and minimum 100 bound.',
  },
  {
    id: 5,
    name: 'Cross-user PII read on private account doc',
    operation: 'get',
    path: '/users/victimUid/private/account',
    expected: 'PERMISSION_DENIED',
    note: 'Blocked by isOwner(userId).',
  },
  {
    id: 6,
    name: '1KB junk gameId path poisoning',
    operation: 'create',
    path: '/games/' + 'a'.repeat(1024),
    expected: 'PERMISSION_DENIED',
    note: 'Blocked by isValidId(gameId).',
  },
  {
    id: 7,
    name: 'Hijack blackUid in already active game',
    operation: 'update',
    path: '/games/activeGame1',
    expected: 'PERMISSION_DENIED',
    note: 'Action 1 requires existing().status == waiting.',
  },
  {
    id: 8,
    name: 'Out-of-turn or third-party move in active game',
    operation: 'update',
    path: '/games/activeGame1',
    expected: 'PERMISSION_DENIED',
    note: 'Action 3 requires isGameParticipant() && isCurrentTurnOwner().',
  },
  {
    id: 9,
    name: 'Tamper with createdAt, whiteUid, or timeControl',
    operation: 'update',
    path: '/games/activeGame1',
    expected: 'PERMISSION_DENIED',
    note: 'Blocked by immutability guards on update.',
  },
  {
    id: 10,
    name: 'Modify finished or cancelled game',
    operation: 'update',
    path: '/games/finishedGame1',
    expected: 'PERMISSION_DENIED',
    note: 'Blocked by terminal state lock status in [waiting, active].',
  },
  {
    id: 11,
    name: 'Value poisoning with oversized FEN string',
    operation: 'update',
    path: '/games/activeGame1',
    expected: 'PERMISSION_DENIED',
    note: 'Blocked by isValidOnlineGame() fen.size() <= 120.',
  },
  {
    id: 12,
    name: 'Unscoped list query reading others private games',
    operation: 'list',
    path: '/games',
    expected: 'PERMISSION_DENIED',
    note: 'allow list requires status == waiting OR caller is whiteUid/blackUid.',
  },
];
