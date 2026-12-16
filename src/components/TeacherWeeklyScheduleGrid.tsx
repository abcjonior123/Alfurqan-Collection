import { Check, Clock, Copy, ExternalLink, Lock, Save, Search, ShieldCheck, Unlock, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ClassSchedule, MakeUpClassRecord } from '../../server/store';
import { addDaysToIso, convertClassWallTimeBetweenTimezones } from '../utils/timezoneEngine';

export const WEEKLY_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const ALL_24_HOURS = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  key: `${String(hour).padStart(2, '0')}:00`,
  label:
    hour === 0
      ? '12:00 AM'
      : hour < 12
      ? `${hour}:00 AM`
      : hour === 12
      ? '12:00 PM'
      : `${hour - 12}:00 PM`,
  shortLabel:
    hour === 0
      ? '12a'
      : hour < 12
      ? `${hour}a`
      : hour === 12
      ? '12p'
      : `${hour - 12}p`,
}));

export function parseHourFromTimeSlot(timeSlot: string): number {
  const clean = (timeSlot || '').trim().toUpperCase();
  const amPmMatch = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (amPmMatch) {
    let hour = Number(amPmMatch[1]);
    const period = amPmMatch[3];
    if (hour === 12) hour = 0;
    if (period === 'PM') hour += 12;
    return hour >= 0 && hour <= 23 ? hour : -1;
  }
  const twentyFourMatch = clean.match(/^(\d{1,2})(?::(\d{2}))?$/);
  if (twentyFourMatch) {
    const hour = Number(twentyFourMatch[1]);
    return hour >= 0 && hour <= 23 ? hour : -1;
  }
  return -1;
}

function matchesDay(daysOfWeek: string[], targetDay: string): boolean {
  const targetPrefix = targetDay.slice(0, 3).toLowerCase();
  return daysOfWeek.some((d) => d.trim().slice(0, 3).toLowerCase() === targetPrefix);
}

function getNextDateForWeekdayShort(weekdayShort: string): string {
  const todayIso = new Date().toISOString().slice(0, 10);
  const shortTarget = weekdayShort.slice(0, 3).toLowerCase();
  for (let i = 0; i < 7; i += 1) {
    const candidate = addDaysToIso(todayIso, i);
    const wd = new Date(`${candidate}T12:00:00Z`)
      .toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
      .slice(0, 3)
      .toLowerCase();
    if (wd === shortTarget) return candidate;
  }
  return todayIso;
}

function safeHttpsHref(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

interface GridCellBooking {
  id: string;
  studentId: string;
  studentName: string;
  courseTitle: string;
  timeSlot: string;
  durationMinutes: number;
  meetingLink?: string;
  kind: 'regular' | 'substitute' | 'makeup';
  originalTeacherName?: string;
  sourceDateIso?: string;
  scheduleRef?: ClassSchedule;
}

interface TeacherWeeklyScheduleGridProps {
  teacherName: string;
  timezoneLabel?: string;
  schedules: ClassSchedule[];
  makeUpClasses?: MakeUpClassRecord[];
  studentTzById?: Record<string, string | undefined>;
  blockedHoursByDay?: Record<string, string[]>;
  editable?: boolean;
  canShiftMakeUp?: boolean;
  onShiftClassSlot?: (payload: {
    schedule: ClassSchedule;
    originalDateIso: string;
    targetDayShort: string;
    targetDateIso: string;
    targetTimeSlot: string;
  }) => void;
  onSaveAvailability?: (nextBlocked: Record<string, string[]>) => Promise<void>;
}

export default function TeacherWeeklyScheduleGrid({
  teacherName,
  timezoneLabel,
  schedules,
  makeUpClasses = [],
  studentTzById = {},
  blockedHoursByDay = {},
  editable = false,
  canShiftMakeUp = false,
  onShiftClassSlot,
  onSaveAvailability,
}: TeacherWeeklyScheduleGridProps) {
  const [draftBlocked, setDraftBlocked] = useState<Record<string, string[]>>(() => ({
    ...blockedHoursByDay,
  }));
  const [hourView, setHourView] = useState<'all24' | 'daytime'>('all24');
  const [slotSearch, setSlotSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const [copyShiftSource, setCopyShiftSource] = useState<{
    schedule: ClassSchedule;
    originalDateIso: string;
  } | null>(null);

  useEffect(() => {
    setDraftBlocked({ ...blockedHoursByDay });
    setDirty(false);
  }, [blockedHoursByDay]);

  const activeSchedules = useMemo(
    () => schedules.filter((s) => s.active !== false),
    [schedules]
  );

  // Map teacher-local day -> teacher-local hour -> GridCellBooking[]
  const bookedMap = useMemo(() => {
    const map: Record<string, Record<number, GridCellBooking[]>> = {};
    for (const day of WEEKLY_DAYS) {
      map[day] = {};
    }
    const targetTz = timezoneLabel && timezoneLabel !== 'Local Time' ? timezoneLabel : '';

    for (const sched of activeSchedules) {
      for (const day of WEEKLY_DAYS) {
        if (!matchesDay(sched.daysOfWeek || [], day)) continue;
        const srcDateIso = getNextDateForWeekdayShort(day);
        const srcTz = sched.timezoneLabel || studentTzById[sched.studentId] || targetTz;
        const conv = targetTz
          ? convertClassWallTimeBetweenTimezones(srcDateIso, sched.timeSlot, srcTz, targetTz)
          : null;
        const destDay =
          conv?.targetWeekdayShort && map[conv.targetWeekdayShort]
            ? conv.targetWeekdayShort
            : day;
        const destTime = conv?.targetTimeSlot || sched.timeSlot;
        const hour = parseHourFromTimeSlot(destTime);
        if (hour < 0) continue;
        if (!map[destDay][hour]) map[destDay][hour] = [];
        map[destDay][hour].push({
          id: `sch-${sched.id}-${day}`,
          studentId: sched.studentId,
          studentName: sched.studentName,
          courseTitle: sched.courseTitle,
          timeSlot: destTime,
          durationMinutes: sched.durationMinutes,
          meetingLink: sched.meetingLink,
          kind: 'regular',
          sourceDateIso: srcDateIso,
          scheduleRef: sched,
        });
      }
    }

    for (const mk of makeUpClasses) {
      if (mk.status === 'Cancelled' || mk.status === 'Completed') continue;
      const srcTz = studentTzById[mk.studentId] || targetTz;
      const conv = targetTz
        ? convertClassWallTimeBetweenTimezones(mk.makeUpDate, mk.timeSlot, srcTz, targetTz)
        : convertClassWallTimeBetweenTimezones(mk.makeUpDate, mk.timeSlot, srcTz, srcTz);
      const destDay = conv.targetWeekdayShort;
      const destTime = conv.targetTimeSlot || mk.timeSlot;
      const hour = parseHourFromTimeSlot(destTime);
      if (hour < 0 || !map[destDay]) continue;
      if (!map[destDay][hour]) map[destDay][hour] = [];
      map[destDay][hour].push({
        id: `mk-${mk.id}`,
        studentId: mk.studentId,
        studentName: mk.studentName,
        courseTitle: mk.courseTitle,
        timeSlot: destTime,
        durationMinutes: mk.durationMinutes,
        meetingLink: mk.meetingLink,
        kind: mk.isSubstitute ? 'substitute' : 'makeup',
        originalTeacherName: mk.originalTeacherName,
        sourceDateIso: mk.makeUpDate,
      });
    }

    return map;
  }, [activeSchedules, makeUpClasses, studentTzById, timezoneLabel]);

  const isHourBlocked = (day: string, hour: number, hourKey: string): boolean => {
    const list = draftBlocked[day] || [];
    return list.includes(hourKey) || list.includes(String(hour));
  };

  const toggleHour = (day: string, hour: number, hourKey: string) => {
    if (copyShiftSource && onShiftClassSlot) {
      const blocked = isHourBlocked(day, hour, hourKey);
      if (blocked || (bookedMap[day]?.[hour] || []).length > 0) {
        setSaveNotice('Select an Open / Free slot (not Blocked or Booked) to place the Make-Up.');
        return;
      }
      const targetDateIso = getNextDateForWeekdayShort(day);
      const targetTimeLabel = ALL_24_HOURS.find((h) => h.hour === hour)?.label || hourKey;
      onShiftClassSlot({
        schedule: copyShiftSource.schedule,
        originalDateIso: copyShiftSource.originalDateIso,
        targetDayShort: day,
        targetDateIso,
        targetTimeSlot: targetTimeLabel,
      });
      setCopyShiftSource(null);
      setSaveNotice('');
      return;
    }
    if (!editable) return;
    if ((bookedMap[day]?.[hour] || []).length > 0) return;
    setSaveNotice('');
    setDirty(true);
    setDraftBlocked((prev) => {
      const existing = (prev[day] || []).filter(
        (h) => h !== hourKey && h !== String(hour)
      );
      const currentlyBlocked = isHourBlocked(day, hour, hourKey);
      const nextList = currentlyBlocked ? existing : [...existing, hourKey].sort();
      return {
        ...prev,
        [day]: nextList,
      };
    });
  };

  const applyQuickPreset = (preset: 'block-night' | 'open-all') => {
    if (!editable) return;
    setSaveNotice('');
    setDirty(true);
    if (preset === 'open-all') {
      const cleared: Record<string, string[]> = {};
      for (const d of WEEKLY_DAYS) cleared[d] = [];
      setDraftBlocked(cleared);
      return;
    }
    const nightHours = ['00:00', '01:00', '02:00', '03:00', '04:00', '05:00'];
    setDraftBlocked((prev) => {
      const next: Record<string, string[]> = { ...prev };
      for (const day of WEEKLY_DAYS) {
        const merged = new Set(prev[day] || []);
        for (const nh of nightHours) {
          const hrNum = Number(nh.slice(0, 2));
          if (!(bookedMap[day]?.[hrNum] || []).length) {
            merged.add(nh);
          }
        }
        next[day] = Array.from(merged).sort();
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!onSaveAvailability) return;
    setSaving(true);
    setSaveNotice('');
    try {
      await onSaveAvailability(draftBlocked);
      setDirty(false);
      setSaveNotice('Weekly 24-hour availability saved.');
    } catch {
      setSaveNotice('Could not save weekly availability.');
    } finally {
      setSaving(false);
    }
  };

  // Compute summary metrics across 168 weekly hour slots (7 × 24)
  const metrics = useMemo(() => {
    let booked = 0;
    let blocked = 0;
    for (const day of WEEKLY_DAYS) {
      for (const h of ALL_24_HOURS) {
        if ((bookedMap[day]?.[h.hour] || []).length > 0) {
          booked += 1;
        } else if (isHourBlocked(day, h.hour, h.key)) {
          blocked += 1;
        }
      }
    }
    const free = 168 - booked - blocked;
    return { booked, blocked, free };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookedMap, draftBlocked]);

  const visibleHours = useMemo(() => {
    const base =
      hourView === 'all24'
        ? ALL_24_HOURS
        : ALL_24_HOURS.filter((h) => h.hour >= 6 && h.hour <= 22);
    const q = slotSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((slot) => {
      if (
        slot.label.toLowerCase().includes(q) ||
        slot.key.toLowerCase().includes(q) ||
        slot.shortLabel.toLowerCase().includes(q)
      ) {
        return true;
      }
      return WEEKLY_DAYS.some((day) => {
        const list = bookedMap[day]?.[slot.hour] || [];
        const hasBookingMatch = list.some(
          (b) =>
            b.studentName.toLowerCase().includes(q) ||
            b.courseTitle.toLowerCase().includes(q) ||
            b.timeSlot.toLowerCase().includes(q)
        );
        if (hasBookingMatch) return true;
        if (q === 'free') return list.length === 0 && !isHourBlocked(day, slot.hour, slot.key);
        if (q === 'booked') return list.length > 0;
        if (q === 'blocked') return list.length === 0 && isHourBlocked(day, slot.hour, slot.key);
        return false;
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hourView, slotSearch, bookedMap, draftBlocked]);

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#8C6218]">
            24-Hour Weekly Timetable · {teacherName}
          </p>
          <p className="text-sm text-[var(--muted-foreground)] mt-0.5">
            {timezoneLabel
              ? `Displayed in ${timezoneLabel}. `
              : ''}
            Booked classes appear in deep emerald; free slots in crisp ivory; blocked hours in slate.
            {editable ? ' Click any Free or Blocked hour cell to update availability.' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={slotSearch}
              onChange={(e) => setSlotSearch(e.target.value)}
              placeholder="Search time (5:00 PM / 17:00), student, free..."
              className="w-full rounded-xl border border-[var(--border)] bg-white pl-8 pr-7 py-2 text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
            />
            {slotSearch && (
              <button
                type="button"
                onClick={() => setSlotSearch('')}
                aria-label="Clear schedule time search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--background)] p-1 text-xs">
            <button
              type="button"
              onClick={() => setHourView('all24')}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                hourView === 'all24'
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              Full 24 Hours
            </button>
            <button
              type="button"
              onClick={() => setHourView('daytime')}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                hourView === 'daytime'
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              06:00 – 22:00
            </button>
          </div>

          {editable && (
            <>
              <button
                type="button"
                onClick={() => applyQuickPreset('block-night')}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border)] bg-white text-[var(--foreground)] hover:border-[#C28E2B] cursor-pointer"
              >
                Block Night (00–05h)
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('open-all')}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border)] bg-white text-[var(--foreground)] hover:border-[#C28E2B] cursor-pointer"
              >
                Open All Free
              </button>
              {onSaveAvailability && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl text-white cursor-pointer disabled:opacity-60 ${
                    dirty
                      ? 'bg-[#C28E2B] hover:bg-[#9E6E19]'
                      : 'bg-[var(--primary)] hover:bg-[var(--primary-deep)]'
                  }`}
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{saving ? 'Saving...' : dirty ? 'Save Changes' : 'Save Availability'}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Summary KPIs + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <div className="px-3 py-1.5 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-tint)] font-semibold text-[var(--primary)]">
            Booked Classes: {metrics.booked} hrs/wk
          </div>
          <div className="px-3 py-1.5 rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF7] font-semibold text-[#8C6218]">
            Open / Free: {metrics.free} hrs/wk
          </div>
          <div className="px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[#F3F4F6] font-semibold text-[#4B5563]">
            Blocked: {metrics.blocked} hrs/wk
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[var(--primary)] inline-block" /> Regular
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#C28E2B] inline-block" /> Substitute
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-sky-700 inline-block" /> Make-Up
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded border border-[#C28E2B]/60 bg-[#FFFCF3] inline-block" /> Free
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#E5E7EB] border border-[#D1D5DB] inline-block" /> Blocked
          </span>
        </div>
      </div>

      {copyShiftSource && (
        <div className="rounded-xl border-2 border-[#C28E2B] bg-[#FFF8E6] px-4 py-2.5 text-xs font-semibold text-[#6F4C0F] flex flex-wrap items-center justify-between gap-2">
          <span>
            Shifting <strong>{copyShiftSource.schedule.studentName}</strong> ({copyShiftSource.schedule.courseTitle}) — click any <strong>Free</strong> slot in the timetable below to move this class as a Make-Up.
          </span>
          <button
            type="button"
            onClick={() => setCopyShiftSource(null)}
            className="px-2.5 py-1 rounded-lg border border-[#C28E2B]/50 bg-white text-[#8C6218] hover:bg-[#FFF5DF] cursor-pointer whitespace-nowrap"
          >
            Cancel Shift
          </button>
        </div>
      )}

      {saveNotice && (
        <div className="rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF7] px-4 py-2 text-xs font-semibold text-[var(--primary)] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#8C6218]" aria-hidden="true" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* 24-Hour × 7-Day Matrix */}
      <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-white">
        <table className="w-full min-w-[780px] border-collapse text-xs">
          <thead>
            <tr className="bg-[var(--primary)] text-white">
              <th className="sticky left-0 z-10 bg-[var(--primary)] px-2 sm:px-3 py-3 text-left font-semibold w-20 sm:w-24 border-r border-white/15">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#F5D68E]" aria-hidden="true" />
                  Hour
                </span>
              </th>
              {WEEKLY_DAYS.map((day) => (
                <th
                  key={day}
                  className="px-2 py-3 text-center font-semibold border-r border-white/15 last:border-r-0"
                >
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {visibleHours.map((slot) => (
              <tr key={slot.key} className="hover:bg-[#FAF9F5]/60">
                <td className="sticky left-0 z-10 bg-[#FAF9F5] px-2 sm:px-3 py-2 font-semibold text-[var(--foreground)] border-r border-[var(--border)] tabular-nums whitespace-nowrap">
                  <div>{slot.label}</div>
                  <div className="text-[10px] font-normal text-[var(--muted-foreground)]">
                    {slot.key}
                  </div>
                </td>
                {WEEKLY_DAYS.map((day) => {
                  const slotBookings = bookedMap[day]?.[slot.hour] || [];
                  const blocked = isHourBlocked(day, slot.hour, slot.key);

                  if (slotBookings.length > 0) {
                    return (
                      <td
                        key={`${day}-${slot.key}`}
                        className="p-1.5 border-r border-[var(--border)] last:border-r-0 align-top bg-[#EBF5F0]"
                      >
                        <div className="space-y-1">
                          {slotBookings.map((booking) => {
                            const href = safeHttpsHref(booking.meetingLink);
                            const isSelectedShift =
                              copyShiftSource?.schedule.id &&
                              booking.scheduleRef?.id === copyShiftSource.schedule.id &&
                              booking.sourceDateIso === copyShiftSource.originalDateIso;
                            const cardTheme =
                              booking.kind === 'substitute'
                                ? 'bg-[#9E6E19] text-white ring-1 ring-[#F5D68E]'
                                : booking.kind === 'makeup'
                                ? 'bg-sky-800 text-white ring-1 ring-sky-300'
                                : 'bg-[var(--primary)] text-white';
                            return (
                              <div
                                key={booking.id}
                                className={`rounded-lg px-2 py-1.5 text-[11px] leading-tight ${cardTheme} ${
                                  isSelectedShift ? 'ring-2 ring-[#F5D68E]' : ''
                                }`}
                              >
                                {booking.kind !== 'regular' && (
                                  <span className="inline-block mb-0.5 px-1.5 py-0.2 rounded bg-black/25 text-[9px] font-extrabold uppercase tracking-wider text-[#F5D68E]">
                                    {booking.kind === 'substitute' ? 'Substitute' : 'Make-Up'}
                                  </span>
                                )}
                                <p className="font-bold truncate" title={booking.studentName}>
                                  {booking.studentName}
                                </p>
                                <p
                                  className="text-[10px] text-white/85 truncate"
                                  title={
                                    booking.originalTeacherName
                                      ? `Covering for ${booking.originalTeacherName} · ${booking.courseTitle}`
                                      : booking.courseTitle
                                  }
                                >
                                  {booking.originalTeacherName
                                    ? `For ${booking.originalTeacherName}`
                                    : booking.courseTitle}
                                </p>
                                <div className="mt-1 flex items-center justify-between gap-1 text-[10px] text-[#F5D68E] tabular-nums">
                                  <span>{booking.timeSlot} · {booking.durationMinutes}m</span>
                                  {href && (
                                    <a
                                      href={href}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 underline hover:text-white"
                                    >
                                      Join <ExternalLink className="w-2.5 h-2.5" />
                                    </a>
                                  )}
                                </div>
                                {canShiftMakeUp &&
                                  booking.kind === 'regular' &&
                                  booking.scheduleRef &&
                                  onShiftClassSlot && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setCopyShiftSource({
                                          schedule: booking.scheduleRef!,
                                          originalDateIso:
                                            booking.sourceDateIso ||
                                            getNextDateForWeekdayShort(day),
                                        })
                                      }
                                      className="mt-1.5 w-full inline-flex items-center justify-center gap-1 rounded bg-white/15 hover:bg-white/25 px-1.5 py-1 text-[10px] font-semibold text-white cursor-pointer"
                                    >
                                      <Copy className="w-2.5 h-2.5" aria-hidden="true" />
                                      <span>{isSelectedShift ? 'Selected — Pick Free Slot' : 'Copy & Shift'}</span>
                                    </button>
                                  )}
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    );
                  }

                  const canClickCell = editable || Boolean(copyShiftSource && !blocked);

                  return (
                    <td
                      key={`${day}-${slot.key}`}
                      className="p-1 border-r border-[var(--border)] last:border-r-0 align-middle"
                    >
                      <button
                        type="button"
                        disabled={!canClickCell}
                        onClick={() => toggleHour(day, slot.hour, slot.key)}
                        title={
                          copyShiftSource && !blocked
                            ? `Click to shift ${copyShiftSource.schedule.studentName} to ${day} ${slot.label}`
                            : editable
                            ? blocked
                              ? `Click to mark ${day} ${slot.label} as Free`
                              : `Click to mark ${day} ${slot.label} as Blocked`
                            : blocked
                            ? 'Unavailable / Blocked'
                            : 'Open / Available for Booking'
                        }
                        className={`w-full rounded-lg px-2 py-2 text-[11px] font-medium transition-colors flex items-center justify-center gap-1 ${
                          copyShiftSource && !blocked
                            ? 'bg-emerald-50 text-emerald-900 border-2 border-dashed border-emerald-500 hover:bg-emerald-100'
                            : blocked
                            ? 'bg-[#F1F3F5] text-[#6B7280] border border-[#E5E7EB]'
                            : 'bg-[#FFFCF3] text-[#8C6218] border border-[#EBD7A7]'
                        } ${
                          canClickCell
                            ? 'cursor-pointer hover:border-[#C28E2B]'
                            : 'cursor-default'
                        }`}
                      >
                        {blocked ? (
                          <>
                            <Lock className="w-3 h-3 opacity-70" aria-hidden="true" />
                            <span>Blocked</span>
                          </>
                        ) : copyShiftSource ? (
                          <span>Place Here</span>
                        ) : (
                          <>
                            {editable ? (
                              <Unlock className="w-3 h-3 text-[#8C6218]" aria-hidden="true" />
                            ) : (
                              <Check className="w-3 h-3 text-[var(--primary)]" aria-hidden="true" />
                            )}
                            <span>Free</span>
                          </>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
