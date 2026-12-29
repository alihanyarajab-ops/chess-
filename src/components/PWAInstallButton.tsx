import React, { useState } from 'react';
import { Download, Smartphone, X, Share, MoreVertical } from 'lucide-react';
import { Language } from '../types/chess';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'sidebar' | 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'sidebar',
}) => {
  const isAr = lang === 'ar';
  const { isInstalled, isIOS, triggerInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="bg-[#0d0d12] rounded-lg p-4 border border-[#e4e4e7]/35 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#e4e4e7]/20 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5 text-[#e4e4e7]" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-white">
              {isAr ? 'التطبيق مثبّت على جهازك!' : 'App Installed!'}
            </div>
            <p className="text-xs text-[#a1a1aa]">
              {isAr
                ? 'أنت الآن تستخدم تطبيق شطرنج العرب بسرعة وأداء كامل.'
                : 'You are running ArabChess Arena as an installed app.'}
            </p>
          </div>
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    const result = await triggerInstall();
    if (result === 'manual') {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <div className="bg-[#0d0d12] rounded-lg p-4 border border-[#e4e4e7]/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-[#e4e4e7]/15 border border-[#e4e4e7]/35 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-[#e4e4e7]" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-white">
                {isAr ? 'تطبيق أندرويد السريع (بدون تقطيع)' : 'Install Android App'}
              </div>
              <p className="text-xs text-[#a1a1aa]">
                {isAr
                  ? 'ثبّت شطرنج العرب على شاشتك الرئيسية لتشغيل فوري، حفظ الصوت محلياً، ولعب سلس بملء الشاشة.'
                  : 'Install ArabChess Arena for instant launch, cached voice audio, and smooth full-screen play.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleClick()}
            className="px-4 py-2 rounded-md chess-btn-primary text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>{isAr ? 'تثبيت التطبيق' : 'Install App'}</span>
          </button>
        </div>
      ) : variant === 'compact' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="px-2 py-1.5 rounded bg-[#e4e4e7]/20 border border-[#e4e4e7]/40 text-[#f5d98a] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          aria-label={isAr ? 'تثبيت تطبيق أندرويد' : 'Install app'}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{isAr ? 'تثبيت' : 'Install'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-[13px] font-bold bg-[#e4e4e7]/15 hover:bg-[#e4e4e7]/25 border border-[#e4e4e7]/35 text-[#f5d98a] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Smartphone className="w-4 h-4 text-[#e4e4e7] shrink-0" />
          <span>{isAr ? 'تثبيت التطبيق' : 'Install App'}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="bg-[#0d0d12] border border-white/10 rounded-xl max-w-sm w-full p-5 space-y-4 shadow-2xl animate-board-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="ArabChess"
                  className="w-10 h-10 rounded-lg border border-white/10"
                />
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    {isAr ? 'تثبيت شطرنج العرب' : 'Install ArabChess'}
                  </h3>
                  <p className="text-[11px] text-[#a1a1aa]">
                    {isAr ? 'يفتح كتطبيق حقيقي بدون متصفح' : 'Runs full-screen like a native app'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded hover:bg-white/10 text-[#a1a1aa] hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-[#e4e4e7] leading-relaxed">
                <li className="flex items-center gap-2 bg-[#121218] p-2.5 rounded-md">
                  <Share className="w-4 h-4 text-[#5fa4c7] shrink-0" />
                  <span>
                    {isAr
                      ? '1. اضغط على زر المشاركة (Share) أسفل Safari.'
                      : '1. Tap the Share button in Safari.'}
                  </span>
                </li>
                <li className="flex items-center gap-2 bg-[#121218] p-2.5 rounded-md">
                  <Download className="w-4 h-4 text-[#e4e4e7] shrink-0" />
                  <span>
                    {isAr
                      ? '2. اختر "إضافة إلى الشاشة الرئيسية" ثم "إضافة".'
                      : '2. Choose "Add to Home Screen" then tap "Add".'}
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-[#e4e4e7] leading-relaxed">
                <li className="flex items-center gap-2 bg-[#121218] p-2.5 rounded-md">
                  <MoreVertical className="w-4 h-4 text-[#e4e4e7] shrink-0" />
                  <span>
                    {isAr
                      ? '1. افتح الموقع في Chrome على أندرويد واضغط القائمة (⋮).'
                      : '1. Open this site in Chrome on Android and tap the menu (⋮).'}
                  </span>
                </li>
                <li className="flex items-center gap-2 bg-[#121218] p-2.5 rounded-md">
                  <Download className="w-4 h-4 text-[#e4e4e7] shrink-0" />
                  <span>
                    {isAr
                      ? '2. اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية".'
                      : '2. Tap "Install app" or "Add to Home screen".'}
                  </span>
                </li>
                <li className="flex items-center gap-2 bg-[#121218] p-2.5 rounded-md">
                  <Smartphone className="w-4 h-4 text-[#5fa4c7] shrink-0" />
                  <span>
                    {isAr
                      ? '3. سيظهر التطبيق بأيقونته الخضراء ويعمل بسلاسة بملء الشاشة!'
                      : '3. Launch it anytime from your home screen in full-screen!'}
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-md chess-btn-primary text-xs font-extrabold cursor-pointer"
            >
              {isAr ? 'حسناً، فهمت' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
