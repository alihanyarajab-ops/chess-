import React, { useEffect, useMemo, useState } from 'react';
import {
  Trophy,
  Plus,
  Users,
  Clock,
  Flame,
  LogIn,
  Play,
  LogOut,
  CheckCircle2,
  X,
  Crown,
  Swords,
  Loader2,
  Flag,
} from 'lucide-react';
import { TIME_CONTROLS } from '../data/bots';
import { Language, TimeControl } from '../types/chess';
import { useAuth } from '../firebase/authContext';
import { formatFriendlyFirestoreError } from '../firebase/config';
import {
  createTournament,
  joinTournament,
  leaveTournament,
  subscribeTournamentParticipants,
  subscribeTournaments,
  TournamentDoc,
  TournamentFormat,
  TournamentParticipantDoc,
  updateTournamentStatus,
} from '../firebase/tournamentService';

interface TournamentsViewProps {
  lang: Language;
  onPlayMatch: (tc: TimeControl) => void;
}

function getTimeControl(tcId: string): TimeControl {
  return TIME_CONTROLS.find((t) => t.id === tcId) || TIME_CONTROLS[1];
}

export const TournamentsView: React.FC<TournamentsViewProps> = ({
  lang,
  onPlayMatch,
}) => {
  const isAr = lang === 'ar';
  const { authReady, user, playerProfile, loadingProfile, signInWithGoogle } = useAuth();

  const [tournaments, setTournaments] = useState<TournamentDoc[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<TournamentParticipantDoc[]>([]);
  const [filter, setFilter] = useState<'all' | 'open' | 'active' | 'finished'>('all');

  const [loadingList, setLoadingList] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create modal state
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [format, setFormat] = useState<TournamentFormat>('arena');
  const [tcId, setTcId] = useState<string>('blitz-3-0');
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [maxPlayers, setMaxPlayers] = useState<number>(32);

  useEffect(() => {
    if (!authReady || !user) {
      setTournaments([]);
      setSelectedId(null);
      return;
    }
    setLoadingList(true);
    const unsub = subscribeTournaments(
      (items) => {
        setTournaments(items);
        setLoadingList(false);
        setSelectedId((prev) => {
          if (prev && items.some((t) => t.tournamentId === prev)) return prev;
          return items[0]?.tournamentId || null;
        });
      },
      (err) => {
        setLoadingList(false);
        setErrorMsg(formatFriendlyFirestoreError(err, isAr));
      }
    );
    return () => unsub();
  }, [authReady, user, isAr]);

  useEffect(() => {
    if (!selectedId || !user) {
      setParticipants([]);
      return;
    }
    const unsub = subscribeTournamentParticipants(
      selectedId,
      (items) => setParticipants(items),
      (err) => setErrorMsg(formatFriendlyFirestoreError(err, isAr))
    );
    return () => unsub();
  }, [selectedId, user, isAr]);

  const filteredTournaments = useMemo(() => {
    if (filter === 'all') return tournaments;
    return tournaments.filter((t) => t.status === filter);
  }, [tournaments, filter]);

  const selected = useMemo(
    () => tournaments.find((t) => t.tournamentId === selectedId) || null,
    [tournaments, selectedId]
  );

  const isJoined = useMemo(
    () => Boolean(user && participants.some((p) => p.uid === user.uid)),
    [participants, user]
  );
  const isCreator = Boolean(user && selected && selected.creatorUid === user.uid);

  const handleSignIn = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerProfile) return;
    const cleanTitle = title.trim();
    if (cleanTitle.length < 3) {
      setErrorMsg(
        isAr ? 'اكتب عنواناً للبطولة من 3 أحرف على الأقل.' : 'Title must be at least 3 characters.'
      );
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const tc = getTimeControl(tcId);
      const created = await createTournament(playerProfile, {
        title: cleanTitle,
        description,
        format,
        timeControl: tc,
        durationMinutes,
        maxPlayers,
      });
      setShowCreate(false);
      setTitle('');
      setDescription('');
      setSelectedId(created.tournamentId);
      setNotice(isAr ? 'تم إنشاء البطولة بنجاح!' : 'Tournament created!');
    } catch (err) {
      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    if (!playerProfile || !selected) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await joinTournament(playerProfile, selected.tournamentId);
      setNotice(isAr ? 'انضممت إلى البطولة! استعد للجولة الأولى.' : 'Joined tournament!');
    } catch (err) {
      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!user || !selected) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await leaveTournament(user.uid, selected.tournamentId);
      setNotice(isAr ? 'غادرت البطولة.' : 'Left tournament.');
    } catch (err) {
      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (status: 'active' | 'finished') => {
    if (!selected) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await updateTournamentStatus(selected.tournamentId, status);
      setNotice(
        status === 'active'
          ? isAr
            ? 'بدأت البطولة رسمياً!'
            : 'Tournament started!'
          : isAr
          ? 'تم إنهاء البطولة وحفظ الترتيب.'
          : 'Tournament finished.'
      );
    } catch (err) {
      setErrorMsg(formatFriendlyFirestoreError(err, isAr));
    } finally {
      setBusy(false);
    }
  };

  const statusLabel = (s: TournamentDoc['status']) => {
    if (s === 'open') return isAr ? 'مفتوحة' : 'Open';
    if (s === 'active') return isAr ? 'جارية الآن' : 'Live';
    return isAr ? 'منتهية' : 'Finished';
  };

  const statusClass = (s: TournamentDoc['status']) => {
    if (s === 'open') return 'bg-[#e4e4e7]/20 text-[#f4f4f5] border-[#e4e4e7]/40';
    if (s === 'active') return 'bg-[#e6912c]/20 text-[#fbbf24] border-[#e6912c]/40';
    return 'bg-white/10 text-[#a1a1aa] border-white/10';
  };

  return (
    <div className="w-full max-w-[1160px] mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-10 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-[#f4f4f5]" />
            <span>{isAr ? 'ساحة البطولات الحية' : 'Live Tournaments Arena'}</span>
          </h1>
          <p className="text-xs text-[#a1a1aa] mt-0.5">
            {isAr
              ? 'بطولات حقيقية 100% بين لاعبين مسجلين — أنشئ بطولتك أو نافس على الصدارة.'
              : '100% real player tournaments — create your arena or climb the standings.'}
          </p>
        </div>

        {user && playerProfile && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setShowCreate(true);
            }}
            className="px-4 py-2.5 rounded-md chess-btn-primary text-sm font-extrabold flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إنشاء بطولة' : 'Create Tournament'}</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-[#ca3431]/20 border border-[#ca3431]/40 text-xs font-bold text-[#ff9f9c]">
          {errorMsg}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-lg bg-[#e4e4e7]/20 border border-[#e4e4e7]/40 text-xs font-bold text-[#a9dd72] flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Auth Gate */}
      {!authReady || loadingProfile ? (
        <div className="bg-[#0d0d12] rounded-xl p-10 border border-white/5 flex items-center justify-center gap-2 text-sm text-[#a1a1aa]">
          <Loader2 className="w-5 h-5 animate-spin text-[#e4e4e7]" />
          <span>{isAr ? 'جارٍ تحميل البطولات...' : 'Loading tournaments...'}</span>
        </div>
      ) : !user ? (
        <div className="bg-[#0d0d12] rounded-xl p-8 border border-white/10 text-center space-y-4">
          <Crown className="w-12 h-12 text-[#f4f4f5] mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-white">
              {isAr ? 'سجّل الدخول للمنافسة في البطولات' : 'Sign in to compete in tournaments'}
            </h2>
            <p className="text-xs text-[#a1a1aa] max-w-md mx-auto">
              {isAr
                ? 'جميع البطولات والترتيب محفوظة للاعبين الحقيقيين فقط بدون أي حسابات وهمية.'
                : 'All tournaments and standings are backed by real signed-in players with zero bots.'}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleSignIn}
            className="px-6 py-3 rounded-md chess-btn-primary text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" />
            <span>{isAr ? 'تسجيل الدخول عبر Google' : 'Sign in with Google'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Tournament List */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-1 p-1 bg-[#0d0d12] rounded-lg border border-white/5 overflow-x-auto">
              {(
                [
                  { id: 'all', labelAr: 'الكل', labelEn: 'All' },
                  { id: 'open', labelAr: 'مفتوحة', labelEn: 'Open' },
                  { id: 'active', labelAr: 'جارية', labelEn: 'Live' },
                  { id: 'finished', labelAr: 'منتهية', labelEn: 'Done' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    filter === tab.id
                      ? 'bg-[#16161c] text-white'
                      : 'text-[#a1a1aa] hover:text-white'
                  }`}
                >
                  {isAr ? tab.labelAr : tab.labelEn}
                </button>
              ))}
            </div>

            {loadingList ? (
              <div className="bg-[#0d0d12] rounded-lg p-6 text-center text-xs text-[#a1a1aa]">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#e4e4e7]" />
                {isAr ? 'جارٍ التحديث...' : 'Updating...'}
              </div>
            ) : filteredTournaments.length === 0 ? (
              <div className="bg-[#0d0d12] rounded-lg p-8 border border-white/5 text-center space-y-3">
                <Trophy className="w-10 h-10 text-[#5a5650] mx-auto" />
                <div className="text-sm font-bold text-white">
                  {isAr ? 'لا توجد بطولات حالياً' : 'No tournaments yet'}
                </div>
                <p className="text-xs text-[#a1a1aa]">
                  {isAr
                    ? 'كن أول من يطلق بطولة حقيقية ويدعو اللاعبين للتحدي!'
                    : 'Be the first to launch a live tournament!'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="px-4 py-2 rounded-md chess-btn-primary text-xs font-extrabold cursor-pointer"
                >
                  {isAr ? 'إنشاء أول بطولة' : 'Create First Tournament'}
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredTournaments.map((t) => {
                  const tc = getTimeControl(t.timeControlId);
                  const active = t.tournamentId === selectedId;
                  return (
                    <button
                      key={t.tournamentId}
                      type="button"
                      onClick={() => setSelectedId(t.tournamentId)}
                      className={`w-full text-start p-4 rounded-lg border transition-colors cursor-pointer space-y-2 ${
                        active
                          ? 'bg-[#16161c] border-[#f4f4f5]/60'
                          : 'bg-[#0d0d12] border-white/5 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-extrabold text-sm text-white truncate">
                          {t.title}
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border whitespace-nowrap ${statusClass(
                            t.status
                          )}`}
                        >
                          {statusLabel(t.status)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#a1a1aa] tabular-nums">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#e4e4e7]" />
                          {isAr ? tc.labelAr : tc.labelEn}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-[#5fa4c7]" />
                          {t.participantsCount}/{t.maxPlayers}
                        </span>
                        <span className="uppercase font-bold text-[#e6912c]">
                          {t.format === 'arena' ? (isAr ? 'أرينا' : 'Arena') : isAr ? 'سويسري' : 'Swiss'}
                        </span>
                        <span>{t.durationMinutes}{isAr ? ' د' : 'm'}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Tournament Standings & Controls */}
          <div className="lg:col-span-7">
            {!selected ? (
              <div className="bg-[#0d0d12] rounded-xl p-10 border border-white/5 text-center text-sm text-[#a1a1aa]">
                {isAr
                  ? 'اختر بطولة لعرض الترتيب والمشاركين، أو أنشئ بطولة جديدة.'
                  : 'Select a tournament to view live standings, or create a new one.'}
              </div>
            ) : (
              <div className="bg-[#0d0d12] rounded-xl border border-white/10 overflow-hidden">
                <div className="p-5 border-b border-white/5 space-y-3 bg-gradient-to-l from-[#16161c]/60 to-transparent">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded border ${statusClass(
                            selected.status
                          )}`}
                        >
                          {statusLabel(selected.status)}
                        </span>
                        <span className="text-[11px] font-bold text-[#e6912c]">
                          {selected.format === 'arena'
                            ? isAr
                              ? 'نظام أرينا'
                              : 'Arena Format'
                            : isAr
                            ? 'نظام سويسري'
                            : 'Swiss Format'}
                        </span>
                      </div>
                      <h2 className="text-xl font-extrabold text-white">{selected.title}</h2>
                      {selected.description && (
                        <p className="text-xs text-[#a1a1aa] mt-1">{selected.description}</p>
                      )}
                      <div className="text-[11px] text-[#a1a1aa] mt-2 tabular-nums flex flex-wrap gap-3">
                        <span>
                          {isAr ? 'المنظم:' : 'Host:'} <strong className="text-white">{selected.creatorName}</strong>
                        </span>
                        <span>
                          {isAr ? 'الزمن:' : 'Clock:'}{' '}
                          <strong className="text-white">
                            {isAr
                              ? getTimeControl(selected.timeControlId).labelAr
                              : getTimeControl(selected.timeControlId).labelEn}
                          </strong>
                        </span>
                        <span>
                          {isAr ? 'المدة:' : 'Duration:'}{' '}
                          <strong className="text-white">
                            {selected.durationMinutes} {isAr ? 'دقيقة' : 'min'}
                          </strong>
                        </span>
                        <span>
                          {isAr ? 'المشاركون:' : 'Players:'}{' '}
                          <strong className="text-white">
                            {selected.participantsCount}/{selected.maxPlayers}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {selected.status !== 'finished' && !isJoined && selected.participantsCount < selected.maxPlayers && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleJoin}
                        className="px-4 py-2 rounded-md chess-btn-primary text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Users className="w-4 h-4" />
                        <span>{isAr ? 'انضم للبطولة' : 'Join Tournament'}</span>
                      </button>
                    )}

                    {isJoined && selected.status !== 'finished' && (
                      <button
                        type="button"
                        onClick={() => onPlayMatch(getTimeControl(selected.timeControlId))}
                        className="px-4 py-2 rounded-md bg-[#5fa4c7] hover:bg-[#6db3d6] text-[#172026] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Swords className="w-4 h-4" />
                        <span>{isAr ? 'العب مباراة أونلاين الآن' : 'Play Live Match Now'}</span>
                      </button>
                    )}

                    {isJoined && selected.status === 'open' && !isCreator && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleLeave}
                        className="px-4 py-2 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <LogOut className="w-4 h-4 text-[#e06356]" />
                        <span>{isAr ? 'مغادرة' : 'Leave'}</span>
                      </button>
                    )}

                    {isCreator && selected.status === 'open' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStatusChange('active')}
                        className="px-4 py-2 rounded-md bg-[#e6912c] hover:bg-[#f09e3d] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Play className="w-4 h-4" />
                        <span>{isAr ? 'بدء البطولة الآن' : 'Start Tournament'}</span>
                      </button>
                    )}

                    {isCreator && selected.status === 'active' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStatusChange('finished')}
                        className="px-4 py-2 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Flag className="w-4 h-4 text-[#e06356]" />
                        <span>{isAr ? 'إنهاء البطولة' : 'Finish Tournament'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Standings Table */}
                <div className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                      <Crown className="w-4 h-4 text-[#f4f4f5]" />
                      <span>{isAr ? 'جدول الترتيب الحقيقي' : 'Live Standings'}</span>
                    </h3>
                    <span className="text-[11px] text-[#a1a1aa] tabular-nums">
                      {participants.length} {isAr ? 'لاعب' : 'players'}
                    </span>
                  </div>

                  {participants.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#a1a1aa]">
                      {isAr ? 'لا يوجد مشاركون مسجلون بعد.' : 'No registered players yet.'}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-[11px] text-[#a1a1aa] border-b border-white/5">
                            <th className="py-2 text-start font-bold">#</th>
                            <th className="py-2 text-start font-bold">{isAr ? 'اللاعب' : 'Player'}</th>
                            <th className="py-2 text-center font-bold">{isAr ? 'التصنيف' : 'Elo'}</th>
                            <th className="py-2 text-center font-bold">{isAr ? 'ف/ت/خ' : 'W/D/L'}</th>
                            <th className="py-2 text-end font-bold">{isAr ? 'النقاط' : 'Pts'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 tabular-nums">
                          {participants.map((p, idx) => {
                            const isMe = user?.uid === p.uid;
                            return (
                              <tr
                                key={p.uid}
                                className={isMe ? 'bg-[#e4e4e7]/10' : 'hover:bg-white/[0.02]'}
                              >
                                <td className="py-2.5 font-mono font-extrabold text-[#a1a1aa]">
                                  {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                                </td>
                                <td className="py-2.5 font-bold text-white">
                                  <span className="inline-flex items-center gap-1.5">
                                    <span>{p.username}</span>
                                    {p.streak >= 2 && (
                                      <Flame className="w-3.5 h-3.5 text-[#f7a825] fill-[#f7a825]" />
                                    )}
                                  </span>
                                </td>
                                <td className="py-2.5 text-center text-xs text-[#a1a1aa] font-mono">
                                  {p.elo}
                                </td>
                                <td className="py-2.5 text-center text-xs text-[#a1a1aa] font-mono">
                                  {p.wins}/{p.draws}/{p.losses}
                                </td>
                                <td className="py-2.5 text-end font-mono font-extrabold text-[#f4f4f5]">
                                  {p.score}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Tournament Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md bg-[#0d0d12] border border-white/10 rounded-xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#f4f4f5]" />
                <span>{isAr ? 'إنشاء بطولة جديدة' : 'Create Tournament'}</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-[#a1a1aa] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#a1a1aa]">
                {isAr ? 'عنوان البطولة' : 'Tournament Title'}
              </label>
              <input
                type="text"
                maxLength={48}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isAr ? 'مثال: كأس شطرنج العرب السريع' : 'e.g. ArabChess Blitz Cup'}
                className="w-full px-3 py-2.5 rounded-md bg-[#1d1c1a] border border-white/10 text-sm text-white focus:outline-none focus:border-[#e4e4e7]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#a1a1aa]">
                {isAr ? 'وصف مختصر (اختياري)' : 'Short Description (optional)'}
              </label>
              <textarea
                maxLength={180}
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={isAr ? 'بطولة مفتوحة لجميع المستويات...' : 'Open tournament for all levels...'}
                className="w-full px-3 py-2 rounded-md bg-[#1d1c1a] border border-white/10 text-sm text-white focus:outline-none focus:border-[#e4e4e7]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#a1a1aa]">
                  {isAr ? 'نظام البطولة' : 'Format'}
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as TournamentFormat)}
                  className="w-full px-3 py-2 rounded-md bg-[#1d1c1a] border border-white/10 text-xs font-bold text-white"
                >
                  <option value="arena">{isAr ? 'أرينا (Arena)' : 'Arena'}</option>
                  <option value="swiss">{isAr ? 'سويسري (Swiss)' : 'Swiss'}</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#a1a1aa]">
                  {isAr ? 'الزمن' : 'Time Control'}
                </label>
                <select
                  value={tcId}
                  onChange={(e) => setTcId(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-[#1d1c1a] border border-white/10 text-xs font-bold text-white"
                >
                  {TIME_CONTROLS.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      {isAr ? tc.labelAr : tc.labelEn}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#a1a1aa]">
                  {isAr ? 'المدة (دقيقة)' : 'Duration (min)'}
                </label>
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-md bg-[#1d1c1a] border border-white/10 text-xs font-bold text-white"
                >
                  {[15, 30, 45, 60, 90, 120].map((d) => (
                    <option key={d} value={d}>
                      {d} {isAr ? 'دقيقة' : 'min'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#a1a1aa]">
                  {isAr ? 'أقصى عدد لاعبين' : 'Max Players'}
                </label>
                <select
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-md bg-[#1d1c1a] border border-white/10 text-xs font-bold text-white"
                >
                  {[8, 16, 32, 64, 128].map((n) => (
                    <option key={n} value={n}>
                      {n} {isAr ? 'لاعب' : 'players'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-md chess-btn-primary text-sm font-extrabold cursor-pointer disabled:opacity-60"
            >
              {busy ? (isAr ? 'جارٍ الإنشاء...' : 'Creating...') : isAr ? 'إطلاق البطولة الآن' : 'Launch Tournament'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
