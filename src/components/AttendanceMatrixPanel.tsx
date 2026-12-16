import { Calendar, Clock, Search, ShieldCheck, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MakeUpClassRecord, PublicPortalUser } from '../../server/store';
import type { AttendanceStatus, ClassSchedule, LessonLog } from './PortalPage';
import PaginationBar from './PaginationBar';
import { SearchableSelect } from './SearchableSelect';
import StickyHorizontalScroll from './StickyHorizontalScroll';

interface AttendanceMatrixPanelProps {
  mode: 'admin' | 'staff';
  token: string;
  students: PublicPortalUser[];
  teachers: PublicPortalUser[];
  schedules: ClassSchedule[];
  lessonLogs: LessonLog[];
  makeUpClasses: MakeUpClassRecord[];
  canEdit?: boolean;
  onRefresh?: () => Promise<void>;
  onStatusMessage?: (msg: string) => void;
  onSelectStudent?: (student: PublicPortalUser) => void;
}

type AttendanceViewPeriod = 'daily' | 'monthly' | 'yearly';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function getWeekdayForIso(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return 'Mon';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return WEEKDAY_NAMES[dt.getUTCDay()] || 'Mon';
}

function getDaysInMonth(monthKey: string): number {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return 30;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
}

function compactClockLabel(timeSlot?: string): string {
  const raw = String(timeSlot || '').trim();
  if (!raw) return '';
  return raw
    .replace(/\s*AM/i, 'a')
    .replace(/\s*PM/i, 'p');
}

function badgeForStatus(status: AttendanceStatus) {
  if (status === 'Present') {
    return { code: 'P', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' };
  }
  if (status === 'Late') {
    return { code: 'L', cls: 'bg-amber-100 text-amber-900 border-amber-300' };
  }
  if (status === 'Make-Up') {
    return { code: 'M', cls: 'bg-sky-100 text-sky-900 border-sky-300' };
  }
  return { code: 'A', cls: 'bg-red-100 text-red-900 border-red-300' };
}

export default function AttendanceMatrixPanel({
  students,
  teachers,
  schedules,
  lessonLogs,
  makeUpClasses,
  onSelectStudent,
}: AttendanceMatrixPanelProps) {
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [viewPeriod, setViewPeriod] = useState<AttendanceViewPeriod>('monthly');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [selectedMonth, setSelectedMonth] = useState<string>(todayIso.slice(0, 7));
  const [selectedYear, setSelectedYear] = useState<string>(todayIso.slice(0, 4));
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  const liveStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          (s.studentStatus || 'active') === 'active' &&
          s.enrolledLiveClasses !== false
      ),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return liveStudents.filter((s) => {
      if (teacherFilter !== 'all' && s.assignedTeacherId !== teacherFilter) {
        return false;
      }
      if (!q) return true;
      const teacher = teachers.find((t) => t.id === s.assignedTeacherId);
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.courseTitle || '').toLowerCase().includes(q) ||
        (teacher?.fullName || '').toLowerCase().includes(q)
      );
    });
  }, [liveStudents, teacherFilter, searchQuery, teachers]);

  const pageSize = 18;
  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedStudents = useMemo(
    () => filteredStudents.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredStudents, safePage]
  );

  const isScheduledOnDate = (studentId: string, isoDate: string): boolean => {
    const weekday = getWeekdayForIso(isoDate);
    const hasReg = schedules.some(
      (s) =>
        s.studentId === studentId &&
        s.active &&
        !s.isTrial &&
        s.daysOfWeek.some((d) => d.trim().toLowerCase().startsWith(weekday.toLowerCase()))
    );
    if (hasReg) return true;
    return makeUpClasses.some(
      (m) => m.studentId === studentId && m.makeUpDate === isoDate && m.status !== 'Cancelled'
    );
  };

  const hasLogOnDate = (studentId: string, isoDate: string): boolean =>
    lessonLogs.some((l) => l.studentId === studentId && l.date === isoDate);

  const daysCount = getDaysInMonth(selectedMonth);
  const monthDays = useMemo(
    () =>
      Array.from({ length: daysCount }, (_, idx) => {
        const dayNum = idx + 1;
        const iso = `${selectedMonth}-${String(dayNum).padStart(2, '0')}`;
        return {
          dayNum,
          iso,
          weekday: getWeekdayForIso(iso),
        };
      }),
    [selectedMonth, daysCount]
  );

  // Daily rows (scheduled, make-up, or auto-recorded flexible classes on selectedDate)
  const dailyRows = useMemo(() => {
    return filteredStudents.filter(
      (st) => isScheduledOnDate(st.id, selectedDate) || hasLogOnDate(st.id, selectedDate)
    );
  }, [filteredStudents, selectedDate, schedules, makeUpClasses, lessonLogs]);

  const dailyPagedRows = useMemo(
    () => dailyRows.slice((safePage - 1) * pageSize, safePage * pageSize),
    [dailyRows, safePage]
  );

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div>
            <p className="text-xs font-semibold text-[#8C6218] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>100% Automated Live Classroom Attendance Register ({filteredStudents.length} Live Students)</span>
            </p>
            <h2 className="text-xl font-bold text-[var(--foreground)]">
              Daily, Monthly &amp; Yearly Attendance Sheet
            </h2>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Present, Late, Absent, class times, and exact durations are recorded automatically from live Virtual Classroom join/leave events. Manual overrides are locked. Months with zero classes show Off ($0).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['daily', 'monthly', 'yearly'] as const).map((vp) => (
              <button
                key={vp}
                type="button"
                onClick={() => {
                  setViewPeriod(vp);
                  setPage(1);
                }}
                className={`px-3.5 py-2 text-xs font-bold rounded-xl border capitalize cursor-pointer ${
                  viewPeriod === vp
                    ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                    : 'bg-white text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--secondary)]'
                }`}
              >
                {vp}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {viewPeriod === 'daily' && (
            <div>
              <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
                Select Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
              />
            </div>
          )}

          {viewPeriod === 'monthly' && (
            <div>
              <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
                Select Month
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
              />
            </div>
          )}

          {viewPeriod === 'yearly' && (
            <div>
              <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
                Select Year
              </label>
              <select
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
              >
                {[0, 1, 2].map((offset) => {
                  const yr = String(new Date().getFullYear() - offset);
                  return (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
              Filter by Teacher
            </label>
            <SearchableSelect
              value={teacherFilter}
              onChange={(val) => {
                setTeacherFilter(val || 'all');
                setPage(1);
              }}
              placeholder="All Teachers"
              options={[
                { value: 'all', label: `All Teachers (${teachers.length})` },
                ...teachers.map((t) => ({
                  value: t.id,
                  label: t.fullName,
                  sublabel: t.specialty,
                })),
              ]}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
              Search Student
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search student name, email, course or teacher..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted-foreground)] pt-1">
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
            <span className="px-1.5 py-0.5 rounded bg-emerald-100 border border-emerald-300 font-bold">
              P · 30m
            </span>{' '}
            Present + Duration + Time
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
            <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 font-bold">
              L · 30m
            </span>{' '}
            Late Join
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-red-800">
            <span className="px-1.5 py-0.5 rounded bg-red-100 border border-red-300 font-bold">
              A
            </span>{' '}
            Absent (No Live Join)
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-sky-800">
            <span className="px-1.5 py-0.5 rounded bg-sky-100 border border-sky-300 font-bold">
              M · 30m
            </span>{' '}
            Make-Up Session
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-orange-800">
            <span className="px-1.5 py-0.5 rounded bg-orange-50 border border-orange-300 font-bold">
              Upcoming
            </span>{' '}
            Scheduled Slot (Auto-tracks on join)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block w-4 h-4 rounded bg-slate-100 border border-slate-200" /> Non-scheduled day
          </span>
        </div>
      </div>

      {/* MONTHLY MATRIX VIEW */}
      {viewPeriod === 'monthly' && (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
          {pagedStudents.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--muted-foreground)]">
              <Users className="w-8 h-8 mx-auto mb-2 text-[var(--primary)]/40" />
              No live students match your filter.
            </div>
          ) : (
            <>
              <StickyHorizontalScroll>
                <table className="w-full text-xs border-collapse min-w-[1440px]">
                  <thead>
                    <tr className="bg-[var(--secondary)] text-[var(--foreground)] border-b border-[var(--border)]">
                      <th className="sticky left-0 z-10 bg-[var(--secondary)] text-left px-2.5 sm:px-3 py-2.5 font-bold min-w-[130px] sm:min-w-[200px] border-r border-[var(--border)]">
                        Student / Schedule
                      </th>
                      {monthDays.map((d) => (
                        <th
                          key={d.iso}
                          className="text-center px-1.5 py-2 font-bold border-r border-[var(--border)]/60 min-w-[54px] tabular-nums"
                        >
                          <div>{d.dayNum}</div>
                          <div className="text-[9px] font-medium text-[var(--muted-foreground)]">
                            {d.weekday.slice(0, 2)}
                          </div>
                        </th>
                      ))}
                      <th className="text-center px-3 py-2.5 font-extrabold bg-[#EAF5F0] text-[var(--primary)] min-w-[96px] border-r border-[var(--border)]">
                        Total Presents
                      </th>
                      <th className="text-center px-3 py-2.5 font-extrabold bg-[#FFF7E0] text-[#8C6218] min-w-[112px]">
                        Total Hours
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {pagedStudents.map((st) => {
                      const regSch = schedules.find(
                        (s) => s.studentId === st.id && s.active && !s.isTrial
                      );
                      const teacher = teachers.find((t) => t.id === st.assignedTeacherId);
                      let takenInMonth = 0;
                      let scheduledDaysInMonth = 0;
                      let totalDurationMinutes = 0;
                      let totalWithTeacherMinutes = 0;
                      return (
                        <tr key={st.id} className="hover:bg-[var(--background)]/60">
                          <td className="sticky left-0 z-10 bg-white px-2.5 sm:px-3 py-2 border-r border-[var(--border)] max-w-[140px] sm:max-w-[210px]">
                            {onSelectStudent ? (
                              <button
                                type="button"
                                onClick={() => onSelectStudent(st)}
                                className="font-bold text-[var(--primary)] hover:underline text-left cursor-pointer break-words"
                              >
                                {st.fullName}
                              </button>
                            ) : (
                              <span className="font-bold text-[var(--foreground)] break-words">
                                {st.fullName}
                              </span>
                            )}
                            <p className="text-[10px] text-[var(--muted-foreground)] truncate max-w-[125px] sm:max-w-[195px]">
                              {st.isFlexibleSchedule
                                ? 'Flexible Schedule'
                                : regSch
                                  ? `${regSch.daysOfWeek.join(',')} · ${regSch.timeSlot}`
                                  : 'No weekly slot'}
                              {teacher ? ` · ${teacher.fullName}` : ''}
                            </p>
                          </td>

                          {monthDays.map((d) => {
                            const scheduled = isScheduledOnDate(st.id, d.iso);
                            const log = lessonLogs.find(
                              (l) => l.studentId === st.id && l.date === d.iso
                            );
                            const mkOnDay = makeUpClasses.find(
                              (m) => m.studentId === st.id && m.makeUpDate === d.iso && m.status !== 'Cancelled'
                            );
                            if (scheduled) scheduledDaysInMonth += 1;
                            if (
                              log &&
                              (log.attendance === 'Present' ||
                                log.attendance === 'Late' ||
                                log.attendance === 'Make-Up')
                            ) {
                              takenInMonth += 1;
                              totalDurationMinutes +=
                                typeof log.durationMinutes === 'number' && log.durationMinutes > 0
                                  ? log.durationMinutes
                                  : regSch?.durationMinutes || st.classDurationMinutes || 30;
                              totalWithTeacherMinutes +=
                                typeof log.withTeacherMinutes === 'number' && log.withTeacherMinutes > 0
                                  ? log.withTeacherMinutes
                                  : 0;
                            }

                            if (!scheduled && !log) {
                              return (
                                <td
                                  key={d.iso}
                                  className="bg-slate-50/70 border-r border-[var(--border)]/40 text-center"
                                  aria-label="Not scheduled"
                                />
                              );
                            }

                            const badge = log ? badgeForStatus(log.attendance) : null;
                            const loggedMins =
                              log && log.attendance !== 'Absent'
                                ? log.durationMinutes || regSch?.durationMinutes || st.classDurationMinutes || 30
                                : 0;
                            const withTeacherMins = log?.withTeacherMinutes ?? 0;
                            const joinClock = log?.joinedAt
                              ? new Date(log.joinedAt).toLocaleTimeString([], {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })
                              : compactClockLabel(mkOnDay?.timeSlot || regSch?.timeSlot);
                            const leaveClock = log?.leftAt
                              ? new Date(log.leftAt).toLocaleTimeString([], {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })
                              : '';

                            return (
                              <td
                                key={d.iso}
                                title={`${st.fullName} · ${d.weekday} ${d.iso}${
                                  log
                                    ? ` · ${log.attendance}${loggedMins ? ` (${loggedMins}m in link` : ''}${
                                        withTeacherMins > 0 ? `, ${withTeacherMins}m w/ Teacher` : ''
                                      }${loggedMins ? ')' : ''}${
                                        joinClock ? ` · ${joinClock}${leaveClock ? `–${leaveClock}` : ''}` : ''
                                      }`
                                    : ` · Scheduled @ ${mkOnDay?.timeSlot || regSch?.timeSlot || 'Slot'} (Auto-tracked on classroom join)`
                                }`}
                                className="p-1 text-center border-r border-[var(--border)]/40 align-middle"
                              >
                                {badge ? (
                                  <div
                                    className={`rounded-md px-1 py-0.5 border text-[9px] leading-tight font-bold tabular-nums ${badge.cls}`}
                                  >
                                    <div>
                                      {badge.code}
                                      {log?.isUnscheduledExtra ? '+' : ''}
                                      {loggedMins ? ` · ${loggedMins}m` : ''}
                                    </div>
                                    {joinClock && (
                                      <div className="text-[8px] font-medium opacity-80 truncate">
                                        {joinClock}
                                        {leaveClock ? `–${leaveClock}` : ''}
                                      </div>
                                    )}
                                    {withTeacherMins > 0 && (
                                      <div className="text-[8px] font-semibold text-emerald-900 truncate">
                                        w/T {withTeacherMins}m
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="rounded-md px-1 py-0.5 border border-dashed border-orange-300 bg-orange-50/70 text-[9px] leading-tight font-semibold text-orange-800 tabular-nums">
                                    <div>{d.iso >= todayIso ? 'Upc' : '·'}</div>
                                    {joinClock && (
                                      <div className="text-[8px] opacity-80 truncate">
                                        {joinClock}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                            );
                          })}

                          <td className="px-3 py-2 text-center font-extrabold text-[var(--primary)] bg-[#EAF5F0]/70 border-r border-[var(--border)] tabular-nums whitespace-nowrap">
                            {takenInMonth === 0 && totalDurationMinutes === 0 ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold border border-slate-200">
                                Off
                              </span>
                            ) : (
                              <div>
                                {takenInMonth}
                                {scheduledDaysInMonth > 0 ? ` / ${scheduledDaysInMonth}` : ' cls'}
                              </div>
                            )}
                          </td>

                          <td className="px-3 py-2 text-center font-extrabold text-[#8C6218] bg-[#FFFBEB]/80 tabular-nums whitespace-nowrap">
                            {totalDurationMinutes === 0 ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold border border-slate-200">
                                $0 Off
                              </span>
                            ) : (
                              <div className="leading-tight">
                                <div>{(totalDurationMinutes / 60).toFixed(1)} hrs</div>
                                <div className="text-[10px] font-semibold opacity-80">
                                  {totalDurationMinutes}m link
                                  {totalWithTeacherMinutes > 0
                                    ? ` · ${totalWithTeacherMinutes}m w/T`
                                    : ''}
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </StickyHorizontalScroll>

              <PaginationBar
                currentPage={safePage}
                totalItems={filteredStudents.length}
                pageSize={pageSize}
                onPageChange={setPage}
                itemLabel="students"
              />
            </>
          )}
        </div>
      )}

      {/* DAILY VIEW */}
      {viewPeriod === 'daily' && (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
          <p className="text-xs font-semibold text-[#8C6218] mb-3 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            Scheduled on {getWeekdayForIso(selectedDate)} ({selectedDate}) — {dailyRows.length}{' '}
            students (Auto-Recorded Register)
          </p>
          {dailyPagedRows.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">
              No students have a scheduled class or make-up session on {selectedDate}.
            </p>
          ) : (
            <>
              <StickyHorizontalScroll>
                <table className="w-full text-xs border-collapse min-w-[760px]">
                  <thead>
                    <tr className="bg-[var(--secondary)] border-b border-[var(--border)] text-left">
                      <th className="px-3 py-2.5 font-bold">Student</th>
                      <th className="px-3 py-2.5 font-bold">Teacher</th>
                      <th className="px-3 py-2.5 font-bold">Scheduled Slot</th>
                      <th className="px-3 py-2.5 font-bold">Live Join &amp; Duration</th>
                      <th className="px-3 py-2.5 font-bold">Auto Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {dailyPagedRows.map((st) => {
                      const log = lessonLogs.find(
                        (l) => l.studentId === st.id && l.date === selectedDate
                      );
                      const teacher =
                        teachers.find((t) => t.id === (log?.teacherId || st.assignedTeacherId));
                      const teacherDisplayName =
                        teacher?.fullName || log?.teacherName || 'Unassigned';
                      const sch = schedules.find(
                        (s) => s.studentId === st.id && s.active && !s.isTrial
                      );
                      const makeUpForDate = makeUpClasses.find(
                        (m) =>
                          m.studentId === st.id &&
                          m.makeUpDate === selectedDate &&
                          m.status !== 'Cancelled'
                      );
                      const loggedMins = log?.durationMinutes;
                      const withTeacherMins = log?.withTeacherMinutes ?? 0;
                      const joinClock = log?.joinedAt
                        ? new Date(log.joinedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : '';
                      const leaveClock = log?.leftAt
                        ? new Date(log.leftAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : '';
                      return (
                        <tr key={st.id} className="hover:bg-[var(--background)]/60">
                          <td className="px-3 py-3 font-bold text-[var(--foreground)]">
                            <div>{st.fullName}</div>
                            {log?.isUnscheduledExtra && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                Extra Live Class
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-semibold text-[var(--foreground)]">
                              {teacherDisplayName}
                            </div>
                            <div className="text-[10px] text-[var(--muted-foreground)] tabular-nums">
                              {sch
                                ? `Class Time: ${sch.timeSlot}`
                                : makeUpForDate
                                  ? `Make-Up: ${makeUpForDate.timeSlot}`
                                  : joinClock
                                    ? `Live Time: ${joinClock}${leaveClock ? ` – ${leaveClock}` : ''}`
                                    : 'Ad-hoc Session'}
                            </div>
                          </td>
                          <td className="px-3 py-3 tabular-nums">
                            {sch
                              ? `${sch.timeSlot} (${sch.durationMinutes}m)`
                              : makeUpForDate
                                ? `Make-Up · ${makeUpForDate.timeSlot} (${makeUpForDate.durationMinutes}m)`
                                : log?.isUnscheduledExtra
                                  ? `Unscheduled Extra Class (${loggedMins || st.classDurationMinutes || 30}m)`
                                  : st.isFlexibleSchedule
                                    ? 'Flexible Class'
                                    : 'Extra Live Session'}
                          </td>
                          <td className="px-3 py-3 tabular-nums text-[var(--foreground)]">
                            {loggedMins || joinClock ? (
                              <div className="space-y-0.5">
                                <span className="font-semibold text-[var(--primary)]">
                                  {loggedMins ? `${loggedMins} min in class` : 'Active Session'}
                                  {withTeacherMins > 0 ? ` · ${withTeacherMins} min w/ Teacher` : ''}
                                </span>
                                {joinClock && (
                                  <div className="text-[10px] text-[var(--muted-foreground)]">
                                    {joinClock}
                                    {leaveClock ? ` – ${leaveClock}` : ' (Live)'}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-[var(--muted-foreground)]">—</span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            {log ? (
                              <span
                                className={`px-2 py-0.5 rounded-md font-bold border ${
                                  badgeForStatus(log.attendance).cls
                                }`}
                              >
                                {log.attendance}
                                {log.isUnscheduledExtra ? ' · Extra ✓' : ' · Auto'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 border border-orange-200 font-semibold">
                                <Clock className="w-3 h-3" /> Upcoming / Awaiting Join
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </StickyHorizontalScroll>

              <PaginationBar
                currentPage={safePage}
                totalItems={dailyRows.length}
                pageSize={pageSize}
                onPageChange={setPage}
                itemLabel="scheduled classes"
              />
            </>
          )}
        </div>
      )}

      {/* YEARLY VIEW */}
      {viewPeriod === 'yearly' && (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
          {pagedStudents.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">
              No live students match your filter.
            </p>
          ) : (
            <>
              <StickyHorizontalScroll>
                <table className="w-full text-xs border-collapse min-w-[920px]">
                  <thead>
                    <tr className="bg-[var(--secondary)] border-b border-[var(--border)]">
                      <th className="sticky left-0 z-10 bg-[var(--secondary)] text-left px-2.5 sm:px-3 py-2.5 font-bold min-w-[130px] sm:min-w-[190px] border-r border-[var(--border)]">
                        Student
                      </th>
                      {SHORT_MONTHS.map((mLabel) => (
                        <th key={mLabel} className="text-center px-2 py-2.5 font-bold">
                          {mLabel}
                        </th>
                      ))}
                      <th className="text-center px-3 py-2.5 font-extrabold bg-[#EAF5F0] text-[var(--primary)] border-r border-[var(--border)]">
                        {selectedYear} Presents
                      </th>
                      <th className="text-center px-3 py-2.5 font-extrabold bg-[#FFF7E0] text-[#8C6218]">
                        {selectedYear} Hours
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {pagedStudents.map((st) => {
                      let yearTotal = 0;
                      let yearMinutes = 0;
                      const currentMonthKey = todayIso.slice(0, 7);
                      return (
                        <tr key={st.id} className="hover:bg-[var(--background)]/60">
                          <td className="sticky left-0 z-10 bg-white px-2.5 sm:px-3 py-2.5 font-bold text-[var(--foreground)] border-r border-[var(--border)] max-w-[140px] sm:max-w-[200px] break-words">
                            {st.fullName}
                          </td>
                          {SHORT_MONTHS.map((mLabel, mIdx) => {
                            const mk = `${selectedYear}-${String(mIdx + 1).padStart(2, '0')}`;
                            const matchingLogs = lessonLogs.filter(
                              (l) =>
                                l.studentId === st.id &&
                                l.date.startsWith(mk) &&
                                (l.attendance === 'Present' ||
                                  l.attendance === 'Late' ||
                                  l.attendance === 'Make-Up')
                            );
                            const cnt = matchingLogs.length;
                            const monthMins = matchingLogs.reduce(
                              (sum, l) => sum + (l.durationMinutes || st.classDurationMinutes || 30),
                              0
                            );
                            yearTotal += cnt;
                            yearMinutes += monthMins;
                            const isPastOrCurrent = mk <= currentMonthKey;
                            return (
                              <td
                                key={mLabel}
                                onClick={() => {
                                  setSelectedMonth(mk);
                                  setViewPeriod('monthly');
                                }}
                                title={
                                  cnt > 0
                                    ? `${mLabel} ${selectedYear}: ${cnt} class(es), ${(monthMins / 60).toFixed(1)} hrs`
                                    : `${mLabel} ${selectedYear}: 0 classes (${isPastOrCurrent ? 'Off' : 'Upcoming'})`
                                }
                                className="px-2 py-2.5 text-center tabular-nums cursor-pointer hover:bg-[var(--primary-tint)]"
                              >
                                {cnt > 0 ? (
                                  <div className="leading-tight">
                                    <span className="font-bold text-[var(--primary)]">{cnt}</span>
                                    <div className="text-[9px] text-[var(--muted-foreground)]">
                                      {(monthMins / 60).toFixed(1)}h
                                    </div>
                                  </div>
                                ) : isPastOrCurrent ? (
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold">
                                    Off
                                  </span>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            );
                          })}
                          <td className="px-3 py-2.5 text-center font-extrabold text-[var(--primary)] bg-[#EAF5F0]/70 border-r border-[var(--border)] tabular-nums whitespace-nowrap">
                            {yearTotal} cls
                          </td>
                          <td className="px-3 py-2.5 text-center font-extrabold text-[#8C6218] bg-[#FFFBEB]/80 tabular-nums whitespace-nowrap">
                            {(yearMinutes / 60).toFixed(1)} hrs
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </StickyHorizontalScroll>

              <PaginationBar
                currentPage={safePage}
                totalItems={filteredStudents.length}
                pageSize={pageSize}
                onPageChange={setPage}
                itemLabel="students"
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
