# Security Specification — ArabChess Arena

## 1. Data Invariants
1. **Identity Separation (Split Collection)**: Public ratings/usernames live in `/players/{userId}` with zero PII. Private email data lives strictly in `/users/{userId}/private/account` readable only by `userId`.
2. **Initial Elo = 100**: New players start at `100` Elo across `eloRapid`, `eloBlitz`, `eloBullet`, and `eloPuzzles`. Rating bounds enforced `[100, 3500]`.
3. **Immutable Ownership & Timestamps**: `uid`, `whiteUid`, `gameId`, and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Terminal State Locking**: Once an online game reaches `status == 'finished'` or `'cancelled'`, zero further updates are permitted.
5. **Action-Based Online Transitions**: Only valid state transitions (`waiting -> active`, `waiting -> cancelled`, `active -> active` move update, `active -> finished`) are allowed with strict `affectedKeys().hasOnly(...)` guards.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. Shadow field injection (`isAdmin: true`) on `/players/{uid}` create.
2. Spoofed `uid` (creating `/players/victimUid` as attacker).
3. Unverified email write (`email_verified == false`).
4. Forged Elo jump > 60 points on single profile update or Elo < 100.
5. Reading another user's `/users/{victimUid}/private/account` email.
6. Injecting 1KB junk string into `gameId` path variable.
7. Joining an already `active` game to hijack `blackUid`.
8. Playing a move in a game where caller is neither `whiteUid` nor `blackUid`.
9. Modifying `createdAt` or `whiteUid` on game update.
10. Updating a game after `status == 'finished'`.
11. Passing a `fen` string longer than 120 chars or invalid type for `movesCount`.
12. Unscoped `list` query attempting to read private non-waiting games owned by others.
