import React, { useState } from 'react';
import {
  Crown,
  Check,
  X,
  ShieldCheck,
  Sparkles,
  Lock,
  Mail,
  Copy,
} from 'lucide-react';
import { Language } from '../types/chess';
import { ProPlan, useSubscription } from '../context/SubscriptionContext';
import { ADMIN_EMAIL } from '../firebase/authContext';
import { copyToClipboard } from '../utils/export';

interface ProUpgradeModalProps {
  lang: Language;
}

const PLANS: Array<{
  id: Exclude<ProPlan, 'free'>;
  nameAr: string;
  nameEn: string;
  priceUsd: string;
  priceSarAr: string;
  priceSarEn: string;
  periodAr: string;
  periodEn: string;
  badgeAr?: string;
  badgeEn?: string;
  accent: string;
  perksAr: Array<{ ok: boolean; text: string }>;
  perksEn: Array<{ ok: boolean; text: string }>;
}> = [
  {
    id: 'starter',
    nameAr: 'انطلاقة',
    nameEn: 'Starter',
    priceUsd: '$1.99',
    priceSarAr: '≈ 7.5 ر.س',
    priceSarEn: '≈ 7.5 SAR',
    periodAr: '/ شهر',
    periodEn: '/ mo',
    accent: '#7dd3fc',
    perksAr: [
      { ok: true, text: 'فتح قسم الأساطير و50 ميزة أسطورية' },
      { ok: true, text: 'توقع النقلة والتلميحات في اللعب والألغاز' },
      { ok: true, text: 'أسهم أفضل نقلة من Stockfish 19 Lite' },
      { ok: false, text: '1,000 عرض PowerPoint للأكاديمية' },
      { ok: false, text: 'رخصة تدريب المدارس والأندية' },
    ],
    perksEn: [
      { ok: true, text: 'Unlock Legends Hub & 50 Pro Tools' },
      { ok: true, text: 'Move prediction hints in Play & Puzzles' },
      { ok: true, text: 'Stockfish 19 Lite best-move arrows' },
      { ok: false, text: '1,000 Academy PowerPoint decks' },
      { ok: false, text: 'Club & school training license' },
    ],
  },
  {
    id: 'gold',
    nameAr: 'البلاتينية',
    nameEn: 'Platinum',
    priceUsd: '$2.99',
    priceSarAr: '≈ 11 ر.س',
    priceSarEn: '≈ 11 SAR',
    periodAr: '/ شهر',
    periodEn: '/ mo',
    badgeAr: 'الأكثر طلباً',
    badgeEn: 'Most Popular',
    accent: '#f4f4f5',
    perksAr: [
      { ok: true, text: 'كل مزايا باقة انطلاقة وقسم الأساطير' },
      { ok: true, text: 'فتح جميع الـ 1,000 عرض PowerPoint' },
      { ok: true, text: 'تحميل ملفات .pptx الحقيقية' },
      { ok: true, text: 'ملء الشاشة + ملاحظات المدرب' },
      { ok: false, text: 'رخصة حتى 50 طالباً + تخصيص الشعار' },
    ],
    perksEn: [
      { ok: true, text: 'Everything in Starter & Legends Hub' },
      { ok: true, text: 'Unlock all 1,000 PowerPoint decks' },
      { ok: true, text: 'Real downloadable .pptx exports' },
      { ok: true, text: 'Fullscreen presenter + speaker notes' },
      { ok: false, text: 'Up to 50-student club license & logo' },
    ],
  },
  {
    id: 'academy',
    nameAr: 'الأكاديميات',
    nameEn: 'Academy',
    priceUsd: '$9.99',
    priceSarAr: '≈ 37 ر.س',
    priceSarEn: '≈ 37 SAR',
    periodAr: '/ شهر',
    periodEn: '/ mo',
    badgeAr: 'للمدربين والمدارس',
    badgeEn: 'Coaches & Clubs',
    accent: '#ffffff',
    perksAr: [
      { ok: true, text: 'كل مزايا الباقة البلاتينية وقسم الأساطير' },
      { ok: true, text: 'رخصة تدريب حتى 50 طالباً' },
      { ok: true, text: 'تخصيص اسم وشعار أكاديميتك' },
      { ok: true, text: 'تصدير غير محدود وأولوية في الدعم' },
      { ok: true, text: 'تفعيل مباشر من إدارة المنصة' },
    ],
    perksEn: [
      { ok: true, text: 'Everything in Platinum & Legends Hub' },
      { ok: true, text: 'Training license for up to 50 students' },
      { ok: true, text: 'Custom academy name & branding support' },
      { ok: true, text: 'Unlimited exports & priority support' },
      { ok: true, text: 'Direct activation by platform admin' },
    ],
  },
];

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({ lang }) => {
  const isAr = lang === 'ar';
  const { isPro, plan, isAdminOverride, modalOpen, modalReason, closeUpgrade } = useSubscription();
  const [selectedPlan, setSelectedPlan] = useState<Exclude<ProPlan, 'free'>>('gold');
  const [emailCopied, setEmailCopied] = useState(false);

  if (!modalOpen) return null;

  const activePlanObj = PLANS.find((p) => p.id === selectedPlan) || PLANS[1];

  const reasonTitle =
    modalReason === 'legends'
      ? isAr
        ? 'قسم الأساطير حصري للمشتركين'
        : 'Legends Hub Is Subscribers-Only'
      : modalReason === 'presentations'
      ? isAr
        ? '1,000 عرض PowerPoint للأكاديمية'
        : '1,000 Academy PowerPoint Presentations'
      : modalReason === 'move-prediction'
      ? isAr
        ? 'توقع النقلة أثناء اللعب والألغاز'
        : 'Smart Move Prediction in Play & Puzzles'
      : modalReason === 'academy-license'
      ? isAr
        ? 'باقة الأكاديميات والمدربين'
        : 'Academy & Club License'
      : isAr
      ? 'الباقات الملكية المخفّضة'
      : 'Royal Membership Tiers';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={closeUpgrade}
    >
      <div
        className="w-full max-w-3xl bg-[#0e0e13] border border-[#e4e4e7]/35 rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.8)] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative bg-gradient-to-br from-[#1b160c] via-[#100f12] to-[#08080a] px-6 py-6 border-b border-[#e4e4e7]/20">
          <button
            type="button"
            onClick={closeUpgrade}
            className="absolute top-4 end-4 p-2 rounded-xl bg-white/[0.04] hover:bg-white/10 text-[#b8b1a3] cursor-pointer transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex flex-wrap items-center gap-2 mb-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#e4e4e7]/15 border border-[#e4e4e7]/40 text-[#ffffff] text-[11px] font-black">
              <Crown className="w-3.5 h-3.5" />
              <span>{isAr ? 'عضويات فاخرة بأسعار اقتصادية' : 'Luxury Tiers at Fair Prices'}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/15 text-[#e8e3d8] text-[11px] font-extrabold">
              <Sparkles className="w-3.5 h-3.5 text-[#e4e4e7]" />
              <span>
                {isAr
                  ? 'تحليل ومراجعة المباريات مجاني 100%'
                  : 'Game Review & Analysis is 100% FREE'}
              </span>
            </div>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-[#f4f4f5] pe-10 leading-snug">
            {reasonTitle}
          </h2>
          <p className="text-xs sm:text-sm text-[#a1a1aa] mt-1.5 leading-relaxed">
            {isAr
              ? 'يتم تفعيل الاشتراك وتغيير الباقة حصرياً عن طريق إدارة المنصة بعد مراجعة حسابك.'
              : 'Subscriptions are activated exclusively by the platform administrator directly on your account.'}
          </p>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Active status */}
          {isPro && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-[#e4e4e7]/12 border border-[#e4e4e7]/40 text-xs font-extrabold text-[#f4f4f5]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {isAdminOverride
                  ? isAr
                    ? 'حساب الإدارة: جميع المزايا والأقسام مفتوحة تلقائياً.'
                    : 'Admin account: All features and tiers are unlocked.'
                  : isAr
                    ? `اشتراكك مفعّل حالياً على باقة: ${plan === 'starter' ? 'انطلاقة' : plan === 'gold' ? 'البلاتينية' : 'الأكاديميات'}`
                    : `Your active subscription tier: ${plan.toUpperCase()}`}
              </span>
            </div>
          )}

          {/* 3 Tiers */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {PLANS.map((p) => {
              const active = selectedPlan === p.id;
              const perks = isAr ? p.perksAr : p.perksEn;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlan(p.id)}
                  className={`relative text-start p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                    active
                      ? 'bg-[#171510] shadow-[0_0_24px_rgba(255,255,255,0.14)]'
                      : 'bg-[#0a0a0e] border-white/10 hover:border-[#e4e4e7]/30'
                  }`}
                  style={{ borderColor: active ? p.accent : undefined }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 min-h-[22px]">
                      <div className="text-sm font-black text-[#f4f4f5]">
                        {isAr ? p.nameAr : p.nameEn}
                      </div>
                      {p.badgeAr && (
                        <span
                          className="px-2 py-0.5 rounded-md text-[#0b0a06] text-[10px] font-black shrink-0"
                          style={{ backgroundColor: p.accent }}
                        >
                          {isAr ? p.badgeAr : p.badgeEn}
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      <span className="text-2xl font-mono font-black" style={{ color: p.accent }}>
                        {p.priceUsd}
                      </span>
                      <span className="text-[11px] text-[#8f897e]">
                        {isAr ? p.periodAr : p.periodEn}
                      </span>
                      <span className="ms-auto text-[11px] font-bold text-[#a1a1aa]">
                        {isAr ? p.priceSarAr : p.priceSarEn}
                      </span>
                    </div>

                    <div className="pt-2.5 border-t border-white/[0.06] space-y-2">
                      {perks.map((perk) => (
                        <div
                          key={perk.text}
                          className={`flex items-start gap-2 text-[11px] leading-snug ${
                            perk.ok ? 'text-[#e8e4db]' : 'text-[#5b5750] line-through'
                          }`}
                        >
                          {perk.ok ? (
                            <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: p.accent }} />
                          ) : (
                            <X className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#494640]" />
                          )}
                          <span>{perk.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Admin-only activation notice with owner email contact (NO phone/WhatsApp/call) */}
          <div className="p-4 rounded-2xl bg-gradient-to-l from-[#18181f] to-[#0c0c10] border border-[#e4e4e7]/30 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#e4e4e7]/15 border border-[#e4e4e7]/35 flex items-center justify-center shrink-0 text-[#ffffff]">
                <Lock className="w-4 h-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-sm font-black text-[#f4f4f5]">
                  {isAr
                    ? `التواصل والاشتراك عبر البريد الإلكتروني — باقة ${activePlanObj.nameAr}`
                    : `Email Contact for Activation — ${activePlanObj.nameEn}`}
                </div>
                <p className="text-xs text-[#a1a1aa] leading-relaxed">
                  {isAr
                    ? 'للاشتراك أو الدعم الفني، تواصل مباشرة عبر البريد الإلكتروني للإدارة. يتم التفعيل يدوياً من لوحة الأدمن وتظهر لك المزايا فوراً.'
                    : 'To subscribe or request support, email the platform owner directly. Once activated by the admin, features unlock immediately.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={`mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent(
                  isAr
                    ? `طلب اشتراك في باقة ${activePlanObj.nameAr} - شطرنج العرب`
                    : `Subscription Request: ${activePlanObj.nameEn} Plan - ArabChess`
                )}`}
                className="chess-btn-primary px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-2"
              >
                <Mail className="w-3.5 h-3.5" />
                <span className="font-mono" dir="ltr">{ADMIN_EMAIL}</span>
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
                className="chess-btn-secondary px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {emailCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {emailCopied
                    ? isAr
                      ? 'تم نسخ البريد'
                      : 'Email Copied'
                    : isAr
                      ? 'نسخ البريد'
                      : 'Copy Email'}
                </span>
              </button>

              <button
                type="button"
                onClick={closeUpgrade}
                className="ms-auto chess-btn-secondary px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
