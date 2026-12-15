import {
  ArrowLeftRight,
  Globe2,
  Languages,
  Lock,
  Mic,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  getSupportedTranslationLanguages,
  getTargetTranslationLanguages,
  getTranslationLanguageByCode,
  isTranslationControllerRole,
  type RoomTranslationState,
  type TranslationStaffTelemetryPacket,
} from '../data/translationLanguages';
import type { TeacherVoiceBlueprintRecord } from '../data/translationLanguages';
import type { VoiceBlueprint } from '../utils/audioProcessor';

interface ParticipantSummary {
  socketId: string;
  userId?: string;
  name: string;
  role: string;
}

interface ClassroomTranslationPanelProps {
  viewerRole: string;
  translationState: RoomTranslationState;
  participants: ParticipantSummary[];
  localVoiceBlueprint: VoiceBlueprint | null;
  serverVoiceBlueprint: TeacherVoiceBlueprintRecord | null;
  telemetryHistory: TranslationStaffTelemetryPacket[];
  deniedNotice: string | null;
  onToggleMaster: (enabled: boolean) => void;
  onUpdateTeacherSettings: (patch: {
    sourceLanguage?: string;
    studentToTeacherEnabled?: boolean;
    teacherTargetLanguageCode?: string;
  }) => void;
  onAssignStudent: (params: {
    studentKey: string;
    targetSocketId?: string;
    targetUserId?: string;
    studentName: string;
    enabled: boolean;
    languageCode: string;
    spokenLanguageCode?: string;
  }) => void;
  onOpenVoiceBlueprintModal: () => void;
}

export default function ClassroomTranslationPanel({
  viewerRole,
  translationState,
  participants,
  localVoiceBlueprint,
  serverVoiceBlueprint,
  telemetryHistory,
  deniedNotice,
  onToggleMaster,
  onUpdateTeacherSettings,
  onAssignStudent,
  onOpenVoiceBlueprintModal,
}: ClassroomTranslationPanelProps) {
  // STRICT RBAC UI GUARD: Students/Parents/Guests must never render translation controls
  if (!isTranslationControllerRole(viewerRole)) {
    return null;
  }

  const allLanguages = getSupportedTranslationLanguages();
  const targetLanguages = getTargetTranslationLanguages();
  const studentParticipants = participants.filter(
    (p) => !isTranslationControllerRole(p.role)
  );

  // Merge live student participants with any persisted room assignments
  const studentRows: Array<{
    key: string;
    socketId?: string;
    userId?: string;
    name: string;
    role: string;
    isOnline: boolean;
    enabled: boolean;
    languageCode: string;
    spokenLanguageCode: string;
  }> = [];

  const seenKeys = new Set<string>();
  for (const stu of studentParticipants) {
    const key = stu.userId || `sock:${stu.socketId}`;
    seenKeys.add(key);
    const matched =
      (stu.userId && translationState.studentAssignments[stu.userId]) ||
      translationState.studentAssignments[`sock:${stu.socketId}`] ||
      Object.values(translationState.studentAssignments).find(
        (a) =>
          a.socketId === stu.socketId ||
          a.studentName.trim().toLowerCase() === stu.name.trim().toLowerCase()
      );
    studentRows.push({
      key: matched?.studentKey || key,
      socketId: stu.socketId,
      userId: stu.userId,
      name: stu.name,
      role: stu.role,
      isOnline: true,
      enabled: Boolean(matched?.enabled && matched?.languageCode !== 'original'),
      languageCode: matched?.languageCode || 'original',
      spokenLanguageCode: matched?.spokenLanguageCode || 'auto',
    });
  }

  for (const [key, cfg] of Object.entries(translationState.studentAssignments)) {
    if (seenKeys.has(key)) continue;
    const alreadyMerged = studentRows.some(
      (r) =>
        r.key === key ||
        r.name.trim().toLowerCase() === cfg.studentName.trim().toLowerCase()
    );
    if (alreadyMerged) continue;
    studentRows.push({
      key,
      socketId: cfg.socketId,
      userId: cfg.studentUserId,
      name: cfg.studentName,
      role: 'student',
      isOnline: false,
      enabled: Boolean(cfg.enabled && cfg.languageCode !== 'original'),
      languageCode: cfg.languageCode || 'original',
      spokenLanguageCode: cfg.spokenLanguageCode || 'auto',
    });
  }

  const activeTranslatedCount = studentRows.filter(
    (r) => r.enabled && r.languageCode !== 'original'
  ).length;
  const blueprintReady = Boolean(serverVoiceBlueprint?.consentAccepted || localVoiceBlueprint);
  const teacherTargetLang = getTranslationLanguageByCode(
    translationState.teacherTargetLanguageCode || 'ur'
  );

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 text-xs">
      {/* Staff-Only Access Header & Master Default-OFF Toggle */}
      <div
        className={`rounded-2xl border p-3.5 space-y-3 transition-colors ${
          translationState.masterEnabled
            ? 'bg-emerald-950/70 border-emerald-400/50'
            : 'bg-[#071D17] border-[#C28E2B]/35'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <Languages className="w-4 h-4 text-[#F5D68E]" />
              <span className="font-bold text-[#F5D68E]">
                Live 1-on-1 Voice Translation
              </span>
            </div>
            <p className="text-[11px] text-emerald-200/75 leading-snug">
              Defaults <strong className="text-white">OFF</strong> every session. Only Teacher &amp; Admin Staff control these settings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleMaster(!translationState.masterEnabled)}
            aria-pressed={translationState.masterEnabled}
            className={`px-3 py-1.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
              translationState.masterEnabled
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md'
                : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{translationState.masterEnabled ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px]">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold ${
              translationState.masterEnabled ? 'text-emerald-300' : 'text-slate-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                translationState.masterEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
              }`}
            />
            {translationState.masterEnabled
              ? `Active · ${activeTranslatedCount} student route(s)${
                  translationState.studentToTeacherEnabled
                    ? ` · Student→${teacherTargetLang.code.toUpperCase()}`
                    : ''
                }`
              : 'OFF — Original Mic Audio Only (Zero API Cost)'}
          </span>
          {translationState.updatedBy && (
            <span className="text-[10px] text-slate-400">
              Set by {translationState.updatedBy} ({translationState.updatedByRole})
            </span>
          )}
        </div>
      </div>

      {deniedNotice && (
        <div className="rounded-xl bg-rose-950/70 border border-rose-500/40 px-3 py-2 text-[11px] text-rose-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{deniedNotice}</span>
        </div>
      )}

      {/* 1-on-1 Bi-Directional Settings: Teacher Speaks & Teacher Hears Student */}
      <div className="rounded-2xl bg-[#071D17] border border-[#C28E2B]/30 p-3 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-[#F5D68E] flex items-center gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5" />
            1-on-1 Bi-Directional Audio
          </span>
          <span className="text-[10px] text-emerald-200/75">Teacher ↔ Student</span>
        </div>

        {/* Teacher Spoken Language */}
        <div className="space-y-1">
          <label className="block text-[10px] font-semibold text-slate-300 uppercase tracking-wide">
            Teacher Speaks (Source Language)
          </label>
          <select
            value={translationState.sourceLanguage || 'auto'}
            onChange={(e) =>
              onUpdateTeacherSettings({ sourceLanguage: e.target.value })
            }
            className="w-full h-8 px-2 rounded-lg bg-[#0A261E] border border-[#C28E2B]/35 text-[11px] text-white"
          >
            <option value="auto">Auto-Detect (Urdu / English / Multilingual)</option>
            {targetLanguages.map((l) => (
              <option key={`src-${l.code}`} value={l.code}>
                {l.label} ({l.nativeName})
              </option>
            ))}
          </select>
        </div>

        {/* Student -> Teacher Reverse Translation */}
        <div className="pt-2 border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-white">
                Hear Student in Teacher’s Language
              </p>
              <p className="text-[10px] text-slate-400">
                Translate student’s French/Turkish speech for teacher
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateTeacherSettings({
                  studentToTeacherEnabled: !translationState.studentToTeacherEnabled,
                  teacherTargetLanguageCode:
                    !translationState.studentToTeacherEnabled &&
                    (!translationState.teacherTargetLanguageCode ||
                      translationState.teacherTargetLanguageCode === 'original')
                      ? 'ur'
                      : translationState.teacherTargetLanguageCode || 'ur',
                })
              }
              aria-pressed={translationState.studentToTeacherEnabled}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer shrink-0 transition-colors ${
                translationState.studentToTeacherEnabled
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/45'
                  : 'bg-white/10 text-slate-300 border border-white/15'
              }`}
            >
              {translationState.studentToTeacherEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Volume2 className="w-3.5 h-3.5 text-[#F5D68E] shrink-0" />
            <select
              value={
                translationState.studentToTeacherEnabled
                  ? translationState.teacherTargetLanguageCode || 'ur'
                  : 'original'
              }
              onChange={(e) => {
                const chosen = e.target.value;
                onUpdateTeacherSettings({
                  studentToTeacherEnabled: chosen !== 'original',
                  teacherTargetLanguageCode: chosen,
                });
              }}
              className="flex-1 h-8 px-2 rounded-lg bg-[#0A261E] border border-[#C28E2B]/35 text-[11px] text-white"
            >
              <option value="original">Original Student Audio (No Translation)</option>
              {targetLanguages.map((l) => (
                <option key={`t-hear-${l.code}`} value={l.code}>
                  Teacher Hears: {l.label} ({l.nativeName})
                </option>
              ))}
            </select>
          </div>
          {translationState.studentToTeacherEnabled && !translationState.masterEnabled && (
            <p className="text-[10px] text-amber-300">
              Switch Master Toggle ON above so student speech translates into {teacherTargetLang.label}.
            </p>
          )}
        </div>
      </div>

      {/* Teacher Voice Blueprint Readiness */}
      <div className="rounded-2xl bg-[#071D17] border border-white/10 p-3 flex items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#F5D68E] shrink-0" />
            <span className="font-bold text-white truncate">
              Teacher Voice Blueprint
            </span>
          </div>
          <p className="text-[10px] text-emerald-200/75 truncate">
            {serverVoiceBlueprint
              ? `Consented · ${serverVoiceBlueprint.fundamentalHz}Hz · Persona ${serverVoiceBlueprint.preferredTtsVoiceName || 'Matched'}`
              : localVoiceBlueprint
                ? `Calibrated locally (${localVoiceBlueprint.fundamentalHz}Hz) — Open Studio to save consent`
                : 'Not recorded yet — record 1-time blueprint for voice cloning'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenVoiceBlueprintModal}
          className="px-2.5 py-1.5 rounded-lg bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 text-[11px] font-bold cursor-pointer shrink-0"
        >
          {blueprintReady ? 'Studio' : 'Record'}
        </button>
      </div>

      {/* Tajweed Protection Guarantee Notice */}
      <div className="rounded-xl bg-[#0B3B2E]/60 border border-emerald-400/25 px-3 py-2 flex items-start gap-2 text-[11px] text-emerald-100">
        <ShieldCheck className="w-4 h-4 text-[#F5D68E] shrink-0 mt-0.5" />
        <span>
          <strong className="text-[#F5D68E]">Context Tajweed Lock:</strong> Quranic verses, Arabic letters (Lam, Alif), Harakaat (Fatha, Damma, Sukoon), and phonetic sounds are never translated—only explanations around them translate.
        </span>
      </div>

      {/* Per-Student Language Routing Matrix */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-bold text-[#F5D68E] flex items-center gap-1.5">
            <Globe2 className="w-3.5 h-3.5" />
            Per-Student Audio Routing
          </span>
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Lock className="w-3 h-3" /> Student UI Locked
          </span>
        </div>

        {studentRows.length === 0 ? (
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-center text-[11px] text-slate-300">
            Waiting for student to join this classroom. Once joined, select what language the student speaks and hears.
          </div>
        ) : (
          <div className="space-y-2">
            {studentRows.map((row) => {
              const langDef = getTranslationLanguageByCode(row.languageCode);
              return (
                <div
                  key={row.key}
                  className="rounded-xl bg-white/5 border border-white/10 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            row.isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                        <span>{row.name}</span>
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {row.isOnline ? 'Connected in class' : 'Saved room preference'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onAssignStudent({
                          studentKey: row.key,
                          targetSocketId: row.socketId,
                          targetUserId: row.userId,
                          studentName: row.name,
                          enabled: !row.enabled,
                          languageCode:
                            !row.enabled && row.languageCode === 'original'
                              ? 'fr'
                              : row.languageCode,
                          spokenLanguageCode: row.spokenLanguageCode,
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer shrink-0 ${
                        row.enabled
                          ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                          : 'bg-white/10 text-slate-300 border border-white/15'
                      }`}
                    >
                      {row.enabled ? 'Dubbing ON' : 'Original'}
                    </button>
                  </div>

                  {/* Student Hears Teacher In */}
                  <div className="space-y-1">
                    <label className="block text-[10px] text-slate-400">
                      Student Hears Teacher In:
                    </label>
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-3.5 h-3.5 text-[#F5D68E] shrink-0" />
                      <select
                        value={row.enabled ? row.languageCode : 'original'}
                        onChange={(e) => {
                          const chosen = e.target.value;
                          onAssignStudent({
                            studentKey: row.key,
                            targetSocketId: row.socketId,
                            targetUserId: row.userId,
                            studentName: row.name,
                            enabled: chosen !== 'original',
                            languageCode: chosen,
                            spokenLanguageCode: row.spokenLanguageCode,
                          });
                        }}
                        className="flex-1 h-8 px-2 rounded-lg bg-[#071D17] border border-[#C28E2B]/35 text-[11px] text-white"
                      >
                        {allLanguages.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.label} ({l.nativeName})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Student Speaks (Language Hint) */}
                  <div className="space-y-1">
                    <label className="block text-[10px] text-slate-400">
                      Student Speaks (For Student → Teacher Translation):
                    </label>
                    <div className="flex items-center gap-2">
                      <Mic className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      <select
                        value={row.spokenLanguageCode || 'auto'}
                        onChange={(e) => {
                          onAssignStudent({
                            studentKey: row.key,
                            targetSocketId: row.socketId,
                            targetUserId: row.userId,
                            studentName: row.name,
                            enabled: row.enabled,
                            languageCode: row.languageCode,
                            spokenLanguageCode: e.target.value,
                          });
                        }}
                        className="flex-1 h-8 px-2 rounded-lg bg-[#071D17] border border-white/15 text-[11px] text-white"
                      >
                        <option value="auto">Auto-Detect (French / Turkish / etc.)</option>
                        {targetLanguages.map((l) => (
                          <option key={`stu-spk-${l.code}`} value={l.code}>
                            {l.label} ({l.nativeName})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {row.enabled && !translationState.masterEnabled && (
                    <p className="text-[10px] text-amber-300">
                      Assigned {langDef.label} — switch Master Toggle ON above to start streaming.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Tajweed Segmentation & Latency Monitor */}
      <div className="space-y-2 pt-1 border-t border-white/10">
        <div className="flex items-center justify-between">
          <span className="font-bold text-white flex items-center gap-1.5">
            <Mic className="w-3.5 h-3.5 text-emerald-400" />
            Live Tajweed &amp; Translation Feed
          </span>
          <span className="text-[10px] text-slate-400">Staff View Only</span>
        </div>

        {telemetryHistory.length === 0 ? (
          <p className="text-[11px] text-slate-400 bg-white/5 rounded-xl p-2.5 border border-white/10">
            {translationState.masterEnabled
              ? 'Listening for speech... Protected Arabic & Tajweed spans will appear highlighted in gold.'
              : 'Enable Master Toggle above to view real-time Arabic preservation & latency diagnostics.'}
          </p>
        ) : (
          <div className="space-y-2">
            {telemetryHistory.slice(0, 6).map((item) => {
              const isStudentToTeacher = item.direction === 'student_to_teacher';
              return (
                <div
                  key={item.packetId}
                  className="rounded-xl bg-[#071D17] border border-white/10 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                    <span className="truncate">
                      <span
                        className={`font-bold ${
                          isStudentToTeacher ? 'text-sky-300' : 'text-[#F5D68E]'
                        }`}
                      >
                        {isStudentToTeacher ? 'Student → Teacher' : 'Teacher → Student'}
                      </span>{' '}
                      · {item.speakerName || item.teacherName} →{' '}
                      <strong className="text-white">
                        {item.targetLanguagesServed.join(', ').toUpperCase()}
                      </strong>
                    </span>
                    <span className="font-mono text-emerald-300 shrink-0">
                      {item.latencyMs}ms
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 italic">
                    “{item.sourceTranscript}”
                  </p>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {item.segmentsSummary.map((seg, idx) => (
                      <span
                        key={`${item.packetId}-${idx}`}
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          seg.kind === 'PROTECTED_ARABIC_TAJWEED'
                            ? 'bg-emerald-500/20 border border-emerald-400/40 text-[#F5D68E] font-semibold'
                            : 'bg-white/10 text-slate-200'
                        }`}
                      >
                        {seg.kind === 'PROTECTED_ARABIC_TAJWEED'
                          ? `[Arabic] ${seg.originalText}`
                          : Object.values(seg.translations)[0] || seg.originalText}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
