export interface AudioMajorEvent {
  time: number;
  kind: 'drop' | 'switch' | 'impact' | 'breakdown';
  intensity: number; // 0.5 .. 1.0
}

export interface AudioAnalysis {
  frameStep: number; // seconds per envelope sample (e.g. 0.025s = 40fps)
  lowEnv: number[]; // 808 / kick sub-bass [0..1]
  midEnv: number[]; // cowbell / snare / melody [0..1]
  highEnv: number[]; // hi-hats / sizzle / transients [0..1]
  energyEnv: number[]; // overall RMS loudness [0..1]
  bassHits: number[]; // detected kick/bass transient timestamps
  snareHits: number[]; // detected snare/cowbell/chop timestamps
  majorEvents: AudioMajorEvent[]; // big moments: drops, beat switches, impacts, breakdowns
}

export interface PhonkTrackData {
  buffer: AudioBuffer | null;
  bpm: number;
  duration: number;
  dropTime: number;
  beatTimes: number[];
  analysis: AudioAnalysis;
  labelAr: string;
  labelEn: string;
  isCustom: boolean;
  /** Offset in seconds inside the original uploaded file */
  sourceOffsetSec?: number;
  /** End timestamp in seconds inside the original uploaded file */
  sourceEndSec?: number;
}

export interface LoadedCustomAudio {
  fileName: string;
  fullBuffer: AudioBuffer;
  duration: number;
  /** Normalized [0..1] waveform peaks across the entire uploaded song for visual trimming */
  waveformPeaks: number[];
  /** Auto-detected hottest drop start time in seconds */
  suggestedStartSec: number;
  /** Recommended clip length in seconds */
  suggestedLengthSec: number;
}

export const MIN_SEGMENT_SEC = 5;
export const MAX_SEGMENT_SEC = 30;
export const DEFAULT_SEGMENT_SEC = 14;

/**
 * Computes normalized [0..1] RMS envelope per frameStep window from mono signal.
 */
function computeRmsEnvelope(
  data: Float32Array,
  sampleRate: number,
  frameStep: number,
  maxFrames: number
): number[] {
  const win = Math.max(64, Math.floor(sampleRate * frameStep));
  const out: number[] = new Array(maxFrames).fill(0);
  let peak = 0.0001;
  for (let i = 0; i < maxFrames; i++) {
    const start = i * win;
    let sum = 0;
    let count = 0;
    const end = Math.min(data.length, start + win);
    for (let j = start; j < end; j++) {
      const s = data[j];
      sum += s * s;
      count++;
    }
    const v = count > 0 ? Math.sqrt(sum / count) : 0;
    out[i] = v;
    if (v > peak) peak = v;
  }
  const invPeak = 1 / peak;
  for (let i = 0; i < maxFrames; i++) {
    out[i] = Math.min(1, Math.pow(out[i] * invPeak, 0.88));
  }
  return out;
}

/**
 * Filters a buffer through a biquad band offline to isolate kick/bass, cowbell/snare, or hi-hats.
 */
async function renderFilteredMono(
  sourceBuffer: AudioBuffer,
  filterType: BiquadFilterType,
  frequency: number,
  q = 0.9
): Promise<Float32Array> {
  const offline = new OfflineAudioContext(1, sourceBuffer.length, sourceBuffer.sampleRate);
  const src = offline.createBufferSource();
  src.buffer = sourceBuffer;
  const filter = offline.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  src.connect(filter);
  filter.connect(offline.destination);
  src.start(0);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0);
}

/**
 * Adaptive onset detector (spectral flux + local moving baseline).
 */
function detectAdaptiveHits(
  env: number[],
  frameStep: number,
  sensitivity: number,
  minGapSec: number,
  minLevel: number
): Array<{ time: number; strength: number }> {
  const hits: Array<{ time: number; strength: number }> = [];
  const winFrames = Math.max(4, Math.floor(0.45 / frameStep));
  const minGapFrames = Math.max(2, Math.floor(minGapSec / frameStep));
  let lastIdx = -minGapFrames;

  for (let i = 2; i < env.length - 1; i++) {
    const cur = env[i];
    if (cur < minLevel) continue;
    if (cur < env[i - 1] || cur < env[i + 1]) continue;

    const start = Math.max(0, i - winFrames);
    let sum = 0;
    let cnt = 0;
    for (let j = start; j < i; j++) {
      sum += env[j];
      cnt++;
    }
    const localAvg = cnt > 0 ? sum / cnt : 0;
    const prevDip = Math.min(env[i - 1], env[i - 2]);
    const jump = cur - prevDip;
    const ratio = cur - localAvg;

    if (i - lastIdx >= minGapFrames && (ratio > sensitivity || jump > sensitivity * 1.15)) {
      const strength = Math.min(1, Math.max(0.35, cur * 0.7 + jump * 0.8));
      hits.push({ time: i * frameStep, strength });
      lastIdx = i;
    }
  }
  return hits;
}

/**
 * Slices an AudioBuffer cleanly from offsetSec for lengthSec with anti-click fades.
 */
export function sliceAudioBuffer(
  source: AudioBuffer,
  offsetSec: number,
  lengthSec: number
): AudioBuffer {
  const sampleRate = source.sampleRate;
  const startSample = Math.max(0, Math.min(source.length - 1, Math.floor(offsetSec * sampleRate)));
  const lenSamples = Math.max(
    1,
    Math.min(source.length - startSample, Math.floor(lengthSec * sampleRate))
  );
  const offline = new OfflineAudioContext(source.numberOfChannels, lenSamples, sampleRate);
  const out = offline.createBuffer(source.numberOfChannels, lenSamples, sampleRate);
  for (let ch = 0; ch < source.numberOfChannels; ch++) {
    const srcData = source.getChannelData(ch);
    const dstData = out.getChannelData(ch);
    dstData.set(srcData.subarray(startSample, startSample + lenSamples));
    const fadeIn = Math.min(lenSamples, Math.floor(0.025 * sampleRate));
    for (let i = 0; i < fadeIn; i++) dstData[i] *= i / fadeIn;
    const fadeOut = Math.min(lenSamples, Math.floor(0.4 * sampleRate));
    for (let i = 0; i < fadeOut; i++) {
      dstData[lenSamples - 1 - i] *= i / fadeOut;
    }
  }
  return out;
}

/**
 * Computes compact waveform peaks across the entire uploaded song for the interactive trimmer UI.
 */
function computeWaveformPeaks(buffer: AudioBuffer, barCount = 128): number[] {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
  const blockSize = Math.max(1, Math.floor(buffer.length / barCount));
  const peaks: number[] = new Array(barCount).fill(0);
  let maxPeak = 0.0001;

  for (let i = 0; i < barCount; i++) {
    const start = i * blockSize;
    const end = Math.min(buffer.length, start + blockSize);
    const stride = Math.max(1, Math.floor((end - start) / 256));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += stride) {
      const s = ch1 ? (ch0[j] + ch1[j]) * 0.5 : ch0[j];
      sum += s * s;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sum / count) : 0;
    peaks[i] = rms;
    if (rms > maxPeak) maxPeak = rms;
  }
  return peaks.map((p) => Math.max(0.08, Math.min(1, Math.pow(p / maxPeak, 0.85))));
}

/**
 * Analyzes ANY audio segment across 3 frequency bands and detects kicks, snares,
 * breakdowns, main drop, secondary switches, and heavy impacts.
 */
export async function analyzeAudioBuffer(buffer: AudioBuffer): Promise<{
  analysis: AudioAnalysis;
  dropTime: number;
  beatTimes: number[];
}> {
  const frameStep = 0.025; // 40 Hz smooth envelope
  const duration = buffer.duration;
  const maxFrames = Math.max(10, Math.floor(duration / frameStep));

  const ch0 = buffer.getChannelData(0);
  const mono = new Float32Array(buffer.length);
  if (buffer.numberOfChannels > 1) {
    const ch1 = buffer.getChannelData(1);
    for (let i = 0; i < buffer.length; i++) mono[i] = (ch0[i] + ch1[i]) * 0.5;
  } else {
    mono.set(ch0);
  }

  const [lowSig, midSig, highSig] = await Promise.all([
    renderFilteredMono(buffer, 'lowpass', 155, 0.9),
    renderFilteredMono(buffer, 'bandpass', 1100, 0.85),
    renderFilteredMono(buffer, 'highpass', 4200, 0.7),
  ]);

  const energyEnv = computeRmsEnvelope(mono, buffer.sampleRate, frameStep, maxFrames);
  const lowEnv = computeRmsEnvelope(lowSig, buffer.sampleRate, frameStep, maxFrames);
  const midEnv = computeRmsEnvelope(midSig, buffer.sampleRate, frameStep, maxFrames);
  const highEnv = computeRmsEnvelope(highSig, buffer.sampleRate, frameStep, maxFrames);

  const bassHitObjs = detectAdaptiveHits(lowEnv, frameStep, 0.14, 0.24, 0.36);
  const snareHitObjs = detectAdaptiveHits(midEnv, frameStep, 0.18, 0.26, 0.34);

  const bassHits = bassHitObjs.map((h) => h.time);
  const snareHits = snareHitObjs.map((h) => h.time);

  const majorEvents: AudioMajorEvent[] = [];

  // 1) Main DROP: biggest sustained low+overall energy surge
  const minDropIdx = Math.floor(Math.min(1.6, duration * 0.18) / frameStep);
  const maxDropIdx = Math.max(
    minDropIdx + 10,
    Math.floor((duration - Math.min(2.0, duration * 0.22)) / frameStep)
  );
  const lookWin = Math.floor(0.85 / frameStep);

  let bestDropIdx = Math.floor((duration * 0.34) / frameStep);
  let bestDropScore = -999;
  const surgeCurve: number[] = new Array(maxFrames).fill(0);

  for (let i = minDropIdx; i < maxDropIdx; i++) {
    let beforeSum = 0;
    let bCnt = 0;
    for (let j = Math.max(0, i - lookWin); j < i; j++) {
      beforeSum += lowEnv[j] * 0.6 + energyEnv[j] * 0.4;
      bCnt++;
    }
    let afterSum = 0;
    let aCnt = 0;
    for (let j = i; j < Math.min(maxFrames, i + Math.floor(0.55 / frameStep)); j++) {
      afterSum += lowEnv[j] * 0.65 + energyEnv[j] * 0.35;
      aCnt++;
    }
    const before = bCnt > 0 ? beforeSum / bCnt : 0;
    const after = aCnt > 0 ? afterSum / aCnt : 0;
    const score = after - before * 0.72 + after * 0.28 + lowEnv[i] * 0.22;
    surgeCurve[i] = after - before * 0.8;
    if (score > bestDropScore) {
      bestDropScore = score;
      bestDropIdx = i;
    }
  }
  const dropTime = Math.max(1.2, Math.min(duration - 1.5, bestDropIdx * frameStep));
  majorEvents.push({ time: dropTime, kind: 'drop', intensity: 1.0 });

  // 2) Sudden breakdowns (quietness before the next hit)
  for (let i = Math.floor(1.1 / frameStep); i < maxFrames - Math.floor(0.9 / frameStep); i++) {
    const t = i * frameStep;
    if (Math.abs(t - dropTime) < 1.1) continue;
    let prev = 0;
    let next = 0;
    const w = Math.floor(0.45 / frameStep);
    for (let j = i - w; j < i; j++) prev += energyEnv[Math.max(0, j)];
    for (let j = i; j < i + w; j++) next += energyEnv[Math.min(maxFrames - 1, j)];
    prev /= w;
    next /= w;
    if (prev > 0.56 && next < 0.32 && prev - next > 0.28) {
      if (!majorEvents.some((e) => Math.abs(e.time - t) < 2.0)) {
        majorEvents.push({ time: t, kind: 'breakdown', intensity: Math.min(1, (prev - next) * 2) });
      }
    }
  }

  // 3) Secondary switches
  for (let i = minDropIdx; i < maxDropIdx; i++) {
    const t = i * frameStep;
    if (Math.abs(t - dropTime) < 1.7) continue;
    if (surgeCurve[i] > 0.22 && lowEnv[i] > 0.55) {
      const tooClose = majorEvents.some((e) => e.kind !== 'breakdown' && Math.abs(e.time - t) < 1.7);
      if (!tooClose) {
        majorEvents.push({
          time: t,
          kind: 'switch',
          intensity: Math.min(0.95, 0.65 + surgeCurve[i]),
        });
      }
    }
  }

  // 4) Loud sharp impacts
  const impactCandidates = bassHitObjs
    .filter((h) => h.time > 0.5 && h.time < duration - 0.4)
    .map((h) => {
      const idx = Math.min(maxFrames - 1, Math.floor(h.time / frameStep));
      const combined = lowEnv[idx] * 0.55 + midEnv[idx] * 0.3 + highEnv[idx] * 0.15;
      return { time: h.time, combined };
    })
    .sort((a, b) => b.combined - a.combined);

  let addedImpacts = 0;
  for (const cand of impactCandidates) {
    if (addedImpacts >= 6) break;
    if (cand.combined < 0.68) break;
    if (majorEvents.some((e) => Math.abs(e.time - cand.time) < 1.0)) continue;
    majorEvents.push({ time: cand.time, kind: 'impact', intensity: Math.min(0.9, cand.combined) });
    addedImpacts++;
  }

  majorEvents.sort((a, b) => a.time - b.time);

  const beatTimes =
    bassHits.length >= 4
      ? bassHits
      : detectAdaptiveHits(energyEnv, frameStep, 0.15, 0.32, 0.32).map((h) => h.time);

  return {
    analysis: {
      frameStep,
      lowEnv,
      midEnv,
      highEnv,
      energyEnv,
      bassHits,
      snareHits,
      majorEvents,
    },
    dropTime,
    beatTimes,
  };
}

/** Sample a smooth normalized [0..1] envelope value at time t */
export function sampleEnvelope(env: number[], frameStep: number, t: number): number {
  if (!env.length) return 0;
  const f = Math.max(0, t / frameStep);
  const i0 = Math.min(env.length - 1, Math.floor(f));
  const i1 = Math.min(env.length - 1, i0 + 1);
  const frac = f - i0;
  return env[i0] * (1 - frac) + env[i1] * frac;
}

/** Find strongest recent transient pulse [0..1] from a timestamp array */
export function getTransientPulse(t: number, timestamps: number[], decaySec = 0.2): number {
  let maxVal = 0;
  for (let i = 0; i < timestamps.length; i++) {
    const dt = t - timestamps[i];
    if (dt >= 0 && dt < decaySec) {
      const p = Math.pow(1 - dt / decaySec, 2.2);
      if (p > maxVal) maxVal = p;
    }
    if (timestamps[i] > t + 0.05) break;
  }
  return maxVal;
}

/**
 * Decodes the FULL uploaded audio file once so the user can freely pick any exact part
 * of the song (start & end / duration) with an instant visual waveform scrubber.
 */
export async function loadCustomAudioFile(file: File): Promise<LoadedCustomAudio> {
  const arrayBuf = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    const duration = decoded.duration;
    const waveformPeaks = computeWaveformPeaks(decoded, 128);
    const suggestedLengthSec = Math.max(
      Math.min(MIN_SEGMENT_SEC, duration),
      Math.min(DEFAULT_SEGMENT_SEC, duration)
    );

    let suggestedStartSec = 0;
    if (duration > suggestedLengthSec + 2.0) {
      const ch0 = decoded.getChannelData(0);
      const stepSec = 0.25;
      const win = Math.floor(decoded.sampleRate * stepSec);
      const totalWins = Math.floor(decoded.length / win);
      const rms: number[] = new Array(totalWins).fill(0);
      for (let i = 0; i < totalWins; i++) {
        let sum = 0;
        const start = i * win;
        for (let j = 0; j < win; j += 4) {
          const s = ch0[start + j] || 0;
          sum += s * s;
        }
        rms[i] = Math.sqrt(sum / (win / 4));
      }
      const minW = Math.floor(3.0 / stepSec);
      const maxW = Math.min(
        totalWins - Math.floor(Math.max(4, suggestedLengthSec * 0.55) / stepSec),
        Math.floor(Math.max(30, duration - 4) / stepSec)
      );
      let bestW = minW;
      let bestScore = -1;
      for (let i = minW; i < maxW; i++) {
        const before =
          ((rms[i - 8] || 0) + (rms[i - 6] || 0) + (rms[i - 4] || 0) + (rms[i - 2] || 0)) / 4;
        const after =
          ((rms[i] || 0) + (rms[i + 2] || 0) + (rms[i + 4] || 0) + (rms[i + 6] || 0)) / 4;
        const score = after - before * 0.7 + after * 0.35;
        if (score > bestScore) {
          bestScore = score;
          bestW = i;
        }
      }
      suggestedStartSec = Math.max(
        0,
        Math.min(duration - suggestedLengthSec, bestW * stepSec - Math.min(3.8, suggestedLengthSec * 0.28))
      );
    }

    return {
      fileName: file.name,
      fullBuffer: decoded,
      duration,
      waveformPeaks,
      suggestedStartSec,
      suggestedLengthSec,
    };
  } finally {
    void ctx.close().catch(() => {});
  }
}

/**
 * Slices the EXACT segment chosen by the user from their uploaded song and runs full
 * 3-band reactivity analysis (kicks, snares, breakdowns, switches, impacts, drop).
 */
export async function buildTrackFromSegment(
  loaded: LoadedCustomAudio,
  startSec: number,
  lengthSec: number
): Promise<PhonkTrackData> {
  const safeStart = Math.max(0, Math.min(Math.max(0, loaded.duration - 1), startSec));
  const safeLen = Math.max(
    Math.min(2, loaded.duration - safeStart),
    Math.min(MAX_SEGMENT_SEC, loaded.duration - safeStart, lengthSec)
  );
  const workingBuf = sliceAudioBuffer(loaded.fullBuffer, safeStart, safeLen);
  const analyzed = await analyzeAudioBuffer(workingBuf);

  let estBpm = 132;
  if (analyzed.beatTimes.length >= 6) {
    const diffs: number[] = [];
    for (let i = 1; i < analyzed.beatTimes.length; i++) {
      const d = analyzed.beatTimes[i] - analyzed.beatTimes[i - 1];
      if (d >= 0.28 && d <= 0.72) diffs.push(d);
    }
    if (diffs.length >= 4) {
      diffs.sort((a, b) => a - b);
      const med = diffs[Math.floor(diffs.length / 2)];
      estBpm = Math.max(85, Math.min(185, Math.round(60 / med)));
    }
  }

  return {
    buffer: workingBuf,
    bpm: estBpm,
    duration: workingBuf.duration,
    dropTime: analyzed.dropTime,
    beatTimes: analyzed.beatTimes,
    analysis: analyzed.analysis,
    labelAr: loaded.fileName,
    labelEn: loaded.fileName,
    isCustom: true,
    sourceOffsetSec: safeStart,
    sourceEndSec: safeStart + workingBuf.duration,
  };
}

/**
 * Clean silent timing track used strictly for visual preview before the user uploads a song.
 * Contains zero bundled music or synth audio.
 */
export function createSilentPreviewTrack(durationSec = 12): PhonkTrackData {
  const frameStep = 0.025;
  const frames = Math.max(10, Math.floor(durationSec / frameStep));
  const zeros = new Array(frames).fill(0);
  const dropTime = durationSec * 0.34;
  const mateSwitchTime = durationSec * 0.62;
  return {
    buffer: null,
    bpm: 132,
    duration: durationSec,
    dropTime,
    beatTimes: [],
    analysis: {
      frameStep,
      lowEnv: zeros,
      midEnv: zeros,
      highEnv: zeros,
      energyEnv: zeros,
      bassHits: [],
      snareHits: [],
      majorEvents: [
        { time: dropTime, kind: 'drop', intensity: 0.9 },
        { time: mateSwitchTime, kind: 'switch', intensity: 0.9 },
      ],
    },
    labelAr: 'ارفع أغنيتك الخاصة',
    labelEn: 'Upload Your Song',
    isCustom: false,
  };
}
