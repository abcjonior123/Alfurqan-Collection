import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileText,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  LiveClassAiReportRecord,
  LiveClassPromptTemplate,
  LiveClassReportStatus,
  PortalRole,
} from '../../server/store';
import {
  buildLiveClassAiReportPrintHtml,
  printHtmlDocument,
} from '../utils/printDocument';

interface LiveClassReportsPanelProps {
  token: string;
  viewerRole: 'admin' | PortalRole;
  isAdmin?: boolean;
  studentFilterId?: string;
}

const PROCESSING_STATUSES = new Set<LiveClassReportStatus>([
  'Recording',
  'Uploading',
  'Transcribing',
  'Analyzing',
  'Generating PDF',
  'PDF Ready',
]);

function getStatusBadgeClasses(status: LiveClassReportStatus): string {
  switch (status) {
    case 'Sent':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'PDF Ready':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'Failed':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'Recording':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-sky-50 text-sky-800 border-sky-200';
  }
}

export default function LiveClassReportsPanel({
  token,
  viewerRole,
  isAdmin = false,
  studentFilterId,
}: LiveClassReportsPanelProps) {
  const [reports, setReports] = useState<LiveClassAiReportRecord[]>([]);
  const [templates, setTemplates] = useState<LiveClassPromptTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LiveClassReportStatus>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showTranscriptFor, setShowTranscriptFor] = useState<Record<string, boolean>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  // Course Prompt Templates Drawer (Admin / Manager / Coordinator)
  const canEditTemplates =
    isAdmin || viewerRole === 'admin' || viewerRole === 'manager' || viewerRole === 'coordinator';
  const canRetry = canEditTemplates || viewerRole === 'teacher';
  const [showTemplatesEditor, setShowTemplatesEditor] = useState(false);
  const [editingTplId, setEditingTplId] = useState<string>('tajweed_nazra');
  const [tplDraft, setTplDraft] = useState<{
    name: string;
    description: string;
    focusInstructions: string;
    preserveArabicTerms: boolean;
    includeTajweedBreakdown: boolean;
  } | null>(null);
  const [savingTpl, setSavingTpl] = useState(false);

  const fetchReports = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const url = isAdmin || viewerRole === 'admin' ? '/api/admin/class-reports' : '/api/class-reports';
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as {
        ok?: boolean;
        reports?: LiveClassAiReportRecord[];
        templates?: LiveClassPromptTemplate[];
        error?: string;
      };
      if (res.ok && json.ok) {
        setReports(json.reports || []);
        if (Array.isArray(json.templates)) {
          setTemplates(json.templates);
        }
        setErrorMsg(null);
      } else {
        setErrorMsg(json.error || 'Could not load class AI reports.');
      }
    } catch {
      setErrorMsg('Unable to reach server for class reports.');
    } finally {
      setLoading(false);
    }
  }, [token, isAdmin, viewerRole]);

  useEffect(() => {
    void fetchReports();
  }, [fetchReports]);

  const hasActiveJobs = useMemo(
    () => reports.some((r) => PROCESSING_STATUSES.has(r.status)),
    [reports]
  );

  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = window.setInterval(() => {
      void fetchReports();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [hasActiveJobs, fetchReports]);

  useEffect(() => {
    if (!templates.length) return;
    const found = templates.find((t) => t.id === editingTplId) || templates[0];
    if (found) {
      setTplDraft({
        name: found.name,
        description: found.description,
        focusInstructions: found.focusInstructions,
        preserveArabicTerms: found.preserveArabicTerms,
        includeTajweedBreakdown: found.includeTajweedBreakdown,
      });
    }
  }, [editingTplId, templates]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((rep) => {
      if (studentFilterId && studentFilterId !== 'all' && rep.studentId !== studentFilterId) {
        return false;
      }
      if (statusFilter !== 'all' && rep.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        rep.studentName.toLowerCase().includes(q) ||
        rep.teacherName.toLowerCase().includes(q) ||
        rep.courseTitle.toLowerCase().includes(q) ||
        rep.title.toLowerCase().includes(q) ||
        rep.summary.toLowerCase().includes(q) ||
        rep.topicsCovered.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [reports, studentFilterId, statusFilter, searchQuery]);

  const handleDownloadPdf = async (report: LiveClassAiReportRecord) => {
    setDownloadingId(report.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/class-reports/${encodeURIComponent(report.id)}/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errJson?.error || 'PDF is not ready yet.');
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = report.pdfFileName || `Alfurqan-Class-Report-${report.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to download PDF.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleRetryReport = async (reportId: string) => {
    setRetryingId(reportId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/class-reports/${encodeURIComponent(reportId)}/retry`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Could not retry AI processing.');
      }
      setStatusNotice('AI transcription and PDF generation re-queued.');
      window.setTimeout(() => setStatusNotice(null), 4000);
      await fetchReports();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Retry failed.');
    } finally {
      setRetryingId(null);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplDraft || !editingTplId) return;
    setSavingTpl(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/class-report-templates/${encodeURIComponent(editingTplId)}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(tplDraft),
        }
      );
      const json = (await res.json()) as {
        ok?: boolean;
        templates?: LiveClassPromptTemplate[];
        error?: string;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Failed to update course template.');
      }
      if (Array.isArray(json.templates)) setTemplates(json.templates);
      setStatusNotice('Course analysis template saved for future live classes.');
      window.setTimeout(() => setStatusNotice(null), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save template.');
    } finally {
      setSavingTpl(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#C28E2B]/40 bg-white p-5 sm:p-6 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <p className="text-xs font-semibold text-[#8C6218] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C28E2B]" />
            Alfurqan Workplace · Automated AI Class Notes &amp; PDF Archive
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-[var(--foreground)] mt-0.5">
            Live Class AI Summaries &amp; PDF Reports ({filteredReports.length})
          </h2>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Multilingual post-class reports across Arabic, Quranic Tilawat &amp; Tajweed, Urdu, and English—auto-generated when a live session ends.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canEditTemplates && (
            <button
              type="button"
              onClick={() => setShowTemplatesEditor((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer ${
                showTemplatesEditor
                  ? 'bg-[#0B3B2E] text-[#F5D68E] border-[#C28E2B]'
                  : 'bg-[#FAF7EF] text-[#0B3B2E] border-[#C28E2B]/40 hover:bg-[#F5E7BC]/50'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Course Templates</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void fetchReports()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border)] bg-white hover:bg-slate-50 text-[var(--foreground)] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Configurable Course Prompt Templates Editor (Admin / Manager / Coordinator) */}
      {showTemplatesEditor && canEditTemplates && tplDraft && (
        <form
          onSubmit={handleSaveTemplate}
          className="rounded-xl border border-[#C28E2B]/45 bg-[#FAF7EF] p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0B3B2E]">
                Configure Course-Specific AI Report Prompt Templates
              </h3>
              <p className="text-[11px] text-[#6B5B35]">
                Tailor how the post-class agent summarizes Tajweed/Tilawat, Hifz, Arabic Grammar, or Urdu/English lessons.
              </p>
            </div>
            <select
              value={editingTplId}
              onChange={(e) => setEditingTplId(e.target.value)}
              className="h-9 px-3 rounded-xl border border-[#C28E2B]/40 bg-white text-xs font-semibold text-[#0B3B2E]"
            >
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#0B3B2E] mb-1">
                Template Title
              </label>
              <input
                type="text"
                value={tplDraft.name}
                onChange={(e) => setTplDraft({ ...tplDraft, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[var(--input)] bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#0B3B2E] mb-1">
                Short Description
              </label>
              <input
                type="text"
                value={tplDraft.description}
                onChange={(e) => setTplDraft({ ...tplDraft, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[var(--input)] bg-white text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#0B3B2E] mb-1">
              Domain Focus Instructions for AI Agent
            </label>
            <textarea
              rows={3}
              value={tplDraft.focusInstructions}
              onChange={(e) => setTplDraft({ ...tplDraft, focusInstructions: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[var(--input)] bg-white text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#0B3B2E]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tplDraft.preserveArabicTerms}
                  onChange={(e) =>
                    setTplDraft({ ...tplDraft, preserveArabicTerms: e.target.checked })
                  }
                  className="accent-[#0B3B2E]"
                />
                <span>Preserve exact Arabic/Tajweed terminology</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tplDraft.includeTajweedBreakdown}
                  onChange={(e) =>
                    setTplDraft({ ...tplDraft, includeTajweedBreakdown: e.target.checked })
                  }
                  className="accent-[#0B3B2E]"
                />
                <span>Include Tilawat / Tajweed breakdown</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={savingTpl}
              className="px-4 py-2 rounded-xl bg-[#0B3B2E] hover:bg-[#08261E] text-[#F5D68E] text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {savingTpl ? 'Saving...' : 'Save Template'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Row */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by student, teacher, course, surah, or topic..."
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | LiveClassReportStatus)}
          className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] font-medium"
        >
          <option value="all">All Report Statuses</option>
          <option value="Sent">Sent &amp; PDF Ready</option>
          <option value="Recording">Live Recording</option>
          <option value="Transcribing">Transcribing</option>
          <option value="Analyzing">Analyzing</option>
          <option value="Generating PDF">Generating PDF</option>
          <option value="Failed">Failed (Needs Retry)</option>
        </select>
      </div>

      {/* Reports List */}
      {filteredReports.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--background)] p-8 text-center space-y-2">
          <FileText className="w-8 h-8 text-[#C28E2B] mx-auto opacity-80" />
          <p className="text-sm font-semibold text-[var(--foreground)]">
            No Automated Live Class Reports Yet
          </p>
          <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
            Whenever a live class runs in Alfurqan Workplace and finishes, the AI agent transcribes Arabic, Tilawat, Urdu, and English, builds a formatted PDF summary, and delivers it here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredReports.map((rep) => {
            const isExpanded = expandedId === rep.id;
            const hasPdf =
              rep.status === 'Sent' ||
              rep.status === 'PDF Ready' ||
              Boolean(rep.pdfGeneratedAt);
            const showTranscript = Boolean(showTranscriptFor[rep.id]);
            const portalDeliveryCount = (rep.deliveredRecipients || []).filter(
              (d) => d.channel === 'portal'
            ).length;

            return (
              <article
                key={rep.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--background)] overflow-hidden transition-colors"
              >
                {/* Header Summary Row */}
                <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${getStatusBadgeClasses(
                          rep.status
                        )}`}
                      >
                        {PROCESSING_STATUSES.has(rep.status) && rep.status !== 'PDF Ready' && (
                          <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                        )}
                        {rep.status}
                      </span>
                      <span className="text-xs font-bold text-[#8C6218]">
                        {rep.courseTitle}
                      </span>
                      {rep.detectedLanguages.length > 0 && (
                        <span className="text-[11px] text-[var(--muted-foreground)]">
                          · {rep.detectedLanguages.join(' / ')}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-[var(--foreground)] truncate">
                      {rep.studentName} · with {rep.teacherName}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--muted-foreground)] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(rep.startedAt).toLocaleString([], {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                        {rep.durationMinutes > 0 ? ` · ${rep.durationMinutes} min` : ''}
                      </span>
                      {portalDeliveryCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                          <Users className="w-3 h-3" />
                          Delivered to {portalDeliveryCount} portal recipients
                        </span>
                      )}
                    </div>

                    {rep.summary && (
                      <p className="text-xs text-[var(--foreground)]/85 line-clamp-2 pt-1">
                        {rep.summary}
                      </p>
                    )}

                    {rep.status === 'Failed' && rep.errorMessage && (
                      <p className="text-xs text-rose-700 font-medium pt-1">
                        Error: {rep.errorMessage}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {hasPdf && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDownloadPdf(rep)}
                          disabled={downloadingId === rep.id}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-[#0B3B2E] hover:bg-[#08261E] text-[#F5D68E] cursor-pointer disabled:opacity-60"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{downloadingId === rep.id ? 'Preparing...' : 'Download PDF'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            printHtmlDocument({
                              title: `Live Class Report - ${rep.studentName}`,
                              html: buildLiveClassAiReportPrintHtml(rep),
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[#C28E2B]/50 bg-white hover:bg-[#FAF7EF] text-[#0B3B2E] cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print</span>
                        </button>
                      </>
                    )}

                    {canRetry && (rep.status === 'Failed' || rep.status === 'Recording') && (
                      <button
                        type="button"
                        onClick={() => void handleRetryReport(rep.id)}
                        disabled={retryingId === rep.id}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 cursor-pointer disabled:opacity-60"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          {retryingId === rep.id
                            ? 'Retrying...'
                            : rep.status === 'Recording'
                              ? 'Process Now'
                              : 'Retry Agent'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : rep.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border)] bg-white hover:bg-slate-50 text-[var(--foreground)] cursor-pointer"
                    >
                      <span>{isExpanded ? 'Hide Details' : 'View Report'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Structured Details */}
                {isExpanded && (
                  <div className="border-t border-[var(--border)] bg-white p-4 sm:p-5 space-y-5">
                    {rep.summary && (
                      <div className="rounded-xl border border-[#D3E2DC] bg-[#F4F8F6] p-4 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#0B3B2E]">
                          Executive Lesson Summary
                        </p>
                        <p dir="auto" className="text-xs sm:text-sm text-[#0F241E] leading-relaxed">
                          {rep.summary}
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-[var(--border)] p-4 space-y-2">
                        <p className="text-xs font-bold text-[#0B3B2E] flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-[#C28E2B]" />
                          Topics Covered
                        </p>
                        {rep.topicsCovered.length === 0 ? (
                          <p className="text-xs text-[var(--muted-foreground)]">None listed yet.</p>
                        ) : (
                          <ul className="space-y-1.5 text-xs text-[var(--foreground)] list-disc pl-4">
                            {rep.topicsCovered.map((topic, i) => (
                              <li key={i} dir="auto">
                                {topic}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="rounded-xl border border-[var(--border)] p-4 space-y-2">
                        <p className="text-xs font-bold text-[#0B3B2E]">
                          What Teacher Explained &amp; Key Takeaways
                        </p>
                        {rep.teacherExplanations.length === 0 ? (
                          <p className="text-xs text-[var(--muted-foreground)]">None listed yet.</p>
                        ) : (
                          <ul className="space-y-1.5 text-xs text-[var(--foreground)] list-disc pl-4">
                            {rep.teacherExplanations.map((item, i) => (
                              <li key={i} dir="auto">
                                {item}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {rep.arabicAndTajweedNotes.length > 0 && (
                      <div className="space-y-2.5">
                        <p className="text-xs font-bold text-[#0B3B2E]">
                          Arabic, Quranic Tilawat &amp; Tajweed Terminology Preserved
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {rep.arabicAndTajweedNotes.map((note, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl border border-[#E5D5A8] bg-[#FFFDF7] p-3.5 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  dir="auto"
                                  className="font-naskh text-base font-bold text-[#0B3B2E]"
                                >
                                  {note.term}
                                </span>
                                <span className="text-[10px] font-bold uppercase text-[#8C6218]">
                                  {note.category}
                                </span>
                              </div>
                              <p dir="auto" className="text-xs text-[#1F2937]">
                                {note.explanation}
                              </p>
                              {note.context && (
                                <p dir="auto" className="text-[11px] text-[#6B7280]">
                                  Context: {note.context}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-[var(--border)] p-4 space-y-2">
                        <p className="text-xs font-bold text-[#0B3B2E]">
                          Student Participation &amp; Corrections
                        </p>
                        {rep.studentParticipationAndCorrections.length === 0 ? (
                          <p className="text-xs text-[var(--muted-foreground)]">
                            No specific corrections noted.
                          </p>
                        ) : (
                          <ul className="space-y-1.5 text-xs text-[var(--foreground)] list-disc pl-4">
                            {rep.studentParticipationAndCorrections.map((item, i) => (
                              <li key={i} dir="auto">
                                {item}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="rounded-xl border border-[#C28E2B]/40 bg-[#FAF7EF] p-4 space-y-2">
                        <p className="text-xs font-bold text-[#0B3B2E]">
                          Assigned Homework &amp; Next Steps
                        </p>
                        {rep.homeworkAssigned.length === 0 && rep.nextSteps.length === 0 ? (
                          <p className="text-xs text-[var(--muted-foreground)]">
                            No specific homework extracted.
                          </p>
                        ) : (
                          <ul className="space-y-1.5 text-xs text-[#1F2937] list-disc pl-4">
                            {rep.homeworkAssigned.map((hw, i) => (
                              <li key={`hw-${i}`} dir="auto" className="font-semibold">
                                {hw}
                              </li>
                            ))}
                            {rep.nextSteps.map((ns, i) => (
                              <li key={`ns-${i}`} dir="auto">
                                {ns}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {/* Multi-Portal Distribution Log */}
                    {rep.deliveredRecipients && rep.deliveredRecipients.length > 0 && (
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5 space-y-1.5">
                        <p className="text-[11px] font-bold text-[#0B3B2E] uppercase tracking-wider">
                          Delivered Portals &amp; Recipients
                        </p>
                        <div className="flex flex-wrap gap-2 text-[11px]">
                          {rep.deliveredRecipients.map((deliv, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-white text-emerald-900 font-medium"
                            >
                              {deliv.name} ({deliv.role} · {deliv.channel})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Multilingual Transcript Toggle */}
                    {(rep.transcriptSegments.length > 0 || rep.transcriptText) && (
                      <div className="pt-2 border-t border-[var(--border)]">
                        <button
                          type="button"
                          onClick={() =>
                            setShowTranscriptFor((prev) => ({
                              ...prev,
                              [rep.id]: !prev[rep.id],
                            }))
                          }
                          className="text-xs font-bold text-[#0B3B2E] hover:underline cursor-pointer"
                        >
                          {showTranscript
                            ? 'Hide Multilingual Class Transcript'
                            : 'View Multilingual Class Transcript'}
                        </button>

                        {showTranscript && (
                          <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 max-h-80 overflow-y-auto space-y-2.5">
                            {rep.transcriptSegments.length > 0 ? (
                              rep.transcriptSegments.map((seg, idx) => (
                                <div key={idx} className="space-y-0.5">
                                  <p className="text-[11px] font-bold text-[#8C6218]">
                                    {seg.speaker} · {seg.language}
                                  </p>
                                  <p
                                    dir="auto"
                                    className="font-naskh text-xs sm:text-sm text-[var(--foreground)] leading-relaxed"
                                  >
                                    {seg.text}
                                  </p>
                                </div>
                              ))
                            ) : (
                              <pre
                                dir="auto"
                                className="whitespace-pre-wrap font-naskh text-xs text-[var(--foreground)] leading-relaxed"
                              >
                                {rep.transcriptText}
                              </pre>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
