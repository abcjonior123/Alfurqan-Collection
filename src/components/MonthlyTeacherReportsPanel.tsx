import {
  Award,
  CheckCircle2,
  Clock,
  FileBarChart2,
  Mail,
  Printer,
  RefreshCw,
  Send,
  Star,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { TeacherMonthlyReportRecord } from '../../server/store';
import { ACADEMY_BRAND_NAME } from '../data/catalogData';
import { printHtmlDocument } from '../utils/printDocument';

interface MonthlyTeacherReportsPanelProps {
  mode: 'admin' | 'staff';
  token: string;
  initialReports?: TeacherMonthlyReportRecord[];
}

function getDefaultMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

function getPreviousMonthKey(): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function gradeBadgeClasses(grade: TeacherMonthlyReportRecord['performanceGrade']): string {
  if (grade === 'Outstanding') {
    return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  }
  if (grade === 'Very Good') {
    return 'bg-[#EEF7F3] text-[var(--primary)] border-[var(--primary)]/30';
  }
  if (grade === 'Satisfactory') {
    return 'bg-[#FFF5DF] text-[#8C6218] border-[#C28E2B]/40';
  }
  return 'bg-red-50 text-red-700 border-red-200';
}

function escapeHtmlText(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function MonthlyTeacherReportsPanel({
  mode,
  token,
  initialReports = [],
}: MonthlyTeacherReportsPanelProps) {
  const [reports, setReports] = useState<TeacherMonthlyReportRecord[]>(initialReports);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    if (initialReports.length > 0) {
      return initialReports[0].monthKey;
    }
    return getDefaultMonthKey();
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'score' | 'attendance' | 'hours' | 'name'>('score');
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [banner, setBanner] = useState('');

  useEffect(() => {
    if (initialReports.length > 0 && reports.length === 0) {
      setReports(initialReports);
    }
  }, [initialReports, reports.length]);

  const fetchReports = useCallback(
    async (monthFilter?: string) => {
      if (!token) return;
      setIsLoading(true);
      try {
        const qs = monthFilter ? `?monthKey=${encodeURIComponent(monthFilter)}` : '';
        const endpoint =
          mode === 'admin'
            ? `/api/admin/teacher-monthly-reports${qs}`
            : `/api/staff/teacher-monthly-reports${qs}`;
        const res = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as {
          ok?: boolean;
          reports?: TeacherMonthlyReportRecord[];
          error?: string;
        };
        if (res.ok && data.ok && Array.isArray(data.reports)) {
          setReports(data.reports);
        } else if (data.error) {
          setBanner(data.error);
        }
      } catch {
        setBanner('Unable to load monthly faculty reports right now.');
      } finally {
        setIsLoading(false);
      }
    },
    [mode, token]
  );

  useEffect(() => {
    void fetchReports();
  }, [fetchReports]);

  const handleGenerateAndEmail = async () => {
    if (!token || isGenerating) return;
    setIsGenerating(true);
    setBanner('');
    try {
      const endpoint =
        mode === 'admin'
          ? '/api/admin/teacher-monthly-reports/generate'
          : '/api/staff/teacher-monthly-reports/generate';
      const targetMonth = selectedMonth || getPreviousMonthKey();
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          monthKey: targetMonth,
          sendEmail: true,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        monthKey?: string;
        reports?: TeacherMonthlyReportRecord[];
        allReports?: TeacherMonthlyReportRecord[];
        emailedCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setBanner(data.error || 'Could not generate monthly faculty performance reports.');
        return;
      }
      const nextReports = Array.isArray(data.allReports)
        ? data.allReports
        : Array.isArray(data.reports)
          ? data.reports
          : [];
      if (mode === 'staff') {
        await fetchReports();
      } else {
        setReports(nextReports);
      }
      setBanner(
        `Monthly reports for ${data.monthKey || targetMonth} generated cleanly and emailed to ${data.emailedCount ?? 0} Admin / Manager / Coordinator recipients.`
      );
    } catch {
      setBanner('Network error while generating monthly performance reports.');
    } finally {
      setIsGenerating(false);
    }
  };

  const availableMonths = useMemo(() => {
    const set = new Set<string>([getDefaultMonthKey(), getPreviousMonthKey()]);
    for (const r of reports) {
      if (r.monthKey) set.add(r.monthKey);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = reports.filter((r) => {
      if (selectedMonth && r.monthKey !== selectedMonth) return false;
      if (q) {
        const text = `${r.teacherName} ${r.specialty || ''} ${r.performanceGrade} ${r.summaryText}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'attendance') return b.attendanceRate - a.attendanceRate;
      if (sortBy === 'hours') return b.coPresenceMinutes - a.coPresenceMinutes;
      if (sortBy === 'name') return a.teacherName.localeCompare(b.teacherName);
      return b.overallScore - a.overallScore;
    });
  }, [reports, selectedMonth, searchQuery, sortBy]);

  const summaryKpis = useMemo(() => {
    const count = filteredReports.length;
    if (count === 0) {
      return {
        count: 0,
        avgScore: 0,
        avgAttendance: 0,
        totalHours: 0,
        outstandingCount: 0,
      };
    }
    const avgScore = Math.round(
      filteredReports.reduce((acc, r) => acc + r.overallScore, 0) / count
    );
    const avgAttendance = Math.round(
      filteredReports.reduce((acc, r) => acc + r.attendanceRate, 0) / count
    );
    const totalMinutes = filteredReports.reduce((acc, r) => acc + (r.coPresenceMinutes || 0), 0);
    const outstandingCount = filteredReports.filter(
      (r) => r.performanceGrade === 'Outstanding'
    ).length;
    return {
      count,
      avgScore,
      avgAttendance,
      totalHours: Math.round((totalMinutes / 60) * 10) / 10,
      outstandingCount,
    };
  }, [filteredReports]);

  const handlePrintReports = () => {
    if (filteredReports.length === 0) return;
    const rowsHtml = filteredReports
      .map(
        (r) => `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">
            <strong>${escapeHtmlText(r.teacherName)}</strong><br/>
            <span style="font-size:11px;color:#64748b;">${escapeHtmlText(r.specialty || 'Quran & Tajweed')}</span>
          </td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${r.assignedStudentsCount}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${r.attendedClassesCount}/${r.scheduledClassesCount} (${r.attendanceRate}%)</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${r.punctualityRate}% (On time ${r.onTimeCount}, Late ${r.lateCount})</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${(r.coPresenceMinutes / 60).toFixed(1)}h</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${r.homeworkTrackedRate}%</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${r.averageTajweedRating}/5</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;"><strong>${r.overallScore}/100</strong><br/>${escapeHtmlText(r.performanceGrade)}</td>
        </tr>
      `
      )
      .join('');
    printHtmlDocument({
      title: `Monthly Teacher Performance Reports (${selectedMonth || 'All Months'})`,
      landscape: true,
      html: `
        <div style="padding:20px;">
          <div style="border-bottom:2px solid #0B3B2E;padding-bottom:12px;margin-bottom:16px;">
            <p style="margin:0;font-size:11px;font-weight:700;text-transform:uppercase;color:#8C6218;letter-spacing:0.06em;">
              ${escapeHtmlText(ACADEMY_BRAND_NAME)} · Faculty Performance Archive
            </p>
            <h1 style="margin:4px 0 0;font-size:20px;color:#0B3B2E;">
              Monthly Teacher Performance Summary (${escapeHtmlText(selectedMonth || 'All')})
            </h1>
            <p style="margin:4px 0 0;font-size:12px;color:#475569;">
              Generated ${new Date().toLocaleDateString()} · Teachers Evaluated: ${summaryKpis.count} · Avg Score: ${summaryKpis.avgScore}/100 · Avg Attendance: ${summaryKpis.avgAttendance}%
            </p>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:left;">
            <thead>
              <tr style="background:#EEF7F3;color:#0B3B2E;">
                <th style="padding:8px 10px;border-bottom:2px solid #0B3B2E;">Teacher</th>
                <th style="padding:8px 10px;border-bottom:2px solid #0B3B2E;">Students</th>
                <th style="padding:8px 10px;border-bottom:2px solid #0B3B2E;">Attendance</th>
                <th style="padding:8px 10px;border-bottom:2px solid #0B3B2E;">Punctuality</th>
                <th style="padding:8px 10px;border-bottom:2px solid #0B3B2E;">Live Hrs</th>
                <th style="padding:8px 10px;border-bottom:2px solid #0B3B2E;">HW Track</th>
                <th style="padding:8px 10px;border-bottom:2px solid #0B3B2E;">Tajweed</th>
                <th style="padding:8px 10px;border-bottom:2px solid #0B3B2E;">Score &amp; Grade</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `,
    });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#C28E2B]/40 bg-white p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218] inline-flex items-center gap-1.5">
              <FileBarChart2 className="w-4 h-4" aria-hidden="true" />
              Automated Monthly Faculty Quality Engine
            </p>
            <h2 className="text-xl font-bold text-[var(--foreground)] mt-0.5">
              Monthly Teacher Performance Reports
            </h2>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              Scores combine attendance, punctuality, live co-presence hours, homework tracking, Tajweed ratings, and resolved inquiries. Reports auto-email on the 1st of each month or on demand.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchReports()}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--foreground)] bg-[var(--background)] hover:bg-slate-100 border border-[var(--border)] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handlePrintReports}
              disabled={filteredReports.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--primary)] bg-[#EEF7F3] hover:bg-[#DDEEE7] border border-[var(--primary)]/30 disabled:opacity-50 rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={() => void handleGenerateAndEmail()}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isGenerating
                  ? 'Generating & Emailing...'
                  : 'Generate & Email Admin / Managers / Coordinators'}
              </span>
            </button>
          </div>
        </div>

        {banner && (
          <div className="rounded-xl border border-[var(--primary)]/30 bg-[#EEF7F3] px-4 py-3 flex items-center justify-between gap-3 text-xs text-[var(--primary)] font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{banner}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner('')}
              className="text-xs underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Controls: Month Picker, Quick Search & Sort */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
              Report Month
            </label>
            <div className="flex items-center gap-2">
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
              Quick Month Archive
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
            >
              <option value="">All Recorded Months</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
              Filter Teacher
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, specialty, grade..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
              Sort By
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
            >
              <option value="score">Overall Score (Highest First)</option>
              <option value="attendance">Attendance Rate</option>
              <option value="hours">Live Teaching Hours</option>
              <option value="name">Teacher Name (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4">
            <p className="text-[11px] text-[var(--muted-foreground)]">Reports Shown</p>
            <p className="mt-1 text-2xl font-bold text-[var(--foreground)] tabular-nums">
              {summaryKpis.count}
            </p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-0.5 tabular-nums">
              {summaryKpis.outstandingCount} Outstanding
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4">
            <p className="text-[11px] text-[var(--muted-foreground)]">Avg Overall Score</p>
            <p className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
              {summaryKpis.avgScore}/100
            </p>
            <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
              Weighted Quality Index
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4">
            <p className="text-[11px] text-[var(--muted-foreground)]">Avg Attendance Rate</p>
            <p className="mt-1 text-2xl font-bold text-[#8C6218] tabular-nums">
              {summaryKpis.avgAttendance}%
            </p>
            <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
              Across scheduled sessions
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4">
            <p className="text-[11px] text-[var(--muted-foreground)]">Total Co-Presence Hours</p>
            <p className="mt-1 text-2xl font-bold text-[var(--foreground)] tabular-nums">
              {summaryKpis.totalHours}h
            </p>
            <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
              Verified classroom minutes
            </p>
          </div>
        </div>
      </div>

      {/* Report Cards / Directory */}
      {filteredReports.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[var(--foreground)]">
            No monthly faculty reports generated yet for {selectedMonth || 'the selected filter'}.
          </p>
          <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
            Click &ldquo;Generate &amp; Email Admin / Managers / Coordinators&rdquo; above to compile attendance, punctuality, homework tracking, Tajweed scores, and email the summary now.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredReports.map((rep) => {
            const liveHours = Math.round(((rep.coPresenceMinutes || 0) / 60) * 10) / 10;
            return (
              <div
                key={rep.id}
                className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[var(--foreground)]">
                          {rep.teacherName}
                        </h3>
                        <span
                          className={`px-2 py-0.5 text-[11px] font-bold rounded-md border ${gradeBadgeClasses(
                            rep.performanceGrade
                          )}`}
                        >
                          {rep.performanceGrade}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                        {rep.specialty || 'Quran & Tajweed'} · {rep.monthLabel || rep.monthKey}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase text-[var(--muted-foreground)]">
                        Overall Score
                      </p>
                      <p className="text-xl font-bold text-[var(--primary)] tabular-nums">
                        {rep.overallScore}
                        <span className="text-xs font-normal text-[var(--muted-foreground)]">
                          /100
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Score Progress Bar */}
                  <div className="h-2 rounded-md bg-[var(--secondary)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--primary)]"
                      style={{ width: `${Math.min(100, Math.max(0, rep.overallScore))}%` }}
                    />
                  </div>

                  {/* Detailed Metrics Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs bg-[var(--background)] rounded-xl p-3 border border-[var(--border)] tabular-nums">
                    <div>
                      <span className="text-[11px] text-[var(--muted-foreground)] inline-flex items-center gap-1">
                        <Users className="w-3 h-3" aria-hidden="true" />
                        Students
                      </span>
                      <p className="font-bold text-[var(--foreground)]">
                        {rep.assignedStudentsCount} Active
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--muted-foreground)] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        Attendance
                      </span>
                      <p className="font-bold text-[var(--primary)]">
                        {rep.attendanceRate}% ({rep.attendedClassesCount}/{rep.scheduledClassesCount})
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--muted-foreground)] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Punctuality
                      </span>
                      <p className="font-bold text-[var(--foreground)]">
                        {rep.punctualityRate}% ({rep.onTimeCount} On-Time)
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[var(--muted-foreground)] inline-flex items-center gap-1">
                        <Star className="w-3 h-3" aria-hidden="true" />
                        Tajweed Avg
                      </span>
                      <p className="font-bold text-[#8C6218]">{rep.averageTajweedRating}/5 ★</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                    <span className="px-2 py-1 rounded-md bg-slate-100 text-slate-700 font-medium">
                      Live Co-Presence: {liveHours} hrs ({rep.coPresenceMinutes}m)
                    </span>
                    <span className="px-2 py-1 rounded-md bg-[#EEF7F3] text-[var(--primary)] font-medium">
                      HW Tracked: {rep.homeworkTrackedRate}%
                    </span>
                    <span className="px-2 py-1 rounded-md bg-[#FFF5DF] text-[#8C6218] font-medium">
                      Late: {rep.lateCount} · Missed: {rep.missedCount} · Leave: {rep.leaveDaysCount}d
                    </span>
                    {(rep.openComplaintsCount > 0 || rep.resolvedComplaintsCount > 0) && (
                      <span className="px-2 py-1 rounded-md bg-amber-50 text-amber-800 font-medium">
                        Tickets: {rep.resolvedComplaintsCount} Resolved / {rep.openComplaintsCount} Open
                      </span>
                    )}
                  </div>

                  {rep.summaryText && (
                    <p className="text-xs text-[var(--muted-foreground)] leading-relaxed border-t border-[var(--border)] pt-2.5">
                      {rep.summaryText}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)] text-[11px] text-[var(--muted-foreground)]">
                  <span className="inline-flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-[#8C6218]" aria-hidden="true" />
                    By {rep.generatedBy || 'System Scheduler'} ·{' '}
                    {new Date(rep.generatedAt).toLocaleDateString()}
                  </span>
                  {typeof rep.emailedToStaffCount === 'number' && (
                    <span className="inline-flex items-center gap-1 text-[var(--primary)] font-medium">
                      <Mail className="w-3 h-3" aria-hidden="true" />
                      Emailed to {rep.emailedToStaffCount} staff
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
