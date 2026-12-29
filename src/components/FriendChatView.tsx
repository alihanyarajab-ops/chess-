import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  LogIn,
  MailCheck,
  MessageSquare,
  Search,
  Send,
  ShieldAlert,
  Swords,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { Language } from '../types/chess';
import { getCountryByCode } from '../data/countries';
import { PlayerPublicProfile, useAuth } from '../firebase/authContext';
import { formatFriendlyFirestoreError } from '../firebase/config';
import { findPlayerByUsername } from '../firebase/onlineService';
import {
  ChatMessageDoc,
  FriendChatDoc,
  deleteChatMessage,
  getOrCreateFriendChat,
  getPeerFromChat,
  sendChatMessage,
  subscribeChatMessages,
  subscribeUserChats,
} from '../firebase/chatService';

interface FriendChatViewProps {
  lang: Language;
  onOpenAuth: () => void;
  onOpenOnline: () => void;
}

const QUICK_PHRASES_AR = [
  'السلام عليكم!',
  'تحدي مباراة ودية؟',
  'لعب رائع (GG)',
  'نراجع المباراة؟',
  'إعادة المباراة؟',
];

const QUICK_PHRASES_EN = [
  'Hello!',
  'Friendly match?',
  'Great game (GG)',
  'Review our game?',
  'Rematch?',
];

function formatTimeShort(ts?: { toMillis?: () => number }, isAr?: boolean): string {
  const ms = ts?.toMillis?.();
  if (!ms) return '';
  const date = new Date(ms);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString(isAr ? 'ar-SA' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return date.toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function formatMessageClock(ts?: { toMillis?: () => number }, isAr?: boolean): string {
  const ms = ts?.toMillis?.();
  if (!ms) return isAr ? 'الآن' : 'now';
  return new Date(ms).toLocaleTimeString(isAr ? 'ar-SA' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const FriendChatView: React.FC<FriendChatViewProps> = ({
  lang,
  onOpenAuth,
  onOpenOnline,
}) => {
  const isAr = lang === 'ar';
  const { user, playerProfile, resendVerificationEmail, refreshProfile } = useAuth();
  const [chats, setChats] = useState<FriendChatDoc[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageDoc[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<PlayerPublicProfile | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const myUid = user?.uid || '';
  const isBanned = Boolean(playerProfile?.banned);

  // Subscribe to all active chat threads for the current user
  useEffect(() => {
    if (!myUid) {
      setChats([]);
      return;
    }
    const unsub = subscribeUserChats(
      myUid,
      (list) => {
        setChats(list);
      },
      (err) => {
        setChatError(formatFriendlyFirestoreError(err, isAr));
      }
    );
    return () => unsub();
  }, [myUid, isAr]);

  const activeChat = useMemo(
    () => chats.find((c) => c.chatId === selectedChatId) || null,
    [chats, selectedChatId]
  );

  // Subscribe to real-time messages for the selected conversation
  useEffect(() => {
    if (!selectedChatId) {
      setMessages([]);
      return;
    }
    setChatError(null);
    const unsub = subscribeChatMessages(
      selectedChatId,
      (list) => setMessages(list),
      (err) => setChatError(formatFriendlyFirestoreError(err, isAr))
    );
    return () => unsub();
  }, [selectedChatId, isAr]);

  // Keep scrolled to latest message
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, selectedChatId]);

  const handleSearchFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setSearching(true);
    setSearchError(null);
    setSearchResult(null);
    try {
      const found = await findPlayerByUsername(trimmed);
      if (!found) {
        setSearchError(
          isAr ? 'لم يتم العثور على لاعب بهذا الاسم.' : 'No player found with that exact username.'
        );
      } else if (found.uid === myUid) {
        setSearchError(
          isAr ? 'لا يمكنك مراسلة نفسك.' : 'You cannot start a chat with yourself.'
        );
      } else {
        setSearchResult(found);
      }
    } catch (err) {
      setSearchError(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setSearching(false);
    }
  };

  const handleStartChat = async (friend: PlayerPublicProfile) => {
    if (!playerProfile) {
      setChatError(isAr ? 'يرجى إكمال ملفك الشخصي أولاً.' : 'Please complete your profile first.');
      return;
    }
    setChatError(null);
    try {
      const chat = await getOrCreateFriendChat(playerProfile, friend);
      setChats((prev) =>
        prev.some((c) => c.chatId === chat.chatId) ? prev : [chat, ...prev]
      );
      setSelectedChatId(chat.chatId);
      setSearchResult(null);
      setSearchQuery('');
    } catch (err) {
      setChatError(formatFriendlyFirestoreError(err, isAr));
    }
  };

  const handleSend = async (textOverride?: string) => {
    if (!selectedChatId || !myUid || sending) return;
    const text = (textOverride ?? draft).trim();
    if (!text) return;
    setSending(true);
    setChatError(null);
    if (!textOverride) setDraft('');
    try {
      await sendChatMessage(selectedChatId, myUid, text);
    } catch (err) {
      if (!textOverride) setDraft(text);
      setChatError(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMsg = async (messageId: string) => {
    if (!selectedChatId) return;
    try {
      await deleteChatMessage(selectedChatId, messageId);
    } catch (err) {
      setChatError(formatFriendlyFirestoreError(err, isAr));
    }
  };

  // Gate 1: Not signed in
  if (!user) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 py-12">
        <div className="bg-[#0d0d12] border border-white/10 rounded-3xl p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#16161c] border border-white/20 flex items-center justify-center text-white">
            <MessageSquare className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-black text-white">
            {isAr ? 'دردشة الأصدقاء' : 'Friend Chat'}
          </h1>
          <p className="text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
            {isAr
              ? 'سجّل الدخول بحسابك لمراسلة أصدقائك فوراً عبر اسم المستخدم بتنسيق محادثات سريعة وآمنة.'
              : 'Sign in to message your chess friends directly by username in real time.'}
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="chess-btn-primary px-6 py-3 rounded-xl text-sm font-black inline-flex items-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{isAr ? 'تسجيل الدخول / إنشاء حساب' : 'Sign In / Register'}</span>
          </button>
        </div>
      </div>
    );
  }

  // Gate 2: Email unverified
  if (!user.emailVerified && !user.isAnonymous) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 py-12">
        <div className="bg-[#0d0d12] border border-white/15 rounded-3xl p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#16161c] border border-white/25 flex items-center justify-center text-white">
            <MailCheck className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black text-white">
            {isAr ? 'فعّل بريدك الإلكتروني لبدء الدردشة' : 'Verify Your Email to Chat'}
          </h1>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            {isAr
              ? 'لحماية اللاعبين ومنع الحسابات الوهمية، يتطلب إرسال الرسائل تأكيد بريدك الإلكتروني.'
              : 'To protect players from spam, email verification is required before sending messages.'}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  await resendVerificationEmail();
                  setVerifyMsg(isAr ? 'تم إرسال رابط التفعيل.' : 'Verification link sent.');
                } catch (err) {
                  setVerifyMsg(formatFriendlyFirestoreError(err, isAr));
                }
              }}
              className="chess-btn-primary px-5 py-2.5 rounded-xl text-xs font-black cursor-pointer"
            >
              {isAr ? 'إعادة إرسال الرابط' : 'Resend Email'}
            </button>
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="chess-btn-secondary px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              {isAr ? 'تحديث الحالة' : 'Check Verified'}
            </button>
          </div>
          {verifyMsg && <div className="text-xs font-bold text-zinc-200">{verifyMsg}</div>}
        </div>
      </div>
    );
  }

  // Gate 3: Banned
  if (isBanned) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 py-12">
        <div className="bg-[#0d0d12] border border-rose-500/30 rounded-3xl p-8 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="text-xl font-black text-white">
            {isAr ? 'تم تقييد حسابك من الدردشة' : 'Chat Access Restricted'}
          </h1>
          <p className="text-sm text-zinc-400">
            {isAr ? 'تم حظر هذا الحساب من قِبل الإدارة.' : 'This account has been suspended by an administrator.'}
          </p>
        </div>
      </div>
    );
  }

  const activePeer = activeChat ? getPeerFromChat(activeChat, myUid) : null;
  const activePeerCountry = activePeer ? getCountryByCode(activePeer.countryCode) : null;
  const quickPhrases = isAr ? QUICK_PHRASES_AR : QUICK_PHRASES_EN;

  return (
    <div className="w-full max-w-[1220px] mx-auto px-2 sm:px-5 py-3 pb-20 lg:pb-6">
      <div className="bg-[#0c0c10] border border-white/10 rounded-2xl overflow-hidden flex h-[calc(100dvh-132px)] lg:h-[calc(100dvh-42px)] min-h-[500px] shadow-2xl">
        {/* Conversations Pane */}
        <aside
          className={`${
            selectedChatId ? 'hidden md:flex' : 'flex'
          } flex-col w-full md:w-[320px] lg:w-[340px] shrink-0 bg-[#09090d] border-e border-white/10`}
        >
          {/* Header */}
          <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-sm font-black text-white leading-tight">
                  {isAr ? 'دردشة الأصدقاء' : 'Friend Chat'}
                </h1>
                <p className="text-[10px] font-bold text-zinc-500">
                  {isAr ? `${chats.length} محادثة نشطة` : `${chats.length} conversations`}
                </p>
              </div>
            </div>
          </div>

          {/* Search friend by exact username */}
          <form onSubmit={(e) => void handleSearchFriend(e)} className="p-3 border-b border-white/[0.06] space-y-2">
            <div className="flex items-center gap-2 bg-[#14141a] border border-white/10 focus-within:border-white/35 rounded-xl px-3 py-2 transition-colors">
              <Search className="w-4 h-4 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isAr ? 'ابحث باسم مستخدم صديق...' : 'Find friend username...'}
                className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={searching || !searchQuery.trim()}
                className="text-[11px] font-black text-white hover:text-zinc-200 disabled:opacity-40 cursor-pointer shrink-0"
              >
                {searching ? '...' : isAr ? 'بحث' : 'Find'}
              </button>
            </div>

            {searchError && (
              <div className="text-[11px] font-bold text-rose-300 px-1">{searchError}</div>
            )}

            {searchResult && (
              <div className="p-2.5 rounded-xl bg-[#16161e] border border-white/20 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-white text-[#09090b] flex items-center justify-center text-sm font-black shrink-0">
                    {searchResult.avatarLetter || searchResult.username.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate flex items-center gap-1">
                      <span>{getCountryByCode(searchResult.countryCode).flag}</span>
                      <span className="truncate">{searchResult.username}</span>
                    </div>
                    <div className="text-[10px] font-mono text-zinc-400">
                      Rapid {searchResult.eloRapid}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleStartChat(searchResult)}
                  className="chess-btn-primary px-2.5 py-1.5 rounded-lg text-[11px] font-black inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مراسلة' : 'Chat'}</span>
                </button>
              </div>
            )}
          </form>

          {/* Threads list */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.04]">
            {chats.length === 0 ? (
              <div className="px-5 py-12 text-center space-y-2">
                <MessageSquare className="w-8 h-8 text-zinc-600 mx-auto" />
                <p className="text-xs font-bold text-zinc-400">
                  {isAr ? 'لا توجد محادثات بعد' : 'No conversations yet'}
                </p>
                <p className="text-[11px] text-zinc-500">
                  {isAr
                    ? 'اكتب اسم مستخدم صديقك في الأعلى لبدء المحادثة فوراً.'
                    : 'Search for a friend by exact username above to start chatting.'}
                </p>
              </div>
            ) : (
              chats.map((chat) => {
                const peer = getPeerFromChat(chat, myUid);
                const country = getCountryByCode(peer.countryCode);
                const active = chat.chatId === selectedChatId;
                return (
                  <button
                    key={chat.chatId}
                    type="button"
                    onClick={() => setSelectedChatId(chat.chatId)}
                    className={`w-full text-start px-3.5 py-3 flex items-center gap-3 transition-colors cursor-pointer ${
                      active ? 'bg-[#1a1a22]' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-[#22222b] border border-white/15 flex items-center justify-center text-sm font-black text-white shrink-0">
                      {peer.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-white truncate flex items-center gap-1">
                          <span aria-hidden="true">{country.flag}</span>
                          <span className="truncate">{peer.name}</span>
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                          {formatTimeShort(chat.updatedAt, isAr)}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                        {chat.lastMessage
                          ? `${chat.lastSenderUid === myUid ? (isAr ? 'أنت: ' : 'You: ') : ''}${chat.lastMessage}`
                          : isAr
                            ? 'ابدأ المحادثة الآن...'
                            : 'Start chatting...'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Chat Thread Pane */}
        <section
          className={`${
            selectedChatId ? 'flex' : 'hidden md:flex'
          } flex-1 flex-col min-w-0 bg-[#07070a]`}
        >
          {!activeChat || !activePeer ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-[#111117] border border-white/15 flex items-center justify-center text-zinc-300">
                <MessageSquare className="w-8 h-8" />
              </div>
              <h2 className="text-lg font-black text-white">
                {isAr ? 'تواصل مع أصدقائك بأسلوب النادي الملكي' : 'Direct Club Messaging'}
              </h2>
              <p className="text-xs text-zinc-400 max-w-sm leading-relaxed">
                {isAr
                  ? 'اختر محادثة من القائمة أو ابحث عن صديقك باسم المستخدم لإرسال رسائل فورية وتنسيق تحديات ودية.'
                  : 'Select a conversation or search for a friend by username to chat and arrange friendly matches.'}
              </p>
            </div>
          ) : (
            <>
              {/* Thread header */}
              <div className="px-4 py-3 border-b border-white/10 bg-[#0b0b10] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedChatId(null)}
                    className="md:hidden p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-200 cursor-pointer"
                    aria-label="Back"
                  >
                    {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                  </button>
                  <div className="w-9 h-9 rounded-full bg-[#22222b] border border-white/20 flex items-center justify-center text-sm font-black text-white shrink-0">
                    {activePeer.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white truncate flex items-center gap-1.5">
                      <span>{activePeerCountry?.flag}</span>
                      <span className="truncate">{activePeer.name}</span>
                    </div>
                    <div className="text-[10px] font-bold text-zinc-400">
                      {isAr ? 'محادثة مباشرة خاصة' : 'Private direct chat'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenOnline}
                  className="chess-btn-secondary px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تحدي أونلاين' : 'Play Online'}</span>
                </button>
              </div>

              {/* Error banner */}
              {chatError && (
                <div className="px-4 py-2 bg-rose-500/10 border-b border-rose-500/25 text-xs font-bold text-rose-300">
                  {chatError}
                </div>
              )}

              {/* Messages scroll area */}
              <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-2.5">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-xs text-zinc-500 space-y-1.5 py-10">
                    <p className="font-bold text-zinc-400">
                      {isAr ? `ابدأ الحديث مع ${activePeer.name}` : `Say hi to ${activePeer.name}`}
                    </p>
                    <p>
                      {isAr
                        ? 'اضغط على إحدى العبارات السريعة بالأسفل أو اكتب رسالتك.'
                        : 'Tap a quick phrase below or type your message.'}
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const mine = msg.senderUid === myUid;
                    return (
                      <div
                        key={msg.messageId}
                        className={`flex ${mine ? 'justify-end' : 'justify-start'} group`}
                      >
                        <div
                          className={`relative max-w-[82%] sm:max-w-[68%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                            mine
                              ? 'bg-[#e4e4e7] text-[#09090b] rounded-be-sm chat-bubble-out'
                              : 'bg-[#17171f] text-zinc-100 border border-white/10 rounded-bs-sm chat-bubble-in'
                          }`}
                        >
                          <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>
                          <div
                            className={`mt-1 flex items-center gap-1.5 text-[10px] font-mono ${
                              mine ? 'justify-end text-zinc-600' : 'justify-end text-zinc-500'
                            }`}
                          >
                            <span>{formatMessageClock(msg.createdAt, isAr)}</span>
                            {mine && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteMsg(msg.messageId)}
                                className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded hover:bg-black/10 transition-opacity cursor-pointer"
                                title={isAr ? 'حذف الرسالة' : 'Delete message'}
                                aria-label={isAr ? 'حذف الرسالة' : 'Delete message'}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              {/* Quick phrases */}
              <div className="px-3 pt-2 pb-1 border-t border-white/[0.06] bg-[#0a0a0f] flex items-center gap-1.5 overflow-x-auto">
                {quickPhrases.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => void handleSend(phrase)}
                    disabled={sending}
                    className="px-2.5 py-1 rounded-lg bg-[#15151d] hover:bg-[#1e1e28] border border-white/10 text-[11px] font-bold text-zinc-300 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                  >
                    {phrase}
                  </button>
                ))}
              </div>

              {/* Input bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
                className="px-3 py-2.5 bg-[#0b0b10] border-t border-white/10 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={draft}
                  maxLength={1000}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={isAr ? 'اكتب رسالتك هنا...' : 'Type a message...'}
                  className="flex-1 min-w-0 bg-[#14141b] border border-white/15 focus:border-white/40 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="chess-btn-primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
                  aria-label={isAr ? 'إرسال' : 'Send'}
                >
                  <Send className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
