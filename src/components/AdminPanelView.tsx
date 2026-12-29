import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Crown,
  Loader2,
  LogIn,
  MailCheck,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { getCountryByCode } from '../data/countries';
import {
  adminDeletePlayer,
  adminSetPlayerBanned,
  adminSetPlayerPlan,
  fetchAllPlayersForAdmin,
} from '../firebase/adminService';
import { ADMIN_EMAIL, PlayerPlanTier, PlayerPublicProfile, useAuth } from '../firebase/authContext';
import { Language } from '../types/chess';

interface AdminPanelViewProps {
  lang: Language;
  onOpenAuth?: () => void;
}

const PLAN_LABELS: Record<PlayerPlanTier, { ar: string; en: string; cls: string }> = {
  free: {
    ar: 'مجاني',
    en: 'Free',
    cls: 'border-white/10 bg-white/[0.04] text-zinc-400',
  },
  starter: {
    ar: 'انطلاقة',
    en: 'Starter',
    cls: 'border-zinc-500/40 bg-zinc-500/15 text-zinc-200',
  },
  gold: {
    ar: 'بلاتينيوم',
    en: 'Platinum',
    cls: 'border-zinc-300/50 bg-zinc-200/15 text-zinc-100',
  },
  academy: {
    ar: 'أكاديمية',
    en: 'Academy',
    cls: 'border-white/60 bg-white/15 text-white',
  },
};

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({ lang, onOpenAuth }) => {
  const isAr = lang === 'ar';
  const { isAdmin, isAdminEmailMatch, user, resendVerificationEmail, refreshProfile } = useAuth();
  const [players, setPlayers] = useState<PlayerPublicProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterPlan, setFilterPlan] = useState<'all' | PlayerPlanTier | 'banned'>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);

  const loadPlayers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAllPlayersForAdmin();
      setPlayers(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      void loadPlayers();
    } else {
      setLoading(false);
    }
  }, [isAdmin, loadPlayers]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  };

  const handlePlanChange = async (player: PlayerPublicProfile, nextPlan: PlayerPlanTier) => {
    setBusyUid(player.uid);
    setError(null);
    try {
      await adminSetPlayerPlan(player.uid, nextPlan);
      setPlayers((prev) =>
        prev.map((p) => (p.uid === player.uid ? { ...p, plan: nextPlan } : p))
      );
      showToast(
        isAr
          ? `تم تحديث باقة ${player.username} إلى ${PLAN_LABELS[nextPlan].ar}`
          : `Updated ${player.username} to ${PLAN_LABELS[nextPlan].en}`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleBan = async (player: PlayerPublicProfile) => {
    if (player.uid === user?.uid) return;
    const nextBanned = !player.banned;
    setBusyUid(player.uid);
    setError(null);
    try {
      await adminSetPlayerBanned(player.uid, nextBanned);
      setPlayers((prev) =>
        prev.map((p) => (p.uid === player.uid ? { ...p, banned: nextBanned } : p))
      );
      showToast(
        nextBanned
          ? isAr
            ? `تم طرد وحظر ${player.username}`
            : `Banned ${player.username}`
          : isAr
            ? `تم فك الحظر عن ${player.username}`
            : `Unbanned ${player.username}`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyUid(null);
    }
  };

  const handleDelete = async (player: PlayerPublicProfile) => {
    if (player.uid === user?.uid) return;
    setBusyUid(player.uid);
    setError(null);
    try {
      await adminDeletePlayer(player.uid, player.usernameKey);
      setPlayers((prev) => prev.filter((p) => p.uid !== player.uid));
      setConfirmDeleteUid(null);
      showToast(isAr ? `تم حذف حساب ${player.username} نهائياً` : `Deleted ${player.username}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyUid(null);
    }
  };

  const stats = useMemo(() => {
    let paid = 0;
    let banned = 0;
    let free = 0;
    players.forEach((p) => {
      if (p.banned) banned += 1;
      const pl = p.plan || 'free';
      if (pl === 'free') free += 1;
      else paid += 1;
    });
    return { total: players.length, paid, banned, free };
  }, [players]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((p) => {
      const pl = p.plan || 'free';
      if (filterPlan === 'banned' && !p.banned) return false;
      if (filterPlan !== 'all' && filterPlan !== 'banned' && pl !== filterPlan) return false;
      if (!q) return true;
      const country = getCountryByCode(p.countryCode);
      return (
        p.username.toLowerCase().includes(q) ||
        p.uid.toLowerCase().includes(q) ||
        country.nameAr.includes(q) ||
        country.nameEn.toLowerCase().includes(q)
      );
    });
  }, [players, search, filterPlan]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-white/15 bg-[#0c0c10] p-8 shadow-2xl space-y-4">
          {isAdminEmailMatch && !user?.emailVerified ? (
            <>
              <MailCheck className="mx-auto h-12 w-12 text-white" />
              <h2 className="text-2xl font-black text-white">
                {isAr ? 'أكّد بريد الأدمن لفتح لوحة التحكم' : 'Verify Admin Email to Unlock'}
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {isAr
                  ? `تم تسجيل الدخول بحساب الإدارة (${ADMIN_EMAIL})، لكن البريد يحتاج تأكيد من رسالة التفعيل أولاً لتطبيق صلاحيات الأمان في قاعدة البيانات.`
                  : `Signed in as ${ADMIN_EMAIL}, but email verification is required by Firestore security rules before opening the admin console.`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={verifyBusy}
                  onClick={async () => {
                    setVerifyBusy(true);
                    setError(null);
                    try {
                      await resendVerificationEmail();
                      showToast(isAr ? 'تم إرسال رابط التفعيل إلى بريدك!' : 'Verification link sent!');
                    } catch (e) {
                      setError(e instanceof Error ? e.message : String(e));
                    } finally {
                      setVerifyBusy(false);
                    }
                  }}
                  className="chess-btn-secondary rounded-xl px-4 py-2.5 text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {isAr ? 'إرسال رابط التفعيل' : 'Send Verification Link'}
                </button>
                <button
                  type="button"
                  disabled={verifyBusy}
                  onClick={async () => {
                    setVerifyBusy(true);
                    setError(null);
                    try {
                      await refreshProfile();
                    } catch (e) {
                      setError(e instanceof Error ? e.message : String(e));
                    } finally {
                      setVerifyBusy(false);
                    }
                  }}
                  className="chess-btn-primary rounded-xl px-4 py-2.5 text-sm font-black cursor-pointer disabled:opacity-60"
                >
                  {isAr ? 'فعّلت البريد، تحديث الآن' : 'I Verified, Refresh'}
                </button>
              </div>
              {feedback && (
                <div className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white">
                  {feedback}
                </div>
              )}
              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-2 text-xs font-bold text-rose-200">
                  {error}
                </div>
              )}
            </>
          ) : (
            <>
              <ShieldAlert className="mx-auto h-12 w-12 text-zinc-300" />
              <h2 className="text-2xl font-black text-white">
                {isAr ? 'لوحة الإدارة محمية' : 'Restricted Admin Console'}
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {user
                  ? isAr
                    ? `أنت مسجل حالياً بحساب (${user.email || 'زائر'}). سجّل الدخول بحساب الإدارة المعتمد (${ADMIN_EMAIL}) لفتح لوحة التحكم.`
                    : `Signed in as ${user.email || 'Guest'}. Sign in with ${ADMIN_EMAIL} to open the admin console.`
                  : isAr
                    ? `هذه الصفحة مخصصة فقط لحساب الإدارة (${ADMIN_EMAIL}). يرجى تسجيل الدخول أولاً.`
                    : `This console is restricted to ${ADMIN_EMAIL}. Please sign in first.`}
              </p>
              {onOpenAuth && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="chess-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-black cursor-pointer"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{isAr ? 'تسجيل الدخول بحساب الأدمن' : 'Sign In as Admin'}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-3 sm:px-6 py-4 space-y-6 pb-24 lg:pb-16">
      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-[#141419] via-[#0c0c10] to-[#060608] p-6 sm:p-8 shadow-2xl">
        <div className="pointer-events-none absolute -top-20 end-0 h-56 w-56 rounded-full bg-white/[0.06] blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/[0.08] text-white">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-zinc-300">
                <Crown className="h-3.5 w-3.5" />
                <span>{ADMIN_EMAIL}</span>
              </div>
              <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white">
                {isAr ? 'مركز تحكم الإدارة' : 'Admin Command Console'}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-zinc-400">
                {isAr
                  ? 'تفعيل وإلغاء الباقات للاعبين، الطرد والحظر، والحذف النهائي مباشرة من قاعدة البيانات.'
                  : 'Activate or revoke member plans, ban/unban accounts, and permanently delete users directly in Firestore.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadPlayers()}
            disabled={loading}
            className="chess-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {isAr ? 'تحديث القائمة' : 'Refresh'}
          </button>
        </div>

        {/* Metrics */}
        <div className="relative mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-white/10 bg-[#09090d]/90 p-4">
            <div className="text-[11px] font-bold text-zinc-400">{isAr ? 'إجمالي اللاعبين' : 'Total Players'}</div>
            <div className="mt-1 flex items-center gap-2 text-2xl font-black tabular-nums text-white">
              <Users className="h-5 w-5 text-zinc-300" />
              {stats.total}
            </div>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/[0.05] p-4">
            <div className="text-[11px] font-bold text-zinc-300">{isAr ? 'مشتركون مفعّلون' : 'Active Paid'}</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-white">{stats.paid}</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#09090d]/90 p-4">
            <div className="text-[11px] font-bold text-zinc-400">{isAr ? 'حسابات مجانية' : 'Free Accounts'}</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-zinc-200">{stats.free}</div>
          </div>
          <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] p-4">
            <div className="text-[11px] font-bold text-rose-300">{isAr ? 'محظورون / مطرودون' : 'Banned'}</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-rose-400">{stats.banned}</div>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-bold text-white">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-sm font-bold text-rose-200">
          {error}
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between rounded-2xl border border-white/10 bg-[#0e0e13] p-4">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'ابحث باسم المستخدم أو الدولة أو المعرف...' : 'Search username, country, or UID...'}
            className="w-full rounded-xl border border-white/10 bg-[#07070a] ps-10 pe-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-white/40 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'free', 'starter', 'gold', 'academy', 'banned'] as const).map((f) => {
            const label =
              f === 'all'
                ? isAr ? 'الكل' : 'All'
                : f === 'banned'
                  ? isAr ? 'محظور' : 'Banned'
                  : isAr
                    ? PLAN_LABELS[f].ar
                    : PLAN_LABELS[f].en;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilterPlan(f)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                  filterPlan === f
                    ? 'border-white/60 bg-white text-[#09090b]'
                    : 'border-white/10 bg-[#09090d] text-zinc-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Players Table / Cards */}
      <div className="overflow-hidden rounded-3xl border border-white/12 bg-[#0d0d12] shadow-2xl">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-zinc-400">
            <Loader2 className="h-8 w-8 animate-spin text-white" />
            <p className="mt-3 text-sm font-bold">{isAr ? 'جاري تحميل اللاعبين...' : 'Loading players...'}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-400">
            {isAr ? 'لا يوجد لاعبون مطابقون للبحث.' : 'No players match your filter.'}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {filtered.map((p) => {
              const plan = (p.plan || 'free') as PlayerPlanTier;
              const country = getCountryByCode(p.countryCode);
              const isSelf = p.uid === user?.uid;
              const isBusy = busyUid === p.uid;
              const confirmingDelete = confirmDeleteUid === p.uid;

              return (
                <div
                  key={p.uid}
                  className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 sm:p-5 transition ${
                    p.banned ? 'bg-rose-950/15' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/30 bg-gradient-to-br from-zinc-800 to-[#09090c] text-base font-black text-white">
                      {p.username.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-black text-white">{p.username}</span>
                        <span className="text-sm" title={isAr ? country.nameAr : country.nameEn}>
                          {country.flag}
                        </span>
                        <span className={`rounded-md border px-2 py-0.5 text-[10px] font-black ${PLAN_LABELS[plan].cls}`}>
                          {isAr ? PLAN_LABELS[plan].ar : PLAN_LABELS[plan].en}
                        </span>
                        {p.banned && (
                          <span className="rounded-md border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[10px] font-black text-rose-300">
                            {isAr ? 'محظور' : 'BANNED'}
                          </span>
                        )}
                        {isSelf && (
                          <span className="rounded-md border border-white/40 bg-white/15 px-2 py-0.5 text-[10px] font-black text-white">
                            {isAr ? 'أنت (الأدمن)' : 'You (Admin)'}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-zinc-400 tabular-nums">
                        <span>Rapid: <strong className="text-zinc-200">{p.eloRapid}</strong></span>
                        <span>Blitz: <strong className="text-zinc-200">{p.eloBlitz}</strong></span>
                        <span>W/L/D: <strong className="text-zinc-200">{p.wins}/{p.losses}/{p.draws}</strong></span>
                        <span className="font-mono text-[10px] text-zinc-600">{p.uid.slice(0, 10)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Admin Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* Plan Activate Buttons */}
                    <div className="flex rounded-xl border border-white/10 bg-[#07070a] p-0.5">
                      {(['free', 'starter', 'gold', 'academy'] as PlayerPlanTier[]).map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          disabled={isBusy || plan === tier}
                          onClick={() => void handlePlanChange(p, tier)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                            plan === tier
                              ? tier === 'free'
                                ? 'bg-white/15 text-white'
                                : 'bg-white text-[#09090b]'
                              : 'text-zinc-400 hover:text-white'
                          } disabled:opacity-70`}
                        >
                          {isAr ? PLAN_LABELS[tier].ar : PLAN_LABELS[tier].en}
                        </button>
                      ))}
                    </div>

                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleBan(p)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                            p.banned
                              ? 'border-white/35 bg-white/12 text-white hover:bg-white/20'
                              : 'border-zinc-500/45 bg-zinc-800/80 text-zinc-200 hover:bg-zinc-700'
                          } disabled:opacity-50`}
                        >
                          <Ban className="h-3.5 w-3.5" />
                          {p.banned ? (isAr ? 'فك الحظر' : 'Unban') : (isAr ? 'طرد / حظر' : 'Ban')}
                        </button>

                        {confirmingDelete ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(p)}
                              className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-black text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : isAr ? 'تأكيد الحذف' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUid(null)}
                              className="rounded-xl border border-white/10 bg-[#1a1a22] px-2.5 py-1.5 text-xs font-bold text-zinc-400 hover:text-white cursor-pointer"
                            >
                              {isAr ? 'إلغاء' : 'Cancel'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteUid(p.uid)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-extrabold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {isAr ? 'حذف' : 'Delete'}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

