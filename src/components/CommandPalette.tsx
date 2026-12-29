import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Home,
  Users,
  Trophy,
  Swords,
  UsersRound,
  Puzzle,
  GraduationCap,
  BookOpen,
  Crosshair,
  Bot,
  BarChart3,
  Crown,
  User,
  Sliders,
  Timer,
  Calculator,
  Grid,
  Compass,
  Brain,
  CheckSquare,
  NotebookPen,
  BookA,
  ScrollText,
  Sparkles,
  Maximize2,
  Globe,
  X,
  Zap,
  FileCode2,
  Presentation,
  MessageSquare,
} from 'lucide-react';
import { BOTS } from '../data/bots';
import { BotProfile, Language, NavTab } from '../types/chess';
import { LegendsToolId } from './LegendsHubView';

interface CommandPaletteProps {
  open: boolean;
  lang: Language;
  zenMode: boolean;
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
  onOpenLegendTool: (tool: LegendsToolId) => void;
  onPlayBot: (bot: BotProfile) => void;
  onReplayIntro: () => void;
  onToggleZen: () => void;
  onToggleLang: () => void;
  onOpenUpgrade?: () => void;
}

interface CommandItem {
  id: string;
  labelAr: string;
  labelEn: string;
  groupAr: string;
  groupEn: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  lang,
  zenMode,
  onClose,
  onNavigate,
  onOpenLegendTool,
  onPlayBot,
  onReplayIntro,
  onToggleZen,
  onToggleLang,
  onOpenUpgrade,
}) => {
  const isAr = lang === 'ar';
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      { id: 'nav-home', labelAr: 'الرئيسية', labelEn: 'Home', groupAr: 'التنقل', groupEn: 'Pages', icon: Home, keywords: 'home dashboard', action: () => onNavigate('home') },
      { id: 'nav-online', labelAr: 'العب أونلاين', labelEn: 'Play Online', groupAr: 'التنقل', groupEn: 'Pages', icon: Users, keywords: 'online rated match', action: () => onNavigate('online') },
      { id: 'nav-tournaments', labelAr: 'البطولات الحية', labelEn: 'Live Tournaments', groupAr: 'التنقل', groupEn: 'Pages', icon: Trophy, keywords: 'arena swiss tournament', action: () => onNavigate('tournaments') },
      { id: 'nav-play', labelAr: 'العب ضد الكمبيوتر', labelEn: 'Play vs Computer', groupAr: 'التنقل', groupEn: 'Pages', icon: Swords, keywords: 'play bot computer', action: () => onNavigate('play') },
      { id: 'nav-local', labelAr: 'لاعبان على نفس الجهاز', labelEn: 'Local 2 Players', groupAr: 'التنقل', groupEn: 'Pages', icon: UsersRound, keywords: 'local pass play', action: () => onNavigate('local') },
      { id: 'nav-puzzles', labelAr: 'بنك المليار لغز', labelEn: '1B Puzzles', groupAr: 'التنقل', groupEn: 'Pages', icon: Puzzle, keywords: 'puzzles tactics rush', action: () => onNavigate('puzzles') },
      { id: 'nav-learn', labelAr: 'مليار درس تفاعلي', labelEn: '1B Lessons', groupAr: 'التنقل', groupEn: 'Pages', icon: GraduationCap, keywords: 'learn lessons academy', action: () => onNavigate('learn') },
      { id: 'nav-presentations', labelAr: '1,000 عرض PowerPoint للأكاديمية (Pro)', labelEn: '1,000 Academy PowerPoint Decks (Pro)', groupAr: 'التنقل', groupEn: 'Pages', icon: Presentation, keywords: 'powerpoint pptx slides academy presentations pro', action: () => onNavigate('presentations') },
      { id: 'nav-openings', labelAr: 'موسوعة الافتتاحيات', labelEn: 'Openings Explorer', groupAr: 'التنقل', groupEn: 'Pages', icon: BookOpen, keywords: 'openings drill', action: () => onNavigate('openings') },
      { id: 'nav-vision', labelAr: 'مختبر المهارات والنهايات', labelEn: 'Skills Lab & Endgames', groupAr: 'التنقل', groupEn: 'Pages', icon: Crosshair, keywords: 'vision coordinates endgame', action: () => onNavigate('vision') },
      { id: 'nav-bots', labelAr: 'المدربون والبوتات', labelEn: 'Bots Arena', groupAr: 'التنقل', groupEn: 'Pages', icon: Bot, keywords: 'bots stockfish tal fischer', action: () => onNavigate('bots') },
      { id: 'nav-review', labelAr: 'التحليل ومراجعة المباريات', labelEn: 'Game Review & Analysis', groupAr: 'التنقل', groupEn: 'Pages', icon: BarChart3, keywords: 'analysis pgn review stockfish', action: () => onNavigate('review') },
      { id: 'nav-chat', labelAr: 'دردشة الأصدقاء', labelEn: 'Friend Chat', groupAr: 'التنقل', groupEn: 'Pages', icon: MessageSquare, keywords: 'chat message dm friends whatsapp', action: () => onNavigate('chat') },
      { id: 'nav-profile', labelAr: 'الملف الشخصي والإعدادات', labelEn: 'Profile & Settings', groupAr: 'التنقل', groupEn: 'Pages', icon: User, keywords: 'profile themes settings account', action: () => onNavigate('profile') },

      // Legends Hub sub-tools
      { id: 'leg-mega50', labelAr: 'خزينة الـ 50 ميزة أسطورية التفاعلية', labelEn: '50 Legendary Tools Vault', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: Sparkles, keywords: '50 mega tools chess960 pomodoro calculator roulette', action: () => onOpenLegendTool('mega50') },
      { id: 'leg-museum', labelAr: 'متحف المباريات الخالدة', labelEn: 'Immortal Games Museum', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: Crown, keywords: 'immortal opera classic museum blindfold', action: () => onOpenLegendTool('museum') },
      { id: 'leg-editor', labelAr: 'محرر الرقعة وباني FEN', labelEn: 'Board Position Editor / FEN', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: Sliders, keywords: 'fen editor board builder setup', action: () => onOpenLegendTool('editor') },
      { id: 'leg-clock', labelAr: 'ساعة البطولة الحقيقية', labelEn: 'IRL Tournament Clock', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: Timer, keywords: 'clock timer irl otb', action: () => onOpenLegendTool('clock') },
      { id: 'leg-fide', labelAr: 'حاسبة تصنيف FIDE', labelEn: 'FIDE Elo Calculator', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: Calculator, keywords: 'fide elo calculator rating', action: () => onOpenLegendTool('fide') },
      { id: 'leg-queens', labelAr: 'لغز الثماني ملكات', labelEn: 'Eight Queens Puzzle', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: Grid, keywords: 'eight 8 queens puzzle', action: () => onOpenLegendTool('queens') },
      { id: 'leg-knight', labelAr: 'تحدي جولة الحصان', labelEn: "Knight's Tour Challenge", groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: Compass, keywords: 'knight tour 64', action: () => onOpenLegendTool('knight') },
      { id: 'leg-iq', labelAr: 'اختبار ذكاء الشطرنج (IQ)', labelEn: 'Chess IQ Quiz', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: Brain, keywords: 'iq quiz test', action: () => onOpenLegendTool('iq') },
      { id: 'leg-routine', labelAr: 'الروتين التدريبي اليومي', labelEn: 'Daily Training Routine', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: CheckSquare, keywords: 'daily routine checklist', action: () => onOpenLegendTool('routine') },
      { id: 'leg-notebook', labelAr: 'دفتر الدراسة الشخصي', labelEn: 'Study Notebook', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: NotebookPen, keywords: 'notes notebook study', action: () => onOpenLegendTool('notebook') },
      { id: 'leg-glossary', labelAr: 'قاموس مصطلحات الشطرنج', labelEn: 'Bilingual Chess Glossary', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: BookA, keywords: 'glossary dictionary terms', action: () => onOpenLegendTool('glossary') },
      { id: 'leg-rules', labelAr: 'القواعد الذهبية للشطرنج', labelEn: 'Golden Rules Cheat-Sheet', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: ScrollText, keywords: 'rules opening endgame tips', action: () => onOpenLegendTool('rules') },
      { id: 'leg-blitz-mate', labelAr: 'سباق كش مات في 1 (60 ث)', labelEn: 'Mate-in-1 Lightning Blitz', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: Zap, keywords: 'mate blitz sprint 60s checkmate', action: () => onOpenLegendTool('blitz-mate') },
      { id: 'leg-organizer', labelAr: 'منظم بطولات النادي (دوري)', labelEn: 'Club Tournament Organizer', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: Trophy, keywords: 'organizer bracket round robin club', action: () => onOpenLegendTool('organizer') },
      { id: 'leg-pgn-lab', labelAr: 'استوديو تنظيف وتصدير PGN', labelEn: 'PGN Cleaner & Exporter Studio', groupAr: 'الأساطير والأدوات', groupEn: 'Legends Tools', icon: FileCode2, keywords: 'pgn clean export download', action: () => onOpenLegendTool('pgn-lab') },

      // Quick actions
      { id: 'act-intro', labelAr: 'إعادة تشغيل الانترو السينمائي', labelEn: 'Replay Cinematic Intro', groupAr: 'إجراءات سريعة', groupEn: 'Quick Actions', icon: Sparkles, keywords: 'intro gta splash video replay', action: onReplayIntro },
      { id: 'act-zen', labelAr: zenMode ? 'إنهاء وضع التركيز (Zen)' : 'تفعيل وضع التركيز (Zen)', labelEn: zenMode ? 'Exit Zen Focus Mode' : 'Enter Zen Focus Mode', groupAr: 'إجراءات سريعة', groupEn: 'Quick Actions', icon: Maximize2, keywords: 'zen fullscreen focus mode', action: onToggleZen },
      { id: 'act-lang', labelAr: 'تغيير اللغة (AR / EN)', labelEn: 'Switch Language (AR / EN)', groupAr: 'إجراءات سريعة', groupEn: 'Quick Actions', icon: Globe, keywords: 'language arabic english rtl ltr', action: onToggleLang },
      ...(onOpenUpgrade
        ? [{ id: 'act-pro', labelAr: 'ترقية إلى اشتراك Pro', labelEn: 'Upgrade to Pro', groupAr: 'إجراءات سريعة', groupEn: 'Quick Actions', icon: Crown, keywords: 'pro upgrade subscription pricing unlock', action: onOpenUpgrade }]
        : []),
    ];

    const featuredBots: CommandItem[] = BOTS.slice(0, 8).map((bot) => ({
      id: `bot-${bot.id}`,
      labelAr: `العب ضد ${bot.nameAr} (${bot.elo})`,
      labelEn: `Play ${bot.nameEn} (${bot.elo})`,
      groupAr: 'مواجهة الأساطير',
      groupEn: 'Challenge Bots',
      icon: Bot,
      keywords: `${bot.nameEn} ${bot.nameAr} ${bot.elo} bot`,
      action: () => onPlayBot(bot),
    }));

    return [...base, ...featuredBots];
  }, [onNavigate, onOpenLegendTool, onPlayBot, onReplayIntro, onToggleZen, onToggleLang, onOpenUpgrade, zenMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.labelAr.toLowerCase().includes(q) ||
        i.labelEn.toLowerCase().includes(q) ||
        i.keywords.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  const runSelected = (item?: CommandItem) => {
    if (!item) return;
    item.action();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center pt-[12vh] px-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#0d0d12] border border-white/15 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/10">
          <Search className="w-5 h-5 text-[#e4e4e7] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runSelected(filtered[activeIdx]);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder={isAr ? 'ابحث عن صفحة، أداة، أو لاعب أسطوري...' : 'Jump to page, tool, or legend bot...'}
            className="flex-1 bg-transparent text-sm text-white placeholder-[#71717a] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 text-[#a1a1aa] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#a1a1aa]">
              {isAr ? 'لا توجد نتائج مطابقة.' : 'No matching commands.'}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => runSelected(item)}
                  className={`w-full text-start px-3 py-2.5 rounded-lg flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active ? 'bg-[#e4e4e7]/25 text-white' : 'text-[#d4d4d8] hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0 text-[#e4e4e7]" />
                    <span className="text-sm font-bold truncate">
                      {isAr ? item.labelAr : item.labelEn}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-[#a1a1aa] shrink-0">
                    {isAr ? item.groupAr : item.groupEn}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 bg-[#09090d] border-t border-white/5 flex items-center justify-between text-[11px] text-[#71717a] font-mono">
          <span>{isAr ? '↑↓ تنقل · Enter اختيار · Esc إغلاق' : '↑↓ Move · Enter Open · Esc Close'}</span>
          <span>Z · {isAr ? 'تركيز' : 'Zen'}</span>
        </div>
      </div>
    </div>
  );
};
