export type OccurrenceStatus = 'LIVE' | 'Upcoming' | 'Completed';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const WEEKDAY_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const KNOWN_IANA_ALIASES: Array<[RegExp, string]> = [
  [/\b(america\/new_york|usa\s*est|us\s*eastern|eastern\s*time|\best\b|\bedt\b|new\s*york|boston|atlanta|miami)\b/i, 'America/New_York'],
  [/\b(america\/chicago|usa\s*cst|us\s*central|central\s*time|\bcst\b|\bcdt\b|chicago|dallas|houston)\b/i, 'America/Chicago'],
  [/\b(america\/denver|usa\s*mst|us\s*mountain|mountain\s*time|\bmst\b|\bmdt\b|denver|phoenix)\b/i, 'America/Denver'],
  [/\b(america\/los_angeles|usa\s*pst|us\s*pacific|pacific\s*time|\bpst\b|\bpdt\b|los\s*angeles|san\s*francisco|seattle)\b/i, 'America/Los_Angeles'],
  [/\b(america\/toronto|canada\s*est|canada\s*eastern|toronto|ottawa|montreal)\b/i, 'America/Toronto'],
  [/\b(america\/edmonton|canada\s*mst|calgary|edmonton)\b/i, 'America/Edmonton'],
  [/\b(america\/vancouver|canada\s*pst|vancouver)\b/i, 'America/Vancouver'],
  [/\b(asia\/karachi|pakistan|\bpkt\b|karachi|lahore|islamabad|rawalpindi|peshawar|faisalabad|multan)\b/i, 'Asia/Karachi'],
  [/\b(europe\/london|\buk\b|united\s*kingdom|britain|england|london|\bgmt\b|\bbst\b)\b/i, 'Europe/London'],
  [/\b(asia\/dubai|\buae\b|dubai|abu\s*dhabi|sharjah|\bgst\b)\b/i, 'Asia/Dubai'],
  [/\b(asia\/riyadh|saudi|riyadh|jeddah|makkah|madinah|\bast\b)\b/i, 'Asia/Riyadh'],
  [/\b(asia\/qatar|qatar|doha)\b/i, 'Asia/Qatar'],
  [/\b(asia\/kuwait|kuwait)\b/i, 'Asia/Kuwait'],
  [/\b(asia\/bahrain|bahrain)\b/i, 'Asia/Bahrain'],
  [/\b(asia\/muscat|oman|muscat)\b/i, 'Asia/Muscat'],
  [/\b(australia\/sydney|sydney|\baest\b|\baedt\b)\b/i, 'Australia/Sydney'],
  [/\b(australia\/melbourne|melbourne)\b/i, 'Australia/Melbourne'],
  [/\b(australia\/brisbane|brisbane|queensland)\b/i, 'Australia/Brisbane'],
  [/\b(australia\/perth|perth|\bawst\b)\b/i, 'Australia/Perth'],
  [/\b(pacific\/auckland|new\s*zealand|auckland|\bnzst\b)\b/i, 'Pacific/Auckland'],
  [/\b(asia\/singapore|singapore|\bsgt\b)\b/i, 'Asia/Singapore'],
  [/\b(asia\/kuala_lumpur|malaysia|\bmyt\b|kuala\s*lumpur)\b/i, 'Asia/Kuala_Lumpur'],
  [/\b(asia\/kolkata|india|\bist\b|mumbai|delhi|hyderabad)\b/i, 'Asia/Kolkata'],
  [/\b(asia\/dhaka|bangladesh|dhaka)\b/i, 'Asia/Dhaka'],
  [/\b(europe\/berlin|germany|berlin|france|paris|\bcet\b|\bcest\b)\b/i, 'Europe/Berlin'],
  [/\b(europe\/amsterdam|netherlands|amsterdam|belgium|brussels)\b/i, 'Europe/Amsterdam'],
  [/\b(europe\/istanbul|turkey|istanbul|ankara)\b/i, 'Europe/Istanbul'],
  [/\b(africa\/cairo|egypt|cairo)\b/i, 'Africa/Cairo'],
  [/\b(africa\/johannesburg|south\s*africa|johannesburg|cape\s*town)\b/i, 'Africa/Johannesburg'],
];

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getZonedFormatter(ianaTimeZone: string): Intl.DateTimeFormat | null {
  try {
    let fmt = formatterCache.get(ianaTimeZone);
    if (!fmt) {
      fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: ianaTimeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
      formatterCache.set(ianaTimeZone, fmt);
    }
    return fmt;
  } catch {
    return null;
  }
}

export function resolveIanaTimeZone(tzLabel?: string): string | null {
  const raw = String(tzLabel || '').trim();
  if (!raw) return null;

  // Check if any valid Area/Location IANA identifier is present in string
  const ianaMatch = /([A-Za-z_]+\/[A-Za-z_]+(?:\/[A-Za-z_]+)?)/.exec(raw);
  if (ianaMatch && getZonedFormatter(ianaMatch[1])) {
    return ianaMatch[1];
  }

  for (const [pattern, zone] of KNOWN_IANA_ALIASES) {
    if (pattern.test(raw)) {
      return zone;
    }
  }
  return null;
}

export function parseFixedUtcOffsetMinutes(tzLabel?: string): number | null {
  const s = String(tzLabel || '').trim();
  if (!s) return null;
  const match = /(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?/i.exec(s);
  if (!match) return null;
  const sign = match[1] === '-' ? -1 : 1;
  const hrs = Number(match[2]) || 0;
  const mins = Number(match[3]) || 0;
  return sign * (hrs * 60 + mins);
}

export function parseTimeSlotMinutes(timeSlot: string): number | null {
  const clean = String(timeSlot || '').trim();
  if (!clean) return null;
  // Take first time component if range like "6:00 PM - 6:30 PM"
  const firstPart = clean.split(/[-–—]/)[0]?.trim() || clean;
  const match12 = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(firstPart);
  if (match12) {
    let hour = Number(match12[1]);
    const minute = Number(match12[2] || '0');
    const mer = match12[3].toLowerCase();
    if (hour === 12) hour = mer === 'am' ? 0 : 12;
    else if (mer === 'pm') hour += 12;
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return hour * 60 + minute;
    }
  }
  const match24 = /^(\d{1,2}):(\d{2})$/.exec(firstPart);
  if (match24) {
    const hour = Number(match24[1]);
    const minute = Number(match24[2]);
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return hour * 60 + minute;
    }
  }
  return null;
}

export function formatMinutesTo12Hour(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hour24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const mer = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${mer}`;
}

export function formatHourKey24(hour24: number): string {
  const h = ((Math.floor(hour24) % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:00`;
}

export interface ZonedDateTimeParts {
  dateIso: string;
  weekdayShort: string;
  weekdayFull: string;
  hour24: number;
  minute: number;
  minutesFromMidnight: number;
  time12: string;
  hourSlotKey: string;
}

export function utcMsToZonedParts(utcMs: number, tzLabel?: string): ZonedDateTimeParts {
  const iana = resolveIanaTimeZone(tzLabel);
  if (iana) {
    const fmt = getZonedFormatter(iana);
    if (fmt) {
      const parts = fmt.formatToParts(new Date(utcMs));
      const map: Record<string, string> = {};
      for (const p of parts) {
        if (p.type !== 'literal') map[p.type] = p.value;
      }
      const year = map.year || '1970';
      const month = map.month || '01';
      const day = map.day || '01';
      const hourRaw = Number(map.hour || '0');
      const hour24 = hourRaw === 24 ? 0 : hourRaw;
      const minute = Number(map.minute || '0');
      const dateIso = `${year}-${month}-${day}`;
      const dUtc = new Date(`${dateIso}T12:00:00Z`);
      const wdIdx = dUtc.getUTCDay();
      const minutesFromMidnight = hour24 * 60 + minute;
      return {
        dateIso,
        weekdayShort: WEEKDAY_SHORT[wdIdx] || map.weekday?.slice(0, 3) || 'Mon',
        weekdayFull: WEEKDAY_FULL[wdIdx] || 'Monday',
        hour24,
        minute,
        minutesFromMidnight,
        time12: formatMinutesTo12Hour(minutesFromMidnight),
        hourSlotKey: formatHourKey24(hour24),
      };
    }
  }

  const fixedOffset = parseFixedUtcOffsetMinutes(tzLabel);
  const offsetMins = fixedOffset !== null ? fixedOffset : 0;
  const shifted = new Date(utcMs + offsetMins * 60000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const hour24 = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const dateIso = `${year}-${month}-${day}`;
  const wdIdx = shifted.getUTCDay();
  const minutesFromMidnight = hour24 * 60 + minute;
  return {
    dateIso,
    weekdayShort: WEEKDAY_SHORT[wdIdx] || 'Mon',
    weekdayFull: WEEKDAY_FULL[wdIdx] || 'Monday',
    hour24,
    minute,
    minutesFromMidnight,
    time12: formatMinutesTo12Hour(minutesFromMidnight),
    hourSlotKey: formatHourKey24(hour24),
  };
}

/**
 * Converts a wall-clock (YYYY-MM-DD + minutesFromMidnight) in `tzLabel` into exact UTC epoch milliseconds.
 * Accounts automatically for IANA Daylight Saving Time via iterative convergence.
 */
export function zonedDateTimeToUtcMs(
  dateIso: string,
  minutesFromMidnight: number,
  tzLabel?: string
): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateIso || '').trim());
  const baseDate = m
    ? { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) }
    : (() => {
        const now = new Date();
        return {
          y: now.getUTCFullYear(),
          mo: now.getUTCMonth() + 1,
          d: now.getUTCDate(),
        };
      })();

  const dayOffset = Math.floor(minutesFromMidnight / 1440);
  const minsMod = ((Math.round(minutesFromMidnight) % 1440) + 1440) % 1440;
  const hr = Math.floor(minsMod / 60);
  const min = minsMod % 60;
  const targetWallMs = Date.UTC(baseDate.y, baseDate.mo - 1, baseDate.d + dayOffset, hr, min, 0, 0);

  const iana = resolveIanaTimeZone(tzLabel);
  if (!iana) {
    const fixedOffset = parseFixedUtcOffsetMinutes(tzLabel) ?? 0;
    return targetWallMs - fixedOffset * 60000;
  }

  let guess = targetWallMs;
  for (let i = 0; i < 3; i += 1) {
    const zoned = utcMsToZonedParts(guess, iana);
    const zm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(zoned.dateIso);
    if (!zm) break;
    const zonedWallMs = Date.UTC(
      Number(zm[1]),
      Number(zm[2]) - 1,
      Number(zm[3]),
      zoned.hour24,
      zoned.minute,
      0,
      0
    );
    const delta = targetWallMs - zonedWallMs;
    if (Math.abs(delta) < 1000) break;
    guess += delta;
  }
  return guess;
}

export function classWallTimeToUtcInterval(
  dateIso: string,
  timeSlot: string,
  durationMinutes: number,
  sourceTz?: string
): { startMs: number; endMs: number } | null {
  const startMins = parseTimeSlotMinutes(timeSlot);
  if (startMins === null) return null;
  const startMs = zonedDateTimeToUtcMs(dateIso, startMins, sourceTz);
  const dur = Math.max(15, Math.min(240, durationMinutes || 30));
  return { startMs, endMs: startMs + dur * 60000 };
}

export interface CoveredLocalHour {
  dateIso: string;
  weekdayShort: string;
  hour24: number;
  hourSlotKey: string;
  time12: string;
}

export function getCoveredLocalHoursForTeacher(
  utcStartMs: number,
  durationMinutes: number,
  teacherTz?: string
): CoveredLocalHour[] {
  const dur = Math.max(15, Math.min(240, durationMinutes || 30));
  const seen = new Set<string>();
  const out: CoveredLocalHour[] = [];
  for (let offset = 0; offset < dur; offset += 15) {
    const parts = utcMsToZonedParts(utcStartMs + offset * 60000, teacherTz);
    const key = `${parts.weekdayShort}|${parts.hourSlotKey}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({
        dateIso: parts.dateIso,
        weekdayShort: parts.weekdayShort,
        hour24: parts.hour24,
        hourSlotKey: parts.hourSlotKey,
        time12: parts.time12,
      });
    }
  }
  const endParts = utcMsToZonedParts(utcStartMs + (dur - 1) * 60000, teacherTz);
  const endKey = `${endParts.weekdayShort}|${endParts.hourSlotKey}`;
  if (!seen.has(endKey)) {
    out.push({
      dateIso: endParts.dateIso,
      weekdayShort: endParts.weekdayShort,
      hour24: endParts.hour24,
      hourSlotKey: endParts.hourSlotKey,
      time12: endParts.time12,
    });
  }
  return out;
}

export function isHourBlockedInAvailability(
  availability: Record<string, string[]> | undefined,
  weekdayShort: string,
  hourSlotKey: string
): boolean {
  if (!availability) return false;
  const dayKeys = [
    weekdayShort,
    weekdayShort.slice(0, 3),
    weekdayShort.toLowerCase(),
    weekdayShort.slice(0, 3).toLowerCase(),
  ];
  const matchedList =
    Object.entries(availability).find(([k]) =>
      dayKeys.some((dk) => k.trim().toLowerCase().startsWith(dk.slice(0, 3).toLowerCase()))
    )?.[1] || [];
  if (!Array.isArray(matchedList)) return false;
  return matchedList.some((h) => String(h).trim().slice(0, 5) === hourSlotKey);
}

export function addDaysToIso(dateIso: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateIso || '').trim());
  const d = m
    ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays))
    : new Date(Date.now() + deltaDays * 86400000);
  return d.toISOString().slice(0, 10);
}

export function convertClassWallTimeBetweenTimezones(
  dateIso: string,
  timeSlot: string,
  sourceTz?: string,
  targetTz?: string
): {
  targetDateIso: string;
  targetWeekdayShort: string;
  targetWeekdayFull: string;
  targetTimeSlot: string;
  utcStartMs: number | null;
} {
  const startMins = parseTimeSlotMinutes(timeSlot);
  if (startMins === null) {
    const wdIdx = new Date(`${dateIso}T12:00:00Z`).getUTCDay();
    return {
      targetDateIso: dateIso,
      targetWeekdayShort: WEEKDAY_SHORT[wdIdx] || 'Mon',
      targetWeekdayFull: WEEKDAY_FULL[wdIdx] || 'Monday',
      targetTimeSlot: timeSlot,
      utcStartMs: null,
    };
  }
  const utcStartMs = zonedDateTimeToUtcMs(dateIso, startMins, sourceTz);
  const target = utcMsToZonedParts(utcStartMs, targetTz || sourceTz);
  return {
    targetDateIso: target.dateIso,
    targetWeekdayShort: target.weekdayShort,
    targetWeekdayFull: target.weekdayFull,
    targetTimeSlot: target.time12,
    utcStartMs,
  };
}

export function computeJoinTimingDiff(
  dateIso: string,
  timeSlot: string,
  joinedAtIso: string,
  classTimezoneLabel?: string
): { diffMinutes: number; isLate: boolean; lateMinutes: number } {
  const startMins = parseTimeSlotMinutes(timeSlot);
  const joinMs = Date.parse(joinedAtIso);
  if (startMins === null || Number.isNaN(joinMs)) {
    return { diffMinutes: 0, isLate: false, lateMinutes: 0 };
  }
  const classStartMs = zonedDateTimeToUtcMs(dateIso, startMins, classTimezoneLabel);
  const diffMinutes = Math.round((joinMs - classStartMs) / 60000);
  return {
    diffMinutes,
    isLate: diffMinutes > 5,
    lateMinutes: Math.max(0, diffMinutes),
  };
}

export function formatReadableDateLabel(dateIso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!m) return dateIso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0));
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export interface UpcomingDatedOccurrence {
  occurrenceKey: string;
  scheduleId?: string;
  makeUpId?: string;
  isMakeUp?: boolean;
  isSubstitute?: boolean;
  courseTitle: string;
  teacherId: string;
  teacherName: string;
  studentId: string;
  studentName: string;
  sourceDateIso: string;
  sourceTimeSlot: string;
  sourceTz: string;
  viewerDateIso: string;
  viewerDateLabel: string;
  viewerWeekdayFull: string;
  viewerWeekdayShort: string;
  viewerTimeSlot: string;
  viewerTz: string;
  teacherDateIso: string;
  teacherWeekdayFull: string;
  teacherTimeSlot: string;
  teacherTz: string;
  durationMinutes: number;
  utcStartMs: number;
  utcEndMs: number;
  meetingLink: string;
  status: OccurrenceStatus;
  originalTeacherName?: string;
}

export function computeUpcomingOccurrencesForSchedules(params: {
  schedules: Array<{
    id: string;
    studentId: string;
    studentName: string;
    teacherId: string;
    teacherName: string;
    courseTitle: string;
    daysOfWeek: string[];
    timeSlot: string;
    timezoneLabel: string;
    teacherTimezoneLabel?: string;
    durationMinutes: number;
    meetingLink: string;
    active?: boolean;
    isTrial?: boolean;
  }>;
  makeUps?: Array<{
    id: string;
    studentId: string;
    studentName: string;
    teacherId: string;
    teacherName: string;
    courseTitle: string;
    makeUpDate: string;
    timeSlot: string;
    durationMinutes: number;
    meetingLink: string;
    status: string;
    isSubstitute?: boolean;
    approvalStatus?: 'Pending Approval' | 'Approved' | 'Declined';
    originalTeacherName?: string;
  }>;
  viewerTz?: string;
  teacherTzById?: Record<string, string | undefined>;
  studentTzById?: Record<string, string | undefined>;
  nowMs?: number;
  maxResults?: number;
  horizonDays?: number;
  includeCompletedToday?: boolean;
}): UpcomingDatedOccurrence[] {
  const nowMs = params.nowMs ?? Date.now();
  const horizonDays = params.horizonDays ?? 14;
  const maxResults = params.maxResults ?? 6;
  const items: UpcomingDatedOccurrence[] = [];
  const todayUtcIso = new Date(nowMs).toISOString().slice(0, 10);

  for (let dOffset = -1; dOffset <= horizonDays; dOffset += 1) {
    const srcDateIso = addDaysToIso(todayUtcIso, dOffset);
    const wdShort = WEEKDAY_SHORT[new Date(`${srcDateIso}T12:00:00Z`).getUTCDay()];

    for (const sch of params.schedules) {
      if (sch.active === false) continue;
      if (!sch.daysOfWeek.some((d) => d.trim().toLowerCase().startsWith(wdShort.toLowerCase()))) {
        continue;
      }
      const srcTz = sch.timezoneLabel || params.studentTzById?.[sch.studentId] || 'UTC+00:00';
      const tTz = sch.teacherTimezoneLabel || params.teacherTzById?.[sch.teacherId] || srcTz;
      const vTz = params.viewerTz || srcTz;
      const interval = classWallTimeToUtcInterval(
        srcDateIso,
        sch.timeSlot,
        sch.durationMinutes || 30,
        srcTz
      );
      if (!interval) continue;

      const isLive = nowMs >= interval.startMs - 5 * 60000 && nowMs <= interval.endMs + 5 * 60000;
      const isCompleted = nowMs > interval.endMs + 5 * 60000;
      if (isCompleted && !params.includeCompletedToday) continue;

      const viewerParts = utcMsToZonedParts(interval.startMs, vTz);
      const teacherParts = utcMsToZonedParts(interval.startMs, tTz);

      items.push({
        occurrenceKey: `sch-${sch.id}-${srcDateIso}`,
        scheduleId: sch.id,
        isMakeUp: false,
        courseTitle: sch.courseTitle,
        teacherId: sch.teacherId,
        teacherName: sch.teacherName,
        studentId: sch.studentId,
        studentName: sch.studentName,
        sourceDateIso: srcDateIso,
        sourceTimeSlot: sch.timeSlot,
        sourceTz: srcTz,
        viewerDateIso: viewerParts.dateIso,
        viewerDateLabel: formatReadableDateLabel(viewerParts.dateIso),
        viewerWeekdayFull: viewerParts.weekdayFull,
        viewerWeekdayShort: viewerParts.weekdayShort,
        viewerTimeSlot: viewerParts.time12,
        viewerTz: vTz,
        teacherDateIso: teacherParts.dateIso,
        teacherWeekdayFull: teacherParts.weekdayFull,
        teacherTimeSlot: teacherParts.time12,
        teacherTz: tTz,
        durationMinutes: sch.durationMinutes || 30,
        utcStartMs: interval.startMs,
        utcEndMs: interval.endMs,
        meetingLink: sch.meetingLink,
        status: isLive ? 'LIVE' : isCompleted ? 'Completed' : 'Upcoming',
      });
    }
  }

  for (const mk of params.makeUps || []) {
    if (
      mk.status === 'Cancelled' ||
      mk.status === 'Completed' ||
      mk.approvalStatus === 'Pending Approval' ||
      mk.approvalStatus === 'Declined'
    ) {
      continue;
    }
    const srcTz = params.studentTzById?.[mk.studentId] || params.viewerTz || 'UTC+00:00';
    const tTz = params.teacherTzById?.[mk.teacherId] || srcTz;
    const vTz = params.viewerTz || srcTz;
    const interval = classWallTimeToUtcInterval(
      mk.makeUpDate,
      mk.timeSlot,
      mk.durationMinutes || 30,
      srcTz
    );
    if (!interval) continue;
    const isLive = nowMs >= interval.startMs - 5 * 60000 && nowMs <= interval.endMs + 5 * 60000;
    const isCompleted = nowMs > interval.endMs + 5 * 60000;
    if (isCompleted) continue;
    const viewerParts = utcMsToZonedParts(interval.startMs, vTz);
    const teacherParts = utcMsToZonedParts(interval.startMs, tTz);
    items.push({
      occurrenceKey: `mk-${mk.id}`,
      makeUpId: mk.id,
      isMakeUp: true,
      isSubstitute: mk.isSubstitute,
      originalTeacherName: mk.originalTeacherName,
      courseTitle: mk.courseTitle,
      teacherId: mk.teacherId,
      teacherName: mk.teacherName,
      studentId: mk.studentId,
      studentName: mk.studentName,
      sourceDateIso: mk.makeUpDate,
      sourceTimeSlot: mk.timeSlot,
      sourceTz: srcTz,
      viewerDateIso: viewerParts.dateIso,
      viewerDateLabel: formatReadableDateLabel(viewerParts.dateIso),
      viewerWeekdayFull: viewerParts.weekdayFull,
      viewerWeekdayShort: viewerParts.weekdayShort,
      viewerTimeSlot: viewerParts.time12,
      viewerTz: vTz,
      teacherDateIso: teacherParts.dateIso,
      teacherWeekdayFull: teacherParts.weekdayFull,
      teacherTimeSlot: teacherParts.time12,
      teacherTz: tTz,
      durationMinutes: mk.durationMinutes || 30,
      utcStartMs: interval.startMs,
      utcEndMs: interval.endMs,
      meetingLink: mk.meetingLink,
      status: isLive ? 'LIVE' : 'Upcoming',
    });
  }

  return items
    .sort((a, b) => a.utcStartMs - b.utcStartMs)
    .slice(0, maxResults);
}
