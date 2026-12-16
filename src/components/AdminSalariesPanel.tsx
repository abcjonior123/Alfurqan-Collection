import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Loader2,
  Save,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  AdminPortalUser,
  TeacherSalaryRecord,
  TeacherSalaryStatus,
} from '../../server/store';
import { DEFAULT_TEACHER_RATE_PKR } from '../utils/teacherMatcher';
import PaginationBar from './PaginationBar';
import type { ClassSchedule, LessonLog } from './PortalPage';
import StickyHorizontalScroll from './StickyHorizontalScroll';

interface AdminSalariesPanelProps {
  token: string;
  teachers: AdminPortalUser[];
  schedules: ClassSchedule[];
  lessonLogs: LessonLog[];
  teacherSalaries: TeacherSalaryRecord[];
  onRefreshDashboard: () => Promise<void>;
  onStatusMessage: (msg: string) => void;
}

function getCurrentMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function formatMonthLabel(monthKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return monthKey;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return d.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return getCurrentMonthKey();
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatPkr(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-PK')}`;
}

export default function AdminSalariesPanel({
  token,
  teachers,
  schedules,
  lessonLogs,
  teacherSalaries,
  onRefreshDashboard,
  onStatusMessage,
}: AdminSalariesPanelProps) {
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(getCurrentMonthKey);
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});
  const [savingRateId, setSavingRateId] = useState<string | null>(null);
  const [isSavingSalary, setIsSavingSalary] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);

  const [payoutModal, setPayoutModal] = useState<{
    teacher: AdminPortalUser;
    monthKey: string;
    attendedSessions: number;
    loggedHours: number;
    hourlyRatePkr: number;
    autoTotalPkr: number;
    bonusPkr: number;
    deductionPkr: number;
    overrideTotalPkr: string;
    status: TeacherSalaryStatus;
    paymentMethod: string;
    referenceNote: string;
    paidAt: string;
  } | null>(null);

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    const cur = getCurrentMonthKey();
    for (let i = -8; i <= 2; i += 1) {
      set.add(shiftMonthKey(cur, i));
    }
    teacherSalaries.forEach((s) => set.add(s.monthKey));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [teacherSalaries]);

  const rows = useMemo(() => {
    return teachers.map((teacher) => {
      const hourlyRatePkr =
        typeof teacher.hourlyRatePkr === 'number' && teacher.hourlyRatePkr >= 0
          ? Math.round(teacher.hourlyRatePkr)
          : DEFAULT_TEACHER_RATE_PKR;

      const attendedLogs = lessonLogs.filter(
        (l) =>
          l.teacherId === teacher.id &&
          l.date.startsWith(selectedMonthKey) &&
          l.attendance !== 'Absent'
      );

      let totalMinutes = 0;
      for (const log of attendedLogs) {
        const sch = schedules.find(
          (s) => s.teacherId === teacher.id && s.studentId === log.studentId
        );
        totalMinutes += sch?.durationMinutes || 60;
      }

      const loggedHours = Math.round((totalMinutes / 60) * 100) / 100;
      const autoTotalPkr = Math.round(loggedHours * hourlyRatePkr);

      const scheduledWeeklyHours = schedules
        .filter((s) => s.teacherId === teacher.id && s.active)
        .reduce((sum, s) => sum + ((s.daysOfWeek?.length || 0) * (s.durationMinutes || 30)) / 60, 0);

      const savedRec = teacherSalaries.find(
        (r) => r.teacherId === teacher.id && r.monthKey === selectedMonthKey
      );

      const finalTotalPkr = savedRec ? savedRec.totalSalaryPkr : autoTotalPkr;
      const status: TeacherSalaryStatus = savedRec ? savedRec.status : 'Unpaid';

      return {
        teacher,
        hourlyRatePkr,
        attendedSessions: attendedLogs.length,
        loggedHours,
        scheduledWeeklyHours: Math.round(scheduledWeeklyHours * 10) / 10,
        autoTotalPkr,
        finalTotalPkr,
        status,
        savedRec,
      };
    });
  }, [teachers, lessonLogs, schedules, teacherSalaries, selectedMonthKey]);

  const kpis = useMemo(() => {
    let totalPayrollPkr = 0;
    let paidPkr = 0;
    let unpaidPkr = 0;
    let paidCount = 0;
    for (const r of rows) {
      totalPayrollPkr += r.finalTotalPkr;
      if (r.status === 'Paid') {
        paidPkr += r.finalTotalPkr;
        paidCount += 1;
      } else {
        unpaidPkr += r.finalTotalPkr;
      }
    }
    return { totalPayrollPkr, paidPkr, unpaidPkr, paidCount };
  }, [rows]);

  const handleSaveRate = async (teacherId: string) => {
    const raw = Number(rateDrafts[teacherId]);
    if (!Number.isFinite(raw) || raw < 0) return;
    setSavingRateId(teacherId);
    try {
      const res = await fetch(
        `/api/admin/teachers/${encodeURIComponent(teacherId)}/salary-rate`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ hourlyRatePkr: Math.round(raw) }),
        }
      );
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onStatusMessage(data.error || 'Could not update teacher hourly rate.');
        return;
      }
      setRateDrafts((prev) => {
        const next = { ...prev };
        delete next[teacherId];
        return next;
      });
      await onRefreshDashboard();
      onStatusMessage('Teacher PKR hourly rate updated cleanly.');
    } finally {
      setSavingRateId(null);
    }
  };

  const handleSaveSalaryPayout = async () => {
    if (!payoutModal) return;
    setIsSavingSalary(true);
    try {
      const res = await fetch('/api/admin/salaries/mark', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          teacherId: payoutModal.teacher.id,
          monthKey: payoutModal.monthKey,
          status: payoutModal.status,
          bonusPkr: payoutModal.bonusPkr,
          deductionPkr: payoutModal.deductionPkr,
          overrideTotalPkr:
            payoutModal.overrideTotalPkr.trim() !== ''
              ? Number(payoutModal.overrideTotalPkr)
              : undefined,
          paymentMethod: payoutModal.paymentMethod,
          referenceNote: payoutModal.referenceNote,
          paidAt: payoutModal.status === 'Paid' ? payoutModal.paidAt : undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onStatusMessage(data.error || 'Could not save salary record.');
        return;
      }
      setPayoutModal(null);
      await onRefreshDashboard();
      onStatusMessage(
        payoutModal.status === 'Paid'
          ? `Salary marked Paid for ${payoutModal.teacher.fullName} and synced to Finance expenses.`
          : `Salary record updated for ${payoutModal.teacher.fullName}.`
      );
    } finally {
      setIsSavingSalary(false);
    }
  };

  const sortedHistory = useMemo(
    () =>
      [...teacherSalaries].sort((a, b) => {
        const cmp = b.monthKey.localeCompare(a.monthKey);
        if (cmp !== 0) return cmp;
        return b.updatedAt.localeCompare(a.updatedAt);
      }),
    [teacherSalaries]
  );

  return (
    <div className="space-y-6">
      {/* Header & Benchmark Formula Banner */}
      <div className="rounded-2xl border border-[#C28E2B]/40 bg-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
            Private Admin Payroll (PKR) · Never Shown to Teachers
          </p>
          <h2 className="text-xl font-bold text-[var(--foreground)]">
            Teacher Salaries &amp; Hourly Rate Ledger
          </h2>
          <p className="text-xs text-[var(--muted-foreground)] max-w-2xl">
            Standard Benchmark: 6 hrs/week (~24 hrs/month) = Rs. 24,000/month ({' '}
            <strong>Rs. 1,000 / hour</strong> default). Edit any teacher&apos;s hourly PKR rate anytime;
            marking a salary Paid automatically posts the payout into Finance expenses.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedMonthKey((m) => shiftMonthKey(m, -1))}
            className="w-10 h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] flex items-center justify-center cursor-pointer hover:border-[#C28E2B]"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <select
            value={selectedMonthKey}
            onChange={(e) => setSelectedMonthKey(e.target.value)}
            className="px-3.5 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)] cursor-pointer max-w-full"
          >
            {monthOptions.map((mk) => (
              <option key={mk} value={mk}>
                {formatMonthLabel(mk)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setSelectedMonthKey((m) => shiftMonthKey(m, 1))}
            className="w-10 h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] flex items-center justify-center cursor-pointer hover:border-[#C28E2B]"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
          <p className="text-xs text-[var(--muted-foreground)]">Active Teachers</p>
          <p className="mt-1 text-2xl font-bold text-[var(--foreground)] tabular-nums">
            {teachers.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary)]/5 p-5">
          <p className="text-xs font-semibold text-[var(--primary)]">
            Monthly Payroll ({formatMonthLabel(selectedMonthKey)})
          </p>
          <p className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
            {formatPkr(kpis.totalPayrollPkr)}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
          <p className="text-xs font-semibold text-emerald-800">
            Paid ({kpis.paidCount}/{rows.length})
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-800 tabular-nums">
            {formatPkr(kpis.paidPkr)}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
          <p className="text-xs font-semibold text-amber-900">Unpaid / Pending</p>
          <p className="mt-1 text-2xl font-bold text-amber-900 tabular-nums">
            {formatPkr(kpis.unpaidPkr)}
          </p>
        </div>
      </div>

      {/* Monthly Payroll Table */}
      <div className="rounded-2xl border border-[var(--border)] bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[var(--foreground)] flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--primary)]" />
            <span>Teacher Salary Sheet — {formatMonthLabel(selectedMonthKey)}</span>
          </h3>
          <span className="text-xs text-[var(--muted-foreground)]">
            Teachers only see their monthly PKR total, status &amp; paid date in their portal.
          </span>
        </div>

        {teachers.length === 0 ? (
          <p className="p-8 text-sm text-center text-[var(--muted-foreground)]">
            No teacher accounts added yet. Add teachers in People Directory first.
          </p>
        ) : (
          <StickyHorizontalScroll>
            <table className="w-full min-w-[820px] text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--background)] text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  <th className="py-3 px-4">Teacher</th>
                  <th className="py-3 px-4">Hourly Rate (PKR)</th>
                  <th className="py-3 px-4">Attended Classes &amp; Hours</th>
                  <th className="py-3 px-4">Calculated Salary</th>
                  <th className="py-3 px-4">Status &amp; Paid Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {rows.map((r) => {
                  const draftVal = rateDrafts[r.teacher.id];
                  const isEditingRate = draftVal !== undefined;
                  return (
                    <tr key={r.teacher.id} className="hover:bg-[var(--background)]/40">
                      <td className="py-3.5 px-4 align-top">
                        <p className="font-bold text-[var(--foreground)]">{r.teacher.fullName}</p>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          {r.teacher.specialty || 'Quran & Arabic Instructor'}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        {isEditingRate ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={50000}
                              value={draftVal}
                              onChange={(e) =>
                                setRateDrafts((prev) => ({
                                  ...prev,
                                  [r.teacher.id]: e.target.value,
                                }))
                              }
                              className="w-24 px-2 py-1 text-xs font-bold rounded-lg border border-[var(--primary)] bg-white tabular-nums"
                            />
                            <button
                              type="button"
                              disabled={savingRateId === r.teacher.id}
                              onClick={() => handleSaveRate(r.teacher.id)}
                              className="px-2 py-1 text-xs font-bold text-white bg-[var(--primary)] rounded-lg cursor-pointer"
                              aria-label="Save hourly rate"
                            >
                              {savingRateId === r.teacher.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setRateDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[r.teacher.id];
                                  return next;
                                })
                              }
                              className="p-1 text-xs text-[var(--muted-foreground)] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#8C6218] tabular-nums">
                              Rs. {r.hourlyRatePkr}/hr
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setRateDrafts((prev) => ({
                                  ...prev,
                                  [r.teacher.id]: String(r.hourlyRatePkr),
                                }))
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[var(--primary)] border border-[var(--border)] rounded-lg hover:border-[var(--primary)] cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit Rate</span>
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top tabular-nums">
                        <p className="font-semibold text-[var(--foreground)]">
                          {r.loggedHours} hrs ({r.attendedSessions} classes)
                        </p>
                        <p className="text-[11px] text-[var(--muted-foreground)]">
                          Weekly timetable: {r.scheduledWeeklyHours} hrs/wk
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-top tabular-nums">
                        <p className="font-extrabold text-[var(--primary)] text-base">
                          {formatPkr(r.finalTotalPkr)}
                        </p>
                        {r.savedRec && (r.savedRec.bonusPkr > 0 || r.savedRec.deductionPkr > 0) && (
                          <p className="text-[11px] text-[var(--muted-foreground)]">
                            Base {formatPkr(r.autoTotalPkr)}
                            {r.savedRec.bonusPkr > 0 ? ` + ${formatPkr(r.savedRec.bonusPkr)}` : ''}
                            {r.savedRec.deductionPkr > 0
                              ? ` - ${formatPkr(r.savedRec.deductionPkr)}`
                              : ''}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border ${
                            r.status === 'Paid'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-900 border-amber-200'
                          }`}
                        >
                          {r.status === 'Paid' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          <span>{r.status}</span>
                        </span>
                        {r.savedRec?.paidAt && r.status === 'Paid' && (
                          <p className="mt-1 text-[11px] text-emerald-800 font-medium tabular-nums">
                            Paid on {new Date(r.savedRec.paidAt).toLocaleDateString()}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setPayoutModal({
                              teacher: r.teacher,
                              monthKey: selectedMonthKey,
                              attendedSessions: r.attendedSessions,
                              loggedHours: r.loggedHours,
                              hourlyRatePkr: r.hourlyRatePkr,
                              autoTotalPkr: r.autoTotalPkr,
                              bonusPkr: r.savedRec?.bonusPkr || 0,
                              deductionPkr: r.savedRec?.deductionPkr || 0,
                              overrideTotalPkr:
                                r.savedRec &&
                                r.savedRec.totalSalaryPkr !==
                                  Math.max(
                                    0,
                                    r.autoTotalPkr +
                                      (r.savedRec.bonusPkr || 0) -
                                      (r.savedRec.deductionPkr || 0)
                                  )
                                  ? String(r.savedRec.totalSalaryPkr)
                                  : '',
                              status: r.status === 'Paid' ? 'Paid' : 'Paid',
                              paymentMethod:
                                r.savedRec?.paymentMethod || 'Bank Transfer / JazzCash',
                              referenceNote: r.savedRec?.referenceNote || '',
                              paidAt: r.savedRec?.paidAt
                                ? r.savedRec.paidAt.slice(0, 10)
                                : new Date().toISOString().slice(0, 10),
                            })
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                            r.status === 'Paid'
                              ? 'border border-[var(--border)] bg-white text-[var(--foreground)] hover:bg-[var(--background)]'
                              : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                          }`}
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          <span>{r.status === 'Paid' ? 'Edit Record' : 'Pay Salary'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </StickyHorizontalScroll>
        )}
      </div>

      {/* Historical Salary Payouts Archive */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[var(--foreground)] flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#8C6218]" />
            <span>Previous Months Salary Archive ({sortedHistory.length})</span>
          </h3>
        </div>
        {sortedHistory.length === 0 ? (
          <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
            Saved monthly teacher salary records will appear here with exact payment dates.
          </p>
        ) : (
          <>
            <StickyHorizontalScroll>
              <table className="w-full min-w-[780px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                    <th className="py-2 pr-3">Month</th>
                    <th className="py-2 pr-3">Teacher</th>
                    <th className="py-2 pr-3">Hours / Rate</th>
                    <th className="py-2 pr-3">Total (PKR)</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Paid Date</th>
                    <th className="py-2">Method / Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {sortedHistory
                    .slice((historyPage - 1) * 20, historyPage * 20)
                    .map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-2.5 pr-3 font-semibold">
                          {formatMonthLabel(rec.monthKey)}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-[var(--foreground)]">
                          {rec.teacherName}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums text-[var(--muted-foreground)]">
                          {rec.loggedHours}h @ Rs. {rec.hourlyRatePkrSnapshot}/hr
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-[var(--primary)] tabular-nums">
                          {formatPkr(rec.totalSalaryPkr)}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold">
                          <span
                            className={
                              rec.status === 'Paid' ? 'text-emerald-700' : 'text-amber-800'
                            }
                          >
                            {rec.status}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums">
                          {rec.paidAt ? new Date(rec.paidAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-2.5 text-[var(--muted-foreground)]">
                          {rec.paymentMethod || '—'}
                          {rec.referenceNote ? ` · ${rec.referenceNote}` : ''}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </StickyHorizontalScroll>
            <PaginationBar
              currentPage={historyPage}
              totalItems={sortedHistory.length}
              pageSize={20}
              onPageChange={setHistoryPage}
              itemLabel="salary records"
            />
          </>
        )}
      </div>

      {/* Salary Payout Modal */}
      {payoutModal && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Teacher Salary Payout"
        >
          <div className="w-full max-w-md my-auto rounded-2xl bg-white border border-[var(--border)] shadow-2xl overflow-hidden">
            <div className="bg-[var(--primary)] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#F5D68E]">
                  {formatMonthLabel(payoutModal.monthKey)} · PKR Payroll
                </p>
                <h3 className="text-lg font-bold">{payoutModal.teacher.fullName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPayoutModal(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                aria-label="Close salary modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs sm:text-sm">
              <div className="rounded-xl bg-[var(--background)] border border-[var(--border)] p-3.5 space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[var(--muted-foreground)]">Logged Hours:</span>
                  <strong>
                    {payoutModal.loggedHours} hrs ({payoutModal.attendedSessions} classes)
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted-foreground)]">Hourly Rate:</span>
                  <strong>Rs. {payoutModal.hourlyRatePkr} / hr</strong>
                </div>
                <div className="flex justify-between pt-1 border-t border-[var(--border)]">
                  <span className="font-semibold text-[var(--primary)]">Auto Calculated:</span>
                  <strong className="text-[var(--primary)]">
                    {formatPkr(payoutModal.autoTotalPkr)}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Bonus (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={payoutModal.bonusPkr}
                    onChange={(e) =>
                      setPayoutModal({
                        ...payoutModal,
                        bonusPkr: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[var(--input)] bg-[var(--background)] font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Deduction (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={payoutModal.deductionPkr}
                    onChange={(e) =>
                      setPayoutModal({
                        ...payoutModal,
                        deductionPkr: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[var(--input)] bg-[var(--background)] font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Manual Override Total PKR (leave blank for auto-sum)
                </label>
                <input
                  type="number"
                  min={0}
                  value={payoutModal.overrideTotalPkr}
                  onChange={(e) =>
                    setPayoutModal({ ...payoutModal, overrideTotalPkr: e.target.value })
                  }
                  placeholder={`Auto: ${Math.max(
                    0,
                    payoutModal.autoTotalPkr + payoutModal.bonusPkr - payoutModal.deductionPkr
                  )}`}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--input)] bg-[var(--background)] font-bold tabular-nums"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Salary Status</label>
                  <select
                    value={payoutModal.status}
                    onChange={(e) =>
                      setPayoutModal({
                        ...payoutModal,
                        status: e.target.value as TeacherSalaryStatus,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Unpaid">Unpaid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Paid Date</label>
                  <input
                    type="date"
                    disabled={payoutModal.status !== 'Paid'}
                    value={payoutModal.paidAt}
                    onChange={(e) =>
                      setPayoutModal({ ...payoutModal, paidAt: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[var(--input)] bg-[var(--background)] disabled:opacity-50 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Payment Method</label>
                  <input
                    type="text"
                    value={payoutModal.paymentMethod}
                    onChange={(e) =>
                      setPayoutModal({ ...payoutModal, paymentMethod: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Reference Note</label>
                  <input
                    type="text"
                    value={payoutModal.referenceNote}
                    onChange={(e) =>
                      setPayoutModal({ ...payoutModal, referenceNote: e.target.value })
                    }
                    placeholder="Txn ID / receipt"
                    className="w-full px-3 py-2 rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setPayoutModal(null)}
                  className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingSalary}
                  onClick={handleSaveSalaryPayout}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer"
                >
                  {isSavingSalary ? 'Saving...' : 'Save Salary Record'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
