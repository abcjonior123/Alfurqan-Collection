export type AudioModeType =
  | 'studio_broadcast'
  | 'noise_removal'
  | 'personalized_isolation'
  | 'original_sound';

export type VoiceBlueprintStepKey = 'english' | 'arabic' | 'tilawat' | 'urdu';

export interface VoiceLanguageProfile {
  stepKey: VoiceBlueprintStepKey;
  languageLabel: string;
  fundamentalHz: number;
  minHz: number;
  maxHz: number;
  lowBandRatio: number;
  midBandRatio: number;
  highBandRatio: number;
  formantBands: number[];
  spectralCentroidHz: number;
  avgEnergy: number;
  activeFrameCount: number;
  durationMs: number;
  isFreeRecitation?: boolean;
}

export interface VoiceBlueprint {
  id: string;
  label: string;
  fundamentalHz: number;
  minFundamentalHz?: number;
  maxFundamentalHz?: number;
  lowBandRatio: number;
  midBandRatio: number;
  highBandRatio: number;
  formantBands?: number[];
  spectralCentroidHz?: number;
  energyThreshold: number;
  noiseFloorEnergy?: number;
  languagesCovered: string[];
  sampleProfiles?: Partial<Record<VoiceBlueprintStepKey, VoiceLanguageProfile>>;
  calibratedAt: string;
}

export interface VoiceBlueprintStepSample {
  key: VoiceBlueprintStepKey;
  languageLabel: string;
  title: string;
  subtitle: string;
  sampleText: string;
  translationOrNote: string;
  dir: 'ltr' | 'rtl';
  lang: string;
  fontClass?: string;
  supportsFreeRecitation?: boolean;
  freeRecitationPrompt?: string;
}

export const VOICE_BLUEPRINT_STEPS: VoiceBlueprintStepSample[] = [
  {
    key: 'english',
    languageLabel: 'English',
    title: 'English Speech Sample',
    subtitle: 'Step 1 of 4 · Natural conversational English',
    sampleText:
      'Assalamu Alaikum and welcome to Alfurqan Academy live classroom. Today we will practice clear pronunciation, steady pacing, and Tajweed fluency together.',
    translationOrNote:
      'Read aloud at your normal teaching volume for 4–8 seconds.',
    dir: 'ltr',
    lang: 'en',
  },
  {
    key: 'arabic',
    languageLabel: 'Arabic',
    title: 'Arabic Speech Sample',
    subtitle: 'Step 2 of 4 · Modern & Classical Arabic articulation',
    sampleText:
      'أَهْلًا وَسَهْلًا بِكُمْ فِي حَلْقَةِ تَعْلِيمِ اللُّغَةِ الْعَرَبِيَّةِ وَالتَّجْوِيدِ. نَتَعَلَّمُ الْيَوْمَ مَخَارِجَ الْحُرُوفِ وَنُطْقَهَا الصَّحِيحَ بِوُضُوحٍ وَإِتْقَانٍ.',
    translationOrNote:
      'Read this Arabic paragraph clearly so the profile captures your Arabic consonants and vowels.',
    dir: 'rtl',
    lang: 'ar',
    fontClass: 'font-naskh',
  },
  {
    key: 'tilawat',
    languageLabel: 'Quranic Tilawat',
    title: 'Quranic Recitation — Ayatul Kursi (2:255)',
    subtitle: 'Step 3 of 4 · Ayatul Kursi recitation tone, Madd & Qiraat range',
    sampleText:
      'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ',
    translationOrNote:
      'Recite Ayatul Kursi (Surah Al-Baqarah 2:255) in your natural Tilawat tone for 5–12 seconds, or switch to Free Recitation for any other Surah.',
    dir: 'rtl',
    lang: 'ar',
    fontClass: 'font-uthmani',
    supportsFreeRecitation: true,
    freeRecitationPrompt:
      'Recite any Quranic Ayat or Surah of your choice (e.g., Surah Al-Fatihah or Ayatul Kursi) in your natural Tilawat tone for 5–10 seconds.',
  },
  {
    key: 'urdu',
    languageLabel: 'Urdu',
    title: 'Urdu Speech Sample',
    subtitle: 'Step 4 of 4 · Natural Urdu teaching tone',
    sampleText:
      'السلام علیکم! الفرقان اکیڈمی کی لائیو کلاس میں خوش آمدید۔ آج ہم قرآنِ کریم کی تلاوت، تجوید کے قواعد اور عربی الفاظ کی صحیح ادائیگی سیکھیں گے۔',
    translationOrNote:
      'Read smoothly in your natural Urdu teaching voice.',
    dir: 'rtl',
    lang: 'ur',
    fontClass: 'font-naskh',
  },
];

export interface AudioDspSettings {
  bassGainDb: number; // 0 to +12 dB
  echoAmount: number; // 0 to 0.6
  voiceBlueprintEnabled: boolean;
}

export interface BlueprintMatchDiagnostics {
  enabled: boolean;
  activeModeSupportsBlueprint: boolean;
  passing: boolean;
  similarity: number; // 0..100
  matchedLanguage: string | null;
}

export interface ProcessedAudioSession {
  processedStream: MediaStream;
  rawStream: MediaStream;
  audioContext: AudioContext;
  getLevel: () => number;
  isBlueprintPassing: () => boolean;
  getBlueprintDiagnostics: () => BlueprintMatchDiagnostics;
  updateMode: (mode: AudioModeType) => void;
  updateDsp: (dsp: Partial<AudioDspSettings>) => void;
  setVoiceBlueprint: (bp: VoiceBlueprint | null) => void;
  cleanup: () => void;
}

const VOICE_BLUEPRINT_STORAGE_KEY = 'alfurqan_voice_blueprint_v1';

export function loadSavedVoiceBlueprint(): VoiceBlueprint | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(VOICE_BLUEPRINT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VoiceBlueprint>;
    if (
      typeof parsed.fundamentalHz === 'number' &&
      typeof parsed.lowBandRatio === 'number' &&
      typeof parsed.midBandRatio === 'number'
    ) {
      return parsed as VoiceBlueprint;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveVoiceBlueprint(bp: VoiceBlueprint): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(VOICE_BLUEPRINT_STORAGE_KEY, JSON.stringify(bp));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearSavedVoiceBlueprint(): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(VOICE_BLUEPRINT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function formatMicPermissionError(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Microphone permission was blocked. Please allow microphone access in your browser/device settings and tap Retry.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was detected on this device. Connect a headset or mic and tap Retry.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your microphone is currently busy in another app. Close other voice apps and tap Retry.';
  }
  if (name === 'OverconstrainedError') {
    return 'Selected microphone could not be opened with requested constraints. Switching to default microphone.';
  }
  if (typeof navigator !== 'undefined' && !navigator.mediaDevices?.getUserMedia) {
    return 'Microphone capture requires a secure HTTPS connection and a modern browser.';
  }
  return msg || 'Unable to access microphone. Please check device permissions and try again.';
}

export async function acquireMicStreamCrossDevice(
  deviceId?: string,
  bypassBrowserProcessing = false
): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone capture is not supported in this browser.');
  }

  const baseConstraints: MediaTrackConstraints = {
    echoCancellation: !bypassBrowserProcessing,
    noiseSuppression: !bypassBrowserProcessing,
    autoGainControl: false,
    channelCount: bypassBrowserProcessing ? 2 : 1,
    sampleRate: { ideal: 48000 },
  };

  if (deviceId) {
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: { ...baseConstraints, deviceId: { exact: deviceId } },
        video: false,
      });
    } catch {
      // Fallback gracefully if exact deviceId is unavailable on mobile/tablet after sleep
    }
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: baseConstraints,
      video: false,
    });
  } catch {
    // Minimal mobile-safe fallback (e.g. older iOS Safari / Android WebView)
    return navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false,
    });
  }
}

interface FrameMetrics {
  lowRatio: number;
  midRatio: number;
  highRatio: number;
  formantBands: number[];
  spectralCentroidHz: number;
  dominantHz: number;
  totalEnergy: number;
}

// 6-band spectral edges covering fundamental + vowel formants + Tajweed articulation
const BAND_EDGES: Array<[number, number]> = [
  [75, 220],
  [220, 460],
  [460, 1000],
  [1000, 2200],
  [2200, 3800],
  [3800, 6500],
];

function analyzeFrameMetrics(
  freqBins: Uint8Array,
  sampleRate: number,
  fftSize: number
): FrameMetrics {
  const hzPerBin = sampleRate / fftSize;
  let low = 0;
  let mid = 0;
  let high = 0;
  const bandSums = [0, 0, 0, 0, 0, 0];
  let weightedHzSum = 0;
  let totalWeight = 0;
  let maxVal = 0;
  let maxBin = 4;

  for (let i = 1; i < freqBins.length; i += 1) {
    const hz = i * hzPerBin;
    const v = freqBins[i];
    if (hz < 75 || hz > 6500) continue;

    if (hz < 350) low += v;
    else if (hz < 2200) mid += v;
    else high += v;

    for (let b = 0; b < BAND_EDGES.length; b += 1) {
      if (hz >= BAND_EDGES[b][0] && hz < BAND_EDGES[b][1]) {
        bandSums[b] += v;
        break;
      }
    }

    weightedHzSum += hz * v;
    totalWeight += v;

    if (hz >= 75 && hz <= 650 && v > maxVal) {
      maxVal = v;
      maxBin = i;
    }
  }

  const totalEnergy = Math.max(1, low + mid + high);
  const bandNormDenominator = Math.max(1, bandSums.reduce((acc, x) => acc + x, 0));
  const formantBands = bandSums.map((s) => Math.round((s / bandNormDenominator) * 1000) / 1000);
  const spectralCentroidHz = totalWeight > 0 ? Math.round(weightedHzSum / totalWeight) : 950;

  return {
    lowRatio: low / totalEnergy,
    midRatio: mid / totalEnergy,
    highRatio: high / totalEnergy,
    formantBands,
    spectralCentroidHz,
    dominantHz: Math.round(maxBin * hzPerBin),
    totalEnergy,
  };
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

function scoreFrameAgainstBlueprint(
  frame: FrameMetrics,
  bp: VoiceBlueprint,
  strictMode: boolean
): { matches: boolean; similarity: number; matchedLanguage: string | null } {
  const minEnergy = Math.max(95, bp.energyThreshold);
  if (frame.totalEnergy < minEnergy) {
    return { matches: false, similarity: 0, matchedLanguage: null };
  }

  // Evaluate similarity against unified profile + every enrolled language profile (English, Arabic, Tilawat, Urdu)
  let bestScore = 0;
  let bestLang: string | null = null;

  const evaluateCandidate = (cand: {
    label: string;
    lowBandRatio: number;
    midBandRatio: number;
    fundamentalHz: number;
    minHz: number;
    maxHz: number;
    formantBands?: number[];
    spectralCentroidHz?: number;
  }) => {
    let spectralScore = 0;
    if (cand.formantBands && cand.formantBands.length === 6 && frame.formantBands.length === 6) {
      spectralScore = cosineSimilarity(frame.formantBands, cand.formantBands);
    } else {
      const l1 =
        Math.abs(frame.lowRatio - cand.lowBandRatio) +
        Math.abs(frame.midRatio - cand.midBandRatio);
      spectralScore = Math.max(0, 1 - l1 * 0.9);
    }

    // Pitch envelope allowance: wider during Tilawat/melodic recitation, tighter in conversational speech
    const lowerBound = Math.max(65, cand.minHz * 0.62);
    const upperBound = Math.min(720, cand.maxHz * 1.48);
    const inPitchEnvelope = frame.dominantHz >= lowerBound && frame.dominantHz <= upperBound;
    const pitchDist =
      Math.abs(frame.dominantHz - cand.fundamentalHz) / Math.max(90, cand.fundamentalHz);
    const pitchScore = inPitchEnvelope
      ? Math.max(0.45, 1 - pitchDist * 0.45)
      : Math.max(0, 0.4 - pitchDist * 0.35);

    const centroidScore = cand.spectralCentroidHz
      ? Math.max(
          0,
          1 - Math.abs(frame.spectralCentroidHz - cand.spectralCentroidHz) / Math.max(900, cand.spectralCentroidHz)
        )
      : 0.78;

    const combined = spectralScore * 0.56 + pitchScore * 0.3 + centroidScore * 0.14;
    if (combined > bestScore) {
      bestScore = combined;
      bestLang = cand.label;
    }
  };

  evaluateCandidate({
    label: bp.languagesCovered[0] || 'Enrolled Voice',
    lowBandRatio: bp.lowBandRatio,
    midBandRatio: bp.midBandRatio,
    fundamentalHz: bp.fundamentalHz,
    minHz: bp.minFundamentalHz ?? bp.fundamentalHz * 0.78,
    maxHz: bp.maxFundamentalHz ?? bp.fundamentalHz * 1.32,
    formantBands: bp.formantBands,
    spectralCentroidHz: bp.spectralCentroidHz,
  });

  if (bp.sampleProfiles) {
    for (const profile of Object.values(bp.sampleProfiles)) {
      if (!profile) continue;
      evaluateCandidate({
        label: profile.languageLabel,
        lowBandRatio: profile.lowBandRatio,
        midBandRatio: profile.midBandRatio,
        fundamentalHz: profile.fundamentalHz,
        minHz: profile.minHz,
        maxHz: profile.maxHz,
        formantBands: profile.formantBands,
        spectralCentroidHz: profile.spectralCentroidHz,
      });
    }
  }

  const threshold = strictMode ? 0.66 : 0.61;
  return {
    matches: bestScore >= threshold,
    similarity: Math.round(Math.min(1, Math.max(0, bestScore)) * 100),
    matchedLanguage: bestLang,
  };
}

export interface VoiceSampleRecorderHandle {
  getLevel: () => number;
  getElapsedMs: () => number;
  getActiveFrameCount: () => number;
  stopAndBuildSample: (
    stepKey: VoiceBlueprintStepKey,
    languageLabel: string,
    isFreeRecitation?: boolean
  ) => Promise<
    | { ok: true; profile: VoiceLanguageProfile; audioUrl?: string; noiseFloorEnergy: number }
    | { ok: false; reason: string }
  >;
  cancel: () => void;
}

export async function startVoiceSampleRecorder(
  stream: MediaStream
): Promise<VoiceSampleRecorderHandle> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx({ latencyHint: 'interactive' });
  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => {});
  }

  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  src.connect(analyser);

  const bins = new Uint8Array(analyser.frequencyBinCount);
  const allEnergies: number[] = [];
  const frameSamples: FrameMetrics[] = [];
  const startedAt = Date.now();
  let currentLevel = 0;

  // Optional audio preview recording (gracefully skipped if browser lacks MediaRecorder)
  let recorder: MediaRecorder | null = null;
  const chunks: Blob[] = [];
  let previewMime = 'audio/webm';
  try {
    if (typeof MediaRecorder !== 'undefined') {
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        previewMime = 'audio/webm;codecs=opus';
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        previewMime = 'audio/mp4';
      }
      recorder = new MediaRecorder(stream, { mimeType: previewMime });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.start(250);
    }
  } catch {
    recorder = null;
  }

  const pollTimer = window.setInterval(() => {
    analyser.getByteFrequencyData(bins);
    const m = analyzeFrameMetrics(bins, ctx.sampleRate, analyser.fftSize);
    allEnergies.push(m.totalEnergy);
    // Count speech frames robustly across quiet mobile mics and louder desktop mics
    if (m.totalEnergy > 115) {
      frameSamples.push(m);
    }
    currentLevel = Math.min(100, Math.round((m.totalEnergy / 2800) * 100));
  }, 55);

  const teardown = async () => {
    window.clearInterval(pollTimer);
    if (ctx.state !== 'closed') {
      await ctx.close().catch(() => {});
    }
  };

  return {
    getLevel: () => currentLevel,
    getElapsedMs: () => Date.now() - startedAt,
    getActiveFrameCount: () => frameSamples.length,
    stopAndBuildSample: async (stepKey, languageLabel, isFreeRecitation) => {
      const durationMs = Date.now() - startedAt;
      let audioUrl: string | undefined;

      if (recorder && recorder.state !== 'inactive') {
        audioUrl = await new Promise<string | undefined>((resolve) => {
          const fallbackTimer = window.setTimeout(() => resolve(undefined), 600);
          recorder!.onstop = () => {
            window.clearTimeout(fallbackTimer);
            if (chunks.length > 0) {
              try {
                const blob = new Blob(chunks, { type: previewMime });
                resolve(URL.createObjectURL(blob));
                return;
              } catch {
                // Ignore preview blob creation errors
              }
            }
            resolve(undefined);
          };
          try {
            recorder!.stop();
          } catch {
            window.clearTimeout(fallbackTimer);
            resolve(undefined);
          }
        });
      }

      await teardown();

      if (durationMs < 1800) {
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        return {
          ok: false,
          reason: 'Recording was too short. Please read or recite for at least 2–3 seconds.',
        };
      }

      if (frameSamples.length < 8) {
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        return {
          ok: false,
          reason:
            'Very little voice detected. Please speak slightly louder or closer to your microphone and try again.',
        };
      }

      const sortedEnergies = [...allEnergies].sort((a, b) => a - b);
      const noiseFloorEnergy =
        sortedEnergies.length > 0
          ? sortedEnergies[Math.floor(sortedEnergies.length * 0.2)]
          : 90;

      const avgLow =
        frameSamples.reduce((s, x) => s + x.lowRatio, 0) / frameSamples.length;
      const avgMid =
        frameSamples.reduce((s, x) => s + x.midRatio, 0) / frameSamples.length;
      const avgHigh =
        frameSamples.reduce((s, x) => s + x.highRatio, 0) / frameSamples.length;
      const avgEnergy =
        frameSamples.reduce((s, x) => s + x.totalEnergy, 0) / frameSamples.length;
      const avgCentroid = Math.round(
        frameSamples.reduce((s, x) => s + x.spectralCentroidHz, 0) / frameSamples.length
      );

      const hzList = frameSamples.map((f) => f.dominantHz).sort((a, b) => a - b);
      const minHz = hzList[Math.floor(hzList.length * 0.1)] || 95;
      const maxHz = hzList[Math.floor(hzList.length * 0.9)] || 260;
      const avgHz = Math.round(
        hzList.reduce((s, x) => s + x, 0) / Math.max(1, hzList.length)
      );

      const formantBands = [0, 1, 2, 3, 4, 5].map((bIdx) => {
        const val =
          frameSamples.reduce((s, f) => s + (f.formantBands[bIdx] || 0), 0) /
          frameSamples.length;
        return Math.round(val * 1000) / 1000;
      });

      const profile: VoiceLanguageProfile = {
        stepKey,
        languageLabel,
        fundamentalHz: Math.max(75, Math.min(480, avgHz)),
        minHz: Math.max(70, minHz),
        maxHz: Math.min(540, Math.max(minHz + 30, maxHz)),
        lowBandRatio: Math.round(avgLow * 1000) / 1000,
        midBandRatio: Math.round(avgMid * 1000) / 1000,
        highBandRatio: Math.round(avgHigh * 1000) / 1000,
        formantBands,
        spectralCentroidHz: avgCentroid,
        avgEnergy: Math.round(avgEnergy),
        activeFrameCount: frameSamples.length,
        durationMs,
        isFreeRecitation,
      };

      return { ok: true, profile, audioUrl, noiseFloorEnergy };
    },
    cancel: () => {
      try {
        if (recorder && recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch {
        // Ignore
      }
      void teardown();
    },
  };
}

export function buildMultilingualVoiceBlueprint(
  profilesMap: Partial<Record<VoiceBlueprintStepKey, VoiceLanguageProfile>>,
  label = 'Multilingual Voice Blueprint',
  noiseFloorEnergy = 95
): VoiceBlueprint {
  const orderedKeys: VoiceBlueprintStepKey[] = ['english', 'arabic', 'tilawat', 'urdu'];
  const entries = orderedKeys
    .map((k) => profilesMap[k])
    .filter((p): p is VoiceLanguageProfile => Boolean(p));

  const fallbackList = entries.length > 0
    ? entries
    : [
        {
          stepKey: 'english' as const,
          languageLabel: 'English',
          fundamentalHz: 155,
          minHz: 115,
          maxHz: 230,
          lowBandRatio: 0.34,
          midBandRatio: 0.5,
          highBandRatio: 0.16,
          formantBands: [0.22, 0.24, 0.24, 0.16, 0.09, 0.05],
          spectralCentroidHz: 950,
          avgEnergy: 450,
          activeFrameCount: 20,
          durationMs: 3500,
        },
      ];

  const totalWeight = fallbackList.reduce(
    (s, p) => s + Math.max(1, p.activeFrameCount),
    0
  );

  const weightedAvg = (getter: (p: VoiceLanguageProfile) => number) =>
    fallbackList.reduce(
      (s, p) => s + getter(p) * Math.max(1, p.activeFrameCount),
      0
    ) / totalWeight;

  const avgHz = Math.round(weightedAvg((p) => p.fundamentalHz));
  const minFundamentalHz = Math.min(...fallbackList.map((p) => p.minHz));
  const maxFundamentalHz = Math.max(...fallbackList.map((p) => p.maxHz));
  const avgLow = weightedAvg((p) => p.lowBandRatio);
  const avgMid = weightedAvg((p) => p.midBandRatio);
  const avgHigh = weightedAvg((p) => p.highBandRatio);
  const avgCentroid = Math.round(weightedAvg((p) => p.spectralCentroidHz));
  const avgEnergy = weightedAvg((p) => p.avgEnergy);

  const formantBands = [0, 1, 2, 3, 4, 5].map((idx) => {
    const v = weightedAvg((p) => p.formantBands[idx] || 0);
    return Math.round(v * 1000) / 1000;
  });

  const languagesCovered = fallbackList.map((p) =>
    p.isFreeRecitation ? `${p.languageLabel} (Free)` : p.languageLabel
  );

  const adaptiveThreshold = Math.max(
    110,
    Math.min(Math.round(avgEnergy * 0.26), Math.round(Math.max(noiseFloorEnergy * 1.45, 130)))
  );

  const blueprint: VoiceBlueprint = {
    id: `vp-${Date.now().toString(36)}`,
    label,
    fundamentalHz: Math.max(75, Math.min(480, avgHz)),
    minFundamentalHz,
    maxFundamentalHz,
    lowBandRatio: Math.round(avgLow * 1000) / 1000,
    midBandRatio: Math.round(avgMid * 1000) / 1000,
    highBandRatio: Math.round(avgHigh * 1000) / 1000,
    formantBands,
    spectralCentroidHz: avgCentroid,
    energyThreshold: adaptiveThreshold,
    noiseFloorEnergy: Math.round(noiseFloorEnergy),
    languagesCovered,
    sampleProfiles: profilesMap,
    calibratedAt: new Date().toISOString(),
  };

  saveVoiceBlueprint(blueprint);
  return blueprint;
}

export async function calibrateVoiceBlueprint(
  existingStream?: MediaStream | null,
  label = 'Multilingual Voice Blueprint',
  languagesCovered = ['English', 'Arabic', 'Quranic Tilawat', 'Urdu']
): Promise<VoiceBlueprint> {
  let localStreamToStop: MediaStream | null = null;
  let stream =
    existingStream && existingStream.getAudioTracks().length > 0 ? existingStream : null;

  if (!stream) {
    stream = await acquireMicStreamCrossDevice();
    localStreamToStop = stream;
  }

  const recorder = await startVoiceSampleRecorder(stream);
  await new Promise<void>((resolve) => window.setTimeout(resolve, 3500));
  const res = await recorder.stopAndBuildSample(
    'english',
    languagesCovered[0] || 'English'
  );

  if (localStreamToStop) {
    localStreamToStop.getTracks().forEach((t) => t.stop());
  }

  if (res.ok) {
    const bp = buildMultilingualVoiceBlueprint(
      { english: res.profile },
      label,
      res.noiseFloorEnergy
    );
    bp.languagesCovered = languagesCovered;
    if (res.audioUrl) URL.revokeObjectURL(res.audioUrl);
    saveVoiceBlueprint(bp);
    return bp;
  }

  const fallback = buildMultilingualVoiceBlueprint({}, label);
  fallback.languagesCovered = languagesCovered;
  saveVoiceBlueprint(fallback);
  return fallback;
}

export async function createProcessedMicStream(
  deviceId?: string,
  initialMode: AudioModeType = 'studio_broadcast',
  initialDsp?: Partial<AudioDspSettings>,
  initialBlueprint?: VoiceBlueprint | null
): Promise<ProcessedAudioSession> {
  const isOriginal = initialMode === 'original_sound';
  const rawStream = await acquireMicStreamCrossDevice(deviceId, isOriginal);

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioContext = new AudioCtx({ latencyHint: 'interactive' });
  if (audioContext.state === 'suspended') {
    await audioContext.resume().catch(() => {});
  }
  const source = audioContext.createMediaStreamSource(rawStream);

  // Input Pre-Analyser for Voice Blueprint & gentle noise-floor gate
  const inputAnalyser = audioContext.createAnalyser();
  inputAnalyser.fftSize = 1024;
  const inputFreqBins = new Uint8Array(inputAnalyser.frequencyBinCount);

  // 1. High-pass rumble filter
  const highPass = audioContext.createBiquadFilter();
  highPass.type = 'highpass';
  highPass.frequency.value = 85;

  // 2. Dynamic Bass Warmth / Boost Shelf (155 Hz)
  const bassShelf = audioContext.createBiquadFilter();
  bassShelf.type = 'lowshelf';
  bassShelf.frequency.value = 155;
  bassShelf.gain.value = 0;

  // 3. De-Mud Cut (320 Hz) for crisp studio microphone presence
  const deMudCut = audioContext.createBiquadFilter();
  deMudCut.type = 'peaking';
  deMudCut.frequency.value = 320;
  deMudCut.Q.value = 1.2;
  deMudCut.gain.value = -2.5;

  // 4. Tajweed & Articulation Clarity Peak (3.2 kHz)
  const clarityPeak = audioContext.createBiquadFilter();
  clarityPeak.type = 'peaking';
  clarityPeak.frequency.value = 3200;
  clarityPeak.Q.value = 1.0;
  clarityPeak.gain.value = 3.5;

  // 5. Smooth De-Esser Cut (6.5 kHz) to tame harsh sibilance
  const deEsser = audioContext.createBiquadFilter();
  deEsser.type = 'peaking';
  deEsser.frequency.value = 6500;
  deEsser.Q.value = 2.2;
  deEsser.gain.value = -2.5;

  // 6. Broadcast Air Shelf (10 kHz) for airy recitation sheen
  const airShelf = audioContext.createBiquadFilter();
  airShelf.type = 'highshelf';
  airShelf.frequency.value = 10000;
  airShelf.gain.value = 1.5;

  // 7. Personalized Voice / Noise-Floor Gate
  const voiceGateGain = audioContext.createGain();
  voiceGateGain.gain.value = 1.0;

  // 8. Smooth Studio Leveling Compressor
  const compressor = audioContext.createDynamicsCompressor();
  compressor.threshold.value = -24;
  compressor.knee.value = 18;
  compressor.ratio.value = 3.2;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.18;

  // 9. Warm Mosque / Recitation Echo Loop
  const dryGain = audioContext.createGain();
  dryGain.gain.value = 1.0;

  const echoDelay = audioContext.createDelay(0.6);
  echoDelay.delayTime.value = 0.16;
  const echoFeedback = audioContext.createGain();
  echoFeedback.gain.value = 0.22;
  const echoTone = audioContext.createBiquadFilter();
  echoTone.type = 'lowpass';
  echoTone.frequency.value = 2200;
  const echoWetGain = audioContext.createGain();
  echoWetGain.gain.value = 0;

  // 10. Brickwall Safety Limiter & Master Output
  const safetyLimiter = audioContext.createDynamicsCompressor();
  safetyLimiter.threshold.value = -1.5;
  safetyLimiter.knee.value = 2;
  safetyLimiter.ratio.value = 20;
  safetyLimiter.attack.value = 0.001;
  safetyLimiter.release.value = 0.06;

  const outputGain = audioContext.createGain();
  outputGain.gain.value = 1;

  const outAnalyser = audioContext.createAnalyser();
  outAnalyser.fftSize = 256;
  const outDataArray = new Uint8Array(outAnalyser.frequencyBinCount);
  const destination = audioContext.createMediaStreamDestination();

  source.connect(inputAnalyser);
  source.connect(highPass);
  highPass.connect(bassShelf);
  bassShelf.connect(deMudCut);
  deMudCut.connect(clarityPeak);
  clarityPeak.connect(deEsser);
  deEsser.connect(airShelf);
  airShelf.connect(voiceGateGain);
  voiceGateGain.connect(compressor);

  // Dry + Wet Echo parallel paths into safety limiter -> output
  compressor.connect(dryGain);
  dryGain.connect(safetyLimiter);

  compressor.connect(echoDelay);
  echoDelay.connect(echoTone);
  echoTone.connect(echoFeedback);
  echoFeedback.connect(echoDelay);
  echoTone.connect(echoWetGain);
  echoWetGain.connect(safetyLimiter);

  safetyLimiter.connect(outputGain);
  outputGain.connect(outAnalyser);
  outputGain.connect(destination);

  let currentMode: AudioModeType = initialMode;
  let currentDsp: AudioDspSettings = {
    bassGainDb: Math.max(0, Math.min(12, initialDsp?.bassGainDb ?? 0)),
    echoAmount: Math.max(0, Math.min(0.6, initialDsp?.echoAmount ?? 0)),
    voiceBlueprintEnabled: initialDsp?.voiceBlueprintEnabled ?? Boolean(initialBlueprint),
  };
  let activeBlueprint: VoiceBlueprint | null = initialBlueprint ?? loadSavedVoiceBlueprint();
  let lastPassMs = Date.now();
  let isCurrentlyPassing = true;
  let lastSimilarity = 0;
  let lastMatchedLang: string | null = null;

  const syncEchoAndBass = () => {
    const bassBoost = currentDsp.bassGainDb;
    const baseWarmth =
      currentMode === 'studio_broadcast'
        ? 1.5
        : currentMode === 'personalized_isolation'
          ? 2.0
          : 0;
    bassShelf.gain.value = Math.min(14, baseWarmth + bassBoost);
    highPass.frequency.value =
      currentMode === 'original_sound'
        ? 20
        : bassBoost > 2
          ? 55
          : currentMode === 'noise_removal'
            ? 95
            : 85;

    const wet = currentMode === 'original_sound' ? currentDsp.echoAmount * 0.7 : currentDsp.echoAmount;
    echoWetGain.gain.value = wet;
    echoFeedback.gain.value = Math.min(0.45, wet * 0.65);
  };

  const applyModeToGraph = (mode: AudioModeType) => {
    currentMode = mode;
    const track = rawStream.getAudioTracks()[0];
    if (track?.applyConstraints) {
      const bypass = mode === 'original_sound';
      track
        .applyConstraints({
          echoCancellation: !bypass,
          noiseSuppression: !bypass,
          autoGainControl: false,
        })
        .catch(() => {});
    }

    if (mode === 'studio_broadcast') {
      deMudCut.gain.value = -2.5;
      clarityPeak.gain.value = 3.5;
      deEsser.gain.value = -2.5;
      airShelf.gain.value = 1.5;
      compressor.threshold.value = -24;
      compressor.ratio.value = 3.0;
      outputGain.gain.value = 1.06;
    } else if (mode === 'noise_removal') {
      deMudCut.gain.value = -1.5;
      clarityPeak.gain.value = 1.8;
      deEsser.gain.value = -2.0;
      airShelf.gain.value = 0;
      compressor.threshold.value = -22;
      compressor.ratio.value = 4.0;
      outputGain.gain.value = 1.0;
    } else if (mode === 'personalized_isolation') {
      deMudCut.gain.value = -2.0;
      clarityPeak.gain.value = 4.5;
      deEsser.gain.value = -2.2;
      airShelf.gain.value = 1.0;
      compressor.threshold.value = -26;
      compressor.ratio.value = 3.2;
      outputGain.gain.value = 1.08;
    } else {
      deMudCut.gain.value = 0;
      clarityPeak.gain.value = 0;
      deEsser.gain.value = 0;
      airShelf.gain.value = 0;
      compressor.threshold.value = 0;
      compressor.ratio.value = 1;
      outputGain.gain.value = 1.0;
    }
    syncEchoAndBass();
  };

  applyModeToGraph(initialMode);

  // Multilingual Voice Blueprint & Ambient Noise-Floor Spectral Gate Loop (smooth non-chopping hysteresis)
  const gateTimer = window.setInterval(() => {
    const modeSupportsBlueprint =
      currentMode === 'personalized_isolation' || currentMode === 'studio_broadcast';
    const blueprintModeActive =
      modeSupportsBlueprint &&
      currentDsp.voiceBlueprintEnabled &&
      Boolean(activeBlueprint);

    if (!blueprintModeActive && currentMode !== 'studio_broadcast') {
      if (voiceGateGain.gain.value < 0.99) {
        voiceGateGain.gain.setTargetAtTime(1.0, audioContext.currentTime, 0.04);
      }
      isCurrentlyPassing = true;
      lastSimilarity = 0;
      lastMatchedLang = null;
      return;
    }

    inputAnalyser.getByteFrequencyData(inputFreqBins);
    const frame = analyzeFrameMetrics(inputFreqBins, audioContext.sampleRate, inputAnalyser.fftSize);
    const now = Date.now();

    if (blueprintModeActive && activeBlueprint) {
      const strict = currentMode === 'personalized_isolation';
      const result = scoreFrameAgainstBlueprint(frame, activeBlueprint, strict);
      lastSimilarity = result.similarity;
      if (result.matchedLanguage) {
        lastMatchedLang = result.matchedLanguage;
      }

      if (result.matches) {
        lastPassMs = now;
        isCurrentlyPassing = true;
        voiceGateGain.gain.setTargetAtTime(1.0, audioContext.currentTime, 0.022);
        return;
      }

      // Smooth hangover (440ms) so Madd elongations & natural Quranic pauses never chop
      if (now - lastPassMs < 440) {
        isCurrentlyPassing = true;
        voiceGateGain.gain.setTargetAtTime(1.0, audioContext.currentTime, 0.04);
      } else {
        isCurrentlyPassing = false;
        const floorGain = strict ? 0.04 : 0.09;
        voiceGateGain.gain.setTargetAtTime(floorGain, audioContext.currentTime, 0.075);
      }
      return;
    }

    // Gentle Studio Broadcast noise-floor attenuation when room is silent
    lastSimilarity = 0;
    lastMatchedLang = null;
    if (frame.totalEnergy >= 85) {
      lastPassMs = now;
      isCurrentlyPassing = true;
      voiceGateGain.gain.setTargetAtTime(1.0, audioContext.currentTime, 0.02);
    } else if (now - lastPassMs < 550) {
      isCurrentlyPassing = true;
      voiceGateGain.gain.setTargetAtTime(1.0, audioContext.currentTime, 0.04);
    } else {
      isCurrentlyPassing = true;
      voiceGateGain.gain.setTargetAtTime(0.28, audioContext.currentTime, 0.12);
    }
  }, 50);

  const getLevel = (): number => {
    outAnalyser.getByteFrequencyData(outDataArray);
    let sum = 0;
    for (let i = 0; i < outDataArray.length; i += 1) {
      sum += outDataArray[i];
    }
    const avg = sum / Math.max(1, outDataArray.length);
    return Math.min(100, Math.round((avg / 128) * 100));
  };

  const cleanup = () => {
    window.clearInterval(gateTimer);
    rawStream.getTracks().forEach((t) => t.stop());
    destination.stream.getTracks().forEach((t) => t.stop());
    if (audioContext.state !== 'closed') {
      audioContext.close().catch(() => {});
    }
  };

  return {
    processedStream: destination.stream,
    rawStream,
    audioContext,
    getLevel,
    isBlueprintPassing: () => isCurrentlyPassing,
    getBlueprintDiagnostics: () => ({
      enabled: Boolean(currentDsp.voiceBlueprintEnabled && activeBlueprint),
      activeModeSupportsBlueprint:
        currentMode === 'personalized_isolation' || currentMode === 'studio_broadcast',
      passing: isCurrentlyPassing,
      similarity: lastSimilarity,
      matchedLanguage: lastMatchedLang,
    }),
    updateMode: applyModeToGraph,
    updateDsp: (dspPatch) => {
      currentDsp = {
        bassGainDb:
          dspPatch.bassGainDb !== undefined
            ? Math.max(0, Math.min(12, dspPatch.bassGainDb))
            : currentDsp.bassGainDb,
        echoAmount:
          dspPatch.echoAmount !== undefined
            ? Math.max(0, Math.min(0.6, dspPatch.echoAmount))
            : currentDsp.echoAmount,
        voiceBlueprintEnabled:
          dspPatch.voiceBlueprintEnabled !== undefined
            ? dspPatch.voiceBlueprintEnabled
            : currentDsp.voiceBlueprintEnabled,
      };
      syncEchoAndBass();
    },
    setVoiceBlueprint: (bp) => {
      activeBlueprint = bp;
      if (bp) {
        currentDsp = { ...currentDsp, voiceBlueprintEnabled: true };
      }
    },
    cleanup,
  };
}
