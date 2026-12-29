import React, { useState } from 'react';
import {
  User,
  Flame,
  Trophy,
  Link2,
  Check,
  Trash2,
  BarChart3,
  Palette,
  LogIn,
  LogOut,
  ShieldCheck,
  Box,
  MailCheck,
  Sparkles,
  Volume2,
  Camera,
  RotateCcw,
  Crown,
  Globe,
  Mail,
  Copy,
  Sun,
  Moon,
} from 'lucide-react';
import { UserAvatar, compressAvatarFile } from './UserAvatar';
import { COUNTRIES, getCountryByCode } from '../data/countries';
import { useSubscription } from '../context/SubscriptionContext';
import { ADMIN_EMAIL, useAuth } from '../firebase/authContext';
import { formatFriendlyFirestoreError } from '../firebase/config';
import { MAX_USERNAME_LEN, MIN_USERNAME_LEN } from '../firebase/usernameUtils';
import {
  BoardTheme,
  Language,
  SavedGame,
  SoundPack,
  UserProfile,
} from '../types/chess';
import { previewSoundPack, setSoundPack } from '../utils/sound';
import { getBotById } from '../data/bots';
import { BotAvatar } from './BotAvatar';
import { buildShareableAnalysisUrl, copyToClipboard } from '../utils/export';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileViewProps {
  profile: UserProfile;
  games: SavedGame[];
  lang: Language;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  onReviewGame: (pgn: string) => void;
  onResetAll: () => void;
  onOpenAuth?: () => void;
  onReplayIntro?: () => void;
  onOpenAdmin?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  games,
  lang,
  onUpdateProfile,
  onReviewGame,
  onResetAll,
  onOpenAuth,
  onReplayIntro,
  onOpenAdmin,
}) => {
  const isAr = lang === 'ar';
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [emailCopied, setEmailCopied] = useState(false);
  const [accountMsg, setAccountMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [avatarMsg, setAvatarMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [countryMsg, setCountryMsg] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const { user, playerProfile, signInWithGoogle, signOutUser, updateUsername, updateCountry, resendVerificationEmail, refreshProfile } = useAuth();
  const { plan, isAdminOverride, openUpgrade } = useSubscription();
  const currentCountry = getCountryByCode(playerProfile?.countryCode || profile.countryCode);

  const totalGames = profile.stats.wins + profile.stats.losses + profile.stats.draws;
  const winRate = totalGames ? Math.round((profile.stats.wins / totalGames) * 100) : 0;

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setAvatarMsg({ ok: false, text: isAr ? 'حجم الصورة كبير جداً (الحد 6MB).' : 'Image too large (max 6MB).' });
      return;
    }
    try {
      const dataUrl = await compressAvatarFile(file);
      onUpdateProfile((prev) => ({ ...prev, avatarUrl: dataUrl }));
      setAvatarMsg({ ok: true, text: isAr ? 'تم حفظ صورة البروفايل بنجاح!' : 'Profile photo updated!' });
      setTimeout(() => setAvatarMsg(null), 2600);
    } catch {
      setAvatarMsg({ ok: false, text: isAr ? 'تعذّر قراءة الصورة. جرّب PNG أو JPG.' : 'Could not read image. Try PNG or JPG.' });
    }
  };

  return (
    <div className="w-full max-w-[1160px] mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-10 space-y-5">
      {/* Header Card with Custom Avatar Upload */}
      <div className="bg-[#0d0d12] rounded-xl p-5 border border-white/5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative group shrink-0">
              <UserAvatar
                avatarUrl={profile.avatarUrl}
                username={profile.username}
                size="lg"
                className="ring-2 ring-[#e4e4e7]/45 shadow-lg"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1.5 -end-1.5 w-8 h-8 rounded-full bg-[#e4e4e7] hover:bg-[#ffffff] text-[#09090b] flex items-center justify-center shadow-md cursor-pointer border-2 border-[#0d0d12]"
                title={isAr ? 'رفع صورة من جهازك' : 'Upload Photo'}
                aria-label={isAr ? 'رفع صورة للبروفايل' : 'Upload Profile Photo'}
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleAvatarFile(e)}
              />
            </div>

            <div className="min-w-0">
              <input
                type="text"
                value={profile.username}
                onChange={(e) =>
                  onUpdateProfile((prev) => ({ ...prev, username: e.target.value.slice(0, 22) }))
                }
                aria-label="Username"
                className="bg-transparent text-xl font-extrabold text-white border-b border-transparent focus:border-[#e4e4e7] focus:outline-none max-w-full"
              />
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#a1a1aa] mt-1 tabular-nums">
                <span className="flex items-center gap-1 text-[#f7a825] font-bold">
                  <Flame className="w-3.5 h-3.5 fill-[#f7a825]" />
                  {isAr ? `${profile.streakDays} أيام متواصلة` : `${profile.streakDays}d streak`}
                </span>
                <span aria-hidden="true">·</span>
                <span>{isAr ? `نسبة الفوز ${winRate}%` : `${winRate}% win rate`}</span>
                <span aria-hidden="true">·</span>
                <span>{isAr ? `${profile.stats.puzzlesSolved} لغز` : `${profile.stats.puzzlesSolved} puzzles`}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-[#e4e4e7]/15 hover:bg-[#e4e4e7]/25 border border-[#e4e4e7]/40 text-[11px] font-extrabold text-[#ffffff] flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{isAr ? 'رفع صورة من جهازك' : 'Upload Photo'}</span>
                </button>
                {profile.avatarUrl && !profile.avatarUrl.startsWith('preset:') && (
                  <button
                    type="button"
                    onClick={() => onUpdateProfile((prev) => ({ ...prev, avatarUrl: undefined }))}
                    className="px-2.5 py-1.5 rounded-lg bg-[#16161d] hover:bg-rose-500/15 border border-white/10 text-[11px] font-bold text-rose-300 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isAr ? 'إزالة الصورة' : 'Remove'}</span>
                  </button>
                )}
              </div>
              {avatarMsg && (
                <div className={`text-[11px] font-bold mt-1.5 ${avatarMsg.ok ? 'text-[#ffffff]' : 'text-rose-300'}`}>
                  {avatarMsg.text}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                className="px-3 py-2 rounded-lg bg-[#14141b] hover:bg-[#e4e4e7]/15 border border-[#e4e4e7]/35 text-xs font-bold text-[#ffffff] flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAr ? 'إعادة الانترو' : 'Replay Intro'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onResetAll}
              className="px-3 py-2 rounded-lg bg-[#14141b] hover:bg-rose-500/15 border border-white/10 text-xs font-bold text-rose-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'إعادة ضبط البيانات' : 'Reset Local Data'}</span>
            </button>
          </div>
        </div>

        {/* Country Selector */}
        <div className="pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#a1a1aa]">
            <Globe className="w-4 h-4 text-[#e4e4e7]" />
            <span>{isAr ? 'دولتك (تظهر في الملف الشخصي والمتصدرين):' : 'Your Country (shown on profile & leaderboard):'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xl" aria-hidden="true">{currentCountry.flag}</span>
            <select
              value={currentCountry.code}
              onChange={(e) => {
                const code = e.target.value;
                onUpdateProfile((prev) => ({ ...prev, countryCode: code }));
                void updateCountry(code)
                  .then(() => {
                    setCountryMsg(isAr ? 'تم حفظ الدولة' : 'Country saved');
                    setTimeout(() => setCountryMsg(null), 1800);
                  })
                  .catch(() => {
                    setCountryMsg(null);
                  });
              }}
              aria-label={isAr ? 'اختر الدولة' : 'Select Country'}
              className="rounded-xl border border-[#e4e4e7]/30 bg-[#0b0b0f] px-3 py-2 text-xs font-bold text-[#f4f4f5] focus:border-[#e4e4e7] focus:outline-none cursor-pointer"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {isAr ? c.nameAr : c.nameEn}
                </option>
              ))}
            </select>
            {countryMsg && (
              <span className="text-[11px] font-bold text-[#ffffff]">{countryMsg}</span>
            )}
          </div>
        </div>
      </div>

      {/* Direct Admin Panel Access Card */}
      {onOpenAdmin && (
        <div className="bg-gradient-to-l from-[#18181f] to-[#0c0c10] rounded-2xl p-4 border border-white/25 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-black text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-white" />
              <span>{isAr ? 'لوحة تحكم الإدارة (الأدمن)' : 'Admin Control Console'}</span>
            </div>
            <p className="text-xs text-zinc-400">
              {isAr
                ? 'إدارة اللاعبين، تفعيل الباقات، الحظر والطرد، وحذف الحسابات.'
                : 'Manage players, activate subscriptions, ban/unban, and delete accounts.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="chess-btn-primary px-4 py-2 rounded-xl text-xs font-black cursor-pointer"
          >
            {isAr ? 'فتح لوحة الأدمن' : 'Open Admin Panel'}
          </button>
        </div>
      )}

      {/* Membership Status Card (Admin-activated only, NO phone/call buttons) */}
      <div className="bg-gradient-to-l from-[#121216] to-[#0f0f14] rounded-2xl p-4 border border-[#e4e4e7]/35 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-sm font-black text-[#f4f4f5] flex items-center gap-2">
            <Crown className="w-4 h-4 text-[#ffffff]" />
            <span>
              {isAdminOverride
                ? isAr
                  ? 'حساب الإدارة — جميع المزايا والباقات مفعّلة'
                  : 'Admin Account — Full Access Active'
                : plan === 'free'
                  ? isAr
                    ? 'عضوية مجانية — التحليل ومراجعة المباريات مجانية 100%'
                    : 'Free Membership — Game Review Is 100% Free'
                  : isAr
                    ? `باقتك المفعّلة: ${plan === 'starter' ? 'انطلاقة' : plan === 'gold' ? 'البلاتينية' : 'الأكاديميات'}`
                    : `Active Plan: ${plan.toUpperCase()}`}
            </span>
          </div>
          <p className="text-xs text-[#a1a1aa]">
            {isAr
              ? `للاشتراك أو الدعم الفني، راسل الإدارة عبر البريد الإلكتروني: `
              : `For subscriptions or support, email the owner at: `}
            <a
              href={`mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent(isAr ? 'تواصل - شطرنج العرب' : 'Contact - ArabChess')}`}
              className="font-mono font-bold text-[#f4f4f5] underline underline-offset-2 hover:text-white"
              dir="ltr"
            >
              {ADMIN_EMAIL}
            </a>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent(isAr ? 'طلب اشتراك - شطرنج العرب' : 'Subscription Inquiry - ArabChess')}`}
            className="chess-btn-secondary px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{isAr ? 'مراسلة الإدارة' : 'Email Owner'}</span>
          </a>
          <button
            type="button"
            onClick={async () => {
              const ok = await copyToClipboard(ADMIN_EMAIL);
              if (ok) {
                setEmailCopied(true);
                setTimeout(() => setEmailCopied(false), 1800);
              }
            }}
            className="chess-btn-secondary px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            title={isAr ? 'نسخ البريد' : 'Copy Email'}
          >
            {emailCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{emailCopied ? (isAr ? 'نُسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={() => openUpgrade('general')}
            className="chess-btn-primary px-4 py-2 rounded-xl text-xs font-black cursor-pointer"
          >
            {isAr ? 'عرض الباقات' : 'View Plans'}
          </button>
        </div>
      </div>

      {/* Online Account (Google Login — Elo starts at 100) */}
      <div className="bg-[#0d0d12] rounded-lg p-4 border border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="text-sm font-extrabold text-white flex items-center gap-2">
            <ShieldCheck className={`w-4 h-4 ${user ? 'text-[#e4e4e7]' : 'text-[#5fa4c7]'}`} />
            <span>
              {user
                ? isAr
                  ? `متصل بحساب Google: ${playerProfile?.username || user.displayName || user.email}`
                  : `Signed in as ${playerProfile?.username || user.displayName || user.email}`
                : isAr
                ? 'حساب اللعب أونلاين (الإيلو يبدأ من 100)'
                : 'Online Account (Elo starts at 100)'}
            </span>
          </div>
          <p className="text-xs text-[#a1a1aa]">
            {user
              ? isAr
                ? `الاسم يجب أن يكون فريداً (${MIN_USERNAME_LEN}-${MAX_USERNAME_LEN} حرفاً عربي/إنجليزي، أرقام، أو _ بدون مسافات).`
                : `Username must be unique (${MIN_USERNAME_LEN}-${MAX_USERNAME_LEN} chars, letters/numbers/_ only, no spaces).`
              : isAr
              ? 'سجّل الدخول بحساب Google لتبدأ من الصفر بتصنيف 100 واللعب مباشرة ضد خصوم حقيقيين.'
              : 'Sign in with Google to start fresh at 0 stats and 100 Elo.'}
          </p>
          {accountMsg && (
            <div className={`text-xs font-bold ${accountMsg.ok ? 'text-[#f4f4f5]' : 'text-[#ff8784]'}`}>
              {accountMsg.text}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {user ? (
            <>
              {!user.emailVerified && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={async () => {
                    setAuthBusy(true);
                    try {
                      await resendVerificationEmail();
                      setAccountMsg({
                        ok: true,
                        text: isAr ? 'تم إرسال رابط التفعيل إلى بريدك!' : 'Verification email sent!',
                      });
                    } catch (err) {
                      setAccountMsg({ ok: false, text: formatFriendlyFirestoreError(err, isAr) });
                    } finally {
                      setAuthBusy(false);
                    }
                  }}
                  className="px-3 py-2 rounded-md bg-[#e6912c]/20 border border-[#e6912c]/45 text-xs font-bold text-[#f4f4f5] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <MailCheck className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تفعيل البريد' : 'Verify Email'}</span>
                </button>
              )}
              {!user.emailVerified && !user.isAnonymous && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={async () => {
                    setAuthBusy(true);
                    try {
                      await refreshProfile();
                      setAccountMsg({
                        ok: true,
                        text: isAr ? 'تم تحديث حالة التفعيل!' : 'Verification status refreshed!',
                      });
                    } catch (err) {
                      setAccountMsg({ ok: false, text: formatFriendlyFirestoreError(err, isAr) });
                    } finally {
                      setAuthBusy(false);
                    }
                  }}
                  className="px-3 py-2 rounded-md chess-btn-secondary text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isAr ? 'تحقق من التفعيل' : 'Check Verified'}
                </button>
              )}
              <button
                type="button"
                disabled={authBusy}
                onClick={async () => {
                  setAuthBusy(true);
                  setAccountMsg(null);
                  try {
                    const res = await updateUsername(profile.username);
                    if (!res.ok) {
                      setAccountMsg({
                        ok: false,
                        text: (isAr ? res.errorAr : res.errorEn) || (isAr ? 'الاسم غير صالح أو مأخوذ.' : 'Invalid or taken.'),
                      });
                    } else {
                      setAccountMsg({
                        ok: true,
                        text: isAr ? 'تم حفظ اسمك الفريد بنجاح!' : 'Unique username saved!',
                      });
                    }
                  } catch (err) {
                    setAccountMsg({ ok: false, text: formatFriendlyFirestoreError(err, isAr) });
                  } finally {
                    setAuthBusy(false);
                  }
                }}
                className="px-3 py-2 rounded-md chess-btn-secondary text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isAr ? 'حفظ الاسم الفريد' : 'Save Unique Name'}
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={async () => {
                  setAuthBusy(true);
                  await signOutUser();
                  setAuthBusy(false);
                }}
                className="px-3 py-2 rounded-md bg-[#121218] hover:bg-[#ca3431]/20 text-xs font-bold text-[#e06356] flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={async () => {
                if (onOpenAuth) {
                  onOpenAuth();
                  return;
                }
                setAuthBusy(true);
                setAccountMsg(null);
                try {
                  await signInWithGoogle();
                } catch (err) {
                  setAccountMsg({ ok: false, text: formatFriendlyFirestoreError(err, isAr) });
                } finally {
                  setAuthBusy(false);
                }
              }}
              className="px-4 py-2 rounded-md chess-btn-primary text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isAr ? 'تسجيل الدخول / إنشاء حساب' : 'Sign In / Register'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Android App (PWA) Installation Card */}
      <PWAInstallButton lang={lang} variant="card" />

      {/* Multi-Rating System */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { key: 'rapid', labelAr: 'سريع (Rapid)', labelEn: 'Rapid', val: profile.ratings.rapid, color: '#e4e4e7' },
          { key: 'blitz', labelAr: 'بليتز (Blitz)', labelEn: 'Blitz', val: profile.ratings.blitz, color: '#f4f4f5' },
          { key: 'bullet', labelAr: 'بوليت (Bullet)', labelEn: 'Bullet', val: profile.ratings.bullet, color: '#e06356' },
          { key: 'puzzles', labelAr: 'الألغاز', labelEn: 'Puzzles', val: profile.ratings.puzzles, color: '#5fa4c7' },
        ].map((r) => (
          <div
            key={r.key}
            className="bg-[#0d0d12] rounded-lg p-4 border border-white/5 space-y-1 tabular-nums"
          >
            <div className="text-xs font-bold text-[#a1a1aa] flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" style={{ color: r.color }} />
              <span>{isAr ? r.labelAr : r.labelEn}</span>
            </div>
            <div className="text-3xl font-mono font-extrabold text-white">{r.val}</div>
          </div>
        ))}
      </div>

      {/* Win-Rate SVG Donut Chart */}
      {(() => {
        const wins = profile.stats.wins;
        const draws = profile.stats.draws;
        const losses = profile.stats.losses;
        const sum = Math.max(1, wins + draws + losses);
        const circ = 2 * Math.PI * 42;
        const winLen = (wins / sum) * circ;
        const drawLen = (draws / sum) * circ;
        const lossLen = (losses / sum) * circ;
        return (
          <div className="bg-[#0d0d12] rounded-lg p-4 border border-white/5 flex flex-wrap items-center gap-6">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle cx="50" cy="50" r="42" fill="none" stroke="#16161c" strokeWidth="12" />
                {totalGames > 0 && (
                  <>
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="#e4e4e7"
                      strokeWidth="12"
                      strokeDasharray={`${winLen} ${circ}`}
                      strokeDashoffset="0"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="#d9c382"
                      strokeWidth="12"
                      strokeDasharray={`${drawLen} ${circ}`}
                      strokeDashoffset={`${-winLen}`}
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="#e06356"
                      strokeWidth="12"
                      strokeDasharray={`${lossLen} ${circ}`}
                      strokeDashoffset={`${-(winLen + drawLen)}`}
                    />
                  </>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
                <span className="text-xl font-mono font-extrabold text-white">{winRate}%</span>
                <span className="text-[10px] font-bold text-[#a1a1aa]">
                  {isAr ? 'نسبة الفوز' : 'Win Rate'}
                </span>
              </div>
            </div>

            <div className="flex-1 min-w-[200px] grid grid-cols-3 gap-3 tabular-nums">
              <div className="bg-[#121218] rounded-lg p-3 border border-white/5">
                <div className="text-[11px] font-bold text-[#e4e4e7]">{isAr ? 'فوز' : 'Wins'}</div>
                <div className="text-2xl font-mono font-extrabold text-white">{wins}</div>
              </div>
              <div className="bg-[#121218] rounded-lg p-3 border border-white/5">
                <div className="text-[11px] font-bold text-[#d9c382]">{isAr ? 'تعادل' : 'Draws'}</div>
                <div className="text-2xl font-mono font-extrabold text-white">{draws}</div>
              </div>
              <div className="bg-[#121218] rounded-lg p-3 border border-white/5">
                <div className="text-[11px] font-bold text-[#e06356]">{isAr ? 'خسارة' : 'Losses'}</div>
                <div className="text-2xl font-mono font-extrabold text-white">{losses}</div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Board & Sound Preferences */}
      <div className="bg-[#0d0d12] rounded-lg p-4 border border-white/5 space-y-4">
        <h2 className="text-base font-extrabold text-white flex items-center gap-2">
          <Palette className="w-4 h-4 text-[#e4e4e7]" />
          <span>{isAr ? 'تخصيص الرقعة والصوت' : 'Board & Audio Settings'}</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#a1a1aa]">
              {isAr ? 'سمة الرقعة' : 'Board Theme'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {([
                { id: 'green', ar: 'أخضر كلاسيكي', en: 'Classic Green', light: '#ebecd0', dark: '#739552' },
                { id: 'wood', ar: 'خشب فاخر', en: 'Wood', light: '#e7cfa8', dark: '#a6764b' },
                { id: 'slate', ar: 'رمادي ثلجي', en: 'Slate Ice', light: '#dee3e6', dark: '#6b889c' },
                { id: 'vice', ar: 'فايس نيون', en: 'Vice Sunset', light: '#f6e7f4', dark: '#6c467e' },
                { id: 'marble', ar: 'رخام ملكي', en: 'Royal Marble', light: '#f2f1ed', dark: '#5e6368' },
                { id: 'emerald', ar: 'زمرد فاخر', en: 'Emerald', light: '#e5f2ea', dark: '#2d7a5f' },
              ] as Array<{ id: BoardTheme; ar: string; en: string; light: string; dark: string }>).map((theme) => {
                const active = profile.preferences.boardTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() =>
                      onUpdateProfile((prev) => ({
                        ...prev,
                        preferences: { ...prev.preferences, boardTheme: theme.id },
                      }))
                    }
                    className={`py-2 px-2.5 rounded-md text-xs font-bold border flex items-center gap-2 cursor-pointer ${
                      active
                        ? 'bg-[#16161c] border-[#e4e4e7] text-white'
                        : 'bg-[#121218] border-transparent text-[#a1a1aa]'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-sm overflow-hidden grid grid-cols-2 shrink-0 border border-black/30">
                      <span style={{ backgroundColor: theme.light }} />
                      <span style={{ backgroundColor: theme.dark }} />
                      <span style={{ backgroundColor: theme.dark }} />
                      <span style={{ backgroundColor: theme.light }} />
                    </span>
                    <span className="truncate">{isAr ? theme.ar : theme.en}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              {
                labelAr: 'المؤثرات الصوتية',
                labelEn: 'Wood SFX',
                val: profile.preferences.soundEnabled,
                toggle: () =>
                  onUpdateProfile((p) => ({
                    ...p,
                    preferences: { ...p.preferences, soundEnabled: !p.preferences.soundEnabled },
                  })),
              },
              {
                labelAr: 'شريط التقييم',
                labelEn: 'Eval Bar',
                val: profile.preferences.showEvalBar,
                toggle: () =>
                  onUpdateProfile((p) => ({
                    ...p,
                    preferences: { ...p.preferences, showEvalBar: !p.preferences.showEvalBar },
                  })),
              },
              {
                labelAr: 'إحداثيات الرقعة',
                labelEn: 'Coordinates',
                val: profile.preferences.showCoords,
                toggle: () =>
                  onUpdateProfile((p) => ({
                    ...p,
                    preferences: { ...p.preferences, showCoords: !p.preferences.showCoords },
                  })),
              },
            ].map((item) => (
              <button
                key={item.labelEn}
                type="button"
                onClick={item.toggle}
                className={`py-2 px-3 rounded-md text-xs font-bold border text-start flex items-center justify-between cursor-pointer ${
                  item.val
                    ? 'bg-[#e4e4e7]/15 border-[#e4e4e7]/50 text-[#ffffff]'
                    : 'bg-[#121218] border-transparent text-[#a1a1aa]'
                }`}
              >
                <span>{isAr ? item.labelAr : item.labelEn}</span>
                <span>{item.val ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'مغلق' : 'OFF'}</span>
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#a1a1aa]">
              {isAr ? 'مظهر الموقع (داكن / فاتح)' : 'Site Appearance (Dark / Light)'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'dark', ar: 'الوضع الداكن', en: 'Dark Mode', icon: Moon },
                { id: 'light', ar: 'الوضع الفاتح', en: 'Light Mode', icon: Sun },
              ] as const).map((mode) => {
                const Icon = mode.icon;
                const active = (profile.preferences.themeMode || 'dark') === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() =>
                      onUpdateProfile((prev) => ({
                        ...prev,
                        preferences: { ...prev.preferences, themeMode: mode.id },
                      }))
                    }
                    className={`py-2 px-3 rounded-md text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-[#e4e4e7]/20 border-[#e4e4e7] text-[#ffffff]'
                        : 'bg-[#121218] border-transparent text-[#a1a1aa]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{isAr ? mode.ar : mode.en}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#a1a1aa]">
              {isAr ? 'منظور القطع والرقعة' : 'Board & Piece Style'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['2d', '3d'] as const).map((style) => {
                const active = (profile.preferences.pieceStyle || '2d') === style;
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() =>
                      onUpdateProfile((prev) => ({
                        ...prev,
                        preferences: { ...prev.preferences, pieceStyle: style },
                      }))
                    }
                    className={`py-2 px-3 rounded-md text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-[#1baca6]/20 border-[#1baca6] text-[#5eead4]'
                        : 'bg-[#121218] border-transparent text-[#a1a1aa]'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>
                      {style === '3d'
                        ? isAr
                          ? 'ثلاثي الأبعاد (3D)'
                          : '3D Sculpted'
                        : isAr
                        ? 'كلاسيكي (2D)'
                        : 'Classic 2D'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 md:col-span-2">
            <div className="text-xs font-bold text-[#a1a1aa] flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-[#e4e4e7]" />
              <span>{isAr ? 'باقة المؤثرات الصوتية (اضغط للاستماع)' : 'Audio Sound Pack (click to preview)'}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {([
                { id: 'wood', ar: 'خشب كلاسيكي', en: 'Classic Wood' },
                { id: 'glass', ar: 'كريستال ناعم', en: 'Crystal Glass' },
                { id: 'marble', ar: 'رخام ثقيل', en: 'Royal Marble' },
                { id: 'arcade', ar: 'آركيد نيون', en: 'Arcade Synth' },
              ] as Array<{ id: SoundPack; ar: string; en: string }>).map((pack) => {
                const active = (profile.preferences.soundPack || 'wood') === pack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => {
                      setSoundPack(pack.id);
                      previewSoundPack(pack.id);
                      onUpdateProfile((prev) => ({
                        ...prev,
                        preferences: { ...prev.preferences, soundPack: pack.id, soundEnabled: true },
                      }));
                    }}
                    className={`py-2 px-3 rounded-md text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-[#e4e4e7]/20 border-[#e4e4e7] text-[#ffffff]'
                        : 'bg-[#121218] border-transparent text-[#a1a1aa]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{isAr ? pack.ar : pack.en}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Match History Archive */}
      <div className="bg-[#0d0d12] rounded-lg p-4 border border-white/5 space-y-3">
        <h2 className="text-base font-extrabold text-white">
          {isAr ? 'أرشيف المباريات المحفوظة' : 'Match History Archive'} ({games.length})
        </h2>

        {games.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#a1a1aa]">
            {isAr ? 'لا توجد مباريات محفوظة بعد.' : 'No games archived yet.'}
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {games.map((g) => (
              <div
                key={g.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BotAvatar bot={getBotById(g.opponentId)} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {isAr ? `ضد ${g.opponentNameAr}` : `vs ${g.opponentNameEn}`} ({g.opponentElo})
                    </div>
                    <div className="text-xs text-[#a1a1aa] tabular-nums">
                      {new Date(g.date).toLocaleDateString(isAr ? 'ar-SA' : 'en-US')} ·{' '}
                      {isAr ? g.openingAr || g.category : g.openingEn || g.category} ·{' '}
                      {g.movesCount} {isAr ? 'نقلة' : 'moves'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-extrabold px-2 py-1 rounded tabular-nums ${
                      g.result === 'win'
                        ? 'text-[#e4e4e7]'
                        : g.result === 'loss'
                        ? 'text-[#e06356]'
                        : 'text-[#d9c382]'
                    }`}
                  >
                    {g.result === 'win'
                      ? isAr
                        ? 'فوز'
                        : 'Win'
                      : g.result === 'loss'
                      ? isAr
                        ? 'خسارة'
                        : 'Loss'
                      : isAr
                      ? 'تعادل'
                      : 'Draw'}{' '}
                    ({g.ratingChange >= 0 ? `+${g.ratingChange}` : g.ratingChange})
                  </span>

                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyToClipboard(buildShareableAnalysisUrl(g.pgn));
                      if (ok) {
                        setCopiedId(g.id);
                        setTimeout(() => setCopiedId(null), 1500);
                      }
                    }}
                    className="p-2 rounded bg-[#121218] hover:bg-[#16161c] text-[#a1a1aa] cursor-pointer"
                    title={isAr ? 'نسخ رابط التحليل' : 'Copy Analysis Link'}
                  >
                    {copiedId === g.id ? (
                      <Check className="w-4 h-4 text-[#e4e4e7]" />
                    ) : (
                      <Link2 className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onReviewGame(g.pgn)}
                    className="px-3 py-1.5 rounded bg-[#121218] hover:bg-[#16161c] text-xs font-bold text-[#e4e4e7] flex items-center gap-1 cursor-pointer"
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'مراجعة' : 'Review'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
