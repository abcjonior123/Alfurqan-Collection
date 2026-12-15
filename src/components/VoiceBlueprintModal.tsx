import {
  AlertCircle,
  Check,
  CheckCircle2,
  Mic,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  acquireMicStreamCrossDevice,
  buildMultilingualVoiceBlueprint,
  formatMicPermissionError,
  startVoiceSampleRecorder,
  VOICE_BLUEPRINT_STEPS,
  type BlueprintMatchDiagnostics,
  type VoiceBlueprint,
  type VoiceBlueprintStepKey,
  type VoiceLanguageProfile,
  type VoiceSampleRecorderHandle,
} from '../utils/audioProcessor';

import {
  getTargetTranslationLanguages,
  isTranslationControllerRole,
  type TeacherVoiceBlueprintRecord,
  type TranslationSegment,
} from '../data/translationLanguages';

interface VoiceBlueprintModalProps {
  isOpen: boolean;
  displayName: string;
  selectedMicId?: string;
  existingRawStream?: MediaStream | null;
  currentBlueprint: VoiceBlueprint | null;
  canUseProStudioAudio: boolean;
  currentAudioMode: string;
  authToken?: string;
  viewerRole?: string;
  getLiveDiagnostics?: () => BlueprintMatchDiagnostics | null;
  onSaveBlueprint: (blueprint: VoiceBlueprint) => void;
  onServerBlueprintUpdated?: (record: TeacherVoiceBlueprintRecord | null) => void;
  onClearBlueprint: () => void;
  onClose: () => void;
}

export default function VoiceBlueprintModal({
  isOpen,
  displayName,
  selectedMicId,
  existingRawStream,
  currentBlueprint,
  canUseProStudioAudio,
  currentAudioMode,
  authToken,
  viewerRole,
  getLiveDiagnostics,
  onSaveBlueprint,
  onServerBlueprintUpdated,
  onClearBlueprint,
  onClose,
}: VoiceBlueprintModalProps) {
  const isStaffVoiceCloneEligible = isTranslationControllerRole(viewerRole);
  const targetLangOptions = useMemo(() => getTargetTranslationLanguages(), []);
  const [stepIdx, setStepIdx] = useState(0);
  const [freeRecitationMode, setFreeRecitationMode] = useState(false);

  const [recordedProfiles, setRecordedProfiles] = useState<
    Partial<Record<VoiceBlueprintStepKey, VoiceLanguageProfile>>
  >(() => currentBlueprint?.sampleProfiles || {});
  const [previewUrls, setPreviewUrls] = useState<
    Partial<Record<VoiceBlueprintStepKey, string>>
  >({});
  const [noiseFloor, setNoiseFloor] = useState<number>(
    currentBlueprint?.noiseFloorEnergy ?? 95
  );

  const [isRecordingStep, setIsRecordingStep] = useState(false);
  const [liveMicLevel, setLiveMicLevel] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [activeFrames, setActiveFrames] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [micReadyError, setMicReadyError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [isTestingLive, setIsTestingLive] = useState(false);
  const [liveDiag, setLiveDiag] = useState<BlueprintMatchDiagnostics | null>(null);

  // Voice Cloning Consent & Target Language Preview State (Teachers / Staff only)
  const [voiceCloneConsent, setVoiceCloneConsent] = useState(true);
  const [voiceGenderHint, setVoiceGenderHint] = useState<'male' | 'female'>('male');
  const [testLangCode, setTestLangCode] = useState('fr');
  const [isTestingClone, setIsTestingClone] = useState(false);
  const [clonePreviewResult, setClonePreviewResult] = useState<{
    segments: TranslationSegment[];
    audioDataUrl?: string;
    latencyMs: number;
    voicePersonaUsed: string;
    error?: string;
  } | null>(null);

  const ownedStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<VoiceSampleRecorderHandle | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const previewUrlsRef = useRef<Partial<Record<VoiceBlueprintStepKey, string>>>({});

  useEffect(() => {
    previewUrlsRef.current = previewUrls;
  }, [previewUrls]);

  // Sync existing blueprint when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setRecordedProfiles(currentBlueprint?.sampleProfiles || {});
    setNoiseFloor(currentBlueprint?.noiseFloorEnergy ?? 95);
    setStepError(null);
    setMicReadyError(null);
    setStatusMessage(null);
  }, [isOpen, currentBlueprint]);

  const releaseOwnedResources = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (recorderRef.current) {
      recorderRef.current.cancel();
      recorderRef.current = null;
    }
    if (ownedStreamRef.current) {
      ownedStreamRef.current.getTracks().forEach((t) => t.stop());
      ownedStreamRef.current = null;
    }
    setIsRecordingStep(false);
    setLiveMicLevel(0);
    setElapsedMs(0);
    setActiveFrames(0);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      releaseOwnedResources();
    }
  }, [isOpen, releaseOwnedResources]);

  useEffect(() => {
    return () => {
      releaseOwnedResources();
      Object.values(previewUrlsRef.current).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [releaseOwnedResources]);

  // Live diagnostics poll when testing saved blueprint in meeting/lobby
  useEffect(() => {
    if (!isOpen || !isTestingLive || !getLiveDiagnostics) return;
    const iv = window.setInterval(() => {
      setLiveDiag(getLiveDiagnostics());
    }, 110);
    return () => window.clearInterval(iv);
  }, [isOpen, isTestingLive, getLiveDiagnostics]);

  const currentStep = VOICE_BLUEPRINT_STEPS[stepIdx] || VOICE_BLUEPRINT_STEPS[0];

  const completedCount = useMemo(
    () =>
      VOICE_BLUEPRINT_STEPS.filter((s) => Boolean(recordedProfiles[s.key])).length,
    [recordedProfiles]
  );

  const ensureMicStream = useCallback(async (): Promise<MediaStream> => {
    if (
      existingRawStream &&
      existingRawStream.getAudioTracks().some((t) => t.readyState === 'live')
    ) {
      return existingRawStream;
    }
    if (
      ownedStreamRef.current &&
      ownedStreamRef.current.getAudioTracks().some((t) => t.readyState === 'live')
    ) {
      return ownedStreamRef.current;
    }
    const stream = await acquireMicStreamCrossDevice(selectedMicId, false);
    ownedStreamRef.current = stream;
    return stream;
  }, [existingRawStream, selectedMicId]);

  const handleStartStepRecording = async () => {
    if (isRecordingStep) return;
    setStepError(null);
    setMicReadyError(null);
    setStatusMessage(null);

    try {
      const stream = await ensureMicStream();
      const handle = await startVoiceSampleRecorder(stream);
      recorderRef.current = handle;
      setIsRecordingStep(true);
      setElapsedMs(0);
      setActiveFrames(0);
      setLiveMicLevel(0);

      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
      }
      pollTimerRef.current = window.setInterval(() => {
        if (!recorderRef.current) return;
        setLiveMicLevel(recorderRef.current.getLevel());
        setElapsedMs(recorderRef.current.getElapsedMs());
        setActiveFrames(recorderRef.current.getActiveFrameCount());
      }, 90);
    } catch (err) {
      setMicReadyError(formatMicPermissionError(err));
    }
  };

  const handleStopStepRecording = async () => {
    if (!recorderRef.current || !isRecordingStep) return;
    const handle = recorderRef.current;
    recorderRef.current = null;
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setIsRecordingStep(false);

    const isFree =
      currentStep.key === 'tilawat' && freeRecitationMode;
    const result = await handle.stopAndBuildSample(
      currentStep.key,
      currentStep.languageLabel,
      isFree
    );

    setLiveMicLevel(0);
    if (!result.ok) {
      setStepError(result.reason);
      return;
    }

    setStepError(null);
    setNoiseFloor((prev) => Math.round((prev + result.noiseFloorEnergy) / 2));
    setRecordedProfiles((prev) => ({
      ...prev,
      [currentStep.key]: result.profile,
    }));

    if (result.audioUrl) {
      setPreviewUrls((prev) => {
        const old = prev[currentStep.key];
        if (old) URL.revokeObjectURL(old);
        return { ...prev, [currentStep.key]: result.audioUrl };
      });
    }

    setStatusMessage(
      `${currentStep.languageLabel} sample captured (${result.profile.fundamentalHz} Hz).`
    );

    // Advance automatically to the next unrecorded step if any remain
    const nextUnrecorded = VOICE_BLUEPRINT_STEPS.findIndex(
      (s, idx) => idx > stepIdx && !recordedProfiles[s.key]
    );
    if (nextUnrecorded !== -1) {
      window.setTimeout(() => {
        setStepIdx(nextUnrecorded);
        setStatusMessage(null);
      }, 650);
    }
  };

  const handleCancelActiveRecording = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    recorderRef.current?.cancel();
    recorderRef.current = null;
    setIsRecordingStep(false);
    setLiveMicLevel(0);
    setElapsedMs(0);
    setActiveFrames(0);
  };

  const handleSaveAndActivate = async () => {
    if (completedCount === 0) {
      setStepError('Please record at least one voice sample before saving your blueprint.');
      return;
    }
    if (isStaffVoiceCloneEligible && !voiceCloneConsent) {
      setStepError(
        'Please confirm Voice Ownership & Real-Time Classroom Translation Consent before saving.'
      );
      return;
    }
    const bp = buildMultilingualVoiceBlueprint(
      recordedProfiles,
      displayName.trim() || 'Teacher Voice Profile',
      noiseFloor
    );
    releaseOwnedResources();
    onSaveBlueprint(bp);

    if (isStaffVoiceCloneEligible && authToken) {
      try {
        const totalDurationSec = Math.max(
          4,
          Math.round(
            Object.values(recordedProfiles).reduce(
              (acc, p) => acc + (p?.durationMs || 3500),
              0
            ) / 1000
          )
        );
        const res = await fetch('/api/portal/voice-blueprint', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            id: bp.id,
            label: bp.label,
            teacherName: displayName.trim() || 'Instructor',
            voiceGenderHint,
            fundamentalHz: bp.fundamentalHz,
            minFundamentalHz: bp.minFundamentalHz,
            maxFundamentalHz: bp.maxFundamentalHz,
            spectralCentroidHz: bp.spectralCentroidHz,
            timbreDescriptor: `${voiceGenderHint === 'female' ? 'Warm female' : 'Calm male'} Tajweed instructor (~${bp.fundamentalHz}Hz)`,
            languagesCovered: bp.languagesCovered,
            consentAccepted: voiceCloneConsent,
            consentAcceptedAt: new Date().toISOString(),
            sampleDurationSec: totalDurationSec,
          }),
        });
        const data = await res.json();
        if (res.ok && data?.blueprint) {
          onServerBlueprintUpdated?.(data.blueprint);
        }
      } catch {
        // Local blueprint remains active
      }
    }

    setStatusMessage(
      `Voice Blueprint active across ${bp.languagesCovered.join(', ')}!`
    );
  };

  const handleTestTargetClone = async () => {
    if (!authToken || !isStaffVoiceCloneEligible || isTestingClone) return;
    setIsTestingClone(true);
    setClonePreviewResult(null);
    const profiles = Object.values(recordedProfiles).filter(Boolean);
    const avgHz =
      profiles.length > 0
        ? Math.round(
            profiles.reduce((s, p) => s + (p?.fundamentalHz || 155), 0) / profiles.length
          )
        : currentBlueprint?.fundamentalHz || (voiceGenderHint === 'female' ? 205 : 145);

    try {
      const res = await fetch('/api/portal/voice-blueprint/test-clone', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          targetLanguageCode: testLangCode,
          fundamentalHz: avgHz,
          consentAccepted: voiceCloneConsent,
          timbreDescriptor: `${voiceGenderHint === 'female' ? 'Warm female' : 'Calm male'} Ustad voice`,
        }),
      });
      const data = await res.json();
      setClonePreviewResult({
        segments: Array.isArray(data?.segments) ? data.segments : [],
        audioDataUrl:
          data?.audioBase64 && data?.audioMimeType
            ? `data:${data.audioMimeType};base64,${data.audioBase64}`
            : undefined,
        latencyMs: Number(data?.latencyMs) || 0,
        voicePersonaUsed: String(data?.voicePersonaUsed || 'Charon'),
        error: data?.ok ? undefined : data?.error || 'Could not generate preview.',
      });
    } catch (err) {
      setClonePreviewResult({
        segments: [],
        latencyMs: 0,
        voicePersonaUsed: 'Charon',
        error: err instanceof Error ? err.message : 'Network error testing voice clone.',
      });
    } finally {
      setIsTestingClone(false);
    }
  };

  const handleResetAll = async () => {
    handleCancelActiveRecording();
    Object.values(previewUrlsRef.current).forEach((url) => {
      if (url) URL.revokeObjectURL(url);
    });
    setPreviewUrls({});
    setRecordedProfiles({});
    setStepError(null);
    setStatusMessage(null);
    setClonePreviewResult(null);
    setStepIdx(0);
    onClearBlueprint();
    if (isStaffVoiceCloneEligible && authToken) {
      fetch('/api/portal/voice-blueprint', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      })
        .then(() => onServerBlueprintUpdated?.(null))
        .catch(() => {});
    }
  };

  if (!isOpen) return null;

  const activeStepProfile = recordedProfiles[currentStep.key];
  const activeStepPreviewUrl = previewUrls[currentStep.key];
  const secondsLabel = (elapsedMs / 1000).toFixed(1);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-blueprint-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl sm:rounded-3xl bg-[#0B2921] text-white border border-[#C28E2B]/45 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#071D17] border-b border-[#C28E2B]/30 flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#F5D68E] shrink-0" />
              <h2
                id="voice-blueprint-modal-title"
                className="text-sm sm:text-base font-bold text-[#F5D68E] truncate"
              >
                Multilingual Voice Blueprint Setup
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-emerald-200/80 leading-snug">
              Locks onto your voice across{' '}
              <strong className="text-white">English, Arabic, Tilawat &amp; Urdu</strong> and
              filters background voices in{' '}
              {canUseProStudioAudio
                ? 'Studio Broadcast HD & Personalized Isolation'
                : 'Personalized Audio Isolation'}
              .
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              releaseOwnedResources();
              onClose();
            }}
            aria-label="Close Voice Blueprint modal"
            className="p-2 rounded-xl hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* 4-Step Progress Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {VOICE_BLUEPRINT_STEPS.map((step, idx) => {
              const isDone = Boolean(recordedProfiles[step.key]);
              const isCurrent = idx === stepIdx;
              return (
                <button
                  key={step.key}
                  type="button"
                  disabled={isRecordingStep}
                  onClick={() => {
                    setStepIdx(idx);
                    setStepError(null);
                    setStatusMessage(null);
                  }}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-between gap-1.5 ${
                    isCurrent
                      ? 'bg-[#0B3B2E] border-[#C28E2B] text-[#F5D68E]'
                      : isDone
                        ? 'bg-emerald-900/40 border-emerald-500/40 text-emerald-100 hover:border-emerald-400'
                        : 'bg-[#071D17] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider opacity-75">
                      Step {idx + 1}
                    </p>
                    <p className="text-xs font-bold truncate">{step.languageLabel}</p>
                  </div>
                  {isDone ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-white/25 text-[10px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Mic Permission Fallback Error */}
          {micReadyError && (
            <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-xs text-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <span>{micReadyError}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleStartStepRecording()}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Mic Access</span>
              </button>
            </div>
          )}

          {/* Active Step Prompt Card */}
          <div className="rounded-2xl bg-[#071D17] border border-[#C28E2B]/30 p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
                  {currentStep.subtitle}
                </p>
                <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
                  {currentStep.title}
                </h3>
              </div>
              {activeStepProfile && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-bold text-emerald-200">
                  <Check className="w-3.5 h-3.5" />
                  Recorded ({activeStepProfile.fundamentalHz} Hz)
                </span>
              )}
            </div>

            {/* Tilawat Guided vs Free Recitation Toggle */}
            {currentStep.supportsFreeRecitation && (
              <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#0B2921] border border-white/10">
                <button
                  type="button"
                  disabled={isRecordingStep}
                  onClick={() => setFreeRecitationMode(false)}
                  className={`flex-1 min-w-[130px] py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    !freeRecitationMode
                      ? 'bg-[#C28E2B] text-slate-950 font-bold'
                      : 'text-emerald-100/80 hover:text-white'
                  }`}
                >
                  Ayatul Kursi (2:255)
                </button>
                <button
                  type="button"
                  disabled={isRecordingStep}
                  onClick={() => setFreeRecitationMode(true)}
                  className={`flex-1 min-w-[130px] py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    freeRecitationMode
                      ? 'bg-[#C28E2B] text-slate-950 font-bold'
                      : 'text-emerald-100/80 hover:text-white'
                  }`}
                >
                  Free Recitation (Optional)
                </button>
              </div>
            )}

            {/* Prompt Reading Box */}
            <div
              dir={currentStep.key === 'tilawat' && freeRecitationMode ? 'ltr' : currentStep.dir}
              lang={currentStep.key === 'tilawat' && freeRecitationMode ? 'en' : currentStep.lang}
              className="rounded-xl bg-[#0C2A22] border border-[#C28E2B]/25 p-4 sm:p-5"
            >
              {currentStep.key === 'tilawat' && freeRecitationMode ? (
                <p className="text-sm sm:text-base text-emerald-50 leading-relaxed">
                  {currentStep.freeRecitationPrompt}
                </p>
              ) : (
                <p
                  className={`text-white ${
                    currentStep.fontClass
                      ? `${currentStep.fontClass} text-lg sm:text-2xl leading-[2.05]`
                      : 'text-sm sm:text-base leading-relaxed'
                  }`}
                >
                  {currentStep.sampleText}
                </p>
              )}
              <p
                dir="ltr"
                lang="en"
                className="mt-2.5 text-[11px] text-emerald-200/75"
              >
                {currentStep.translationOrNote}
              </p>
            </div>

            {/* Live Audio Meter */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-emerald-200/85">
                <span className="flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-[#F5D68E]" />
                  {isRecordingStep
                    ? activeFrames >= 8
                      ? 'Voice detected clearly — keep reading or tap Stop & Save'
                      : 'Listening — please read aloud clearly...'
                    : 'Microphone Input Meter'}
                </span>
                <span className="font-mono tabular-nums text-[#F5D68E]">
                  {isRecordingStep ? `${secondsLabel}s · ${liveMicLevel}%` : `${liveMicLevel}%`}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    liveMicLevel > 12 ? 'bg-[#C28E2B]' : 'bg-emerald-500/50'
                  }`}
                  style={{ width: `${liveMicLevel}%` }}
                />
              </div>
            </div>

            {stepError && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-100 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>{stepError}</span>
              </div>
            )}

            {statusMessage && (
              <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-100 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Step Recording Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              {!isRecordingStep ? (
                <button
                  type="button"
                  onClick={() => void handleStartStepRecording()}
                  className="flex-1 min-w-[180px] min-h-[44px] px-4 rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <Mic className="w-4 h-4" />
                  <span>
                    {activeStepProfile
                      ? `Re-record ${currentStep.languageLabel}`
                      : `Record ${currentStep.languageLabel} Sample`}
                  </span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleStopStepRecording()}
                    className="flex-1 min-w-[180px] min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-md"
                  >
                    <Square className="w-4 h-4" />
                    <span>Stop &amp; Save Sample ({secondsLabel}s)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelActiveRecording}
                    className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>

            {/* Playback Preview if recorded */}
            {activeStepPreviewUrl && !isRecordingStep && (
              <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center gap-2">
                <span className="text-[11px] font-semibold text-emerald-200 inline-flex items-center gap-1 shrink-0">
                  <Play className="w-3.5 h-3.5 text-[#F5D68E]" />
                  Playback Check:
                </span>
                <audio
                  controls
                  src={activeStepPreviewUrl}
                  className="w-full h-8 accent-[#C28E2B]"
                />
              </div>
            )}
          </div>

          {/* Live Speaker Isolation Verification */}
          {(currentBlueprint || completedCount > 0) && getLiveDiagnostics && (
            <div className="rounded-2xl bg-[#071D17] border border-white/10 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-300" />
                  <span className="text-xs font-bold text-white">
                    Live Voice Isolation Monitor
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsTestingLive((v) => !v)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                    isTestingLive
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {isTestingLive ? 'Testing Live · Active' : 'Test Live Isolation'}
                </button>
              </div>
              {isTestingLive && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1">
                  <span
                    className={`px-2.5 py-1 rounded-full font-bold ${
                      liveDiag?.passing
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                    }`}
                  >
                    {liveDiag?.enabled
                      ? liveDiag.passing
                        ? `Enrolled Voice Locked${liveDiag.matchedLanguage ? ` · ${liveDiag.matchedLanguage}` : ''} (${liveDiag.similarity}%)`
                        : 'Background / Non-Enrolled Audio Suppressed'
                      : `Mode: ${currentAudioMode} (Save & enable blueprint to test lock)`}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Teacher Voice Cloning Consent & Target Language Preview (Teachers/Staff Only) */}
          {isStaffVoiceCloneEligible && (
            <div className="rounded-2xl bg-[#071D17] border border-[#C28E2B]/35 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#F5D68E]">
                    Real-Time Voice Cloning &amp; Tajweed Preservation Setup
                  </h3>
                  <p className="text-[11px] text-emerald-200/80">
                    Used only when an authorized Teacher/Staff enables live translation in class (Defaults OFF).
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setVoiceGenderHint('male')}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer border ${
                      voiceGenderHint === 'male'
                        ? 'bg-[#C28E2B] text-slate-950 border-[#C28E2B]'
                        : 'bg-white/5 text-slate-200 border-white/15'
                    }`}
                  >
                    Male Voice
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceGenderHint('female')}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer border ${
                      voiceGenderHint === 'female'
                        ? 'bg-[#C28E2B] text-slate-950 border-[#C28E2B]'
                        : 'bg-white/5 text-slate-200 border-white/15'
                    }`}
                  >
                    Female Voice
                  </button>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-[11px] text-emerald-100 cursor-pointer bg-white/5 rounded-xl p-2.5 border border-white/10">
                <input
                  type="checkbox"
                  checked={voiceCloneConsent}
                  onChange={(e) => setVoiceCloneConsent(e.target.checked)}
                  className="mt-0.5 accent-[#C28E2B] w-4 h-4 shrink-0"
                />
                <span>
                  I confirm these voice samples belong to me and consent to conditioning live student explanation translations on my vocal timbre. Quranic verses, Arabic words, and Tajweed rules always stay untranslated in original Arabic.
                </span>
              </label>

              {authToken && (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={testLangCode}
                      onChange={(e) => setTestLangCode(e.target.value)}
                      className="h-9 px-2.5 rounded-xl bg-[#0B2921] border border-[#C28E2B]/35 text-xs text-white"
                    >
                      {targetLangOptions.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          Test in {lang.label} ({lang.nativeName})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isTestingClone}
                      onClick={() => void handleTestTargetClone()}
                      className="h-9 px-3.5 rounded-xl bg-[#0B3B2E] hover:bg-[#0D4939] border border-[#C28E2B]/50 text-[#F5D68E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>
                        {isTestingClone
                          ? 'Synthesizing Preview...'
                          : 'Test Cloned Voice + Tajweed Guard'}
                      </span>
                    </button>
                  </div>

                  {clonePreviewResult && (
                    <div className="rounded-xl bg-[#0B2921] border border-white/10 p-3 space-y-2 text-xs">
                      {clonePreviewResult.error ? (
                        <p className="text-rose-300">{clonePreviewResult.error}</p>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-emerald-200/80">
                            <span>
                              Persona: <strong className="text-white">{clonePreviewResult.voicePersonaUsed}</strong>
                            </span>
                            <span>Latency: {clonePreviewResult.latencyMs}ms</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 leading-relaxed">
                            {clonePreviewResult.segments.map((seg, i) => (
                              <span
                                key={`${i}-${seg.kind}`}
                                className={`px-2 py-0.5 rounded-lg text-[11px] ${
                                  seg.kind === 'PROTECTED_ARABIC_TAJWEED'
                                    ? 'bg-emerald-500/20 border border-emerald-400/40 text-[#F5D68E] font-semibold'
                                    : 'bg-white/10 text-slate-100'
                                }`}
                                title={
                                  seg.kind === 'PROTECTED_ARABIC_TAJWEED'
                                    ? 'Protected Arabic / Tajweed (Never Translated)'
                                    : 'Translated Explanation'
                                }
                              >
                                {seg.translatedText}
                              </span>
                            ))}
                          </div>
                          {clonePreviewResult.audioDataUrl && (
                            <audio
                              controls
                              autoPlay
                              src={clonePreviewResult.audioDataUrl}
                              className="w-full h-8 accent-[#C28E2B]"
                            />
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#071D17] border-t border-[#C28E2B]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center justify-between sm:justify-start gap-3 text-xs">
            <span className="text-emerald-200/85">
              Progress:{' '}
              <strong className="text-[#F5D68E]">
                {completedCount}/{VOICE_BLUEPRINT_STEPS.length} languages
              </strong>
            </span>
            {(currentBlueprint || completedCount > 0) && (
              <button
                type="button"
                disabled={isRecordingStep}
                onClick={handleResetAll}
                className="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200 font-semibold cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Blueprint</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                releaseOwnedResources();
                onClose();
              }}
              className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={isRecordingStep || completedCount === 0}
              onClick={handleSaveAndActivate}
              className="flex-1 sm:flex-none min-h-[42px] px-5 rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 text-xs sm:text-sm font-bold cursor-pointer shadow-md"
            >
              {completedCount === 4
                ? 'Save & Activate Multilingual Blueprint'
                : `Save Blueprint (${completedCount}/4)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
