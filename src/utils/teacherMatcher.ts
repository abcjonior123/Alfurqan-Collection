import type {
  AdminPortalUser,
  ClassSchedule,
  LeadRecord,
  PublicPortalUser,
  StaffPermissionKey,
  StaffRolePermissions,
} from '../../server/store';

export type TeacherLike = Pick<
  AdminPortalUser | PublicPortalUser,
  | 'id'
  | 'fullName'
  | 'specialty'
  | 'active'
  | 'teacherWeeklyAvailability'
  | 'country'
  | 'timezone'
  | 'defaultMeetingLink'
>;

export interface TeacherMatchResult {
  teacher: TeacherLike;
  score: number;
  statusLabel: string;
  isFreeAtRequestedHours: boolean;
  hasScheduleConflict: boolean;
  activeStudentsCount: number;
  matchedHours: number[];
  freeSlotLabels: string[];
  genderAligned: boolean;
}

export const STAFF_PERMISSION_META: {
  key: StaffPermissionKey;
  label: string;
  description: string;
  defaultManager: boolean;
  defaultCoordinator: boolean;
  defaultAccountant: boolean;
}[] = [
  {
    key: 'manage_teachers',
    label: 'Manage Teachers & Availability',
    description: 'Create/edit teacher accounts and update weekly availability slots',
    defaultManager: true,
    defaultCoordinator: false,
    defaultAccountant: false,
  },
  {
    key: 'manage_coordinators',
    label: 'Manage Coordinators',
    description: 'Create, pause, or update Academic Coordinator accounts',
    defaultManager: true,
    defaultCoordinator: false,
    defaultAccountant: false,
  },
  {
    key: 'view_students',
    label: 'View Student Admissions & Directory',
    description: 'Inspect student records, enrollments, and assign teachers/coordinators',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: true,
  },
  {
    key: 'view_leads',
    label: 'View & Update Leads / Inquiries',
    description: 'Access new free trial requests and update lead notes/statuses',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
  {
    key: 'assign_trials',
    label: 'Assign Trial Classes to Teachers',
    description: 'Use available-teacher matcher and dispatch 1-on-1 trial classes',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
  {
    key: 'manage_schedules',
    label: 'Create & Edit Class Schedules',
    description: 'Build weekly recurring student timetables and classroom links',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
  {
    key: 'view_classes_monitor',
    label: 'Monitor Daily Classes',
    description: 'View live date-by-date classes monitor, join status, and attendance progress',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
  {
    key: 'monitor_attendance',
    label: 'Monitor Attendance & Make-Ups',
    description: 'Track student attendance logs and rescheduled make-up lessons',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
  {
    key: 'view_teacher_reports',
    label: 'View Teacher Performance Reports',
    description: 'Review teacher class completion counts, ratings, and lesson notes',
    defaultManager: true,
    defaultCoordinator: false,
    defaultAccountant: false,
  },
  {
    key: 'handle_parent_messages',
    label: 'Handle Parent Messages & Inquiries',
    description: 'Read parent support messages and reply directly from the portal',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
  {
    key: 'view_fees',
    label: 'View Fees & Tuition Reports',
    description: 'Inspect monthly fee status summary and overdue alerts',
    defaultManager: false,
    defaultCoordinator: false,
    defaultAccountant: true,
  },
  {
    key: 'manage_fees',
    label: 'Mark Student Fees Paid / Due',
    description: 'Update student monthly fee records, discounts, and payment methods',
    defaultManager: false,
    defaultCoordinator: false,
    defaultAccountant: true,
  },
  {
    key: 'view_invoices',
    label: 'View Invoices & Billing Records',
    description: 'Inspect PayPal invoices, due dates, and paid invoices',
    defaultManager: false,
    defaultCoordinator: false,
    defaultAccountant: true,
  },
  {
    key: 'manage_invoices',
    label: 'Generate & Manage Invoices',
    description: 'Create multi-month or hourly invoices with PayPal integration',
    defaultManager: false,
    defaultCoordinator: false,
    defaultAccountant: true,
  },
  {
    key: 'send_fee_reminders',
    label: 'Send Fee Payment Reminders',
    description: 'Dispatch polite/urgent payment reminders to unpaid students and parents',
    defaultManager: false,
    defaultCoordinator: false,
    defaultAccountant: true,
  },
  {
    key: 'view_salaries',
    label: 'View Teacher Salaries (PKR)',
    description: 'Inspect calculated teacher monthly PKR salaries and hourly rates',
    defaultManager: false,
    defaultCoordinator: false,
    defaultAccountant: true,
  },
  {
    key: 'manage_salaries',
    label: 'Process Teacher Salary Payouts',
    description: 'Mark teacher salaries paid and apply bonuses/deductions',
    defaultManager: false,
    defaultCoordinator: false,
    defaultAccountant: true,
  },
  {
    key: 'view_finance',
    label: 'View Finance Ledger & P&L',
    description: 'Inspect cash flows, exchange rates, and financial reports',
    defaultManager: false,
    defaultCoordinator: false,
    defaultAccountant: true,
  },
  {
    key: 'manage_finance',
    label: 'Record Finance Transactions',
    description: 'Post custom revenue, expenses, and currency conversion adjustments',
    defaultManager: false,
    defaultCoordinator: false,
    defaultAccountant: true,
  },
  {
    key: 'view_payments',
    label: 'View Payment Receipts',
    description: 'Verify online checkout receipts and approve pending payments',
    defaultManager: false,
    defaultCoordinator: false,
    defaultAccountant: true,
  },
  {
    key: 'view_direct_messages',
    label: 'View Teacher-Student Direct Messages',
    description: 'Inspect 2-way academic messaging communications between teachers and families',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
  {
    key: 'view_supervision',
    label: 'View Staff Supervision Log',
    description: 'Inspect attendance compliance, homework submissions, and online status',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
  {
    key: 'send_duty_reminders',
    label: 'Send Duty Reminders to Staff',
    description: 'Issue official reminders for missed attendance, late homework, or absence',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
  {
    key: 'manage_pages',
    label: 'Manage Website Page Visibility',
    description: 'Show/hide public pages or publish custom pages',
    defaultManager: false,
    defaultCoordinator: false,
    defaultAccountant: false,
  },
  {
    key: 'view_virtual_classrooms',
    label: 'View Virtual Classrooms & Student Links',
    description: 'Access the Virtual Classrooms hub and view permanent student classroom links',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
  {
    key: 'create_meeting_links',
    label: 'Create New Meeting Room Links',
    description: 'Generate new standalone Zoom-style virtual classroom meeting links',
    defaultManager: true,
    defaultCoordinator: false,
    defaultAccountant: false,
  },
  {
    key: 'join_virtual_classrooms',
    label: 'Join & Supervise Live Classrooms',
    description: 'Enter live 1-on-1 or ad-hoc virtual classrooms to supervise or assist classes',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
  {
    key: 'handle_support_complaints',
    label: 'Handle Support & Complaints Tickets',
    description: 'Manage parent and student support complaints, responses, and resolution status',
    defaultManager: true,
    defaultCoordinator: true,
    defaultAccountant: false,
  },
];

export const DEFAULT_STAFF_PERMISSIONS: StaffRolePermissions = {
  manager: {
    view_leads: true,
    assign_trials: true,
    manage_teachers: true,
    manage_coordinators: true,
    view_students: true,
    manage_schedules: true,
    view_teacher_reports: true,
    view_fees: false,
    manage_fees: false,
    monitor_attendance: true,
    handle_parent_messages: true,
    view_classes_monitor: true,
    manage_pages: false,
    view_invoices: false,
    manage_invoices: false,
    send_fee_reminders: false,
    view_salaries: false,
    manage_salaries: false,
    view_finance: false,
    manage_finance: false,
    view_payments: false,
    view_direct_messages: true,
    view_supervision: true,
    send_duty_reminders: true,
    view_virtual_classrooms: true,
    create_meeting_links: true,
    join_virtual_classrooms: true,
    handle_support_complaints: true,
  },
  coordinator: {
    view_leads: true,
    assign_trials: true,
    manage_teachers: false,
    manage_coordinators: false,
    view_students: true,
    manage_schedules: true,
    view_teacher_reports: true,
    view_fees: false,
    manage_fees: false,
    monitor_attendance: true,
    handle_parent_messages: true,
    view_classes_monitor: true,
    manage_pages: false,
    view_invoices: false,
    manage_invoices: false,
    send_fee_reminders: false,
    view_salaries: false,
    manage_salaries: false,
    view_finance: false,
    manage_finance: false,
    view_payments: false,
    view_direct_messages: true,
    view_supervision: true,
    send_duty_reminders: true,
    view_virtual_classrooms: true,
    create_meeting_links: false,
    join_virtual_classrooms: true,
    handle_support_complaints: true,
  },
  accountant: {
    view_leads: false,
    assign_trials: false,
    manage_teachers: false,
    manage_coordinators: false,
    view_students: true,
    manage_schedules: false,
    view_teacher_reports: false,
    view_fees: true,
    manage_fees: true,
    monitor_attendance: false,
    handle_parent_messages: false,
    view_classes_monitor: false,
    manage_pages: false,
    view_invoices: true,
    manage_invoices: true,
    send_fee_reminders: true,
    view_salaries: true,
    manage_salaries: true,
    view_finance: true,
    manage_finance: true,
    view_payments: true,
    view_direct_messages: false,
    view_supervision: false,
    send_duty_reminders: false,
    view_virtual_classrooms: false,
    create_meeting_links: false,
    join_virtual_classrooms: false,
    handle_support_complaints: false,
  },
};

export function formatHour12(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return '12:00 AM';
  if (h < 12) return `${h}:00 AM`;
  if (h === 12) return '12:00 PM';
  return `${h - 12}:00 PM`;
}

export function extractPreferredHoursFromSlot(slotText?: string): number[] {
  const raw = (slotText || '').trim();
  if (!raw) return [17, 18, 19]; // Default late-afternoon/evening popular window

  const hours = new Set<number>();
  // Match explicit clock times like "5:30 PM", "17:00", "4 PM"
  const regex = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    let h = Number(match[1]);
    const meridiem = (match[3] || '').toLowerCase();
    if (meridiem === 'pm' && h < 12) h += 12;
    else if (meridiem === 'am' && h === 12) h = 0;
    else if (!meridiem && h >= 0 && h <= 23 && raw.includes(':')) {
      // 24h style like 17:00
    } else if (!meridiem && h >= 1 && h <= 7 && /afternoon|evening/i.test(raw)) {
      h += 12;
    }
    if (h >= 0 && h <= 23) hours.add(h);
  }

  if (hours.size > 0) {
    const arr = Array.from(hours).sort((a, b) => a - b);
    // If range like 3:30–7:30 -> include hourly window
    if (arr.length === 2 && arr[1] > arr[0] && arr[1] - arr[0] <= 6) {
      const expanded: number[] = [];
      for (let h = arr[0]; h <= arr[1]; h += 1) expanded.push(h);
      return expanded;
    }
    return arr;
  }

  const lower = raw.toLowerCase();
  if (lower.includes('morning')) return [8, 9, 10, 11];
  if (lower.includes('after-school') || lower.includes('afternoon')) return [15, 16, 17, 18];
  if (lower.includes('evening')) return [18, 19, 20, 21];
  if (lower.includes('weekend')) return [10, 11, 14, 15, 16];
  return [16, 17, 18, 19];
}

export function extractScheduleHour(timeSlot?: string): number | null {
  if (!timeSlot) return null;
  const m = /(\d{1,2})(?::\d{2})?\s*(am|pm)?/i.exec(timeSlot);
  if (!m) return null;
  let h = Number(m[1]);
  const mer = (m[2] || '').toLowerCase();
  if (mer === 'pm' && h < 12) h += 12;
  if (mer === 'am' && h === 12) h = 0;
  return h >= 0 && h <= 23 ? h : null;
}

function isTeacherFemaleHeuristic(teacher: TeacherLike): boolean {
  const hay = `${teacher.fullName} ${teacher.specialty || ''}`.toLowerCase();
  return /\b(ustadha|sister|female|ladies|women|madam|mrs|ms|ayesha|fatima|khadija|maryam|zainab|hafsa|sumayya|aisha)\b/.test(
    hay
  );
}

function isTeacherMaleHeuristic(teacher: TeacherLike): boolean {
  const hay = `${teacher.fullName} ${teacher.specialty || ''}`.toLowerCase();
  return /\b(ustadh|qari|hafiz|sheikh|maulana|brother|male|usman|ibrahim|bilal|ahmad|omar|hamza|yusuf|abdullah|hassan)\b/.test(
    hay
  );
}

export function isHourAvailableInGrid(
  blockedGrid: Record<string, string[]> | undefined,
  hour: number
): boolean {
  if (!blockedGrid || Object.keys(blockedGrid).length === 0) return true;
  const hourKey = `${String(hour).padStart(2, '0')}:00`;
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  for (const day of days) {
    const blockedSlots = blockedGrid[day];
    if (!Array.isArray(blockedSlots)) return true;
    if (!blockedSlots.includes(hourKey) && !blockedSlots.includes(String(hour))) {
      return true;
    }
  }
  return false;
}

export function findMatchingTeachersForLead(
  lead: Pick<LeadRecord, 'preferredSlot' | 'tutorGender' | 'courseTitle'>,
  teachers: TeacherLike[],
  schedules: ClassSchedule[]
): TeacherMatchResult[] {
  const activeTeachers = teachers.filter((t) => t.active !== false);
  const requestedHours = extractPreferredHoursFromSlot(lead.preferredSlot);
  const prefGender = (lead.tutorGender || '').toLowerCase();

  return activeTeachers
    .map((teacher) => {
      const teacherSchedules = schedules.filter(
        (s) => s.teacherId === teacher.id && s.active !== false
      );
      const bookedHours = new Set(
        teacherSchedules
          .map((s) => extractScheduleHour(s.timeSlot))
          .filter((h): h is number => h !== null)
      );

      const grid = teacher.teacherWeeklyAvailability;
      const freeHours = requestedHours.filter(
        (h) => isHourAvailableInGrid(grid, h) && !bookedHours.has(h)
      );
      const conflictOnly = requestedHours.every((h) => bookedHours.has(h));

      let genderAligned = true;
      if (prefGender.includes('female') && !prefGender.includes('either')) {
        genderAligned = isTeacherFemaleHeuristic(teacher);
      } else if (prefGender.includes('male') && !prefGender.includes('either')) {
        genderAligned = isTeacherMaleHeuristic(teacher) || !isTeacherFemaleHeuristic(teacher);
      }

      const courseWords = (lead.courseTitle || '')
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3);
      const specLower = (teacher.specialty || '').toLowerCase();
      const courseMatchCount = courseWords.filter((w) => specLower.includes(w)).length;

      let score = 50;
      if (freeHours.length > 0) score += 35 + freeHours.length * 4;
      if (conflictOnly) score -= 35;
      if (genderAligned) score += 20;
      else score -= 30;
      score += courseMatchCount * 6;
      score -= Math.min(15, teacherSchedules.length * 2);

      const statusLabel =
        freeHours.length > 0
          ? `Free at ${freeHours.slice(0, 2).map(formatHour12).join(' · ')}`
          : conflictOnly
            ? 'Slot Busy — Check Grid'
            : 'Check Weekly Grid';

      return {
        teacher,
        score,
        statusLabel,
        isFreeAtRequestedHours: freeHours.length > 0,
        hasScheduleConflict: conflictOnly,
        activeStudentsCount: teacherSchedules.length,
        matchedHours: freeHours,
        freeSlotLabels: freeHours.map(formatHour12),
        genderAligned,
      };
    })
    .sort((a, b) => b.score - a.score);
}

// Teacher payroll rate rule: 6 hrs/week * 4 weeks (~24 hrs/mo) = Rs. 24,000 => Rs. 1,000/hr
export const DEFAULT_TEACHER_RATE_PKR = 1000;

export function isUserOnline(lastSeenAt?: string, presenceStatus?: string): boolean {
  if (presenceStatus === 'online') return true;
  if (!lastSeenAt) return false;
  const ts = Date.parse(lastSeenAt);
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= 3 * 60 * 1000;
}

function parseSingleClockToMinutes(raw: string): number | null {
  const m = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(raw.trim());
  if (!m) return null;
  let h = Number(m[1]);
  const mins = m[2] ? Number(m[2]) : 0;
  const mer = (m[3] || '').toLowerCase();
  if (mer === 'pm' && h < 12) h += 12;
  else if (mer === 'am' && h === 12) h = 0;
  if (h < 0 || h > 23 || mins < 0 || mins > 59) return null;
  return h * 60 + mins;
}

function formatMinutes12(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const mer = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${mer}`;
}

export function adjustTimeSlotByMinutes(timeSlot: string, deltaMinutes: number): string {
  const raw = (timeSlot || '').trim();
  if (!raw) return timeSlot;
  if (raw.includes('–') || raw.includes('-')) {
    const sep = raw.includes('–') ? '–' : '-';
    const parts = raw.split(sep).map((p) => p.trim());
    if (parts.length === 2) {
      const m1 = parseSingleClockToMinutes(parts[0]);
      const m2 = parseSingleClockToMinutes(parts[1]);
      if (m1 !== null && m2 !== null) {
        return `${formatMinutes12(m1 + deltaMinutes)} ${sep} ${formatMinutes12(m2 + deltaMinutes)}`;
      }
    }
  }
  const single = parseSingleClockToMinutes(raw);
  if (single !== null) {
    return formatMinutes12(single + deltaMinutes);
  }
  return raw;
}

export function parseTimezoneOffsetMinutes(tzLabel?: string): number | null {
  if (!tzLabel) return null;
  const raw = tzLabel.trim();
  const explicitMatch = /(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::(\d{2}))?/i.exec(raw);
  if (explicitMatch) {
    const sign = explicitMatch[1] === '-' ? -1 : 1;
    const hours = Number(explicitMatch[2]);
    const mins = explicitMatch[3] ? Number(explicitMatch[3]) : 0;
    return sign * (hours * 60 + mins);
  }
  const ianaMatch = /\b([A-Za-z_]+\/[A-Za-z0-9_\/+-]+)\b/.exec(raw);
  const candidate = ianaMatch ? ianaMatch[1] : raw;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: candidate,
      timeZoneName: 'shortOffset',
    }).formatToParts(new Date());
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    const m = /GMT([+-])(\d{1,2})(?::(\d{2}))?/i.exec(tzPart);
    if (m) {
      const sign = m[1] === '-' ? -1 : 1;
      return sign * (Number(m[2]) * 60 + (m[3] ? Number(m[3]) : 0));
    }
    if (tzPart === 'GMT' || tzPart === 'UTC') return 0;
  } catch {
    // Fallback if invalid IANA zone string
  }
  return null;
}

export function convertSlotBetweenTimezones(
  timeSlot: string,
  fromTz?: string,
  toTz?: string
): { convertedSlot: string; diffLabel: string; deltaMinutes: number } {
  const fromOffset = parseTimezoneOffsetMinutes(fromTz);
  const toOffset = parseTimezoneOffsetMinutes(toTz);
  if (fromOffset === null || toOffset === null) {
    return {
      convertedSlot: timeSlot || 'Flexible',
      diffLabel: toTz ? 'Offset unavailable' : 'Same TZ',
      deltaMinutes: 0,
    };
  }
  const deltaMinutes = toOffset - fromOffset;
  if (deltaMinutes === 0) {
    return {
      convertedSlot: timeSlot || 'Flexible',
      diffLabel: 'Same TZ',
      deltaMinutes: 0,
    };
  }
  const hoursDelta = deltaMinutes / 60;
  const sign = hoursDelta > 0 ? '+' : '';
  const diffLabel = Number.isInteger(hoursDelta)
    ? `${sign}${hoursDelta} hrs`
    : `${sign}${hoursDelta.toFixed(1)} hrs`;
  const convertedSlot = adjustTimeSlotByMinutes(timeSlot, deltaMinutes);
  return { convertedSlot, diffLabel, deltaMinutes };
}

export function isClassLiveNow(
  timeSlot?: string,
  durationMinutes = 40,
  daysOfWeek: string[] = [],
  timezoneLabel?: string
): boolean {
  const startMinutes = timeSlot ? parseSingleClockToMinutes(timeSlot) : null;
  if (startMinutes === null) return false;
  const now = new Date();
  const offsetMins = parseTimezoneOffsetMinutes(timezoneLabel);
  let targetNow: Date;
  if (offsetMins !== null) {
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    targetNow = new Date(utcMs + offsetMins * 60000);
  } else {
    targetNow = now;
  }

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const todayShort = dayNames[targetNow.getDay()].toLowerCase();
  if (Array.isArray(daysOfWeek) && daysOfWeek.length > 0) {
    const matchesDay = daysOfWeek.some((d) => d.trim().toLowerCase().startsWith(todayShort));
    if (!matchesDay) return false;
  }

  const nowMinutes = targetNow.getHours() * 60 + targetNow.getMinutes();
  return nowMinutes >= startMinutes - 5 && nowMinutes <= startMinutes + (durationMinutes || 40);
}

