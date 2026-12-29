import React, { useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  LogIn,
  Loader2,
  ShieldCheck,
  CheckCircle2,
  KeyRound,
  UserRound,
  ExternalLink,
  Copy,
  Check,
  Info,
} from 'lucide-react';
import { Language } from '../types/chess';
import { SocialAuthProviderId, useAuth } from '../firebase/authContext';
import { copyToClipboard } from '../utils/export';

const FIREBASE_AUTH_CONSOLE_URL =
  'https://console.firebase.google.com/project/yodeling-axon-l4flp/authentication/providers';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
}

function mapAuthError(err: unknown, isAr: boolean, providerLabel?: string): string {
  const code = (err as { code?: string })?.code || '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return isAr ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' : 'Invalid email or password.';
  }
  if (code.includes('email-already-in-use')) {
    return isAr ? 'هذا البريد الإلكتروني مسجل مسبقاً. جرّب تسجيل الدخول.' : 'This email is already registered.';
  }
  if (code.includes('account-exists-with-different-credential')) {
    return isAr
      ? 'يوجد حساب بهذا البريد مسجّل بطريقة أخرى. ادخل بنفس الطريقة السابقة أولاً.'
      : 'An account already exists with this email using a different sign-in method.';
  }
  if (code.includes('unauthorized-domain')) {
    return isAr
      ? 'هذا النطاق غير مضاف في Authorized domains داخل Firebase Console.'
      : 'This domain must be added to Authorized domains in Firebase Console.';
  }
  if (code.includes('weak-password')) {
    return isAr ? 'كلمة المرور ضعيفة — استخدم 6 أحرف على الأقل.' : 'Password must be at least 6 characters.';
  }
  if (code.includes('invalid-email')) {
    return isAr ? 'صيغة البريد الإلكتروني غير صحيحة.' : 'Please enter a valid email address.';
  }
  if (code.includes('too-many-requests')) {
    return isAr ? 'محاولات كثيرة جداً — انتظر قليلاً ثم أعد المحاولة.' : 'Too many attempts. Please wait and try again.';
  }
  if (code.includes('operation-not-allowed')) {
    const label = providerLabel || (isAr ? 'هذه الطريقة' : 'This provider');
    return isAr
      ? `${label} غير مفعّل بعد في لوحة Firebase Authentication — فعّله من إعدادات Sign-in method أو استخدم Google الآن.`
      : `${label} is not enabled yet in Firebase Authentication — enable it in Sign-in method or use Google for now.`;
  }
  return err instanceof Error ? err.message : isAr ? 'تعذّر إتمام العملية.' : 'Authentication failed.';
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose, lang }) => {
  const isAr = lang === 'ar';
  const {
    signInWithProvider,
    signInAsGuest,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busyProvider, setBusyProvider] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showSetupHint, setShowSetupHint] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  if (!open) return null;

  const currentDomain = typeof window !== 'undefined' ? window.location.hostname : '';

  const busy = busyProvider !== null;

  const handleSocial = async (providerId: SocialAuthProviderId, label: string) => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusyProvider(providerId);
    try {
      const res = await signInWithProvider(providerId);
      if (res.needsVerification) {
        setInfoMsg(
          isAr
            ? `تم تسجيل الدخول عبر ${label}. يرجى تفعيل بريدك الإلكتروني من الرسالة المرسلة للمنافسة أونلاين.`
            : `Signed in with ${label}. Please verify your email from the sent link to play ranked online.`
        );
      } else {
        onClose();
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code.includes('operation-not-allowed') || code.includes('unauthorized-domain')) {
        setShowSetupHint(true);
      }
      setErrorMsg(mapAuthError(err, isAr, label));
    } finally {
      setBusyProvider(null);
    }
  };

  const handleGuest = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusyProvider('guest');
    try {
      await signInAsGuest();
      onClose();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code.includes('operation-not-allowed') || code.includes('unauthorized-domain')) {
        setShowSetupHint(true);
      }
      setErrorMsg(mapAuthError(err, isAr, isAr ? 'الدخول كزائر' : 'Guest sign-in'));
    } finally {
      setBusyProvider(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusyProvider('email');
    try {
      if (tab === 'login') {
        await signInWithEmail(email, password);
        onClose();
      } else if (tab === 'register') {
        const res = await signUpWithEmail(email, password, displayName);
        if (res.needsVerification) {
          setInfoMsg(
            isAr
              ? 'تم إنشاء حسابك! أرسلنا رابط تفعيل إلى بريدك الإلكتروني. فعّله ثم سجّل الدخول للمنافسة أونلاين.'
              : 'Account created! We sent a verification link to your email. Verify it to play online.'
          );
          setTab('login');
        } else {
          onClose();
        }
      } else {
        await sendPasswordReset(email);
        setInfoMsg(
          isAr
            ? 'أرسلنا رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.'
            : 'Password reset link sent to your email.'
        );
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code.includes('operation-not-allowed') || code.includes('unauthorized-domain')) {
        setShowSetupHint(true);
      }
      setErrorMsg(mapAuthError(err, isAr, isAr ? 'البريد الإلكتروني' : 'Email/Password'));
    } finally {
      setBusyProvider(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#0d0d12] border border-white/10 rounded-xl shadow-2xl">
        <div className="px-5 py-4 bg-gradient-to-l from-[#2d3827] to-[#0d0d12] border-b border-white/10 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#e4e4e7]/20 border border-[#e4e4e7]/40 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-[#e4e4e7]" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">
                {tab === 'login'
                  ? isAr ? 'تسجيل الدخول' : 'Sign In'
                  : tab === 'register'
                  ? isAr ? 'إنشاء حساب جديد' : 'Create Account'
                  : isAr ? 'استعادة كلمة المرور' : 'Reset Password'}
              </h2>
              <p className="text-[11px] text-[#b9c4b0]">
                {isAr ? 'اختر طريقة الدخول التي تناسبك' : 'Choose your preferred sign-in method'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-md hover:bg-white/10 text-[#a1a1aa] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Google Primary Button */}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSocial('google', 'Google')}
            className="w-full py-3 px-4 rounded-lg bg-white hover:bg-[#f2f2f2] text-[#1f1f1f] text-sm font-extrabold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 shadow-sm"
          >
            {busyProvider === 'google' ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#1f1f1f]" />
            ) : (
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            <span>{isAr ? 'متابعة بحساب Google' : 'Continue with Google'}</span>
          </button>

          {/* Additional Social Providers Grid */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSocial('github', 'GitHub')}
              className="py-2.5 px-3 rounded-lg bg-[#1d1c1a] hover:bg-[#121218] border border-white/10 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busyProvider === 'github' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white shrink-0" aria-hidden="true">
                  <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.69-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a10.95 10.95 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.59.23 2.76.11 3.05.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
                </svg>
              )}
              <span>GitHub</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSocial('apple', 'Apple')}
              className="py-2.5 px-3 rounded-lg bg-[#1d1c1a] hover:bg-[#121218] border border-white/10 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busyProvider === 'apple' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white shrink-0" aria-hidden="true">
                  <path d="M16.36 12.63c.02 2.38 2.09 3.17 2.11 3.18-.02.06-.33 1.13-1.09 2.24-.65.96-1.34 1.91-2.4 1.93-1.05.02-1.39-.62-2.59-.62-1.2 0-1.57.6-2.57.64-1.03.04-1.82-1.03-2.48-1.99-1.35-1.95-2.38-5.5-.99-7.9.69-1.19 1.91-1.95 3.25-1.97 1.01-.02 1.97.68 2.59.68.62 0 1.78-.84 3-.72.51.02 1.95.21 2.87 1.56-.07.05-1.71 1-1.7 2.97zM14.37 6.84c.55-.67.92-1.59.82-2.52-.79.03-1.75.53-2.32 1.19-.51.59-.96 1.53-.84 2.43.88.07 1.78-.44 2.34-1.1z" />
                </svg>
              )}
              <span>Apple</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSocial('microsoft', 'Microsoft')}
              className="py-2.5 px-3 rounded-lg bg-[#1d1c1a] hover:bg-[#121218] border border-white/10 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busyProvider === 'microsoft' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <rect x="2" y="2" width="9.5" height="9.5" fill="#F25022" />
                  <rect x="12.5" y="2" width="9.5" height="9.5" fill="#7FBA00" />
                  <rect x="2" y="12.5" width="9.5" height="9.5" fill="#00A4EF" />
                  <rect x="12.5" y="12.5" width="9.5" height="9.5" fill="#FFB900" />
                </svg>
              )}
              <span>Microsoft</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSocial('twitter', 'X')}
              className="py-2.5 px-3 rounded-lg bg-[#1d1c1a] hover:bg-[#121218] border border-white/10 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busyProvider === 'twitter' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-white shrink-0" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              )}
              <span>X (Twitter)</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-[#8e8a84]">
            <span className="flex-1 h-px bg-white/10" />
            <span>{isAr ? 'أو بالبريد الإلكتروني' : 'or with email'}</span>
            <span className="flex-1 h-px bg-white/10" />
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#1e1d1b] rounded-lg border border-white/5">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-md text-xs font-bold cursor-pointer ${
                tab === 'login' ? 'bg-[#16161c] text-white' : 'text-[#a1a1aa]'
              }`}
            >
              {isAr ? 'دخول' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-md text-xs font-bold cursor-pointer ${
                tab === 'register' ? 'bg-[#16161c] text-white' : 'text-[#a1a1aa]'
              }`}
            >
              {isAr ? 'حساب جديد' : 'Register'}
            </button>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-[#ca3431]/20 border border-[#ca3431]/40 text-xs font-bold text-[#ff9f9c]">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="p-2.5 rounded-lg bg-[#e4e4e7]/20 border border-[#e4e4e7]/40 text-xs font-bold text-[#f5d98a] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {showSetupHint && (
            <div className="p-3 rounded-lg bg-[#1e2730] border border-[#5fa4c7]/40 text-xs text-[#d6e4ee] space-y-2">
              <div className="font-extrabold text-[#7fc0e0] flex items-center gap-1.5">
                <Info className="w-4 h-4 shrink-0" />
                <span>
                  {isAr
                    ? 'تفعيل جميع طرق تسجيل الدخول (خطوة واحدة فقط)'
                    : 'Enable all sign-in providers (1-time setup)'}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#c6d6e1]">
                {isAr
                  ? 'حساب Google مفعّل تلقائياً الآن. لتفعيل البريد وكلمة المرور و GitHub و Apple و Microsoft و X والزائر، افتح إعدادات Firebase وفعّل الخيارات المطلوبة، وتأكد من إضافة هذا النطاق في Authorized domains:'
                  : 'Google Sign-In is already active. To enable Email/Password, GitHub, Apple, Microsoft, X, or Anonymous, toggle them in Firebase Console and ensure this domain is in Authorized domains:'}
              </p>
              <div className="flex items-center gap-1.5">
                <code
                  dir="ltr"
                  className="flex-1 px-2 py-1 rounded bg-black/40 font-mono text-[10px] text-[#f0efe9] truncate"
                >
                  {currentDomain}
                </code>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyToClipboard(currentDomain);
                    if (ok) {
                      setCopiedDomain(true);
                      setTimeout(() => setCopiedDomain(false), 1500);
                    }
                  }}
                  className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedDomain ? <Check className="w-3 h-3 text-[#e4e4e7]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedDomain ? (isAr ? 'تم' : 'OK') : isAr ? 'نسخ' : 'Copy'}</span>
                </button>
              </div>
              <a
                href={FIREBASE_AUTH_CONSOLE_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#e4e4e7] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isAr ? 'فتح إعدادات Firebase Authentication' : 'Open Firebase Authentication Settings'}</span>
              </a>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {tab === 'register' && (
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#a1a1aa] absolute start-3 top-3 pointer-events-none" />
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={20}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={isAr ? 'اسم اللاعب (3-20 حرف)' : 'Display name (3-20 chars)'}
                  className="w-full ps-9 pe-3 py-2.5 rounded-lg bg-[#1d1c1a] border border-white/10 text-sm text-white focus:outline-none focus:border-[#e4e4e7]"
                />
              </div>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-[#a1a1aa] absolute start-3 top-3 pointer-events-none" />
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full ps-9 pe-3 py-2.5 rounded-lg bg-[#1d1c1a] border border-white/10 text-sm text-white focus:outline-none focus:border-[#e4e4e7]"
              />
            </div>

            {tab !== 'reset' && (
              <div className="relative">
                <Lock className="w-4 h-4 text-[#a1a1aa] absolute start-3 top-3 pointer-events-none" />
                <input
                  type="password"
                  required
                  minLength={6}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isAr ? 'كلمة المرور (6+ أحرف)' : 'Password (6+ chars)'}
                  className="w-full ps-9 pe-3 py-2.5 rounded-lg bg-[#1d1c1a] border border-white/10 text-sm text-white focus:outline-none focus:border-[#e4e4e7]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-lg chess-btn-primary text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busyProvider === 'email' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : tab === 'reset' ? (
                <KeyRound className="w-4 h-4" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              <span>
                {tab === 'login'
                  ? isAr ? 'تسجيل الدخول' : 'Sign In'
                  : tab === 'register'
                  ? isAr ? 'إنشاء الحساب' : 'Create Account'
                  : isAr ? 'إرسال رابط الاستعادة' : 'Send Reset Link'}
              </span>
            </button>
          </form>

          {/* Guest Quick Entry */}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGuest()}
            className="w-full py-2.5 px-3 rounded-lg chess-btn-secondary text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {busyProvider === 'guest' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UserRound className="w-4 h-4 text-[#5fa4c7]" />
            )}
            <span>
              {isAr ? 'دخول سريع كزائر (للتدريب والألغاز)' : 'Continue as Guest (Practice & Puzzles)'}
            </span>
          </button>

          <div className="flex items-center justify-between gap-2 text-xs">
            {tab === 'login' ? (
              <button
                type="button"
                onClick={() => {
                  setTab('reset');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="font-bold text-[#5fa4c7] hover:underline cursor-pointer"
              >
                {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="font-bold text-[#a1a1aa] hover:text-white cursor-pointer"
              >
                {isAr ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSetupHint((v) => !v)}
              className="font-bold text-[#a1a1aa] hover:text-[#7fc0e0] cursor-pointer"
            >
              {isAr ? 'دليل تفعيل الحسابات' : 'Enable providers'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
