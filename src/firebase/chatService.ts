import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { PlayerPublicProfile } from './authContext';
import { db, handleFirestoreError, OperationType } from './config';

export interface FriendChatDoc {
  chatId: string;
  uidA: string;
  uidB: string;
  nameA: string;
  nameB: string;
  countryA?: string;
  countryB?: string;
  lastMessage: string;
  lastSenderUid: string;
  createdAt?: { toMillis?: () => number };
  updatedAt?: { toMillis?: () => number };
}

export interface ChatMessageDoc {
  messageId: string;
  senderUid: string;
  text: string;
  createdAt?: { toMillis?: () => number };
}

/**
 * Deterministic 128-bit hex chat ID from two sorted UIDs.
 * Always matches `^c_[0-9a-f]{32}$` (34 chars, well under Firestore's 128-char ID limit).
 */
export function computeChatId(uid1: string, uid2: string): string {
  const [a, b] = uid1 < uid2 ? [uid1, uid2] : [uid2, uid1];
  const input = `${a}::${b}`;
  const seeds = [0x811c9dc5, 0x9e3779b1, 0x85ebca77, 0xc2b2ae3d];
  const primes = [0x01000193, 0x27d4eb2d, 0x165667b1, 0x9e3779b9];
  const hexParts = seeds.map((seed, sIdx) => {
    let h = seed >>> 0;
    const p = primes[sIdx];
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, p) >>> 0;
    }
    h ^= input.length + sIdx * 17;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    return h.toString(16).padStart(8, '0');
  });
  return `c_${hexParts.join('')}`;
}

function sanitizeName(name: string): string {
  const trimmed = name.trim().slice(0, 24);
  return trimmed.length >= 1 ? trimmed : 'Player';
}

function sanitizeCountry(code?: string): string | undefined {
  if (!code) return undefined;
  const clean = code.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  return clean.length >= 2 ? clean : undefined;
}

function generateMessageId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `m_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getPeerFromChat(
  chat: FriendChatDoc,
  myUid: string
): { uid: string; name: string; countryCode?: string } {
  if (chat.uidA === myUid) {
    return { uid: chat.uidB, name: chat.nameB, countryCode: chat.countryB };
  }
  return { uid: chat.uidA, name: chat.nameA, countryCode: chat.countryA };
}

export async function getOrCreateFriendChat(
  me: PlayerPublicProfile,
  friend: PlayerPublicProfile
): Promise<FriendChatDoc> {
  if (!me.uid || !friend.uid || me.uid === friend.uid) {
    throw new Error('Cannot start a chat with yourself.');
  }

  const chatId = computeChatId(me.uid, friend.uid);
  const chatRef = doc(db, 'chats', chatId);
  const path = `chats/${chatId}`;

  try {
    const existing = await getDoc(chatRef);
    if (existing.exists()) {
      return existing.data() as FriendChatDoc;
    }

    const meFirst = me.uid < friend.uid;
    const first = meFirst ? me : friend;
    const second = meFirst ? friend : me;
    const countryA = sanitizeCountry(first.countryCode);
    const countryB = sanitizeCountry(second.countryCode);

    const payload: Record<string, unknown> = {
      chatId,
      uidA: first.uid,
      uidB: second.uid,
      nameA: sanitizeName(first.username),
      nameB: sanitizeName(second.username),
      lastMessage: '',
      lastSenderUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (countryA) payload.countryA = countryA;
    if (countryB) payload.countryB = countryB;

    await setDoc(chatRef, payload);

    return {
      chatId,
      uidA: first.uid,
      uidB: second.uid,
      nameA: sanitizeName(first.username),
      nameB: sanitizeName(second.username),
      countryA,
      countryB,
      lastMessage: '',
      lastSenderUid: '',
      createdAt: { toMillis: () => Date.now() },
      updatedAt: { toMillis: () => Date.now() },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeUserChats(
  myUid: string,
  onChange: (chats: FriendChatDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const mapA = new Map<string, FriendChatDoc>();
  const mapB = new Map<string, FriendChatDoc>();

  const emit = () => {
    const merged = new Map<string, FriendChatDoc>();
    mapA.forEach((v, k) => merged.set(k, v));
    mapB.forEach((v, k) => merged.set(k, v));
    const list = Array.from(merged.values()).sort(
      (a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0)
    );
    onChange(list);
  };

  const qA = query(collection(db, 'chats'), where('uidA', '==', myUid), limit(25));
  const qB = query(collection(db, 'chats'), where('uidB', '==', myUid), limit(25));

  const unsubA = onSnapshot(
    qA,
    (snap) => {
      mapA.clear();
      snap.forEach((d) => {
        const data = d.data() as FriendChatDoc;
        if (data.chatId) mapA.set(data.chatId, data);
      });
      emit();
    },
    (err) => {
      if (onError) onError(err);
    }
  );

  const unsubB = onSnapshot(
    qB,
    (snap) => {
      mapB.clear();
      snap.forEach((d) => {
        const data = d.data() as FriendChatDoc;
        if (data.chatId) mapB.set(data.chatId, data);
      });
      emit();
    },
    (err) => {
      if (onError) onError(err);
    }
  );

  return () => {
    unsubA();
    unsubB();
  };
}

export function subscribeChatMessages(
  chatId: string,
  onChange: (messages: ChatMessageDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(120)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as ChatMessageDoc)
        .filter((m) => Boolean(m.messageId && m.text));
      onChange(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function sendChatMessage(
  chatId: string,
  senderUid: string,
  rawText: string
): Promise<void> {
  const text = rawText.trim().slice(0, 1000);
  if (!text) return;

  const messageId = generateMessageId();
  const batch = writeBatch(db);
  const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
  const chatRef = doc(db, 'chats', chatId);

  batch.set(msgRef, {
    messageId,
    senderUid,
    text,
    createdAt: serverTimestamp(),
  });

  batch.update(chatRef, {
    lastMessage: text.slice(0, 280),
    lastSenderUid: senderUid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `chats/${chatId}/messages/${messageId}`);
  }
}

export async function deleteChatMessage(chatId: string, messageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'chats', chatId, 'messages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `chats/${chatId}/messages/${messageId}`);
  }
}
