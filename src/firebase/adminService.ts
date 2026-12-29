import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { PlayerPlanTier, PlayerPublicProfile } from './authContext';
import { db, handleFirestoreError, OperationType } from './config';

export async function fetchAllPlayersForAdmin(): Promise<PlayerPublicProfile[]> {
  try {
    const q = query(collection(db, 'players'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PlayerPublicProfile)
      .sort((a, b) => (b.eloRapid || 100) - (a.eloRapid || 100));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'players');
  }
}

export async function adminSetPlayerPlan(uid: string, plan: PlayerPlanTier): Promise<void> {
  try {
    await updateDoc(doc(db, 'players', uid), {
      plan,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${uid}`);
  }
}

export async function adminSetPlayerBanned(uid: string, banned: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'players', uid), {
      banned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${uid}`);
  }
}

export async function adminDeletePlayer(uid: string, usernameKey?: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'players', uid));
    if (usernameKey) {
      batch.delete(doc(db, 'usernames', usernameKey));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `players/${uid}`);
  }
}
