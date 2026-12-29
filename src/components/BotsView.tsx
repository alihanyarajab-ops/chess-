import React, { useMemo, useState } from 'react';
import {
  Bot,
  Swords,
  SlidersHorizontal,
  Search,
  Shuffle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { BOTS } from '../data/bots';
import {
  BotFilterCategory,
  getBotByNumber,
  queryBotsCatalog,
  TOTAL_BOTS,
} from '../data/botGenerator';
import { BotProfile, Language } from '../types/chess';
import { BotAvatar } from './BotAvatar';

interface BotsViewProps {
  lang: Language;
  selectedBotId: string;
  onPlayBot: (bot: BotProfile, customElo?: number) => void;
}

const PAGE_SIZE = 24;

export const BotsView: React.FC<BotsViewProps> = ({
  lang,
  selectedBotId,
  onPlayBot,
}) => {
  const isAr = lang === 'ar';
  const [filter, setFilter] = useState<BotFilterCategory>('all');
  const [search, setSearch] = useState('');
  const [eloBand, setEloBand] = useState<'all' | 'low' | 'mid' | 'high' | 'gm'>('all');
  const [page, setPage] = useState(1);
  const [customElo, setCustomElo] = useState(1500);

  const { minElo, maxElo } = useMemo(() => {
    if (eloBand === 'low') return { minElo: 100, maxElo: 900 };
    if (eloBand === 'mid') return { minElo: 900, maxElo: 1600 };
    if (eloBand === 'high') return { minElo: 1600, maxElo: 2300 };
    if (eloBand === 'gm') return { minElo: 2300, maxElo: 3200 };
    return { minElo: 100, maxElo: 3200 };
  }, [eloBand]);

  const catalog = useMemo(
    () => queryBotsCatalog({ search, filter, minElo, maxElo, page, pageSize: PAGE_SIZE }),
    [search, filter, minElo, maxElo, page]
  );

  const resetPage = () => setPage(1);

  return (
    <div className="w-full max-w-[1200px] mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-10 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
              <Bot className="w-5 h-5 text-[#c9a648]" />
              <span>{isAr ? 'مكتبة 10,000 بوت وأساطير العالم' : '10,000 Bots & World Legends'}</span>
            </h1>
            <span className="text-[11px] font-mono font-extrabold px-2 py-0.5 rounded bg-[#e4e4e7]/20 text-[#f5d98a] border border-[#e4e4e7]/40 tabular-nums">
              {TOTAL_BOTS.toLocaleString('en-US')}
            </span>
          </div>
          <p className="text-xs text-[#a1a1aa] mt-0.5">
            {isAr
              ? 'ابحث بالاسم أو الرقم (#1..#10000) من تصنيف 100 حتى 3200 — تُولّد لحظياً بقوة Stockfish 19 Lite.'
              : 'Search by name or #1..#10000 from 100 to 3200 Elo — powered by Stockfish 19 Lite.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const randId = Math.floor(Math.random() * TOTAL_BOTS) + 1;
            onPlayBot(getBotByNumber(randId));
          }}
          className="px-3.5 py-2 rounded-lg chess-btn-primary text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
        >
          <Shuffle className="w-4 h-4" />
          <span>{isAr ? 'بوت عشوائي الآن' : 'Random Bot'}</span>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="bg-[#0d0d12] rounded-lg p-3.5 border border-white/5 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#a1a1aa] absolute start-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                resetPage();
              }}
              placeholder={isAr ? 'ابحث باسم البوت أو الرقم مثل 5420...' : 'Search bot name or #5420...'}
              className="w-full ps-9 pe-3 py-2 rounded-md bg-[#1d1c1a] border border-white/10 text-xs text-white focus:outline-none focus:border-[#e4e4e7]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#1d1c1a] rounded-lg border border-white/5">
            {(
              [
                { id: 'all', ar: 'الكل (10K)', en: 'All' },
                { id: 'featured', ar: 'المميزون', en: 'Featured' },
                { id: 'arab', ar: 'العرب', en: 'Arabic' },
                { id: 'legend', ar: 'الأساطير', en: 'Legends' },
                { id: 'engine', ar: 'المحرك', en: 'Engine' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  resetPage();
                }}
                className={`px-2.5 py-1.5 rounded text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  filter === tab.id ? 'bg-[#16161c] text-white' : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                {isAr ? tab.ar : tab.en}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', ar: 'كل التصنيفات', en: 'All Elo' },
                { id: 'low', ar: '100–900', en: '100–900' },
                { id: 'mid', ar: '900–1600', en: '900–1600' },
                { id: 'high', ar: '1600–2300', en: '1600–2300' },
                { id: 'gm', ar: '2300–3200', en: '2300–3200' },
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setEloBand(b.id);
                  resetPage();
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer tabular-nums ${
                  eloBand === b.id
                    ? 'bg-[#e4e4e7]/20 border-[#e4e4e7]/50 text-[#f5d98a]'
                    : 'bg-[#1d1c1a] border-white/5 text-[#a1a1aa] hover:text-white'
                }`}
              >
                {isAr ? b.ar : b.en}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#a1a1aa] tabular-nums">
            {isAr
              ? `${catalog.total.toLocaleString('en-US')} نتيجة · صفحة ${catalog.page}/${catalog.totalPages}`
              : `${catalog.total.toLocaleString('en-US')} bots · page ${catalog.page}/${catalog.totalPages}`}
          </span>
        </div>
      </div>

      {/* Custom Stockfish Elo Slider (400 - 3200) */}
      <div className="bg-[#0d0d12] rounded-lg p-4 border border-white/5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-[240px]">
          <SlidersHorizontal className="w-5 h-5 text-[#e4e4e7] shrink-0" />
          <div>
            <div className="text-sm font-extrabold text-white">
              {isAr ? 'تخصيص قوة Stockfish 19 Lite NNUE (400 - 3200)' : 'Custom Stockfish 19 Lite Strength (400 - 3200)'}
            </div>
            <div className="text-xs text-[#a1a1aa]">
              {isAr ? 'اضبط المستوى الذي يناسب تحديك اليوم.' : 'Dial in the exact rating you want to challenge.'}
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-[220px] flex items-center gap-3">
          <input
            type="range"
            min={400}
            max={3200}
            step={50}
            value={customElo}
            onChange={(e) => setCustomElo(Number(e.target.value))}
            aria-label="Custom Stockfish Elo"
            className="flex-1 accent-[#e4e4e7] cursor-pointer"
          />
          <span className="font-mono font-extrabold text-lg text-[#e4e4e7] w-14 text-center tabular-nums">
            {customElo}
          </span>
          <button
            type="button"
            onClick={() => {
              const sf = BOTS.find((b) => b.id === 'stockfish-max') || BOTS[BOTS.length - 1];
              onPlayBot(sf, customElo);
            }}
            className="px-4 py-2 rounded-md chess-btn-primary text-xs font-extrabold whitespace-nowrap cursor-pointer"
          >
            {isAr ? 'تحدَّ الآن' : 'Challenge'}
          </button>
        </div>
      </div>

      {/* Paginated Bots Grid */}
      {catalog.items.length === 0 ? (
        <div className="bg-[#0d0d12] rounded-lg p-10 text-center text-sm text-[#a1a1aa] border border-white/5">
          {isAr ? 'لا توجد بوتات مطابقة للبحث.' : 'No matching bots found.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {catalog.items.map((bot) => {
            const isSelected = bot.id === selectedBotId;
            return (
              <div
                key={bot.id}
                className={`bg-[#0d0d12] rounded-lg p-4 border flex flex-col justify-between gap-4 transition-colors ${
                  isSelected ? 'border-[#e4e4e7]' : 'border-white/5 hover:border-white/15'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <BotAvatar bot={bot} size="lg" />
                      <div className="min-w-0">
                        <h2 className="text-base font-extrabold text-white truncate">
                          {isAr ? bot.nameAr : bot.nameEn}
                        </h2>
                        <div className="text-xs text-[#a1a1aa]">
                          {isAr ? bot.titleAr : bot.titleEn}
                        </div>
                        <div className="text-xs font-mono font-bold text-[#e4e4e7] tabular-nums mt-0.5">
                          {bot.elo} Elo · {isAr ? bot.styleTagAr : bot.styleTagEn}
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-[#a1a1aa]">
                    {isAr ? bot.bioAr : bot.bioEn}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onPlayBot(bot)}
                  className="w-full py-2.5 rounded-md chess-btn-primary text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span className="truncate">{isAr ? `العب ضد ${bot.nameAr}` : `Play ${bot.nameEn}`}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {catalog.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={catalog.page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3.5 py-2 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            <span>{isAr ? 'السابق' : 'Prev'}</span>
          </button>
          <span className="px-3 py-2 rounded-md bg-[#0d0d12] border border-white/10 text-xs font-mono font-bold text-white tabular-nums">
            {catalog.page} / {catalog.totalPages}
          </span>
          <button
            type="button"
            disabled={catalog.page >= catalog.totalPages}
            onClick={() => setPage((p) => Math.min(catalog.totalPages, p + 1))}
            className="px-3.5 py-2 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <span>{isAr ? 'التالي' : 'Next'}</span>
            {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      )}
    </div>
  );
};
