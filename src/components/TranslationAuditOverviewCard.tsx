import {
  Globe2,
  Languages,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type {
  TeacherVoiceBlueprintRecord,
  TranslationAuditLogEntry,
  TranslationLanguageDefinition,
} from '../data/translationLanguages';

export default function TranslationAuditOverviewCard({
  authToken,
}: {
  authToken: string;
}) {
  const [voiceBlueprints, setVoiceBlueprints] = useState<
    TeacherVoiceBlueprintRecord[]
  >([]);
  const [auditLogs, setAuditLogs] = useState<TranslationAuditLogEntry[]>([]);
  const [languages, setLanguages] = useState<TranslationLanguageDefinition[]>([]);
  const [loading, setLoading] = useState(false);

  const loadAudit = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/translation-audit', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setVoiceBlueprints(
          Array.isArray(data.voiceBlueprints) ? data.voiceBlueprints : []
        );
        setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
        setLanguages(Array.isArray(data.languages) ? data.languages : []);
      }
    } catch {
      // Keep quiet on transient network glitches
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Languages className="w-4 h-4 text-[var(--primary)]" />
            <h3 className="text-base font-bold text-[var(--foreground)]">
              Live Voice Translation RBAC, Voice Blueprints &amp; Audit Log
            </h3>
          </div>
          <p className="text-xs text-[var(--muted-foreground)]">
            Live translation always defaults <strong>OFF</strong> per classroom. Only Teacher, Admin, Coordinator &amp; Manager can toggle or assign student languages; Arabic &amp; Tajweed remain untranslated.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAudit()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--background)] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Supported Language Registry & Voice Blueprints */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--primary)] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Enrolled Consented Teacher Voice Blueprints ({voiceBlueprints.length})
            </span>
          </div>
          {voiceBlueprints.length === 0 ? (
            <p className="text-xs text-[var(--muted-foreground)]">
              No teachers have synced a consented voice blueprint yet. Teachers can record &amp; consent inside any Classroom Studio Audio Menu.
            </p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {voiceBlueprints.map((bp) => (
                <div
                  key={bp.id}
                  className="rounded-lg bg-white border border-[var(--border)] p-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--foreground)] truncate">
                      {bp.teacherName}
                    </p>
                    <p className="text-[11px] text-[var(--muted-foreground)] truncate">
                      {bp.fundamentalHz}Hz · {bp.voiceGenderHint} · Persona {bp.preferredTtsVoiceName || 'Matched'}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold shrink-0">
                    Consent Stored
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-2.5">
          <span className="text-xs font-bold text-[var(--primary)] flex items-center gap-1.5">
            <Globe2 className="w-3.5 h-3.5" />
            Modular Language Registry ({languages.length} Ready)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {languages.map((l) => (
              <span
                key={l.code}
                className="px-2 py-1 rounded-lg bg-white border border-[var(--border)] text-[11px] font-medium text-[var(--foreground)]"
              >
                {l.label} ({l.code})
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Audit Events Log */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-[var(--foreground)] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
          Toggle, Language Assignment &amp; RBAC Security Audit Logs ({auditLogs.length})
        </p>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-[var(--muted-foreground)] bg-[var(--background)] rounded-xl p-3 border border-[var(--border)]">
            No translation toggle or assignment events logged yet.
          </p>
        ) : (
          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {auditLogs.slice(0, 40).map((entry) => (
              <div
                key={entry.id}
                className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-white"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        entry.action === 'DENIED_STUDENT_ATTEMPT'
                          ? 'bg-rose-100 text-rose-800'
                          : entry.action === 'TOGGLE_ON'
                            ? 'bg-emerald-100 text-emerald-800'
                            : entry.action === 'TOGGLE_OFF'
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {entry.action === 'DENIED_STUDENT_ATTEMPT' && (
                        <ShieldAlert className="w-3 h-3 inline mr-1" />
                      )}
                      {entry.action}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                      {entry.roomCode}
                    </span>
                    <span className="font-semibold text-[var(--foreground)]">
                      {entry.actorName} ({entry.actorRole})
                    </span>
                  </div>
                  {entry.detail && (
                    <p className="text-[11px] text-[var(--muted-foreground)]">
                      {entry.detail}
                    </p>
                  )}
                </div>
                <span className="text-[10px] text-[var(--muted-foreground)] font-mono shrink-0">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
