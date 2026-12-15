import type { FeaturedTeacherProfile } from '../data/featuredTeachersData';
import {
  addDaysToIso,
  parseTimeSlotMinutes,
  utcMsToZonedParts,
  zonedDateTimeToUtcMs,
} from './timezoneEngine';

export const VISITOR_TZ_PRESETS = [
  { value: 'America/New_York', label: 'USA Eastern (New York)' },
  { value: 'America/Chicago', label: 'USA Central (Chicago)' },
  { value: 'America/Los_Angeles', label: 'USA Pacific (Los Angeles)' },
  { value: 'Europe/London', label: 'UK (London)' },
  { value: 'America/Toronto', label: 'Canada Eastern (Toronto)' },
  { value: 'America/Vancouver', label: 'Canada Pacific (Vancouver)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT)' },
  { value: 'Australia/Sydney', label: 'Australia (Sydney)' },
  { value: 'Europe/Berlin', label: 'Europe Central (Berlin / Paris)' },
  { value: 'Asia/Dubai', label: 'UAE (Dubai)' },
];

export interface ConvertedSlotItem {
  key: string;
  teacherSlot24: string;
  teacherTime12: string;
  studentTime12: string;
  studentDateIso: string;
  studentDateLabel: string;
  studentWeekday: string;
  utcMs: number;
}

export interface ConvertedDayBucket {
  dateIso: string;
  dateLabel: string;
  weekdayShort: string;
  weekdayFull: string;
  slots: ConvertedSlotItem[];
}

export function getDefaultBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York';
  } catch {
    return 'America/New_York';
  }
}

export function buildConvertedTeacherBuckets(
  teacher: Pick<FeaturedTeacherProfile, 'timezone' | 'availableSlotsByDay'>,
  visitorTimezone: string,
  daysAhead = 8
): ConvertedDayBucket[] {
  const nowMs = Date.now();
  const safeTeacherTz = teacher.timezone || 'Asia/Karachi';
  const safeVisitorTz = visitorTimezone || 'America/New_York';
  const teacherTodayParts = utcMsToZonedParts(nowMs, safeTeacherTz);
  const byVisitorDate = new Map<string, ConvertedDayBucket>();

  for (let d = 0; d <= daysAhead; d += 1) {
    const tDateIso = addDaysToIso(teacherTodayParts.dateIso, d);
    const tNoonParts = utcMsToZonedParts(
      zonedDateTimeToUtcMs(tDateIso, 12 * 60, safeTeacherTz),
      safeTeacherTz
    );
    const daySlots24 = teacher.availableSlotsByDay?.[tNoonParts.weekdayShort] || [];

    for (const slot24 of daySlots24) {
      const mins = parseTimeSlotMinutes(slot24);
      if (mins === null) continue;
      const utcMs = zonedDateTimeToUtcMs(tDateIso, mins, safeTeacherTz);
      // Skip slots that already started or start within the next 2 hours
      if (utcMs <= nowMs + 2 * 3600 * 1000) continue;

      const vParts = utcMsToZonedParts(utcMs, safeVisitorTz);
      const tParts = utcMsToZonedParts(utcMs, safeTeacherTz);

      const dObj = new Date(`${vParts.dateIso}T12:00:00Z`);
      const dateLabel = dObj.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });

      let bucket = byVisitorDate.get(vParts.dateIso);
      if (!bucket) {
        bucket = {
          dateIso: vParts.dateIso,
          dateLabel,
          weekdayShort: vParts.weekdayShort,
          weekdayFull: vParts.weekdayFull,
          slots: [],
        };
        byVisitorDate.set(vParts.dateIso, bucket);
      }

      bucket.slots.push({
        key: `${vParts.dateIso}-${slot24}-${utcMs}`,
        teacherSlot24: slot24,
        teacherTime12: tParts.time12,
        studentTime12: vParts.time12,
        studentDateIso: vParts.dateIso,
        studentDateLabel: dateLabel,
        studentWeekday: vParts.weekdayShort,
        utcMs,
      });
    }
  }

  return Array.from(byVisitorDate.values())
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso))
    .map((b) => ({
      ...b,
      slots: b.slots.sort((x, y) => x.utcMs - y.utcMs),
    }))
    .slice(0, 7);
}
