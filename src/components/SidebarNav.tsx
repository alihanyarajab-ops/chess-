import React from 'react';
import {
  Home,
  Users,
  Swords,
  Puzzle,
  GraduationCap,
  Bot,
  BarChart3,
  User,
  Globe,
  Trophy,
  LogIn,
  UsersRound,
  BookOpen,
  Crosshair,
  Crown,
  Search,
  Presentation,
  ShieldCheck,
  Lock,
  MessageSquare,
  Sun,
  Moon,
} from 'lucide-react';
import { Language, NavTab } from '../types/chess';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';

interface SidebarNavProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  lang: Language;
  onToggleLang: () => void;
  themeMode: 'dark' | 'light';
  onToggleTheme: () => void;
  username: string;
  avatarUrl?: string;
  isSignedIn?: boolean;
  isPro?: boolean;
  isAdmin?: boolean;
  onOpenAuth?: () => void;
  onOpenUpgrade?: () => void;
  onOpenCommandPalette?: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  labelAr: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: string;
  proOnly?: boolean;
}> = [
  { id: 'home', labelAr: 'الرئيسية', labelEn: 'Home', icon: Home },
  { id: 'online', labelAr: 'أونلاين', labelEn: 'Online', icon: Users, accent: '#e4e4e7' },
  { id: 'tournaments', labelAr: 'البطولات', labelEn: 'Arenas', icon: Trophy, accent: '#d4d4d8' },
  { id: 'play', labelAr: 'إلعب', labelEn: 'Play', icon: Swords, accent: '#f4f4f5' },
  { id: 'local', labelAr: 'لاعبان', labelEn: '2 Players', icon: UsersRound, accent: '#a1a1aa' },
  { id: 'puzzles', labelAr: 'الألغاز', labelEn: 'Puzzles', icon: Puzzle, accent: '#d4d4d8' },
  { id: 'learn', labelAr: 'مليار درس', labelEn: '1B Lessons', icon: GraduationCap, accent: '#cbd5e1' },
  { id: 'presentations', labelAr: 'عروض PPTX', labelEn: 'PPTX Academy', icon: Presentation, accent: '#e4e4e7' },
  { id: 'openings', labelAr: 'الافتتاحيات', labelEn: 'Openings', icon: BookOpen, accent: '#a1a1aa' },
  { id: 'vision', labelAr: 'المختبر', labelEn: 'Skills Lab', icon: Crosshair, accent: '#d4d4d8' },
  { id: 'bots', labelAr: 'المدربون', labelEn: 'Bots', icon: Bot, accent: '#a1a1aa' },
  { id: 'review', labelAr: 'تحليل مجاني', labelEn: 'Free Review', icon: BarChart3, accent: '#f4f4f5' },
  { id: 'chat', labelAr: 'الدردشة', labelEn: 'Chat', icon: MessageSquare, accent: '#e4e4e7' },
  { id: 'legends', labelAr: 'الأساطير', labelEn: 'Legends', icon: Crown, accent: '#e4e4e7', proOnly: true },
];

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onSelect,
  lang,
  onToggleLang,
  themeMode,
  onToggleTheme,
  username,
  avatarUrl,
  isSignedIn = false,
  isPro = false,
  isAdmin = false,
  onOpenAuth,
  onOpenUpgrade,
  onOpenCommandPalette,
}) => {
  const isAr = lang === 'ar';

  return (
    <>
      {/* Desktop Stealth Obsidian & Platinum Sidebar */}
      <aside className="hidden lg:flex flex-col w-[208px] shrink-0 bg-[#08080a] border-x border-white/[0.08] sticky top-0 h-screen justify-between select-none z-30">
        <div className="p-3.5 space-y-1 overflow-y-auto">
          {/* Original Monochrome Luxury Crest Brand Logo */}
          <button
            type="button"
            onClick={() => onSelect('home')}
            className="w-full flex items-center gap-2.5 px-2 py-2.5 mb-2 rounded-xl hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <BrandLogo size={36} className="shrink-0 drop-shadow-[0_4px_14px_rgba(255,255,255,0.12)]" />
            <div className="text-start min-w-0">
              <div className="text-[15px] font-black tracking-tight text-white whitespace-nowrap leading-tight">
                {isAr ? 'شطرنج العرب' : 'ArabChess'}
              </div>
              <div className="text-[9px] font-bold uppercase tracking-[0.22em] text-zinc-400">
                {isAr ? 'النادي الملكي' : 'NOIR ARENA'}
              </div>
            </div>
          </button>

          {/* Pinned Admin Panel button right at top so owner never misses it */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onSelect('admin')}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 mb-2.5 rounded-xl text-[13px] font-black transition-all whitespace-nowrap cursor-pointer border ${
                activeTab === 'admin'
                  ? 'bg-white text-[#09090b] border-white shadow-[0_6px_20px_rgba(255,255,255,0.16)]'
                  : 'bg-[#141418] text-white border-white/30 hover:bg-white/15'
              }`}
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'لوحة الأدمن' : 'Admin Panel'}</span>
              </span>
              <span className={`text-[9px] font-mono font-black px-1.5 py-0.5 rounded ${
                activeTab === 'admin' ? 'bg-black/15 text-black' : 'bg-white/15 text-zinc-200'
              }`}>
                ADM
              </span>
            </button>
          )}

          <nav className="space-y-0.5" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const locked = Boolean(item.proOnly && !isPro);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all whitespace-nowrap cursor-pointer border ${
                    active
                      ? 'bg-[#16161c] text-white border-white/25 shadow-[0_0_20px_rgba(255,255,255,0.05)]'
                      : 'border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className="w-4 h-4 shrink-0"
                      {...(active || item.accent ? { style: { color: active ? '#ffffff' : item.accent } } : {})}
                    />
                    <span className="truncate">{isAr ? item.labelAr : item.labelEn}</span>
                  </span>
                  {locked && <Lock className="w-3 h-3 text-zinc-400 shrink-0" />}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom controls */}
        <div className="p-3 border-t border-white/[0.08] space-y-1.5 bg-[#060608]">
          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#111116] hover:bg-[#191920] border border-white/[0.08] text-[12px] font-bold text-zinc-300 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-zinc-300" />
                <span>{isAr ? 'انتقال سريع' : 'Quick Jump'}</span>
              </span>
              <kbd className="text-[10px] font-mono text-zinc-500">Ctrl K</kbd>
            </button>
          )}
          {onOpenUpgrade && (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-[12px] font-black transition-colors whitespace-nowrap cursor-pointer ${
                isPro
                  ? 'bg-white/10 border border-white/30 text-white hover:bg-white/15'
                  : 'chess-btn-primary'
              }`}
            >
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>{isPro ? (isAr ? 'عضوية مفعّلة' : 'Pro Active') : isAr ? 'الباقات الملكية' : 'Club Plans'}</span>
            </button>
          )}
          <PWAInstallButton lang={lang} variant="sidebar" />

          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[12px] font-semibold text-zinc-400 hover:bg-white/[0.04] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              {themeMode === 'dark' ? (
                <Sun className="w-4 h-4 text-zinc-300 shrink-0" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-300 shrink-0" />
              )}
              <span>
                {themeMode === 'dark'
                  ? isAr
                    ? 'الوضع الفاتح'
                    : 'Light Mode'
                  : isAr
                    ? 'الوضع الداكن'
                    : 'Dark Mode'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12px] font-semibold text-zinc-400 hover:bg-white/[0.04] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <Globe className="w-4 h-4 text-zinc-300 shrink-0" />
            <span>{isAr ? 'English (LTR)' : 'العربية (RTL)'}</span>
          </button>

          {!isSignedIn && onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl chess-btn-secondary text-[12px] font-extrabold transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogIn className="w-4 h-4 shrink-0 text-white" />
              <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelect('profile')}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer border ${
              activeTab === 'profile'
                ? 'bg-[#16161c] border-white/30 text-white'
                : 'border-transparent text-zinc-200 hover:bg-white/[0.04]'
            }`}
          >
            <UserAvatar avatarUrl={avatarUrl} username={username} size="xs" />
            <span className="truncate">{username}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 bg-[#08080a]/95 backdrop-blur-md border-t border-white/10 z-40 grid grid-cols-6 h-[58px] px-1"
      >
        {[
          NAV_ITEMS[0], // home
          NAV_ITEMS[1], // online
          NAV_ITEMS[3], // play
          NAV_ITEMS[12], // chat
          NAV_ITEMS[5], // puzzles
          { id: 'profile' as NavTab, labelAr: 'حسابي', labelEn: 'Profile', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                active ? 'text-white' : 'text-zinc-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-0.5">{isAr ? item.labelAr : item.labelEn}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};

