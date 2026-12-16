import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Filter,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Send,
  UserCheck,
  UserMinus,
  UserX,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { AdminPortalUser, MakeUpClassRecord } from '../../server/store';
import StickyHorizontalScroll from './StickyHorizontalScroll';

export type TeacherDayStatus = 'Present' | 'Absent' | 'Leave' | 'Sick';
export type TeacherSessionStatus =
  | 'Scheduled'
  | 'Live Active'
  | 'On Time'
  | 'Late'
  | 'Missed'
  | 'Cancelled'
  | 'Substituted'
  | 'Make-Up';

export interface ScheduledClassDetail {
  scheduleId?: string;
  makeUpId?: string;
  studentId: string;
  studentName: string;
  courseTitle: string;
  timeSlot: string;
  durationMinutes: number;
  isMakeUp?: boolean;
  status: TeacherSessionStatus;
  joinedAt?: string;
  leftAt?: string;
  actualDurationMinutes?: number;
  withTeacherMinutes?: number;
  autoRecorded?: boolean;
  lateMinutes?: number;
  arrangedAction?: 'substitute' | 'same-teacher-makeup' | 'pending' | 'pending-approval';
  arrangedNote?: string;
  substituteTeacherId?: string;
  substituteTeacherName?: string;
  createdMakeUpId?: string;
  parentPreference?: 'same-teacher-makeup' | 'substitute';
  roomCode?: string;
  studentTimezone?: string;
  studentTimeSlot?: string;
  teacherTimezone?: string;
  teacherTimeSlot?: string;
}

export interface TeacherDayRecord {
  teacher: {
    id: string;
    fullName: string;
    specialty?: string;
    email: string;
    phone?: string;
    country?: string;
    timezone?: string;
    permanentMeetingCode?: string;
  };
  date: string;
  hasClasses: boolean;
  dayStatus: TeacherDayStatus | null;
  reason?: string;
  classes: ScheduledClassDetail[];
}

export interface TeacherGridRow {
  teacherId: string;
  teacherName: string;
  specialty?: string;
  scheduledDaysCount: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  sickDays: number;
  cells: Array<{
    date: string;
    hasClasses: boolean;
    dayStatus: TeacherDayStatus | null;
    reason?: string;
    classes: ScheduledClassDetail[];
  }>;
}

export interface TeacherYearlyRow {
  teacherId: string;
  teacherName: string;
  specialty?: string;
  months: Array<{
    monthKey: string;
    scheduledDays: number;
    present: number;
    absent: number;
    leave: number;
    sick: number;
    onTime: number;
    late: number;
    missed: number;
  }>;
  totals: {
    scheduledDays: number;
    present: number;
    absent: number;
    leave: number;
    sick: number;
    onTime: number;
    late: number;
    missed: number;
  };
}

export interface TeacherLeaveItem {
  id: string;
  teacherId: string;
  teacherName: string;
  startDate: string;
  endDate: string;
  type: 'Leave' | 'Sick';
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  affectedStudentIds?: string[];
  createdAt: string;
}

interface TeacherAttendancePanelProps {
  mode: 'admin' | 'staff';
  token: string;
  teachers: AdminPortalUser[];
  onNavigateToRoom?: (roomCode: string) => void;
  onRefreshParent?: () => void;
}

export default function TeacherAttendancePanel({
  mode,
  token,
  teachers,
  onNavigateToRoom,
  onRefreshParent,
}: TeacherAttendancePanelProps) {
  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSubTab, setActiveSubTab] = useState<'attendance' | 'leaves' | 'submit-leave'>('attendance');

  // Loading & data states
  const [isLoading, setIsLoading] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');
  const [attendanceData, setAttendanceData] = useState<{
    dateRange: string[];
    teachers: TeacherDayRecord[];
    gridRows: TeacherGridRow[];
    yearlyRows: TeacherYearlyRow[];
    months: string[];
    pendingSubstitutes: MakeUpClassRecord[];
  }>({
    dateRange: [selectedDate],
    teachers: [],
    gridRows: [],
    yearlyRows: [],
    months: [],
    pendingSubstitutes: [],
  });

  const [leaveRequests, setLeaveRequests] = useState<TeacherLeaveItem[]>([]);
  const [respondingSubId, setRespondingSubId] = useState<string>('');
  const [expandedTeacherIds, setExpandedTeacherIds] = useState<Record<string, boolean>>({});

  // Substitute modal
  const [substituteModal, setSubstituteModal] = useState<{
    teacherId: string;
    teacherName: string;
    classItem: ScheduledClassDetail;
    date: string;
  } | null>(null);
  const [selectedSubTeacherId, setSelectedSubTeacherId] = useState('');
  const [substituteNote, setSubstituteNote] = useState('');
  const [isSubmittingSub, setIsSubmittingSub] = useState(false);

  // Submit Leave Draft
  const [leaveDraft, setLeaveDraft] = useState({
    teacherId: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    type: 'Sick' as 'Leave' | 'Sick',
    reason: '',
  });
  const [isSubmittingLeave, setIsSubmittingLeave] = useState(false);

  const apiBase = mode === 'admin' ? '/api/admin' : '/api/staff';

  const loadAttendance = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setStatusBanner('');
    try {
      const res = await fetch(
        `${apiBase}/teacher-attendance?view=${viewMode}&date=${encodeURIComponent(selectedDate)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const json = (await res.json()) as {
        ok?: boolean;
        data?: {
          view?: 'daily' | 'weekly' | 'monthly' | 'yearly';
          date?: string;
          dates?: string[];
          months?: string[];
          rows?: Array<{
            teacherId: string;
            teacherName: string;
            specialty?: string;
            timezone?: string;
            date: string;
            hasClasses: boolean;
            dayStatus: TeacherDayStatus | null;
            reason?: string;
            classes: ScheduledClassDetail[];
          }>;
          teacherGridRows?: TeacherGridRow[];
          yearlyRows?: TeacherYearlyRow[];
          leaveRequests?: TeacherLeaveItem[];
          pendingSubstitutes?: MakeUpClassRecord[];
        };
        error?: string;
      };
      if (res.ok && json.ok && json.data) {
        const d = json.data;
        const teacherMap = new Map(teachers.map((t) => [t.id, t]));
        const dailyRecords: TeacherDayRecord[] = (d.rows || []).map((row) => {
          const tObj = teacherMap.get(row.teacherId);
          return {
            teacher: {
              id: row.teacherId,
              fullName: row.teacherName,
              specialty: row.specialty || tObj?.specialty,
              email: tObj?.email || '',
              phone: tObj?.phone,
              country: tObj?.country,
              timezone: row.timezone || tObj?.timezone,
              permanentMeetingCode: tObj?.personalMeetingCode || tObj?.permanentMeetingCode,
            },
            date: row.date,
            hasClasses: row.hasClasses,
            dayStatus: row.dayStatus,
            reason: row.reason,
            classes: row.classes || [],
          };
        });
        setAttendanceData({
          dateRange: d.dates || [selectedDate],
          teachers: dailyRecords,
          gridRows: d.teacherGridRows || [],
          yearlyRows: d.yearlyRows || [],
          months: d.months || [],
          pendingSubstitutes: d.pendingSubstitutes || [],
        });
        if (d.leaveRequests) {
          setLeaveRequests(d.leaveRequests);
        }
      } else {
        setStatusBanner(json.error || 'Could not load teacher attendance records.');
      }
    } catch {
      setStatusBanner('Network error loading teacher attendance.');
    } finally {
      setIsLoading(false);
    }
  }, [apiBase, selectedDate, teachers, token, viewMode]);

  useEffect(() => {
    void loadAttendance();
  }, [loadAttendance]);

  // Teacher attendance is 100% auto-synced from Virtual Classroom sessions & Leave automation.

  // Submit substitute teacher assignment
  const handleConfirmSubstitute = async () => {
    if (!substituteModal || !selectedSubTeacherId) {
      setStatusBanner('Please choose a replacement substitute teacher.');
      return;
    }
    const subTeacher = teachers.find((t) => t.id === selectedSubTeacherId);
    setIsSubmittingSub(true);
    try {
      const res = await fetch(`${apiBase}/teacher-attendance/session`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          teacherId: substituteModal.teacherId,
          date: substituteModal.date,
          scheduleId: substituteModal.classItem.scheduleId,
          makeUpId: substituteModal.classItem.makeUpId,
          studentId: substituteModal.classItem.studentId,
          timeSlot: substituteModal.classItem.timeSlot,
          status: 'Substituted',
          arrangedAction: 'substitute',
          substituteTeacherId: selectedSubTeacherId,
          substituteTeacherName: subTeacher?.fullName || 'Assigned Substitute',
          arrangedNote: substituteNote.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not assign substitute teacher.');
        return;
      }
      setStatusBanner(
        `Substitute teacher ${subTeacher?.fullName || ''} successfully assigned for ${substituteModal.classItem.studentName}.`
      );
      setSubstituteModal(null);
      setSelectedSubTeacherId('');
      setSubstituteNote('');
      await loadAttendance();
      onRefreshParent?.();
    } catch {
      setStatusBanner('Network error assigning substitute teacher.');
    } finally {
      setIsSubmittingSub(false);
    }
  };

  // Handle leave approval / rejection
  const handleReviewLeave = async (leaveId: string, nextStatus: 'Approved' | 'Rejected') => {
    try {
      const res = await fetch(`${apiBase}/teacher-leave-requests/${encodeURIComponent(leaveId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: nextStatus,
          reviewNote: `Reviewed by ${mode === 'admin' ? 'Administrator' : 'Coordinator'} on ${new Date().toLocaleDateString()}`,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not update leave request.');
        return;
      }
      setStatusBanner(
        nextStatus === 'Approved'
          ? 'Leave approved! Affected students notified with substitute / make-up options.'
          : 'Leave request marked Rejected.'
      );
      await loadAttendance();
      onRefreshParent?.();
    } catch {
      setStatusBanner('Network error updating leave request.');
    }
  };

  // Approve or decline a proposed auto-substitute assignment before notifying student & parent
  const handleRespondSubstitute = async (
    makeUpId: string,
    decision: 'approve' | 'decline'
  ) => {
    setRespondingSubId(makeUpId);
    try {
      const endpoint =
        mode === 'admin'
          ? `/api/admin/substitute-requests/${encodeURIComponent(makeUpId)}/respond`
          : `/api/portal/substitute-requests/${encodeURIComponent(makeUpId)}/respond`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ decision }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not update substitute assignment.');
        return;
      }
      setStatusBanner(
        decision === 'approve'
          ? 'Substitute teacher confirmed! Notifications and emails dispatched to Student, Parent, and Substitute Teacher.'
          : 'Proposed substitute assignment declined (Student & Parent were not notified).'
      );
      await loadAttendance();
      onRefreshParent?.();
    } catch {
      setStatusBanner('Network error responding to substitute approval.');
    } finally {
      setRespondingSubId('');
    }
  };

  // Submit leave on behalf of teacher
  const handleSubmitLeave = async (e: FormEvent) => {
    e.preventDefault();
    if (!leaveDraft.teacherId || !leaveDraft.reason.trim()) {
      setStatusBanner('Please select a teacher and provide the absence/sick reason.');
      return;
    }
    setIsSubmittingLeave(true);
    try {
      const res = await fetch(`${apiBase}/teacher-leave-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          teacherId: leaveDraft.teacherId,
          startDate: leaveDraft.startDate,
          endDate: leaveDraft.endDate,
          type: leaveDraft.type,
          reason: leaveDraft.reason.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not submit leave request.');
        return;
      }
      setStatusBanner('Teacher absence/sick leave recorded and notifications dispatched.');
      setLeaveDraft({
        teacherId: '',
        startDate: new Date().toISOString().slice(0, 10),
        endDate: new Date().toISOString().slice(0, 10),
        type: 'Sick',
        reason: '',
      });
      setActiveSubTab('leaves');
      await loadAttendance();
      onRefreshParent?.();
    } catch {
      setStatusBanner('Network error submitting leave.');
    } finally {
      setIsSubmittingLeave(false);
    }
  };

  // Date navigation helpers
  const handleShiftDate = (deltaDays: number) => {
    const cur = new Date(selectedDate);
    cur.setDate(cur.getDate() + deltaDays);
    setSelectedDate(cur.toISOString().slice(0, 10));
  };

  const handleShiftMonth = (deltaMonths: number) => {
    const cur = new Date(selectedDate);
    cur.setMonth(cur.getMonth() + deltaMonths);
    setSelectedDate(cur.toISOString().slice(0, 10));
  };

  // Filtered teachers list (ONLY show teachers who have classes on that date/period, matching user prompt!)
  const filteredTeacherRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attendanceData.teachers.filter((rec) => {
      // Must have classes on the selected date/period
      if (!rec.hasClasses) return false;
      if (!q) return true;
      const tMatch =
        rec.teacher.fullName.toLowerCase().includes(q) ||
        (rec.teacher.specialty || '').toLowerCase().includes(q);
      const classMatch = rec.classes.some(
        (c) =>
          c.studentName.toLowerCase().includes(q) ||
          c.courseTitle.toLowerCase().includes(q)
      );
      return tMatch || classMatch;
    });
  }, [attendanceData.teachers, searchQuery]);

  const filteredGridRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attendanceData.gridRows.filter((row) => {
      if (!q) return true;
      return (
        row.teacherName.toLowerCase().includes(q) ||
        (row.specialty || '').toLowerCase().includes(q)
      );
    });
  }, [attendanceData.gridRows, searchQuery]);

  const filteredYearlyRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attendanceData.yearlyRows.filter((row) => {
      if (!q) return true;
      return (
        row.teacherName.toLowerCase().includes(q) ||
        (row.specialty || '').toLowerCase().includes(q)
      );
    });
  }, [attendanceData.yearlyRows, searchQuery]);

  // Aggregate stats across active view
  const stats = useMemo(() => {
    if (viewMode === 'daily') {
      const totalTeachers = filteredTeacherRecords.length;
      let presentCount = 0;
      let absentCount = 0;
      let leaveCount = 0;
      let totalClasses = 0;

      filteredTeacherRecords.forEach((r) => {
        if (r.dayStatus === 'Present') presentCount++;
        else if (r.dayStatus === 'Absent') absentCount++;
        else if (r.dayStatus === 'Leave' || r.dayStatus === 'Sick') leaveCount++;
        totalClasses += r.classes.length;
      });
      return { totalTeachers, presentCount, absentCount, leaveCount, totalClasses };
    }
    if (viewMode === 'yearly') {
      const totalTeachers = filteredYearlyRows.length;
      let presentCount = 0;
      let absentCount = 0;
      let leaveCount = 0;
      let totalClasses = 0;
      filteredYearlyRows.forEach((r) => {
        presentCount += r.totals.present;
        absentCount += r.totals.absent;
        leaveCount += r.totals.leave + r.totals.sick;
        totalClasses += r.totals.scheduledDays;
      });
      return { totalTeachers, presentCount, absentCount, leaveCount, totalClasses };
    }
    const totalTeachers = filteredGridRows.length;
    let presentCount = 0;
    let absentCount = 0;
    let leaveCount = 0;
    let totalClasses = 0;
    filteredGridRows.forEach((r) => {
      presentCount += r.presentDays;
      absentCount += r.absentDays;
      leaveCount += r.leaveDays + r.sickDays;
      totalClasses += r.scheduledDaysCount;
    });
    return { totalTeachers, presentCount, absentCount, leaveCount, totalClasses };
  }, [filteredGridRows, filteredTeacherRecords, filteredYearlyRows, viewMode]);

  const toggleTeacherExpand = (teacherId: string) => {
    setExpandedTeacherIds((prev) => ({
      ...prev,
      [teacherId]: !prev[teacherId],
    }));
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Status Message */}
      {statusBanner && (
        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-xs sm:text-sm font-semibold text-amber-950 flex items-center justify-between gap-3 shadow-xs">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner('')}
            className="text-amber-800 hover:text-amber-950 text-xs font-bold cursor-pointer"
          >
            ✕ Dismiss
          </button>
        </div>
      )}

      {/* Header Controls & View Tabs */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Users className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-bold text-[var(--foreground)]">
                  Faculty Attendance &amp; Leave Matrix
                </h2>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Auto-synced class attendance, teacher substitute assignments &amp; make-up scheduler
                </p>
              </div>
            </div>
          </div>

          {/* Subtabs: Attendance vs Leaves vs Submit */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[var(--background)] rounded-xl border border-[var(--border)]">
            <button
              type="button"
              onClick={() => setActiveSubTab('attendance')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                activeSubTab === 'attendance'
                  ? 'bg-white text-[var(--primary)] shadow-xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              Attendance Register
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('leaves')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-colors relative ${
                activeSubTab === 'leaves'
                  ? 'bg-white text-[var(--primary)] shadow-xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              Leaves &amp; Sick Notices
              {leaveRequests.filter((l) => l.status === 'Pending').length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 bg-red-600 text-white rounded-md text-[10px]">
                  {leaveRequests.filter((l) => l.status === 'Pending').length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('submit-leave')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                activeSubTab === 'submit-leave'
                  ? 'bg-white text-[var(--primary)] shadow-xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              + Report Teacher Absence
            </button>
          </div>
        </div>

        {/* View Mode & Date Bar (For Attendance Tab) */}
        {activeSubTab === 'attendance' && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* View Mode Buttons */}
            <div className="flex flex-wrap items-center gap-1">
              {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((vm) => (
                <button
                  key={vm}
                  type="button"
                  onClick={() => setViewMode(vm)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg capitalize cursor-pointer border ${
                    viewMode === vm
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-white text-[var(--muted-foreground)] border-[var(--border)] hover:bg-[var(--background)]'
                  }`}
                >
                  {vm} View
                </button>
              ))}
            </div>

            {/* Date Navigator & Picker */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  viewMode === 'monthly' || viewMode === 'yearly'
                    ? handleShiftMonth(-1)
                    : handleShiftDate(viewMode === 'weekly' ? -7 : -1)
                }
                className="p-2 rounded-lg border border-[var(--border)] bg-white hover:bg-[var(--background)] cursor-pointer"
                aria-label="Previous Period"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setSelectedDate(new Date().toISOString().slice(0, 10))}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border)] bg-white hover:bg-[var(--background)] cursor-pointer"
              >
                Today
              </button>

              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--input)] bg-[var(--background)] tabular-nums"
              />

              <button
                type="button"
                onClick={() =>
                  viewMode === 'monthly' || viewMode === 'yearly'
                    ? handleShiftMonth(1)
                    : handleShiftDate(viewMode === 'weekly' ? 7 : 1)
                }
                className="p-2 rounded-lg border border-[var(--border)] bg-white hover:bg-[var(--background)] cursor-pointer"
                aria-label="Next Period"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => void loadAttendance()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border)] bg-white hover:bg-[var(--background)] cursor-pointer ml-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {/* Search Filter */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search teacher, student..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>
          </div>
        )}
      </div>

      {/* STATS OVERVIEW CARDS (When on Attendance Tab) */}
      {activeSubTab === 'attendance' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              Active Faculty Today
            </span>
            <p className="text-2xl font-black text-emerald-950 mt-1 tabular-nums">
              {stats.totalTeachers}
            </p>
            <p className="text-[11px] text-emerald-800/80 mt-0.5">
              Scheduled for {stats.totalClasses} classes
            </p>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800">
              Present / On Duty
            </span>
            <p className="text-2xl font-black text-blue-950 mt-1 tabular-nums">
              {stats.presentCount}
            </p>
            <p className="text-[11px] text-blue-800/80 mt-0.5">
              Live in classrooms or scheduled
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
              Approved Leave / Sick
            </span>
            <p className="text-2xl font-black text-amber-950 mt-1 tabular-nums">
              {stats.leaveCount}
            </p>
            <p className="text-[11px] text-amber-900/80 mt-0.5">
              Make-up or substitute arranged
            </p>
          </div>

          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-900">
              Absent / Unattended
            </span>
            <p className="text-2xl font-black text-rose-950 mt-1 tabular-nums">
              {stats.absentCount}
            </p>
            <p className="text-[11px] text-rose-900/80 mt-0.5">
              Requires immediate coordinator action
            </p>
          </div>
        </div>
      )}

      {/* PENDING SUBSTITUTE APPROVALS QUEUE (Admin / Coordinator / Manager Review Before Families) */}
      {attendanceData.pendingSubstitutes.length > 0 && (
        <div className="rounded-2xl border border-[#C28E2B]/60 bg-[#FFFDF8] p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBD7A7] pb-2.5">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#08261E]">
                Pending Substitute Teacher Approvals ({attendanceData.pendingSubstitutes.length})
              </h3>
              <p className="text-xs text-[#8C6218]">
                Approve a substitute below to notify the Student, Parent, and Substitute Teacher by Portal &amp; Email. Unapproved proposals stay hidden from families.
              </p>
            </div>
          </div>
          <div className="space-y-2.5">
            {attendanceData.pendingSubstitutes.map((mk) => {
              const busy = respondingSubId === mk.id;
              return (
                <div
                  key={mk.id}
                  className="rounded-xl border border-[#EBD7A7] bg-white p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 text-xs">
                    <p className="font-bold text-[var(--foreground)]">
                      {mk.studentName} · {mk.courseTitle}
                    </p>
                    <p className="text-[var(--muted-foreground)] tabular-nums">
                      <strong>Date:</strong> {mk.makeUpDate} at {mk.timeSlot} ({mk.durationMinutes}m) ·{' '}
                      <strong>Regular:</strong> {mk.originalTeacherName || 'Assigned Teacher'} →{' '}
                      <strong className="text-[var(--primary)]">Substitute: {mk.teacherName}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRespondSubstitute(mk.id, 'approve')}
                      className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {busy ? 'Saving...' : 'Approve & Notify Family'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRespondSubstitute(mk.id, 'decline')}
                      className="px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 1: ATTENDANCE REGISTER */}
      {activeSubTab === 'attendance' && (
        <div className="space-y-4">
          {/* Note regarding date-based filtering */}
          <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
            <span>
              ℹ️ <strong>Date-Specific Class Filter:</strong> Displaying only faculty members who have classes scheduled on <strong>{selectedDate}</strong>. Teachers with no classes today are excluded to keep attendance accurate and uncluttered.
            </span>
            <span className="text-[11px] font-bold text-amber-950 whitespace-nowrap">
              {filteredTeacherRecords.length} teacher(s) listed
            </span>
          </div>

          {isLoading ? (
            <div className="rounded-2xl border border-[var(--border)] bg-white p-12 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-[var(--primary)] animate-spin mx-auto" />
              <p className="text-sm text-[var(--muted-foreground)]">Loading faculty attendance matrix...</p>
            </div>
          ) : (viewMode === 'daily' && filteredTeacherRecords.length === 0) ||
            ((viewMode === 'weekly' || viewMode === 'monthly') && filteredGridRows.length === 0) ||
            (viewMode === 'yearly' && filteredYearlyRows.length === 0) ? (
            <div className="rounded-2xl border border-[var(--border)] bg-white p-12 text-center space-y-2">
              <p className="text-base font-bold text-[var(--foreground)]">
                No Teachers Have Classes Scheduled on {selectedDate}
              </p>
              <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
                No classes are scheduled on this date. Faculty members without classes remain blank as requested. Use the date picker above to inspect other days or view weekly/monthly matrices.
              </p>
            </div>
          ) : viewMode === 'daily' ? (
            /* DAILY EXPANDABLE ACCORDION LIST */
            <div className="space-y-3">
              {filteredTeacherRecords.map((rec) => {
                const isExpanded = Boolean(expandedTeacherIds[rec.teacher.id]);
                const dayStatus = rec.dayStatus || 'Present';

                return (
                  <div
                    key={rec.teacher.id}
                    className="rounded-2xl border border-[var(--border)] bg-white overflow-hidden shadow-xs hover:border-[#C28E2B]/50 transition-colors"
                  >
                    {/* Teacher Summary Row */}
                    <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#08261E] text-[#F5D68E] font-bold flex items-center justify-center shrink-0">
                          {rec.teacher.fullName.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-[var(--foreground)]">
                              {rec.teacher.fullName}
                            </h3>
                            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-slate-100 text-slate-700">
                              {rec.teacher.specialty || 'Quran Tutor'}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                            {rec.teacher.email} · {rec.classes.length} class(es) scheduled on {selectedDate}
                          </p>
                        </div>
                      </div>

                      {/* Auto-Synced Day Status Indicator (Read-Only) & Toggle Accordion */}
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div
                          className="flex items-center gap-1 p-1 bg-[var(--background)] rounded-xl border border-[var(--border)] select-none"
                          aria-label={`Auto-recorded day status: ${dayStatus}`}
                        >
                          {(['Present', 'Absent', 'Leave', 'Sick'] as const).map((st) => {
                            const isCurrent = dayStatus === st;
                            const colorClass =
                              st === 'Present'
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : st === 'Absent'
                                  ? 'bg-rose-700 text-white shadow-xs'
                                  : st === 'Leave'
                                    ? 'bg-amber-600 text-white shadow-xs'
                                    : 'bg-purple-700 text-white shadow-xs';

                            return (
                              <span
                                key={st}
                                aria-current={isCurrent ? 'true' : undefined}
                                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-opacity ${
                                  isCurrent
                                    ? colorClass
                                    : 'text-slate-400 opacity-30'
                                }`}
                              >
                                {st}
                              </span>
                            );
                          })}
                        </div>

                        {/* Dropdown Toggle Button (Under Teacher Name) */}
                        <button
                          type="button"
                          onClick={() => toggleTeacherExpand(rec.teacher.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-[var(--border)] bg-[#FAFCFB] hover:bg-[#F2F6F4] text-[var(--foreground)] cursor-pointer transition-colors"
                        >
                          <span>{rec.classes.length} Class(es)</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Collapsible Dropdown Menu: Scheduled Classes & Actions */}
                    {isExpanded && (
                      <div className="border-t border-[var(--border)] bg-[#FAFCFB] p-4 sm:p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                            Scheduled Classes for {rec.teacher.fullName} ({selectedDate})
                          </p>
                          <span className="text-[11px] text-[var(--muted-foreground)]">
                            Auto-syncs status when teacher enters classroom
                          </span>
                        </div>

                        <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-white overflow-hidden">
                          {rec.classes.map((cls, idx) => {
                            const isLive = cls.status === 'Live Active';
                            const isSubbed = cls.status === 'Substituted';

                            return (
                              <div
                                key={`${cls.studentId}-${cls.timeSlot}-${idx}`}
                                className="p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#FAFCFB]"
                              >
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold text-sm text-[var(--foreground)]">
                                      {cls.studentName}
                                    </span>
                                    <span className="text-xs text-[var(--muted-foreground)]">
                                      ({cls.courseTitle})
                                    </span>
                                    {cls.isMakeUp && (
                                      <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-900">
                                        Make-Up Lesson
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
                                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] tabular-nums">
                                      <Clock className="w-3 h-3" />
                                      Student Time: {cls.studentTimeSlot || cls.timeSlot}
                                      {cls.studentTimezone ? ` (${cls.studentTimezone})` : ''}
                                    </span>
                                    <span className="inline-flex items-center gap-1 font-semibold text-[#8C6218] tabular-nums">
                                      · Teacher Time: {cls.teacherTimeSlot || cls.timeSlot}
                                      {cls.teacherTimezone ? ` (${cls.teacherTimezone})` : ''}
                                    </span>
                                    <span className="tabular-nums">
                                      · ({cls.durationMinutes}m planned
                                      {typeof cls.actualDurationMinutes === 'number' && cls.actualDurationMinutes > 0
                                        ? ` · ${cls.actualDurationMinutes}m logged`
                                        : ''}
                                      {typeof cls.withTeacherMinutes === 'number' && cls.withTeacherMinutes > 0
                                        ? ` · ${cls.withTeacherMinutes}m w/ Student`
                                        : ''}
                                      )
                                    </span>
                                    {cls.joinedAt && (
                                      <span className="tabular-nums text-emerald-800 font-medium">
                                        · Joined{' '}
                                        {new Date(cls.joinedAt).toLocaleTimeString([], {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })}
                                        {cls.leftAt
                                          ? ` – Left ${new Date(cls.leftAt).toLocaleTimeString([], {
                                              hour: '2-digit',
                                              minute: '2-digit',
                                            })}`
                                          : ''}
                                      </span>
                                    )}
                                    <span>·</span>
                                    <span className="font-medium">
                                      Session Status:{' '}
                                      <strong
                                        className={`capitalize ${
                                          isLive
                                            ? 'text-emerald-700 font-bold'
                                            : cls.status === 'Missed'
                                              ? 'text-rose-700'
                                              : cls.status === 'Late'
                                                ? 'text-amber-800'
                                                : 'text-[var(--foreground)]'
                                        }`}
                                      >
                                        {cls.status}
                                        {cls.autoRecorded ? ' (Auto)' : ''}
                                        {cls.lateMinutes ? ` (${cls.lateMinutes}m late)` : ''}
                                      </strong>
                                    </span>
                                    {cls.substituteTeacherName && (
                                      <span className="text-[var(--primary)] font-semibold">
                                        · Substitute: {cls.substituteTeacherName}
                                        {cls.arrangedAction === 'pending-approval'
                                          ? ' (Awaiting Admin/Coordinator Approval)'
                                          : ' (Approved)'}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Auto-Recorded Per-Class Status Strip (Active Selected, Remaining Faded) */}
                                <div className="flex flex-wrap items-center gap-1.5 self-start md:self-auto">
                                  <div
                                    className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-[var(--border)] bg-[var(--background)] select-none"
                                    aria-label={`Class session status: ${cls.status}`}
                                  >
                                    {(
                                      [
                                        {
                                          key: 'On Time',
                                          label: isLive ? 'Live · On Time' : 'On Time',
                                          active: cls.status === 'On Time' || cls.status === 'Live Active' || cls.status === 'Make-Up',
                                          activeCls: 'bg-emerald-700 text-white border-emerald-700 shadow-xs',
                                        },
                                        {
                                          key: 'Late',
                                          label: cls.lateMinutes ? `Late (${cls.lateMinutes}m)` : 'Late',
                                          active: cls.status === 'Late',
                                          activeCls: 'bg-amber-600 text-white border-amber-600 shadow-xs',
                                        },
                                        {
                                          key: 'Missed',
                                          label: 'Missed',
                                          active: cls.status === 'Missed',
                                          activeCls: 'bg-rose-700 text-white border-rose-700 shadow-xs',
                                        },
                                        {
                                          key: 'Substituted',
                                          label: isSubbed && cls.substituteTeacherName
                                            ? `Sub: ${cls.substituteTeacherName.split(' ')[0]}`
                                            : 'Substituted',
                                          active: isSubbed,
                                          activeCls: 'bg-[#08261E] text-[#F5D68E] border-[#C28E2B] shadow-xs',
                                        },
                                        {
                                          key: 'Scheduled',
                                          label: 'Scheduled',
                                          active: cls.status === 'Scheduled',
                                          activeCls: 'bg-slate-700 text-white border-slate-700 shadow-xs',
                                        },
                                      ] as const
                                    ).map((opt) => (
                                      <span
                                        key={opt.key}
                                        aria-current={opt.active ? 'true' : undefined}
                                        className={`px-2 py-1 text-[11px] font-bold rounded-lg border transition-opacity whitespace-nowrap ${
                                          opt.active
                                            ? opt.activeCls
                                            : 'bg-white/60 text-slate-400 border-slate-200/70 opacity-25'
                                        }`}
                                      >
                                        {opt.label}
                                      </span>
                                    ))}
                                  </div>

                                  {/* Join Room */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const roomCode =
                                        cls.roomCode ||
                                        rec.teacher.permanentMeetingCode ||
                                        'alfurqan-live';
                                      onNavigateToRoom?.(roomCode);
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white cursor-pointer shadow-xs whitespace-nowrap"
                                  >
                                    <Video className="w-3 h-3" />
                                    <span>Join Classroom</span>
                                  </button>

                                  {cls.status === 'Missed' && !isSubbed && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSubstituteModal({
                                          teacherId: rec.teacher.id,
                                          teacherName: rec.teacher.fullName,
                                          classItem: cls,
                                          date: selectedDate,
                                        })
                                      }
                                      className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-[#C28E2B] bg-[#FFF5DF] text-[#8C6218] hover:bg-[#F5E7C3] cursor-pointer whitespace-nowrap"
                                    >
                                      + Assign Sub
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : viewMode === 'yearly' ? (
            /* YEARLY SUMMARY VIEW */
            <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-3 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div>
                  <h3 className="text-base font-bold text-[var(--foreground)]">
                    Yearly Teacher Attendance Summary ({selectedDate.slice(0, 4)})
                  </h3>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Monthly present / leave / missed session counts across the selected year.
                  </p>
                </div>
              </div>
              <StickyHorizontalScroll>
                <table className="w-full min-w-[900px] border-collapse text-xs text-left">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--background)] text-[11px] font-bold text-[var(--muted-foreground)]">
                      <th className="py-2.5 px-2.5 sm:px-3 min-w-[125px] sm:min-w-[180px] sticky left-0 bg-[var(--background)] z-10 border-r border-[var(--border)]">
                        Teacher
                      </th>
                      {attendanceData.months.map((mk) => (
                        <th key={mk} className="py-2 px-2 text-center whitespace-nowrap tabular-nums">
                          {mk}
                        </th>
                      ))}
                      <th className="py-2 px-3 text-center bg-[#FFF7E0] text-[#8C6218]">Year Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {filteredYearlyRows.map((row) => (
                      <tr key={row.teacherId} className="hover:bg-[#FAFCFB]">
                        <td className="py-2.5 px-2.5 sm:px-3 font-semibold text-[var(--foreground)] sticky left-0 bg-white z-10 border-r border-[var(--border)] max-w-[135px] sm:max-w-[190px] break-words">
                          {row.teacherName}
                        </td>
                        {row.months.map((m) => (
                          <td key={m.monthKey} className="py-2 px-2 text-center tabular-nums">
                            {m.scheduledDays === 0 ? (
                              <span className="text-slate-300">—</span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--primary-tint)] text-[var(--primary)] font-bold text-[11px]"
                                title={`Present: ${m.present}d, Absent: ${m.absent}d, Leave: ${m.leave + m.sick}d`}
                              >
                                {m.present}/{m.scheduledDays}
                              </span>
                            )}
                          </td>
                        ))}
                        <td className="py-2 px-3 text-center font-extrabold text-[var(--primary)] bg-[#FFFBEB]/60 tabular-nums">
                          {row.totals.present}/{row.totals.scheduledDays}d
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </StickyHorizontalScroll>
            </div>
          ) : (
            /* MATRIX VIEW (WEEKLY / MONTHLY) */
            <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-3 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div>
                  <h3 className="text-base font-bold text-[var(--foreground)] capitalize">
                    {viewMode} Attendance Matrix
                  </h3>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Showing status across {attendanceData.dateRange.length} day(s). Blank cells indicate no scheduled classes.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> P (Present)
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-800">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-600 inline-block" /> A (Absent)
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> L (Leave/Sick)
                  </span>
                </div>
              </div>

              <StickyHorizontalScroll>
                <table className="w-full min-w-[850px] border-collapse text-xs text-left">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--background)] text-[11px] font-bold text-[var(--muted-foreground)]">
                      <th className="py-2.5 px-2.5 sm:px-3 min-w-[125px] sm:min-w-[180px] sticky left-0 bg-[var(--background)] z-10 border-r border-[var(--border)]">
                        Teacher Name
                      </th>
                      {attendanceData.dateRange.map((dt) => (
                        <th key={dt} className="py-2 px-1 text-center whitespace-nowrap tabular-nums">
                          {dt.slice(5)}
                        </th>
                      ))}
                      <th className="py-2 px-2 text-center bg-[#FFF7E0] text-[#8C6218] whitespace-nowrap">
                        Hours Logged
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {filteredGridRows.map((row) => {
                      const totalMinutes = row.cells.reduce(
                        (acc, cell) =>
                          acc +
                          cell.classes.reduce(
                            (cSum, cls) => cSum + (cls.actualDurationMinutes || 0),
                            0
                          ),
                        0
                      );
                      return (
                        <tr key={row.teacherId} className="hover:bg-[#FAFCFB]">
                          <td className="py-2.5 px-2.5 sm:px-3 font-semibold text-[var(--foreground)] sticky left-0 bg-white z-10 border-r border-[var(--border)] max-w-[135px] sm:max-w-[190px] break-words">
                            {row.teacherName}
                          </td>
                          {row.cells.map((cell) => {
                            if (!cell.hasClasses) {
                              return (
                                <td key={cell.date} className="py-2 px-1 text-center text-slate-300">
                                  —
                                </td>
                              );
                            }
                            const st = cell.dayStatus || 'Present';
                            const color =
                              st === 'Present'
                                ? 'bg-emerald-100 text-emerald-800'
                                : st === 'Absent'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800';
                            const dayMins = cell.classes.reduce(
                              (sum, c) => sum + (c.actualDurationMinutes || 0),
                              0
                            );
                            return (
                              <td key={cell.date} className="py-2 px-1 text-center">
                                <span
                                  className={`inline-block w-6 h-6 rounded-md font-bold text-[11px] leading-6 select-none ${color}`}
                                  title={`${row.teacherName} on ${cell.date}: ${st}${dayMins > 0 ? ` (${dayMins}m)` : ''} · Auto-recorded`}
                                >
                                  {st[0]}
                                </span>
                              </td>
                            );
                          })}
                          <td className="py-2 px-2 text-center font-bold text-[var(--primary)] bg-[#FFFBEB]/60 tabular-nums whitespace-nowrap">
                            {totalMinutes > 0 ? `${(totalMinutes / 60).toFixed(1)}h` : `${row.presentDays}/${row.scheduledDaysCount}d`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </StickyHorizontalScroll>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: LEAVES & SICK NOTICES */}
      {activeSubTab === 'leaves' && (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
            <div>
              <h3 className="text-lg font-bold text-[var(--foreground)]">
                Teacher Absence &amp; Sick Leave Requests
              </h3>
              <p className="text-xs text-[var(--muted-foreground)]">
                Approve or reject leave notices. System auto-dispatches substitute/make-up notifications to affected students.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSubTab('submit-leave')}
              className="px-3 py-1.5 text-xs font-bold rounded-lg text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] cursor-pointer"
            >
              + Record Leave
            </button>
          </div>

          {leaveRequests.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">
              No leave or sick requests on record.
            </p>
          ) : (
            <div className="space-y-3">
              {leaveRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-[var(--border)] bg-[#FAFCFB] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[var(--foreground)]">
                        {req.teacherName}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-bold rounded-md ${
                          req.type === 'Sick'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {req.type}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-md ${
                          req.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : req.status === 'Rejected'
                              ? 'bg-slate-200 text-slate-700'
                              : 'bg-yellow-100 text-yellow-900'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      Period: <strong>{req.startDate}</strong> to <strong>{req.endDate}</strong> ·{' '}
                      Reason: <em>"{req.reason}"</em>
                    </p>
                    {req.affectedStudentIds && req.affectedStudentIds.length > 0 && (
                      <p className="text-[11px] text-amber-900 font-semibold">
                        ⚠️ {req.affectedStudentIds.length} student(s) scheduled during this leave window.
                      </p>
                    )}
                  </div>

                  {req.status === 'Pending' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleReviewLeave(req.id, 'Approved')}
                        className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        ✓ Approve &amp; Notify Students
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewLeave(req.id, 'Rejected')}
                        className="px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer border border-rose-200"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: SUBMIT LEAVE ON BEHALF OF TEACHER */}
      {activeSubTab === 'submit-leave' && (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4 shadow-xs max-w-2xl">
          <div className="border-b border-[var(--border)] pb-3">
            <h3 className="text-lg font-bold text-[var(--foreground)]">
              Report Teacher Absence or Sick Notice
            </h3>
            <p className="text-xs text-[var(--muted-foreground)]">
              Submitting updates the teacher matrix and allows coordinators to assign substitute teachers immediately.
            </p>
          </div>

          <form onSubmit={handleSubmitLeave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Select Teacher</label>
              <select
                value={leaveDraft.teacherId}
                onChange={(e) => setLeaveDraft({ ...leaveDraft, teacherId: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                required
              >
                <option value="">Choose teacher...</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.specialty || 'Quran'})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Start Date</label>
                <input
                  type="date"
                  value={leaveDraft.startDate}
                  onChange={(e) => setLeaveDraft({ ...leaveDraft, startDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">End Date</label>
                <input
                  type="date"
                  value={leaveDraft.endDate}
                  onChange={(e) => setLeaveDraft({ ...leaveDraft, endDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Leave Type</label>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="radio"
                    name="leaveType"
                    checked={leaveDraft.type === 'Sick'}
                    onChange={() => setLeaveDraft({ ...leaveDraft, type: 'Sick' })}
                    className="accent-[var(--primary)]"
                  />
                  <span>Sick / Medical Emergency</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="radio"
                    name="leaveType"
                    checked={leaveDraft.type === 'Leave'}
                    onChange={() => setLeaveDraft({ ...leaveDraft, type: 'Leave' })}
                    className="accent-[var(--primary)]"
                  />
                  <span>Planned Leave / Travel</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Reason / Notes</label>
              <textarea
                rows={3}
                value={leaveDraft.reason}
                onChange={(e) => setLeaveDraft({ ...leaveDraft, reason: e.target.value })}
                placeholder="Describe absence reason (e.g. fever, family travel, power outage)..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                required
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={isSubmittingLeave}
                className="px-5 py-2.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer disabled:opacity-60"
              >
                {isSubmittingLeave ? 'Submitting...' : 'Record Absence & Notify Staff'}
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('attendance')}
                className="px-4 py-2.5 text-xs font-semibold text-[var(--muted-foreground)] rounded-xl border border-[var(--border)] hover:bg-[var(--background)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUBSTITUTE TEACHER MODAL (Badli Ustaad Assignment) */}
      {substituteModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSubstituteModal(null);
          }}
        >
          <div className="rounded-2xl border border-[var(--border)] bg-white max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[var(--foreground)]">
                  Assign Substitute Teacher (Badli Ustaad)
                </h3>
                <p className="text-xs text-[var(--muted-foreground)]">
                  For student: <strong>{substituteModal.classItem.studentName}</strong> ({substituteModal.classItem.courseTitle})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubstituteModal(null)}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] font-bold text-base cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
              <p>
                <strong>Regular Teacher:</strong> {substituteModal.teacherName}
              </p>
              <p>
                <strong>Class Date &amp; Slot:</strong> {substituteModal.date} at {substituteModal.classItem.timeSlot} ({substituteModal.classItem.durationMinutes} min)
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Choose Available Substitute Teacher
                </label>
                <select
                  value={selectedSubTeacherId}
                  onChange={(e) => setSelectedSubTeacherId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  required
                >
                  <option value="">Select substitute teacher...</option>
                  {teachers
                    .filter((t) => t.id !== substituteModal.teacherId && t.active)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName} ({t.specialty || 'Quran Tutor'})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Substitute Instruction Note (Optional)
                </label>
                <input
                  type="text"
                  value={substituteNote}
                  onChange={(e) => setSubstituteNote(e.target.value)}
                  placeholder="e.g. Continue Surah Al-Mulk verse 14; check tajweed homework"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setSubstituteModal(null)}
                className="px-4 py-2 text-xs font-semibold text-[var(--muted-foreground)] rounded-xl border border-[var(--border)] hover:bg-[var(--background)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmittingSub || !selectedSubTeacherId}
                onClick={() => void handleConfirmSubstitute()}
                className="px-5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer disabled:opacity-60 shadow-xs"
              >
                {isSubmittingSub ? 'Assigning...' : 'Confirm Substitute Assignment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
