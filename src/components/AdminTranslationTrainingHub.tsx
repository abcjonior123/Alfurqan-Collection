import {
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Languages,
  Loader2,
  Mic,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getTargetTranslationLanguages,
  type ProtectedTermCategory,
  type TranslationAiTrainingConfig,
  type TranslationSegment,
} from '../data/translationLanguages';
import TranslationAuditOverviewCard from './TranslationAuditOverviewCard';

interface AdminTranslationTrainingHubProps {
  authToken: string;
  onStatusMessage?: (msg: string) => void;
}

const CATEGORY_LABELS: Record<ProtectedTermCategory, string> = {
  letter: 'Arabic Letters',
  harakaat: 'Harakaat / Signs',
  phonetic_sound: 'Phonetic Sounds',
  tajweed_rule: 'Tajweed Rules',
  quran_phrase: 'Quranic Words / Ayahs',
};

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const str = String(reader.result || '');
      const idx = str.indexOf(',');
      resolve(idx >= 0 ? str.slice(idx + 1) : '');
    };
    reader.onerror = () => reject(new Error('Audio read failed'));
    reader.readAsDataURL(blob);
  });
}

export default function AdminTranslationTrainingHub({
  authToken,
  onStatusMessage,
}: AdminTranslationTrainingHubProps) {
  const [config, setConfig] = useState<TranslationAiTrainingConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Voice & Text Training Recorder State
  const [isRecordingTrain, setIsRecordingTrain] = useState(false);
  const [trainSeconds, setTrainSeconds] = useState(0);
  const [trainAudioBlob, setTrainAudioBlob] = useState<Blob | null>(null);
  const [trainAudioUrl, setTrainAudioUrl] = useState<string | null>(null);
  const [trainTextNote, setTrainTextNote] = useState('');
  const [submittingTrain, setSubmittingTrain] = useState(false);
  const [lastExtraction, setLastExtraction] = useState<{
    transcript: string;
    ruleTitle: string;
    ruleInstruction: string;
    addedTermsCount: number;
  } | null>(null);
  const trainRecRef = useRef<MediaRecorder | null>(null);
  const trainStreamRef = useRef<MediaStream | null>(null);
  const trainChunksRef = useRef<Blob[]>([]);
  const trainTimerRef = useRef<number | null>(null);

  // Live Test Lab State
  const [testSourceLang, setTestSourceLang] = useState('auto');
  const [testTargetLang, setTestTargetLang] = useState('en');
  const [testSampleText, setTestSampleText] = useState(
    'الحمد کے شروع میں ہمارے پاس یہاں ہمزۃ الوصل ہے، ہم اس کو فتحہ کا سائن دیں گے، لام کے پاس سکون ہے تو یہ ال ہو جاتا ہے'
  );
  const [isRecordingTest, setIsRecordingTest] = useState(false);
  const [testAudioBlob, setTestAudioBlob] = useState<Blob | null>(null);
  const [runningTest, setRunningTest] = useState(false);
  const [testResult, setTestResult] = useState<{
    sourceTranscript: string;
    targetLanguageLabel: string;
    segments: TranslationSegment[];
    audioBase64?: string;
    audioMimeType?: string;
    latencyMs: number;
  } | null>(null);
  const testRecRef = useRef<MediaRecorder | null>(null);
  const testStreamRef = useRef<MediaStream | null>(null);
  const testChunksRef = useRef<Blob[]>([]);

  // Protected Term Dictionary State
  const [termSearch, setTermSearch] = useState('');
  const [termCatFilter, setTermCatFilter] = useState<'all' | ProtectedTermCategory>('all');
  const [newTermText, setNewTermText] = useState('');
  const [newTermHint, setNewTermHint] = useState('');
  const [newTermCat, setNewTermCat] = useState<ProtectedTermCategory>('tajweed_rule');
  const [savingTerm, setSavingTerm] = useState(false);

  // Custom Directive Editor State
  const [directiveDraft, setDirectiveDraft] = useState('');
  const [savingDirective, setSavingDirective] = useState(false);

  const targetLanguages = useMemo(() => getTargetTranslationLanguages(), []);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/admin/translation-training', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Unable to load AI translation training configuration.');
      }
      setConfig(data.config);
      setDirectiveDraft(data.config?.customSystemDirective || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load configuration.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    return () => {
      if (trainTimerRef.current !== null) window.clearInterval(trainTimerRef.current);
      if (trainStreamRef.current) trainStreamRef.current.getTracks().forEach((t) => t.stop());
      if (testStreamRef.current) testStreamRef.current.getTracks().forEach((t) => t.stop());
      if (trainAudioUrl) URL.revokeObjectURL(trainAudioUrl);
    };
  }, [trainAudioUrl]);

  const stopTrainRecording = () => {
    if (trainTimerRef.current !== null) {
      window.clearInterval(trainTimerRef.current);
      trainTimerRef.current = null;
    }
    if (trainRecRef.current && trainRecRef.current.state !== 'inactive') {
      trainRecRef.current.stop();
    }
    setIsRecordingTrain(false);
  };

  const startTrainRecording = async () => {
    setErrorMsg(null);
    setLastExtraction(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      trainStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';
      trainChunksRef.current = [];
      const rec = new MediaRecorder(stream, { mimeType });
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) trainChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        trainStreamRef.current = null;
        if (trainChunksRef.current.length > 0) {
          const blob = new Blob(trainChunksRef.current, { type: mimeType });
          setTrainAudioBlob(blob);
          setTrainAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        }
      };
      rec.start(250);
      trainRecRef.current = rec;
      setTrainAudioBlob(null);
      setTrainSeconds(0);
      setIsRecordingTrain(true);
      trainTimerRef.current = window.setInterval(() => {
        setTrainSeconds((s) => {
          if (s + 1 >= 60) {
            stopTrainRecording();
            return 60;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setErrorMsg('Microphone permission is required to record voice training instructions.');
    }
  };

  const handleSubmitVoiceTraining = async () => {
    if (!trainAudioBlob && !trainTextNote.trim()) {
      setErrorMsg('Record a voice instruction or enter a text training note first.');
      return;
    }
    setSubmittingTrain(true);
    setErrorMsg(null);
    try {
      const audioBase64 = trainAudioBlob ? await blobToBase64(trainAudioBlob) : undefined;
      const resp = await fetch('/api/admin/translation-training/voice', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          audioBase64,
          audioMimeType: trainAudioBlob?.type || 'audio/webm',
          instructionText: trainTextNote.trim() || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Failed to save AI training.');
      }
      setConfig(data.config);
      setLastExtraction({
        transcript: data.extraction?.transcript || trainTextNote.trim(),
        ruleTitle: data.extraction?.ruleTitle || 'Trained Rule Saved',
        ruleInstruction: data.extraction?.ruleInstruction || '',
        addedTermsCount: Array.isArray(data.extraction?.protectedTerms)
          ? data.extraction.protectedTerms.length
          : 0,
      });
      setTrainAudioBlob(null);
      setTrainTextNote('');
      onStatusMessage?.('AI translation agent trained and updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to train AI agent.');
    } finally {
      setSubmittingTrain(false);
    }
  };

  const toggleTestRecording = async () => {
    if (isRecordingTest) {
      if (testRecRef.current && testRecRef.current.state !== 'inactive') {
        testRecRef.current.stop();
      }
      setIsRecordingTest(false);
      return;
    }
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      testStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      testChunksRef.current = [];
      const rec = new MediaRecorder(stream, { mimeType });
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) testChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        testStreamRef.current = null;
        if (testChunksRef.current.length > 0) {
          const blob = new Blob(testChunksRef.current, { type: mimeType });
          setTestAudioBlob(blob);
        }
      };
      rec.start(200);
      testRecRef.current = rec;
      setTestAudioBlob(null);
      setIsRecordingTest(true);
    } catch {
      setErrorMsg('Microphone permission is required for voice test.');
    }
  };

  const handleRunTest = async (useVoiceAudio: boolean) => {
    setRunningTest(true);
    setErrorMsg(null);
    try {
      const audioBase64 =
        useVoiceAudio && testAudioBlob ? await blobToBase64(testAudioBlob) : undefined;
      const resp = await fetch('/api/admin/translation-training/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          audioBase64,
          audioMimeType: testAudioBlob?.type || 'audio/webm',
          sampleText: useVoiceAudio ? undefined : testSampleText,
          sourceLanguage: testSourceLang,
          targetLanguageCode: testTargetLang,
          useVoiceBlueprint: true,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Live translation test failed.');
      }
      setTestResult({
        sourceTranscript: data.sourceTranscript,
        targetLanguageLabel: data.targetLanguageLabel,
        segments: data.segments || [],
        audioBase64: data.audioBase64,
        audioMimeType: data.audioMimeType,
        latencyMs: data.latencyMs || 0,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Test execution failed.');
    } finally {
      setRunningTest(false);
    }
  };

  const playTestAudio = () => {
    if (!testResult?.audioBase64) return;
    const audio = new Audio(
      `data:${testResult.audioMimeType || 'audio/wav'};base64,${testResult.audioBase64}`
    );
    void audio.play().catch(() => {});
  };

  const handleAddProtectedTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTermText.trim()) return;
    setSavingTerm(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/admin/translation-training/terms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          term: newTermText.trim(),
          phoneticHint: newTermHint.trim() || undefined,
          category: newTermCat,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Unable to add term.');
      }
      setConfig(data.config);
      setNewTermText('');
      setNewTermHint('');
      onStatusMessage?.('Protected Tajweed term added.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save protected term.');
    } finally {
      setSavingTerm(false);
    }
  };

  const handleDeleteTerm = async (id: string) => {
    try {
      const resp = await fetch(`/api/admin/translation-training/terms/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        setConfig(data.config);
      }
    } catch {
      // Ignore delete error
    }
  };

  const handleUpdateDirectives = async (payload: Record<string, unknown>, msg?: string) => {
    setSavingDirective(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/admin/translation-training/directives', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Unable to save directives.');
      }
      setConfig(data.config);
      setDirectiveDraft(data.config?.customSystemDirective || '');
      if (msg) onStatusMessage?.(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update directives.');
    } finally {
      setSavingDirective(false);
    }
  };

  const filteredTerms = useMemo(() => {
    const list = config?.protectedTerms || [];
    const q = termSearch.trim().toLowerCase();
    return list.filter((t) => {
      if (termCatFilter !== 'all' && t.category !== termCatFilter) return false;
      if (!q) return true;
      return (
        t.term.toLowerCase().includes(q) ||
        (t.phoneticHint || '').toLowerCase().includes(q) ||
        (t.note || '').toLowerCase().includes(q)
      );
    });
  }, [config?.protectedTerms, termSearch, termCatFilter]);

  if (loading && !config) {
    return (
      <div className="rounded-2xl border border-[#E5DCC3] bg-white p-10 text-center space-y-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#0B3B2E] mx-auto" />
        <p className="text-sm font-medium text-slate-600">
          Loading Real-Time AI Translation &amp; Voice Training Studio...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#C28E2B]/40 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[#0B3B2E]">
            <Languages className="w-5 h-5 text-[#C28E2B]" />
            <h1 className="text-xl font-bold tracking-tight">
              Live 1-on-1 AI Translation &amp; Voice Training Studio
            </h1>
          </div>
          <p className="text-sm text-slate-600 max-w-3xl">
            Continuously train the Quran &amp; Tajweed translation agent via voice or text so Quranic verses, Arabic letters, Harakaat, phonetic sounds, and Tajweed rules are strictly preserved verbatim while Teacher ↔ Student explanations translate in real time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadConfig()}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Strict Lock Settings + KPI Strip */}
      {config && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-[#E5DCC3] bg-white p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Arabic &amp; Tajweed Lock
              </span>
              <button
                type="button"
                onClick={() =>
                  void handleUpdateDirectives(
                    { strictArabicAndTajweedLock: !config.strictArabicAndTajweedLock },
                    'Arabic & Tajweed lock updated.'
                  )
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  config.strictArabicAndTajweedLock
                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {config.strictArabicAndTajweedLock ? 'STRICT ON' : 'OFF'}
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Never translates Quranic Ayahs, Harakaat, Arabic letters, or phonetic sounds.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5DCC3] bg-white p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Context Segmentation
              </span>
              <button
                type="button"
                onClick={() =>
                  void handleUpdateDirectives(
                    { strictContextAwareness: !config.strictContextAwareness },
                    'Context awareness setting updated.'
                  )
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  config.strictContextAwareness
                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {config.strictContextAwareness ? 'ACTIVE' : 'STANDARD'}
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Splits Urdu/English/French explanations from Arabic tokens at exact word boundaries.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5DCC3] bg-white p-4 space-y-1">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Protected Memory Bank
            </p>
            <p className="text-2xl font-bold text-[#0B3B2E] tabular-nums">
              {config.protectedTerms.length}
            </p>
            <p className="text-xs text-slate-500">
              Arabic letters, Harakaat &amp; Tajweed terms locked
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5DCC3] bg-white p-4 space-y-1">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Trained Context Rules
            </p>
            <p className="text-2xl font-bold text-[#0B3B2E] tabular-nums">
              {config.trainingRules.filter((r) => r.active).length}{' '}
              <span className="text-xs font-normal text-slate-500">
                / {config.trainingRules.length} rules
              </span>
            </p>
            <p className="text-xs text-slate-500">
              {config.trainingExamples.length} few-shot classroom examples active
            </p>
          </div>
        </div>
      )}

      {/* Main 2-Column Interactive Training Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* LEFT COLUMN (7 cols): Voice AI Trainer + Live Tajweed Test Lab */}
        <div className="xl:col-span-7 space-y-6">
          {/* 1. Voice & Text AI Training Studio */}
          <div className="rounded-2xl border border-[#C28E2B]/45 bg-white p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0B3B2E] flex items-center gap-2">
                  <Mic className="w-4 h-4 text-[#C28E2B]" />
                  Train AI via Voice Recording or Text Rules
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Speak naturally (Urdu/English + Arabic Tajweed sounds) to teach the agent which sounds and terms to leave untouched vs. what to translate.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#FFF8E6] border border-[#E5DCC3] text-[11px] font-semibold text-[#8C6218] shrink-0">
                Voice Memory Trainer
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#FAFAF7] p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                {!isRecordingTrain ? (
                  <button
                    type="button"
                    onClick={() => void startTrainRecording()}
                    className="px-4 py-2.5 rounded-xl bg-[#0B3B2E] hover:bg-[#082D23] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Mic className="w-4 h-4 text-[#F5D68E]" />
                    Record Training Voice Instruction
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopTrainRecording}
                    className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer animate-pulse"
                  >
                    <Square className="w-3.5 h-3.5 fill-white" />
                    Stop Recording ({trainSeconds}s)
                  </button>
                )}

                {trainAudioUrl && !isRecordingTrain && (
                  <audio controls src={trainAudioUrl} className="h-9 max-w-full" />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Optional Written Context / Phonetic Rule (or describe along with voice):
                </label>
                <textarea
                  rows={3}
                  value={trainTextNote}
                  onChange={(e) => setTrainTextNote(e.target.value)}
                  placeholder='Example: جب میں کہوں "لام کے اوپر ضمہ" تو لام اور ضمہ کو ٹرانسلیٹ نہیں کرنا، صرف "کے اوپر" کو ٹرانسلیٹ کرنا ہے۔ یا "ال" کا ساؤنڈ ہمیشہ عربی میں رہے گا۔'
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-[#0B3B2E]"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500">
                  AI extracts transcript, protected phonetic sounds, and context rules automatically.
                </span>
                <button
                  type="button"
                  disabled={submittingTrain || (!trainAudioBlob && !trainTextNote.trim())}
                  onClick={() => void handleSubmitVoiceTraining()}
                  className="px-4 py-2 rounded-xl bg-[#C28E2B] hover:bg-[#AE7C1F] disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  {submittingTrain ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  Analyze &amp; Save to AI Memory
                </button>
              </div>
            </div>

            {lastExtraction && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-4 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-emerald-950">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Saved Rule: {lastExtraction.ruleTitle} (+{lastExtraction.addedTermsCount} protected term(s))
                </div>
                <p className="text-slate-700 italic">
                  Transcribed: “{lastExtraction.transcript}”
                </p>
                <p className="text-slate-700">{lastExtraction.ruleInstruction}</p>
              </div>
            )}
          </div>

          {/* 2. Live Tajweed & Bi-Directional Test Lab */}
          <div className="rounded-2xl border border-[#E5DCC3] bg-white p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0B3B2E] flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-[#C28E2B]" />
                  Live Tajweed &amp; Bi-Directional Test Lab
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Verify exact word-by-word preservation of Arabic terms, Harakaat, and spoken audio before or between classes.
                </p>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setTestSourceLang('ur');
                  setTestTargetLang('en');
                  setTestSampleText(
                    'الحمد کے شروع میں ہمارے پاس یہاں ہمزۃ الوصل ہے، ہم اس کو فتحہ کا سائن دیں گے، لام کے پاس سکون ہے تو یہ ال ہو جاتا ہے'
                  );
                }}
                className="px-2.5 py-1 rounded-lg bg-[#FFF8E6] hover:bg-[#F5E7BC] border border-[#E5DCC3] text-[11px] font-semibold text-[#8C6218] cursor-pointer"
              >
                Test Preset: الحمد / ہمزۃ الوصل / ال
              </button>
              <button
                type="button"
                onClick={() => {
                  setTestSourceLang('ur');
                  setTestTargetLang('fr');
                  setTestSampleText('لام کے اوپر ضمہ');
                }}
                className="px-2.5 py-1 rounded-lg bg-[#FFF8E6] hover:bg-[#F5E7BC] border border-[#E5DCC3] text-[11px] font-semibold text-[#8C6218] cursor-pointer"
              >
                Test Preset: لام کے اوپر ضمہ (Urdu → French)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTestSourceLang('fr');
                  setTestTargetLang('ur');
                  setTestSampleText(
                    'Bonjour Ustaz, comment je dois prononcer غُنّہ dans ثُمَّ ?'
                  );
                }}
                className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[11px] font-semibold text-sky-900 cursor-pointer"
              >
                Test Preset: Student French → Teacher Urdu
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Speaker Language (Teacher or Student)
                </label>
                <select
                  value={testSourceLang}
                  onChange={(e) => setTestSourceLang(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-800"
                >
                  <option value="auto">Auto-Detect Language</option>
                  {targetLanguages.map((l) => (
                    <option key={`ts-${l.code}`} value={l.code}>
                      {l.label} ({l.nativeName})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Listener Receives Translation In
                </label>
                <select
                  value={testTargetLang}
                  onChange={(e) => setTestTargetLang(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-800"
                >
                  {targetLanguages.map((l) => (
                    <option key={`tt-${l.code}`} value={l.code}>
                      {l.label} ({l.nativeName})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <textarea
              rows={2}
              value={testSampleText}
              onChange={(e) => setTestSampleText(e.target.value)}
              dir="auto"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={runningTest}
                  onClick={() => void handleRunTest(false)}
                  className="px-4 py-2 rounded-xl bg-[#0B3B2E] hover:bg-[#082D23] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {runningTest ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  Run Text Translation Test
                </button>

                <button
                  type="button"
                  onClick={() => void toggleTestRecording()}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    isRecordingTest
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  {isRecordingTest ? 'Stop Mic Test' : 'Record Voice Test'}
                </button>

                {testAudioBlob && !isRecordingTest && (
                  <button
                    type="button"
                    disabled={runningTest}
                    onClick={() => void handleRunTest(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#C28E2B] hover:bg-[#AE7C1F] text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Test Recorded Voice
                  </button>
                )}
              </div>
            </div>

            {testResult && (
              <div className="rounded-xl border border-slate-200 bg-[#071D17] text-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-200">
                  <span>
                    Target: <strong className="text-[#F5D68E]">{testResult.targetLanguageLabel}</strong> ·{' '}
                    <span className="font-mono tabular-nums">{testResult.latencyMs}ms</span>
                  </span>
                  {testResult.audioBase64 && (
                    <button
                      type="button"
                      onClick={playTestAudio}
                      className="px-3 py-1 rounded-lg bg-[#C28E2B] hover:bg-[#AE7C1F] text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Play Translated Voice Audio
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-300 italic" dir="auto">
                  Source Transcript: “{testResult.sourceTranscript}”
                </p>

                <div className="flex flex-wrap gap-1.5" dir="auto">
                  {testResult.segments.map((seg, i) => (
                    <span
                      key={`seg-res-${i}`}
                      className={`px-2 py-1 rounded-lg text-xs border ${
                        seg.kind === 'PROTECTED_ARABIC_TAJWEED'
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-[#F5D68E] font-bold'
                          : 'bg-white/10 border-white/15 text-white'
                      }`}
                    >
                      <span className="block text-[9px] uppercase tracking-wider opacity-75">
                        {seg.kind === 'PROTECTED_ARABIC_TAJWEED'
                          ? 'Protected · Untranslated'
                          : 'Translated'}
                      </span>
                      {seg.translatedText}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Protected Terms Memory Bank + Directives */}
        <div className="xl:col-span-5 space-y-6">
          {/* Protected Arabic, Harakaat & Tajweed Memory Bank */}
          <div className="rounded-2xl border border-[#E5DCC3] bg-white p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#0B3B2E] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C28E2B]" />
                Protected Arabic &amp; Tajweed Memory Bank
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                All terms saved here are strictly locked and never translated.
              </p>
            </div>

            <form onSubmit={(e) => void handleAddProtectedTerm(e)} className="space-y-2.5 bg-[#FAFAF7] p-3 rounded-xl border border-slate-200">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newTermText}
                  onChange={(e) => setNewTermText(e.target.value)}
                  placeholder="Arabic/Tajweed term (e.g. ہمزۃ الوصل)"
                  dir="auto"
                  className="col-span-2 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                />
                <input
                  type="text"
                  value={newTermHint}
                  onChange={(e) => setNewTermHint(e.target.value)}
                  placeholder="Phonetic hint (e.g. Hamzat-ul-Wasl)"
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                />
                <select
                  value={newTermCat}
                  onChange={(e) => setNewTermCat(e.target.value as ProtectedTermCategory)}
                  className="h-9 px-2 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  {(Object.keys(CATEGORY_LABELS) as ProtectedTermCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={savingTerm || !newTermText.trim()}
                className="w-full h-9 rounded-lg bg-[#0B3B2E] hover:bg-[#082D23] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Protected Term to Memory Bank
              </button>
            </form>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={termSearch}
                  onChange={(e) => setTermSearch(e.target.value)}
                  placeholder="Search Arabic or Tajweed term..."
                  className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 text-xs"
                />
              </div>
              <select
                value={termCatFilter}
                onChange={(e) =>
                  setTermCatFilter(e.target.value as 'all' | ProtectedTermCategory)
                }
                className="h-8 px-2 rounded-lg border border-slate-200 text-xs bg-white"
              >
                <option value="all">All Categories</option>
                {(Object.keys(CATEGORY_LABELS) as ProtectedTermCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {filteredTerms.map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#0B3B2E]" dir="auto">
                        {item.term}
                      </span>
                      {item.phoneticHint && (
                        <span className="text-[11px] text-slate-500 truncate">
                          ({item.phoneticHint})
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {CATEGORY_LABELS[item.category]} ·{' '}
                      {item.source === 'voice_trained'
                        ? 'Voice Trained'
                        : item.source === 'manual'
                          ? 'Admin Added'
                          : 'Built-In Seed'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteTerm(item.id)}
                    title="Remove term"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {filteredTerms.length === 0 && (
                <p className="p-4 text-center text-xs text-slate-500">
                  No matching protected terms.
                </p>
              )}
            </div>
          </div>

          {/* Learned Context Rules & Core Directive */}
          {config && (
            <div className="rounded-2xl border border-[#E5DCC3] bg-white p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-[#0B3B2E] flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#C28E2B]" />
                  Trained Context Rules &amp; Core AI Directive
                </h2>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Master System Directive
                </label>
                <textarea
                  rows={3}
                  value={directiveDraft}
                  onChange={(e) => setDirectiveDraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800"
                />
                <button
                  type="button"
                  disabled={savingDirective}
                  onClick={() =>
                    void handleUpdateDirectives(
                      { customSystemDirective: directiveDraft },
                      'Master system directive saved.'
                    )
                  }
                  className="px-3.5 py-1.5 rounded-lg bg-[#0B3B2E] hover:bg-[#082D23] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Core Directive
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pt-2 border-t border-slate-100">
                {config.trainingRules.map((rule) => (
                  <div
                    key={rule.id}
                    className={`rounded-xl border p-3 space-y-1.5 text-xs ${
                      rule.active
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-slate-200 bg-slate-50 opacity-70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-[#0B3B2E]">{rule.title}</p>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateDirectives({ toggleRuleId: rule.id })
                          }
                          className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold cursor-pointer"
                        >
                          {rule.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateDirectives({ deleteRuleId: rule.id })
                          }
                          className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-700 leading-relaxed">
                      {rule.instruction}
                    </p>
                    {rule.audioTranscript && (
                      <p className="text-[10px] text-slate-500 italic" dir="auto">
                        Voice note: “{rule.audioTranscript}”
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Classroom Voice Blueprints & RBAC Audit Overview */}
      <TranslationAuditOverviewCard authToken={authToken} />
    </div>
  );
}
