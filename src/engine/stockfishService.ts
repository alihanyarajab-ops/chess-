import { Chess } from 'chess.js';
import {
  EngineEvalResult,
  GameReviewSummary,
  MoveClassification,
  MoveRecord,
} from '../types/chess';
import { detectOpening } from '../data/openings';
import { chooseBotMoveFallback, evaluatePositionFallback } from './fallbackEngine';
import { generateInstantCommentary } from './commentator';
import { isMobileDevice } from '../utils/device';
import { parsePgnAnnotations } from '../utils/pgnAnnotations';

interface StockfishSource {
  id: string;
  label: string;
  jsUrl: string;
  wasmUrl?: string;
  sameOrigin?: boolean;
  fetchTimeoutMs?: number;
  initTimeoutMs?: number;
}

const STOCKFISH_SOURCES: StockfishSource[] = [
  {
    id: 'sf19-lite-local',
    label: 'Stockfish 19 Lite',
    jsUrl: '/stockfish/stockfish-19-lite-single.js',
    wasmUrl: '/stockfish/stockfish-19-lite-single.wasm',
    sameOrigin: true,
    initTimeoutMs: 8000,
  },
  {
    id: 'sf19-lite-unpkg',
    label: 'Stockfish 19 Lite',
    jsUrl: 'https://unpkg.com/stockfish@19.0.2/bin/stockfish-19-lite-single.js',
    wasmUrl: 'https://unpkg.com/stockfish@19.0.2/bin/stockfish-19-lite-single.wasm',
    fetchTimeoutMs: 8000,
    initTimeoutMs: 9000,
  },
  {
    id: 'sf10-jsdelivr',
    label: 'Stockfish 10',
    jsUrl: 'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js',
    fetchTimeoutMs: 5500,
    initTimeoutMs: 4500,
  },
  {
    id: 'sf10-cdnjs',
    label: 'Stockfish 10',
    jsUrl: 'https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js',
    fetchTimeoutMs: 5500,
    initTimeoutMs: 4500,
  },
];

type PendingRequest = {
  fen: string;
  turn: 'w' | 'b';
  resolve: (res: EngineEvalResult) => void;
  timer: ReturnType<typeof setTimeout>;
  bestCp: number;
  bestMate: number | null;
  bestWdl?: [number, number, number];
  bestDepth: number;
  bestPv: string[];
  lines: Map<number, { cp: number; mate: number | null; wdl?: [number, number, number]; pv: string[] }>;
};

const MAX_EVAL_CACHE = 320;

class StockfishManager {
  private worker: Worker | null = null;
  private status: 'idle' | 'loading' | 'ready' | 'fallback' = 'idle';
  private engineName = 'Stockfish 19 Lite';
  private pending: PendingRequest | null = null;
  private listeners = new Set<(status: 'idle' | 'loading' | 'ready' | 'fallback') => void>();
  private evalCache = new Map<string, EngineEvalResult>();
  private supportsLimitStrength = false;
  private currentLimitElo: number | null = null;
  private currentMultiPv = 3;
  private awaitingReady = false;
  private readyWaiters: Array<() => void> = [];

  public getStatus() {
    return this.status;
  }

  public getEngineName() {
    return this.engineName;
  }

  public subscribe(cb: (status: 'idle' | 'loading' | 'ready' | 'fallback') => void) {
    this.listeners.add(cb);
    cb(this.status);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private setStatus(s: 'idle' | 'loading' | 'ready' | 'fallback') {
    this.status = s;
    this.listeners.forEach((cb) => cb(s));
  }

  private normalizeFenKey(fen: string): string {
    return fen.split(' ').slice(0, 4).join(' ');
  }

  private cacheResult(fen: string, res: EngineEvalResult) {
    if (res.source !== 'stockfish' || res.depth < 4) return;
    const key = this.normalizeFenKey(fen);
    const existing = this.evalCache.get(key);
    if (existing && existing.depth > res.depth) return;
    if (this.evalCache.size >= MAX_EVAL_CACHE) {
      const oldest = this.evalCache.keys().next().value;
      if (oldest) this.evalCache.delete(oldest);
    }
    this.evalCache.set(key, res);
  }

  private setStrengthMode(elo: number | null) {
    if (!this.worker || !this.supportsLimitStrength) return;
    if (elo === this.currentLimitElo) return;
    try {
      if (elo !== null && elo < 2800) {
        const clamped = Math.max(1320, Math.min(2750, Math.round(elo)));
        this.worker.postMessage('setoption name UCI_LimitStrength value true');
        this.worker.postMessage(`setoption name UCI_Elo value ${clamped}`);
        this.currentLimitElo = clamped;
      } else {
        this.worker.postMessage('setoption name UCI_LimitStrength value false');
        this.currentLimitElo = null;
      }
    } catch {
      // ignore
    }
  }

  private setMultiPv(count: number) {
    if (!this.worker || this.currentMultiPv === count) return;
    try {
      this.worker.postMessage(`setoption name MultiPV value ${count}`);
      this.currentMultiPv = count;
    } catch {
      // ignore
    }
  }

  public async init(): Promise<boolean> {
    if (this.status === 'ready') return true;
    if (this.status === 'fallback') return false;
    if (this.status === 'loading') return false;

    this.setStatus('loading');

    const mobile = isMobileDevice();
    for (const source of STOCKFISH_SOURCES) {
      let blobUrl: string | null = null;
      let worker: Worker | null = null;
      try {
        if (source.sameOrigin) {
          worker = new Worker(source.jsUrl);
        } else {
          const res = await Promise.race([
            fetch(source.jsUrl),
            new Promise<Response>((_, reject) =>
              setTimeout(() => reject(new Error('timeout')), source.fetchTimeoutMs ?? 6000)
            ),
          ]);
          if (!res.ok) continue;
          let scriptText = await res.text();
          if (!scriptText || scriptText.length < 10000) continue;

          let workerCode = scriptText;
          if (source.wasmUrl) {
            const wasmUrlLiteral = JSON.stringify(source.wasmUrl);
            scriptText = scriptText
              .replace(/stockfish-19-lite-single\.wasm/g, source.wasmUrl)
              .replace(/stockfish\.wasm/g, source.wasmUrl);
            workerCode = `self.Module = Object.assign(self.Module || {}, { locateFile: function(path) { return path && path.endsWith('.wasm') ? ${wasmUrlLiteral} : path; } });\n${scriptText}`;
          }

          const blob = new Blob([workerCode], { type: 'application/javascript' });
          blobUrl = URL.createObjectURL(blob);
          worker = new Worker(blobUrl);
        }

        let detectedName = source.label;
        let detectedLimitStrength = false;
        let detectedShowWdl = false;
        const ok = await new Promise<boolean>((resolve) => {
          const timer = setTimeout(() => resolve(false), source.initTimeoutMs ?? 6500);
          worker!.onmessage = (e) => {
            const msg = typeof e.data === 'string' ? e.data : '';
            if (msg.startsWith('id name ')) {
              const rawName = msg.slice(8).trim();
              if (/stockfish\s*19/i.test(rawName)) {
                detectedName = 'Stockfish 19 Lite';
              } else if (/stockfish\s*18/i.test(rawName)) detectedName = 'Stockfish 18';
              else if (/stockfish\s*17/i.test(rawName)) detectedName = 'Stockfish 17';
              else if (/stockfish\s*10/i.test(rawName)) detectedName = 'Stockfish 10';
              else if (rawName) detectedName = rawName.split(/\s+/).slice(0, 2).join(' ');
            }
            if (msg.includes('option name UCI_LimitStrength')) detectedLimitStrength = true;
            if (msg.includes('option name UCI_ShowWDL')) detectedShowWdl = true;
            if (msg.includes('uciok')) {
              clearTimeout(timer);
              resolve(true);
            }
          };
          worker!.onerror = () => {
            clearTimeout(timer);
            resolve(false);
          };
          worker!.postMessage('uci');
        });

        if (ok && worker) {
          this.worker = worker;
          this.engineName = detectedName;
          this.supportsLimitStrength = detectedLimitStrength;
          this.attachHandlers(worker);
          const defaultMultiPv = mobile ? 2 : 3;
          this.currentMultiPv = defaultMultiPv;
          worker.postMessage(`setoption name Hash value ${mobile ? 32 : 96}`);
          worker.postMessage(`setoption name MultiPV value ${defaultMultiPv}`);
          worker.postMessage('setoption name Move Overhead value 20');
          if (detectedShowWdl) {
            worker.postMessage('setoption name UCI_ShowWDL value true');
          }
          if (detectedLimitStrength) {
            worker.postMessage('setoption name UCI_LimitStrength value false');
          }
          worker.postMessage('isready');
          this.setStatus('ready');
          return true;
        }
        worker?.terminate();
        if (blobUrl) URL.revokeObjectURL(blobUrl);
      } catch {
        worker?.terminate();
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        // Try next source (Local Stockfish 19 Lite -> unpkg Stockfish 19 Lite -> Stockfish 10 -> built-in)
      }
    }

    this.engineName = 'ArabChess Pro Engine';
    this.setStatus('fallback');
    return false;
  }

  private waitForEngineReady(timeoutMs = 1500): Promise<void> {
    if (!this.worker || !this.awaitingReady) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        this.awaitingReady = false;
        const idx = this.readyWaiters.indexOf(onReady);
        if (idx >= 0) this.readyWaiters.splice(idx, 1);
        resolve();
      }, timeoutMs);
      const onReady = () => {
        clearTimeout(timer);
        resolve();
      };
      this.readyWaiters.push(onReady);
    });
  }

  private attachHandlers(worker: Worker) {
    worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : '';

      if (line === 'readyok') {
        this.awaitingReady = false;
        const waiters = this.readyWaiters.splice(0, this.readyWaiters.length);
        waiters.forEach((fn) => fn());
        return;
      }

      // Discard any trailing info/bestmove lines from a cancelled search until readyok arrives
      if (this.awaitingReady) return;

      const req = this.pending;
      if (!req) return;

      if (line.startsWith('info ') && line.includes(' pv ') && line.includes(' score ')) {
        const depthMatch = line.match(/\bdepth (\d+)/);
        const multipvMatch = line.match(/\bmultipv (\d+)/);
        const cpMatch = line.match(/\bscore cp (-?\d+)/);
        const mateMatch = line.match(/\bscore mate (-?\d+)/);
        const wdlMatch = line.match(/\bwdl (\d+) (\d+) (\d+)/);
        const pvMatch = line.match(/\bpv (.+)$/);

        const depth = depthMatch ? parseInt(depthMatch[1], 10) : 1;
        const multipv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;
        const pv = pvMatch ? pvMatch[1].trim().split(/\s+/).slice(0, 10) : [];

        // Skip bound-only fail-high/fail-low info lines when exact score isn't known
        if (line.includes(' lowerbound ') || line.includes(' upperbound ')) return;

        const sign = req.turn === 'w' ? 1 : -1;
        let cp = 0;
        let mate: number | null = null;
        if (mateMatch) {
          mate = parseInt(mateMatch[1], 10) * sign;
          cp = mate > 0 ? 9900 : -9900;
        } else if (cpMatch) {
          cp = parseInt(cpMatch[1], 10) * sign;
        }

        let wdl: [number, number, number] | undefined;
        if (wdlMatch) {
          const w = parseInt(wdlMatch[1], 10);
          const d = parseInt(wdlMatch[2], 10);
          const l = parseInt(wdlMatch[3], 10);
          wdl = req.turn === 'w' ? [w, d, l] : [l, d, w];
        }

        req.lines.set(multipv, { cp, mate, wdl, pv });
        if (multipv === 1 && depth >= req.bestDepth) {
          req.bestDepth = depth;
          req.bestCp = cp;
          req.bestMate = mate;
          req.bestWdl = wdl;
          req.bestPv = pv;
        }
      } else if (line.startsWith('bestmove ')) {
        clearTimeout(req.timer);
        const parts = line.split(/\s+/);
        const bestMoveUci = parts[1] && parts[1] !== '(none)' ? parts[1] : req.bestPv[0] || null;
        const linesArr = Array.from(req.lines.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([multipv, data]) => ({ multipv, ...data }));

        const result: EngineEvalResult = {
          cp: req.bestCp,
          mate: req.bestMate,
          wdl: req.bestWdl,
          bestMoveUci,
          pv: req.bestPv.length ? req.bestPv : bestMoveUci ? [bestMoveUci] : [],
          depth: req.bestDepth,
          source: 'stockfish',
          lines: linesArr,
        };

        this.pending = null;
        if (this.currentLimitElo === null && req.bestDepth >= 4) {
          this.cacheResult(req.fen, result);
        }
        req.resolve(result);
      }
    };
  }

  public async evaluate(
    fen: string,
    depth = 13,
    moveTimeMs = 520,
    options?: { bypassCache?: boolean; limitElo?: number | null }
  ): Promise<EngineEvalResult> {
    if (this.status === 'idle') {
      void this.init();
    }

    const useCache = !options?.bypassCache && (options?.limitElo == null || options.limitElo >= 2800);
    if (useCache) {
      const cached = this.evalCache.get(this.normalizeFenKey(fen));
      if (cached && cached.source === 'stockfish' && cached.depth >= depth) {
        return cached;
      }
    }

    if (this.status !== 'ready' || !this.worker) {
      const fallbackDepth = isMobileDevice() ? 2 : depth >= 10 ? 4 : 3;
      const budget = isMobileDevice() ? 120 : 200;
      return evaluatePositionFallback(fen, fallbackDepth, isMobileDevice() ? 2 : 3, budget);
    }

    const chess = new Chess(fen);
    if (chess.isGameOver()) {
      return evaluatePositionFallback(fen, 1, 1, 60);
    }

    if (this.pending) {
      const prev = this.pending;
      clearTimeout(prev.timer);
      this.pending = null;
      this.awaitingReady = true;
      try {
        this.worker.postMessage('stop');
        this.worker.postMessage('isready');
      } catch {
        this.awaitingReady = false;
      }
      // Preserve last Stockfish line if available
      if (prev.bestPv.length) {
        prev.resolve({
          cp: prev.bestCp,
          mate: prev.bestMate,
          wdl: prev.bestWdl,
          bestMoveUci: prev.bestPv[0],
          pv: prev.bestPv,
          depth: prev.bestDepth,
          source: 'stockfish',
          lines: Array.from(prev.lines.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([multipv, data]) => ({ multipv, ...data })),
        });
      } else {
        prev.resolve(evaluatePositionFallback(prev.fen, 2, 2, 90));
      }
    }

    // Strictly wait for readyok so zero stale info/bestmove lines ever contaminate this FEN
    if (this.awaitingReady) {
      await this.waitForEngineReady(1500);
    }

    this.setStrengthMode(options?.limitElo ?? null);
    this.setMultiPv(isMobileDevice() ? 2 : 3);

    return new Promise<EngineEvalResult>((resolve) => {
      const turn = chess.turn();
      const timer = setTimeout(() => {
        if (this.pending) {
          this.awaitingReady = true;
          try {
            this.worker?.postMessage('stop');
            this.worker?.postMessage('isready');
          } catch {
            this.awaitingReady = false;
          }
          const req = this.pending;
          this.pending = null;
          if (req.bestPv.length) {
            const res: EngineEvalResult = {
              cp: req.bestCp,
              mate: req.bestMate,
              wdl: req.bestWdl,
              bestMoveUci: req.bestPv[0],
              pv: req.bestPv,
              depth: req.bestDepth,
              source: 'stockfish',
              lines: Array.from(req.lines.entries())
                .sort((a, b) => a[0] - b[0])
                .map(([multipv, data]) => ({ multipv, ...data })),
            };
            if (useCache && req.bestDepth >= 4) this.cacheResult(req.fen, res);
            resolve(res);
          } else {
            resolve(evaluatePositionFallback(fen, 3, 2, 160));
          }
        }
      }, moveTimeMs + 1600);

      this.pending = {
        fen,
        turn,
        resolve,
        timer,
        bestCp: 0,
        bestMate: null,
        bestWdl: undefined,
        bestDepth: 0,
        bestPv: [],
        lines: new Map(),
      };

      this.worker!.postMessage(`position fen ${fen}`);
      this.worker!.postMessage(
        `go depth ${Math.min(20, Math.max(6, depth))} movetime ${moveTimeMs}`
      );
    });
  }

  public async getBestMove(fen: string, elo: number, randomness: number): Promise<string | null> {
    if (this.status === 'idle') {
      void this.init();
    }

    if (this.status !== 'ready' || !this.worker) {
      return chooseBotMoveFallback(fen, elo, randomness);
    }

    const mobile = isMobileDevice();
    const useUciLimit = this.supportsLimitStrength && elo >= 1320 && elo < 2800;

    const depth = mobile
      ? elo >= 2500 ? 9 : elo >= 1800 ? 6 : 4
      : elo >= 2800 ? 16 : elo >= 2300 ? 13 : elo >= 1700 ? 9 : 6;
    const moveTime = mobile
      ? elo >= 2500 ? 420 : 220
      : elo >= 2800 ? 1150 : elo >= 2200 ? 680 : 360;

    const result = await this.evaluate(fen, depth, moveTime, {
      bypassCache: true,
      limitElo: useUciLimit ? elo : null,
    });

    if (!useUciLimit && randomness > 0 && Math.random() < randomness && result.lines && result.lines.length > 1) {
      const idx = result.lines.length > 2 && elo < 1200 && Math.random() < 0.4 ? 2 : 1;
      return result.lines[idx]?.pv[0] || result.lines[1].pv[0] || result.bestMoveUci;
    }
    return result.bestMoveUci || chooseBotMoveFallback(fen, elo, randomness);
  }
}

export const stockfishService = new StockfishManager();

/**
 * Chess.com Expected Points / Win-Probability curve (0..1) from White centipawns,
 * preferring real Stockfish 19 WDL probabilities when available.
 */
export function cpToWinProbability(
  cp: number,
  mate: number | null = null,
  wdl?: [number, number, number]
): number {
  if (mate !== null) return mate > 0 ? 1 : 0;
  if (wdl && wdl.length === 3) {
    const total = wdl[0] + wdl[1] + wdl[2];
    if (total > 0) {
      return (wdl[0] + 0.5 * wdl[1]) / total;
    }
  }
  const clamped = Math.max(-1200, Math.min(1200, cp));
  return 1 / (1 + Math.exp(-0.00368208 * clamped));
}

export function classifyMove(
  prevEvalCpWhite: number,
  afterEvalCpWhite: number,
  moverColor: 'w' | 'b',
  playedUci: string,
  bestUci: string | null | undefined,
  isBook: boolean,
  isCaptureSacrifice: boolean,
  mateBefore: number | null,
  mateAfter: number | null,
  secondBestCpWhite?: number | null,
  prevOpponentWasError = false,
  wdlBefore?: [number, number, number],
  wdlAfter?: [number, number, number],
  secondBestMateWhite?: number | null
): { classification: MoveClassification; cpLoss: number; winProbLossPct: number } {
  if (isBook) {
    return { classification: 'book', cpLoss: 0, winProbLossPct: 0 };
  }

  const isTopMove = Boolean(bestUci && playedUci === bestUci);
  const prevPerspective = moverColor === 'w' ? prevEvalCpWhite : -prevEvalCpWhite;
  const afterPerspective = moverColor === 'w' ? afterEvalCpWhite : -afterEvalCpWhite;
  const rawCpLoss = Math.max(0, prevPerspective - afterPerspective);
  const cpLoss = isTopMove ? 0 : rawCpLoss;

  // Use real Stockfish 19 WDL probabilities when both positions report WDL, else Chess.com sigmoid
  const useWdl = Boolean(wdlBefore && wdlAfter);
  const prevWinWhite = cpToWinProbability(prevEvalCpWhite, mateBefore, useWdl ? wdlBefore : undefined);
  const afterWinWhite = cpToWinProbability(afterEvalCpWhite, mateAfter, useWdl ? wdlAfter : undefined);
  const prevWin = moverColor === 'w' ? prevWinWhite : 1 - prevWinWhite;
  const afterWin = moverColor === 'w' ? afterWinWhite : 1 - afterWinWhite;
  const expectedLoss = isTopMove ? 0 : Math.max(0, prevWin - afterWin);
  const winProbLossPct = Math.round(expectedLoss * 1000) / 10;

  const moverHasMateAfter =
    mateAfter !== null && ((moverColor === 'w' && mateAfter > 0) || (moverColor === 'b' && mateAfter < 0));
  const moverHadMateBefore =
    mateBefore !== null && ((moverColor === 'w' && mateBefore > 0) || (moverColor === 'b' && mateBefore < 0));
  const isMateInOne = mateAfter !== null && Math.abs(mateAfter) === 1;

  // 1. Forced mate delivered or kept
  if (moverHasMateAfter) {
    if (isCaptureSacrifice && !isMateInOne && (!moverHadMateBefore || expectedLoss <= 0.02)) {
      return { classification: 'brilliant', cpLoss: 0, winProbLossPct: 0 };
    }
    if (isTopMove || expectedLoss <= 0.005) {
      return { classification: 'best', cpLoss: 0, winProbLossPct: 0 };
    }
    return { classification: 'great', cpLoss: 0, winProbLossPct: 0 };
  }

  // 2. Brilliant (!!): strict Chess.com rule — true piece sacrifice, best/near-best (<=2% EP loss),
  //    not already overwhelmingly winning (< 0.92 EP), and maintains at least ~equality (>= 0.48 EP).
  if (
    isCaptureSacrifice &&
    (isTopMove || expectedLoss <= 0.02) &&
    afterWin >= 0.48 &&
    prevWin < 0.92
  ) {
    return { classification: 'brilliant', cpLoss: isTopMove ? 0 : Math.min(cpLoss, 15), winProbLossPct };
  }

  // 3. Miss: threw away a forced mate OR a decisive winning advantage / opponent's blunder
  if (moverHadMateBefore && !moverHasMateAfter && expectedLoss >= 0.12) {
    return { classification: 'miss', cpLoss: Math.max(cpLoss, 250), winProbLossPct: Math.max(winProbLossPct, 12) };
  }
  if (
    expectedLoss >= 0.18 &&
    (prevOpponentWasError || (prevWin >= 0.72 && afterWin <= 0.54))
  ) {
    return { classification: 'miss', cpLoss, winProbLossPct };
  }

  // 4. Great (!): only good move (gap >= 0.14 EP over 2nd best) or key turning point
  let isOnlyGoodMove = false;
  if (typeof secondBestCpWhite === 'number' && Number.isFinite(secondBestCpWhite)) {
    const secondWinWhite = cpToWinProbability(secondBestCpWhite, secondBestMateWhite ?? null);
    const secondWin = moverColor === 'w' ? secondWinWhite : 1 - secondWinWhite;
    if (prevWin - secondWin >= 0.14 && (isTopMove || expectedLoss <= 0.02)) {
      isOnlyGoodMove = true;
    }
  }
  const isTurningPoint = prevWin <= 0.52 && afterWin >= 0.65 && (isTopMove || expectedLoss <= 0.02);
  if ((isTopMove || expectedLoss <= 0.02) && (isOnlyGoodMove || isTurningPoint)) {
    return { classification: 'great', cpLoss, winProbLossPct };
  }

  // 5. Standard Chess.com Expected Points ladder
  if (isTopMove || expectedLoss <= 0.005) {
    return { classification: 'best', cpLoss: 0, winProbLossPct: 0 };
  }
  if (expectedLoss <= 0.02) return { classification: 'excellent', cpLoss, winProbLossPct };
  if (expectedLoss <= 0.05) return { classification: 'good', cpLoss, winProbLossPct };
  if (expectedLoss <= 0.10) return { classification: 'inaccuracy', cpLoss, winProbLossPct };
  if (expectedLoss <= 0.20) return { classification: 'mistake', cpLoss, winProbLossPct };
  return { classification: 'blunder', cpLoss, winProbLossPct };
}

export function uciLineToSan(startFen: string, uciMoves: string[]): string[] {
  const chess = new Chess(startFen);
  const sans: string[] = [];
  for (const uci of uciMoves) {
    if (!uci || uci.length < 4) break;
    try {
      const m = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!m) break;
      sans.push(m.san);
    } catch {
      break;
    }
  }
  return sans;
}

export function computeAccuracyFromWinLosses(winLossesPct: number[]): number {
  if (!winLossesPct.length) return 100;
  const moveAccs = winLossesPct.map((lossPct) => {
    const acc = 103.1668 * Math.exp(-0.04354 * Math.max(0, lossPct)) - 3.1669;
    return Math.max(0, Math.min(100, acc));
  });
  const avg = moveAccs.reduce((a, b) => a + b, 0) / moveAccs.length;
  return Math.round(avg * 10) / 10;
}

export function computeAccuracyFromLosses(losses: number[]): number {
  if (!losses.length) return 100;
  const moveAccs = losses.map((loss) => {
    const acc = 103.1668 * Math.exp(-0.0042 * loss) - 3.1669;
    return Math.max(12, Math.min(100, acc));
  });
  const avg = moveAccs.reduce((a, b) => a + b, 0) / moveAccs.length;
  return Math.round(avg * 10) / 10;
}

export function estimatePerformanceElo(
  accuracy: number,
  avgCpLoss: number,
  sampleMoves = 20
): number {
  const safeAcpl = Math.max(0, Math.min(400, avgCpLoss));
  const fromAcpl = 2900 * Math.exp(-0.0112 * safeAcpl) + 120;
  const fromAcc = 100 + Math.pow(Math.max(0, Math.min(100, accuracy)) / 100, 1.55) * 2650;
  const rawEstimate = 0.65 * fromAcpl + 0.35 * fromAcc;

  const confidence = Math.min(1, Math.max(0.25, sampleMoves / 12));
  const baseline = 1100;
  const damped = baseline + (rawEstimate - baseline) * confidence;
  return Math.max(100, Math.min(3150, Math.round(damped / 10) * 10));
}

function emptyCounts(): Record<MoveClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
}

const SAC_VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

function isForcedMateInTwo(fenAfterMoverMove: string): boolean {
  try {
    const pos = new Chess(fenAfterMoverMove);
    if (pos.isCheckmate()) return false;
    const replies = pos.moves({ verbose: true });
    if (!replies.length || replies.length > 6) return false;
    for (const r of replies) {
      pos.move(r);
      const nextMoves = pos.moves({ verbose: true });
      let foundMate = false;
      for (const nm of nextMoves) {
        pos.move(nm);
        if (pos.isCheckmate()) {
          foundMate = true;
          pos.undo();
          break;
        }
        pos.undo();
      }
      pos.undo();
      if (!foundMate) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function isRealPieceSacrifice(
  fenBefore: string,
  replay: Chess,
  applied: { piece: string; to: string; from: string; color: 'w' | 'b'; captured?: string }
): boolean {
  const enemy = applied.color === 'w' ? 'b' : 'w';
  const capturedVal = applied.captured ? SAC_VAL[applied.captured] || 0 : 0;
  const enemyMoves = replay.moves({ verbose: true });

  // Case A: The moved piece itself (N/B/R/Q) is offered for a net material loss
  if (['q', 'r', 'b', 'n'].includes(applied.piece)) {
    const pieceVal = SAC_VAL[applied.piece];
    if (capturedVal < pieceVal) {
      const capturesOnTarget = enemyMoves.filter((em) => em.to === applied.to);
      if (capturesOnTarget.length > 0) {
        const lowestAttackerVal = Math.min(
          ...capturesOnTarget.map((em) => SAC_VAL[em.piece] || 100)
        );
        const defended = replay.isAttacked(applied.to as never, applied.color);
        if (!defended || lowestAttackerVal < pieceVal) {
          return true;
        }
      }
    }
  }

  // Case B: This move newly leaves another piece (N/B/R/Q) hanging for a net material loss (e.g. Legal's Mate Nxe5 exposing Qd1)
  try {
    const beforeBoard = new Chess(fenBefore);
    for (const em of enemyMoves) {
      if (em.to === applied.to) continue;
      if (!em.captured || !['q', 'r', 'b', 'n'].includes(em.captured)) continue;
      const victimVal = SAC_VAL[em.captured] || 0;
      const attackerVal = SAC_VAL[em.piece] || 0;
      if (capturedVal >= victimVal) continue;
      const victimDefended = replay.isAttacked(em.to as never, applied.color);
      const isNetOffer = !victimDefended || attackerVal < victimVal;
      if (!isNetOffer) continue;
      // Only treat as a deliberate sacrifice if that exact attacker couldn't safely grab it before
      const wasAttackedBefore = beforeBoard.isAttacked(em.to as never, enemy);
      const wasDefendedBefore = beforeBoard.isAttacked(em.to as never, applied.color);
      if (!wasAttackedBefore || (wasDefendedBefore && !victimDefended)) {
        return true;
      }
    }
  } catch {
    // ignore malformed fenBefore
  }

  return false;
}

export async function analyzeFullGamePgn(
  pgn: string,
  onProgress?: (current: number, total: number) => void
): Promise<GameReviewSummary> {
  if (stockfishService.getStatus() === 'idle' || stockfishService.getStatus() === 'loading') {
    await stockfishService.init();
  }

  const loader = new Chess();
  loader.loadPgn(pgn);
  const rawHistory = loader.history({ verbose: true });
  const explicitAnnotations = parsePgnAnnotations(pgn);

  const replay = new Chess();
  const analyzed: MoveRecord[] = [];
  const lossesW: number[] = [];
  const lossesB: number[] = [];
  const winLossesW: number[] = [];
  const winLossesB: number[] = [];
  const countsWhite = emptyCounts();
  const countsBlack = emptyCounts();

  const mobile = isMobileDevice();
  const revDepth = mobile ? 8 : 13;
  const revTime = mobile ? 200 : 420;
  let prevEval = await stockfishService.evaluate(replay.fen(), revDepth, revTime);
  let prevOpponentWasError = false;
  const sansSoFar: string[] = [];

  for (let i = 0; i < rawHistory.length; i++) {
    if (mobile) {
      await new Promise<void>((res) => setTimeout(res, 0));
    }
    const m = rawHistory[i];
    const fenBefore = replay.fen();
    const bestUciBefore = prevEval.bestMoveUci;
    const secondLine = prevEval.lines?.find((l) => l.multipv === 2);
    const secondBestCpBefore = secondLine?.cp ?? null;
    const secondBestMateBefore = secondLine?.mate ?? null;
    const bestSanList = bestUciBefore
      ? uciLineToSan(fenBefore, prevEval.pv.length ? prevEval.pv : [bestUciBefore])
      : [];

    const applied = replay.move(m);
    const fenAfter = replay.fen();
    sansSoFar.push(applied.san);

    const opening = detectOpening(sansSoFar);
    const isBook = !!opening && i < opening.moves.length;

    let afterEvalRaw: EngineEvalResult;
    if (replay.isCheckmate()) {
      afterEvalRaw = {
        cp: applied.color === 'w' ? 9900 : -9900,
        mate: applied.color === 'w' ? 1 : -1,
        bestMoveUci: null,
        pv: [],
        depth: revDepth,
        source: prevEval.source,
        lines: [],
      };
    } else if (replay.isDraw() || replay.isStalemate()) {
      afterEvalRaw = {
        cp: 0,
        mate: null,
        wdl: [0, 1000, 0],
        bestMoveUci: null,
        pv: [],
        depth: revDepth,
        source: prevEval.source,
        lines: [],
      };
    } else {
      afterEvalRaw = await stockfishService.evaluate(fenAfter, revDepth, revTime);
    }

    const forcedMate2 = !replay.isCheckmate() && isForcedMateInTwo(fenAfter);
    const isSacrifice = isRealPieceSacrifice(fenBefore, replay, applied);

    const effectiveAfterCp = forcedMate2
      ? applied.color === 'w'
        ? 9900
        : -9900
      : afterEvalRaw.cp;
    const effectiveAfterMate = forcedMate2
      ? applied.color === 'w'
        ? 2
        : -2
      : afterEvalRaw.mate;

    let { classification, cpLoss, winProbLossPct } = classifyMove(
      prevEval.cp,
      effectiveAfterCp,
      applied.color,
      `${applied.from}${applied.to}${applied.promotion || ''}`,
      bestUciBefore,
      isBook,
      isSacrifice,
      prevEval.mate,
      effectiveAfterMate,
      secondBestCpBefore,
      prevOpponentWasError,
      prevEval.wdl,
      afterEvalRaw.wdl,
      secondBestMateBefore
    );

    // Only honor PGN !! annotation if engine confirms it is NOT a mistake/blunder (win prob loss <= 3%)
    const explicit = explicitAnnotations[i + 1];
    if (explicit === 'brilliant' && winProbLossPct <= 3 && isSacrifice) {
      classification = 'brilliant';
      cpLoss = 0;
      winProbLossPct = 0;
    } else if (explicit === 'great' && classification !== 'brilliant' && winProbLossPct <= 2) {
      classification = 'great';
    }

    prevOpponentWasError =
      classification === 'mistake' || classification === 'blunder' || classification === 'miss';

    const afterEval = {
      ...afterEvalRaw,
      cp: effectiveAfterCp,
      mate: effectiveAfterMate,
    };

    if (applied.color === 'w') {
      countsWhite[classification]++;
      if (!isBook) {
        lossesW.push(cpLoss);
        winLossesW.push(winProbLossPct);
      }
    } else {
      countsBlack[classification]++;
      if (!isBook) {
        lossesB.push(cpLoss);
        winLossesB.push(winProbLossPct);
      }
    }

    const commentary = generateInstantCommentary({
      fenBefore,
      fenAfter,
      san: applied.san,
      piece: applied.piece,
      captured: applied.captured,
      color: applied.color,
      evalBeforeCp: prevEval.cp,
      evalAfterCp: afterEval.cp,
      mateIn: afterEval.mate,
      classification,
      openingNameAr: opening?.nameAr,
      openingNameEn: opening?.nameEn,
      bestMoveSan: bestSanList[0],
      moveNumber: Math.floor(i / 2) + 1,
      style: 'derradji',
    });

    analyzed.push({
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      color: applied.color,
      san: applied.san,
      from: applied.from,
      to: applied.to,
      uci: `${applied.from}${applied.to}${applied.promotion || ''}`,
      piece: applied.piece,
      captured: applied.captured,
      promotion: applied.promotion,
      fenBefore,
      fenAfter,
      evalCp: afterEval.cp,
      mateIn: afterEval.mate,
      classification,
      bestMoveUci: bestUciBefore || undefined,
      bestMoveSan: bestSanList[0],
      pvLine: bestSanList,
      openingName: opening?.nameAr,
      cpLoss,
      commentAr: commentary.textAr,
      commentEn: commentary.textEn,
      coachAr: commentary.coachAr,
      coachEn: commentary.coachEn,
    });

    prevEval = afterEval;
    onProgress?.(i + 1, rawHistory.length);
  }

  const accW = computeAccuracyFromWinLosses(winLossesW);
  const accB = computeAccuracyFromWinLosses(winLossesB);
  const avgLossW = lossesW.length ? lossesW.reduce((a, b) => a + b, 0) / lossesW.length : 0;
  const avgLossB = lossesB.length ? lossesB.reduce((a, b) => a + b, 0) / lossesB.length : 0;
  const finalOpening = detectOpening(sansSoFar);

  return {
    moves: analyzed,
    accuracyWhite: accW,
    accuracyBlack: accB,
    estimatedEloWhite: estimatePerformanceElo(accW, avgLossW, lossesW.length),
    estimatedEloBlack: estimatePerformanceElo(accB, avgLossB, lossesB.length),
    countsWhite,
    countsBlack,
    openingAr: finalOpening?.nameAr || 'افتتاح مفتوح',
    openingEn: finalOpening?.nameEn || 'Open Game',
    summaryAr: `أنهى الأبيض المباراة بدقة ${accW}% مقابل ${accB}% للأسود. الافتتاح الرئيسي: ${finalOpening?.nameAr || 'افتتاح متنوع'}.`,
    summaryEn: `White finished at ${accW}% accuracy versus ${accB}% for Black. Opening: ${finalOpening?.nameEn || 'Unclassified Opening'}.`,
  };
}
