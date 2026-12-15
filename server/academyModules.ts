import crypto from 'crypto';
import fs from 'fs';
import JSZip from 'jszip';
import path from 'path';
import {
  addDaysToIso,
  classWallTimeToUtcInterval,
  computeJoinTimingDiff,
  getCoveredLocalHoursForTeacher,
  isHourBlockedInAvailability,
  utcMsToZonedParts,
} from '../src/utils/timezoneEngine.ts';
import type {
  AcademyDatabase,
  MakeUpClassRecord,
  SyncedSeedRegistry,
  TeacherAttendanceDayStatus,
  TeacherClassSessionLog,
  TeacherClassSessionStatus,
  TeacherDayAttendanceRecord,
  TeacherLeaveRequestRecord,
  TeacherMonthlyReportRecord,
} from './store.ts';

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function getWeekdayShortFromIso(dateIso: string): string {
  const d = new Date(`${dateIso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return 'Mon';
  return WEEKDAYS_SHORT[d.getUTCDay()];
}

export function enumerateDatesInclusive(startIso: string, endIso: string, maxDays = 45): string[] {
  const start = new Date(`${startIso}T12:00:00Z`);
  const end = new Date(`${endIso}T12:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return [startIso];
  }
  const out: string[] = [];
  const cur = new Date(start);
  while (cur <= end && out.length < maxDays) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

export function parseTimeSlotStartMinutes(timeSlot: string): number | null {
  const clean = String(timeSlot || '').trim();
  if (!clean) return null;
  const amPmMatch = /(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(clean);
  if (amPmMatch) {
    let hour = Number(amPmMatch[1]);
    const min = Number(amPmMatch[2]);
    const meridiem = amPmMatch[3].toUpperCase();
    if (meridiem === 'PM' && hour < 12) hour += 12;
    if (meridiem === 'AM' && hour === 12) hour = 0;
    if (hour >= 0 && hour < 24 && min >= 0 && min < 60) {
      return hour * 60 + min;
    }
  }
  const match24 = /(\d{1,2}):(\d{2})/.exec(clean);
  if (match24) {
    const hour = Number(match24[1]);
    const min = Number(match24[2]);
    if (hour >= 0 && hour < 24 && min >= 0 && min < 60) {
      return hour * 60 + min;
    }
  }
  return null;
}

export interface ScheduledTeacherClassItem {
  scheduleId?: string;
  makeUpId?: string;
  studentId: string;
  studentName: string;
  courseTitle: string;
  timeSlot: string;
  durationMinutes: number;
  isMakeUp: boolean;
  isTrial?: boolean;
}

export function getScheduledTeacherClassesForDate(
  db: AcademyDatabase,
  teacherId: string,
  dateIso: string
): ScheduledTeacherClassItem[] {
  const weekday = getWeekdayShortFromIso(dateIso);
  const items: ScheduledTeacherClassItem[] = [];
  const seenKeys = new Set<string>();

  for (const sch of db.schedules) {
    if (sch.teacherId !== teacherId || sch.active === false) continue;
    if (!Array.isArray(sch.daysOfWeek) || !sch.daysOfWeek.includes(weekday)) continue;
    const key = `sch:${sch.id}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    items.push({
      scheduleId: sch.id,
      studentId: sch.studentId,
      studentName: sch.studentName,
      courseTitle: sch.courseTitle,
      timeSlot: sch.timeSlot,
      durationMinutes: sch.durationMinutes || 30,
      isMakeUp: false,
      isTrial: sch.isTrial,
    });
  }

  for (const mk of db.makeUpClasses) {
    if (
      mk.teacherId !== teacherId ||
      mk.makeUpDate !== dateIso ||
      mk.status === 'Cancelled' ||
      mk.approvalStatus === 'Pending Approval' ||
      mk.approvalStatus === 'Declined'
    ) {
      continue;
    }
    const key = `mk:${mk.id}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    items.push({
      makeUpId: mk.id,
      studentId: mk.studentId,
      studentName: mk.studentName,
      courseTitle: mk.courseTitle,
      timeSlot: mk.timeSlot,
      durationMinutes: mk.durationMinutes || 30,
      isMakeUp: true,
    });
  }

  items.sort((a, b) => {
    const mA = parseTimeSlotStartMinutes(a.timeSlot) ?? 9999;
    const mB = parseTimeSlotStartMinutes(b.timeSlot) ?? 9999;
    return mA - mB;
  });

  return items;
}

function computeDiffFromTimeSlot(
  timeSlot: string,
  timestampIso: string,
  classTimezoneLabel?: string,
  classDateIso?: string
): { isLate: boolean; lateMinutes: number } {
  const effectiveDate = classDateIso || timestampIso.slice(0, 10);
  const diff = computeJoinTimingDiff(effectiveDate, timeSlot, timestampIso, classTimezoneLabel);
  if (diff.isLate && diff.diffMinutes <= 180) {
    return { isLate: true, lateMinutes: diff.lateMinutes };
  }
  return { isLate: false, lateMinutes: 0 };
}

export function recordTeacherLiveClassJoin(
  db: AcademyDatabase,
  {
    roomCode,
    teacherId,
    joinedAtIso,
  }: {
    roomCode: string;
    teacherId: string;
    joinedAtIso: string;
  }
): boolean {
  const dateIso = joinedAtIso.slice(0, 10);
  const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
  const candidateDates = [dateIso, addDaysToIso(dateIso, -1), addDaysToIso(dateIso, 1)];
  const joinMs = Date.parse(joinedAtIso);

  const studentByRoom = db.portalUsers.find(
    (u) =>
      (u.role === 'student' || (u.role === 'parent' && u.alsoEnrolledAsStudent)) &&
      u.permanentMeetingCode === roomCode
  );
  const customRoom = (db.virtualRooms || []).find((r) => r.roomCode === roomCode);
  const targetStudentId = studentByRoom?.id || customRoom?.studentId;
  const targetStudent = targetStudentId
    ? db.portalUsers.find((u) => u.id === targetStudentId)
    : undefined;

  let scheduledCandidate: ScheduledTeacherClassItem | undefined;
  let scheduledDateIso = dateIso;
  let scheduledClassTz = targetStudent?.timezone || teacher?.timezone;
  let bestAbsDiff = Infinity;

  for (const dIso of candidateDates) {
    const dayClasses = getScheduledTeacherClassesForDate(db, teacherId, dIso).filter(
      (c) => !targetStudentId || c.studentId === targetStudentId
    );
    for (const cls of dayClasses) {
      const schObj = cls.scheduleId ? db.schedules.find((s) => s.id === cls.scheduleId) : undefined;
      const stuObj = db.portalUsers.find((u) => u.id === cls.studentId);
      const tz = schObj?.timezoneLabel || stuObj?.timezone || teacher?.timezone;
      const win = classWallTimeToUtcInterval(dIso, cls.timeSlot, cls.durationMinutes || 30, tz);
      if (win && !Number.isNaN(joinMs)) {
        const diff = Math.abs(joinMs - win.startMs);
        if (diff <= 4 * 3600000 && diff < bestAbsDiff) {
          bestAbsDiff = diff;
          scheduledCandidate = cls;
          scheduledDateIso = dIso;
          scheduledClassTz = tz;
        }
      } else if (!scheduledCandidate && dIso === dateIso) {
        scheduledCandidate = cls;
        scheduledDateIso = dIso;
        scheduledClassTz = tz;
      }
    }
  }

  if (!scheduledCandidate) {
    const todayScheduled = getScheduledTeacherClassesForDate(db, teacherId, dateIso);
    scheduledCandidate = targetStudentId
      ? todayScheduled.find((c) => c.studentId === targetStudentId)
      : todayScheduled[0];
  }

  if (!scheduledCandidate && !targetStudent) {
    return false;
  }

  let lateMinutes = 0;
  let computedStatus: TeacherClassSessionStatus = 'On Time';
  if (scheduledCandidate) {
    computedStatus = scheduledCandidate.isMakeUp ? 'Make-Up' : 'On Time';
    if (!scheduledCandidate.isMakeUp) {
      const diff = computeDiffFromTimeSlot(
        scheduledCandidate.timeSlot,
        joinedAtIso,
        scheduledClassTz,
        scheduledDateIso
      );
      if (diff.isLate) {
        computedStatus = 'Late';
        lateMinutes = diff.lateMinutes;
      }
    }
  }

  if (!Array.isArray(db.teacherClassLogs)) db.teacherClassLogs = [];
  if (!Array.isArray(db.teacherAttendanceDays)) db.teacherAttendanceDays = [];

  const studentId = scheduledCandidate?.studentId || targetStudent!.id;
  const studentName = scheduledCandidate?.studentName || targetStudent!.fullName;
  const timeSlot = scheduledCandidate?.timeSlot || new Date(joinedAtIso).toISOString().slice(11, 16) + ' UTC';
  const courseTitle = scheduledCandidate?.courseTitle || targetStudent?.courseTitle || 'Live 1-on-1 Class';
  const plannedDuration = scheduledCandidate?.durationMinutes || targetStudent?.classDurationMinutes || 30;

  const existingIdx = db.teacherClassLogs.findIndex(
    (log) =>
      log.teacherId === teacherId &&
      log.date === dateIso &&
      ((scheduledCandidate?.scheduleId && log.scheduleId === scheduledCandidate.scheduleId) ||
        (scheduledCandidate?.makeUpId && log.makeUpId === scheduledCandidate.makeUpId) ||
        (log.studentId === studentId && (!scheduledCandidate || log.timeSlot === timeSlot)))
  );

  const existing = existingIdx >= 0 ? db.teacherClassLogs[existingIdx] : undefined;
  const nextLog: TeacherClassSessionLog = {
    id: existing ? existing.id : crypto.randomUUID(),
    teacherId,
    date: dateIso,
    scheduleId: scheduledCandidate?.scheduleId || existing?.scheduleId,
    makeUpId: scheduledCandidate?.makeUpId || existing?.makeUpId,
    studentId,
    studentName,
    courseTitle,
    timeSlot: existing?.timeSlot || timeSlot,
    durationMinutes: existing?.durationMinutes || plannedDuration,
    status: existing?.status === 'Make-Up' ? 'Make-Up' : existing ? existing.status : computedStatus,
    joinedAt: existing?.joinedAt || joinedAtIso,
    leftAt: existing?.leftAt,
    actualDurationMinutes: existing?.actualDurationMinutes,
    autoRecorded: true,
    lateMinutes: existing?.lateMinutes ?? (lateMinutes > 0 ? lateMinutes : undefined),
    updatedAt: joinedAtIso,
  };

  if (existingIdx >= 0) db.teacherClassLogs[existingIdx] = nextLog;
  else db.teacherClassLogs.unshift(nextLog);

  const dayIdx = db.teacherAttendanceDays.findIndex(
    (d) => d.teacherId === teacherId && d.date === dateIso
  );
  if (dayIdx === -1) {
    db.teacherAttendanceDays.unshift({
      id: crypto.randomUUID(),
      teacherId,
      date: dateIso,
      status: 'Present',
      updatedBy: 'Auto Classroom Monitor',
      updatedAt: joinedAtIso,
    });
  } else if (db.teacherAttendanceDays[dayIdx].status === 'Absent') {
    db.teacherAttendanceDays[dayIdx] = {
      ...db.teacherAttendanceDays[dayIdx],
      status: 'Present',
      updatedBy: 'Auto Classroom Monitor',
      updatedAt: joinedAtIso,
    };
  }

  // Push automatic notification when teacher enters live classroom
  if (teacher) {
    if (!existing && computedStatus === 'Late' && lateMinutes > 0) {
      db.notifications.unshift({
        id: crypto.randomUUID(),
        recipientRole: 'admin',
        title: `Late Class Join: ${teacher.fullName}`,
        message: `${teacher.fullName} joined ${studentName}'s live classroom ${lateMinutes} min late (${timeSlot}).`,
        category: 'system',
        targetTab: 'teacher-attendance',
        readByUserIds: [],
        createdAt: joinedAtIso,
      });
    }
    if (targetStudent) {
      const recentlyNotified = db.notifications.some(
        (n) =>
          n.recipientUserId === targetStudent.id &&
          n.title.startsWith('Class Live Now') &&
          Math.abs(Date.parse(joinedAtIso) - Date.parse(n.createdAt)) < 3 * 60 * 1000
      );
      if (!recentlyNotified) {
        db.notifications.unshift({
          id: crypto.randomUUID(),
          recipientRole: 'student',
          recipientUserId: targetStudent.id,
          title: `Class Live Now with ${teacher.fullName}`,
          message: `${teacher.fullName} is live in your virtual classroom right now. Click Join Meeting to enter directly.`,
          category: 'system',
          targetTab: 'overview',
          readByUserIds: [],
          createdAt: joinedAtIso,
        });
      }
    }
  }

  return true;
}

export function recordParticipantJoinedClassroom(
  db: AcademyDatabase,
  params: {
    roomCode: string;
    userId?: string;
    name: string;
    role: string;
    joinedAtIso: string;
  }
): boolean {
  let changed = false;
  const dateIso = params.joinedAtIso.slice(0, 10);

  if (params.role === 'teacher' && params.userId) {
    if (
      recordTeacherLiveClassJoin(db, {
        roomCode: params.roomCode,
        teacherId: params.userId,
        joinedAtIso: params.joinedAtIso,
      })
    ) {
      changed = true;
    }
  }

  if (params.role === 'student' || params.role === 'parent') {
    const roomStudent = db.portalUsers.find(
      (u) =>
        (u.role === 'student' || (u.role === 'parent' && u.alsoEnrolledAsStudent)) &&
        u.permanentMeetingCode === params.roomCode
    );
    const customRoom = (db.virtualRooms || []).find((r) => r.roomCode === params.roomCode);
    const teacherPersonal = db.portalUsers.find(
      (u) => u.role === 'teacher' && u.personalMeetingCode === params.roomCode
    );
    const student =
      (params.userId ? db.portalUsers.find((u) => u.id === params.userId) : undefined) ||
      roomStudent ||
      (customRoom?.studentId
        ? db.portalUsers.find((u) => u.id === customRoom.studentId)
        : undefined);

    if (student && (student.role === 'student' || (student.role === 'parent' && student.alsoEnrolledAsStudent))) {
      const studentZonedDate = student.timezone
        ? utcMsToZonedParts(Date.parse(params.joinedAtIso) || Date.now(), student.timezone).dateIso
        : dateIso;
      const effectiveDate = studentZonedDate || dateIso;
      const weekday = getWeekdayShortFromIso(effectiveDate);
      const makeUp = db.makeUpClasses.find(
        (m) => m.studentId === student.id && (m.makeUpDate === effectiveDate || m.makeUpDate === dateIso) && m.status !== 'Cancelled'
      );
      const scheduled = db.schedules.find(
        (s) =>
          s.studentId === student.id &&
          s.active !== false &&
          Array.isArray(s.daysOfWeek) &&
          s.daysOfWeek.includes(weekday)
      );

      let attendance: 'Present' | 'Late' | 'Make-Up' = makeUp ? 'Make-Up' : 'Present';
      if (!makeUp && scheduled) {
        const diff = computeDiffFromTimeSlot(
          scheduled.timeSlot,
          params.joinedAtIso,
          scheduled.timezoneLabel || student.timezone,
          effectiveDate
        );
        if (diff.isLate) {
          attendance = 'Late';
        }
      }

      const teacherId =
        makeUp?.teacherId ||
        scheduled?.teacherId ||
        customRoom?.teacherId ||
        teacherPersonal?.id ||
        student.assignedTeacherId ||
        '';
      const teacherUser = teacherId
        ? db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher')
        : undefined;
      const teacherName =
        makeUp?.teacherName ||
        scheduled?.teacherName ||
        customRoom?.teacherName ||
        teacherUser?.fullName ||
        'Assigned Teacher';

      const isUnscheduledExtra = !scheduled && !makeUp;
      const existingIdx = db.lessonLogs.findIndex(
        (l) => l.studentId === student.id && l.date === effectiveDate && l.autoRecorded
      );

      if (existingIdx >= 0) {
        const prev = db.lessonLogs[existingIdx];
        db.lessonLogs[existingIdx] = {
          ...prev,
          attendance:
            prev.attendance === 'Make-Up'
              ? 'Make-Up'
              : prev.attendance === 'Absent'
                ? attendance
                : prev.attendance,
          joinedAt: prev.joinedAt || params.joinedAtIso,
          teacherId: prev.teacherId === 'auto-classroom' && teacherId ? teacherId : prev.teacherId,
          teacherName:
            prev.teacherName === 'Assigned Teacher' && teacherName !== 'Assigned Teacher'
              ? teacherName
              : prev.teacherName,
          liveSessionCount: (prev.liveSessionCount || 1) + 1,
          isUnscheduledExtra: prev.isUnscheduledExtra ?? isUnscheduledExtra,
          autoRecorded: true,
        };
        changed = true;
      } else {
        db.lessonLogs.unshift({
          id: crypto.randomUUID(),
          studentId: student.id,
          studentName: student.fullName,
          teacherId: teacherId || 'auto-classroom',
          teacherName,
          date: effectiveDate,
          attendance,
          lessonCovered:
            scheduled?.courseTitle ||
            makeUp?.courseTitle ||
            student.courseTitle ||
            'Live Virtual Class Session',
          homework: '',
          teacherNotes: isUnscheduledExtra
            ? 'Extra/Flexible live class attendance and duration recorded automatically via joining link.'
            : 'Attendance recorded automatically upon joining Live Virtual Classroom.',
          tajweedRating: 5,
          homeworkCompleted: false,
          durationMinutes: 0,
          withTeacherMinutes: 0,
          liveSessionCount: 1,
          joinedAt: params.joinedAtIso,
          autoRecorded: true,
          isUnscheduledExtra,
          createdAt: params.joinedAtIso,
        });
        changed = true;
      }

      // Notify assigned teacher whenever student joins the live classroom (present OR late)
      if (teacherUser) {
        const recentlyNotifiedTeacher = db.notifications.some(
          (n) =>
            n.recipientUserId === teacherUser.id &&
            n.title.includes(student.fullName) &&
            (n.title.startsWith('Student Joined') || n.title.startsWith('Student Waiting')) &&
            Math.abs(Date.parse(params.joinedAtIso) - Date.parse(n.createdAt)) < 3 * 60 * 1000
        );
        if (!recentlyNotifiedTeacher) {
          db.notifications.unshift({
            id: crypto.randomUUID(),
            recipientRole: 'teacher',
            recipientUserId: teacherUser.id,
            title:
              attendance === 'Late'
                ? `Student Joined Late: ${student.fullName}`
                : `Student Joined Classroom: ${student.fullName}`,
            message: `${student.fullName} entered your live virtual classroom on ${effectiveDate}${
              isUnscheduledExtra ? ' (Extra / Unscheduled Session)' : ''
            }.`,
            category: 'system',
            targetTab: 'overview',
            readByUserIds: [],
            createdAt: params.joinedAtIso,
          });
          changed = true;
        }
      }
    }
  }

  return changed;
}

export function recordParticipantLeftClassroom(
  db: AcademyDatabase,
  params: {
    roomCode: string;
    userId?: string;
    name: string;
    role: string;
    joinedAtIso: string;
    leftAtIso: string;
    durationMinutes: number;
    withTeacherMinutes?: number;
    teacherUserId?: string;
    teacherName?: string;
  }
): boolean {
  if (params.durationMinutes <= 0) return false;
  const dateIso = params.joinedAtIso.slice(0, 10);
  let changed = false;

  const roomStudent = db.portalUsers.find(
    (u) =>
      (u.role === 'student' || (u.role === 'parent' && u.alsoEnrolledAsStudent)) &&
      u.permanentMeetingCode === params.roomCode
  );
  const customRoom = (db.virtualRooms || []).find((r) => r.roomCode === params.roomCode);
  const targetStudentId =
    (params.role === 'student' || params.role === 'parent' ? params.userId : undefined) ||
    roomStudent?.id ||
    customRoom?.studentId;
  const targetStudent = targetStudentId
    ? db.portalUsers.find((u) => u.id === targetStudentId)
    : undefined;
  const effectiveStudentDate = targetStudent?.timezone
    ? utcMsToZonedParts(Date.parse(params.joinedAtIso) || Date.now(), targetStudent.timezone).dateIso
    : dateIso;

  const coPresence = Math.max(0, Math.min(params.durationMinutes, params.withTeacherMinutes || 0));

  if (params.role === 'teacher' && params.userId) {
    if (!Array.isArray(db.teacherClassLogs)) db.teacherClassLogs = [];
    let idx = db.teacherClassLogs.findIndex(
      (log) =>
        log.teacherId === params.userId &&
        log.date === dateIso &&
        (!targetStudentId || log.studentId === targetStudentId)
    );
    if (idx === -1 && targetStudent) {
      const timeClock = utcMsToZonedParts(
        Date.parse(params.joinedAtIso) || Date.now(),
        targetStudent.timezone
      ).time12;
      db.teacherClassLogs.unshift({
        id: crypto.randomUUID(),
        teacherId: params.userId,
        date: dateIso,
        studentId: targetStudent.id,
        studentName: targetStudent.fullName,
        courseTitle: targetStudent.courseTitle || 'Extra Live Class Session',
        timeSlot: timeClock,
        durationMinutes: targetStudent.classDurationMinutes || 30,
        status: 'On Time',
        joinedAt: params.joinedAtIso,
        leftAt: params.leftAtIso,
        actualDurationMinutes: 0,
        withTeacherMinutes: 0,
        autoRecorded: true,
        updatedAt: params.leftAtIso,
      });
      idx = 0;
    }
    if (idx >= 0) {
      const existing = db.teacherClassLogs[idx];
      const nextActual = Math.min(480, (existing.actualDurationMinutes || 0) + params.durationMinutes);
      const nextWithTeacher = Math.min(nextActual, (existing.withTeacherMinutes || 0) + coPresence);
      db.teacherClassLogs[idx] = {
        ...existing,
        leftAt: params.leftAtIso,
        actualDurationMinutes: nextActual,
        withTeacherMinutes: nextWithTeacher,
        autoRecorded: true,
        updatedAt: params.leftAtIso,
      };
      changed = true;
    }
  }

  if (params.role === 'student' || params.role === 'parent') {
    if (targetStudentId) {
      const weekdayShort = getWeekdayShortFromIso(effectiveStudentDate);
      const hadRegularSchedule = db.schedules.some(
        (s) =>
          s.studentId === targetStudentId &&
          s.active !== false &&
          Array.isArray(s.daysOfWeek) &&
          s.daysOfWeek.includes(weekdayShort)
      );
      const hadMakeUp = db.makeUpClasses.some(
        (m) =>
          m.studentId === targetStudentId &&
          (m.makeUpDate === effectiveStudentDate || m.makeUpDate === dateIso) &&
          m.status !== 'Cancelled'
      );
      const isUnscheduledExtra = !hadRegularSchedule && !hadMakeUp;

      let idx = db.lessonLogs.findIndex(
        (l) =>
          l.studentId === targetStudentId &&
          (l.date === effectiveStudentDate || l.date === dateIso) &&
          l.autoRecorded
      );
      if (idx === -1 && targetStudent) {
        // Fallback: create lesson log on leave if join didn't write one (e.g. unauthenticated room link or off-schedule join)
        db.lessonLogs.unshift({
          id: crypto.randomUUID(),
          studentId: targetStudent.id,
          studentName: targetStudent.fullName,
          teacherId: params.teacherUserId || targetStudent.assignedTeacherId || 'auto-classroom',
          teacherName: params.teacherName || 'Assigned Teacher',
          date: effectiveStudentDate,
          attendance: 'Present',
          lessonCovered: targetStudent.courseTitle || 'Live Virtual Class Session',
          homework: '',
          teacherNotes: isUnscheduledExtra
            ? 'Extra/Unscheduled live class attendance and duration recorded automatically.'
            : 'Attendance and duration recorded automatically via student joining link.',
          tajweedRating: 5,
          homeworkCompleted: false,
          durationMinutes: 0,
          withTeacherMinutes: 0,
          liveSessionCount: 1,
          joinedAt: params.joinedAtIso,
          autoRecorded: true,
          isUnscheduledExtra,
          createdAt: params.joinedAtIso,
        });
        idx = 0;
      }
      if (idx >= 0) {
        const existing = db.lessonLogs[idx];
        const nextTotal = Math.min(480, (existing.durationMinutes || 0) + params.durationMinutes);
        const nextWithTeacher = Math.min(nextTotal, (existing.withTeacherMinutes || 0) + coPresence);
        db.lessonLogs[idx] = {
          ...existing,
          attendance: existing.attendance === 'Absent' ? 'Present' : existing.attendance,
          leftAt: params.leftAtIso,
          joinedAt: existing.joinedAt || params.joinedAtIso,
          durationMinutes: nextTotal,
          withTeacherMinutes: nextWithTeacher,
          teacherId:
            existing.teacherId === 'auto-classroom' && params.teacherUserId
              ? params.teacherUserId
              : existing.teacherId,
          teacherName:
            existing.teacherName === 'Assigned Teacher' && params.teacherName
              ? params.teacherName
              : existing.teacherName,
          isUnscheduledExtra: existing.isUnscheduledExtra ?? isUnscheduledExtra,
          autoRecorded: true,
        };
        changed = true;
      }
    }
  }

  return changed;
}

export function buildTeacherAttendanceView(
  db: AcademyDatabase,
  options: {
    view: 'daily' | 'weekly' | 'monthly' | 'yearly';
    dateIso: string;
    teacherIdsAllowed?: Set<string>;
  }
) {
  const baseDate = /^\d{4}-\d{2}-\d{2}$/.test(options.dateIso)
    ? options.dateIso
    : new Date().toISOString().slice(0, 10);
  const todayIso = new Date().toISOString().slice(0, 10);
  const nowMinutesLocal = new Date().getHours() * 60 + new Date().getMinutes();

  const allTeachers = db.portalUsers.filter(
    (u) =>
      u.role === 'teacher' &&
      u.active &&
      (!options.teacherIdsAllowed || options.teacherIdsAllowed.has(u.id))
  );

  const resolveDayAndClasses = (teacherId: string, dateIso: string) => {
    const scheduled = getScheduledTeacherClassesForDate(db, teacherId, dateIso);
    const adHocLogs = (db.teacherClassLogs || []).filter(
      (l) =>
        l.teacherId === teacherId &&
        l.date === dateIso &&
        !scheduled.some(
          (item) =>
            (item.scheduleId && l.scheduleId === item.scheduleId) ||
            (item.makeUpId && l.makeUpId === item.makeUpId) ||
            (l.studentId === item.studentId && l.timeSlot === item.timeSlot)
        )
    );
    if (scheduled.length === 0 && adHocLogs.length === 0) {
      return {
        date: dateIso,
        hasClasses: false,
        dayStatus: null as TeacherAttendanceDayStatus | null,
        reason: undefined as string | undefined,
        classes: [] as Array<
          ScheduledTeacherClassItem & {
            logId?: string;
            status: TeacherClassSessionStatus;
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
            studentTimezone?: string;
            studentTimeSlot?: string;
            teacherTimezone?: string;
            teacherTimeSlot?: string;
          }
        >,
      };
    }

    const dayRec = (db.teacherAttendanceDays || []).find(
      (d) => d.teacherId === teacherId && d.date === dateIso
    );
    const approvedLeave = (db.teacherLeaveRequests || []).find(
      (lr) =>
        lr.teacherId === teacherId &&
        lr.status === 'Approved' &&
        dateIso >= lr.startDate &&
        dateIso <= lr.endDate
    );

    const dayStatus: TeacherAttendanceDayStatus =
      dayRec?.status || (approvedLeave ? approvedLeave.type : 'Present');

    const tchObj = db.portalUsers.find((u) => u.id === teacherId);
    const teacherTz = tchObj?.timezone || tchObj?.countryOrTimezone || 'Asia/Karachi (PKT)';

    const computeDualTimes = (
      studentId: string,
      scheduleId: string | undefined,
      rawSlot: string,
      durationMins: number
    ) => {
      const schObj = scheduleId ? db.schedules.find((s) => s.id === scheduleId) : undefined;
      const stuObj = db.portalUsers.find((u) => u.id === studentId);
      const studentTz = schObj?.timezoneLabel || stuObj?.timezone || teacherTz;
      const interval = classWallTimeToUtcInterval(dateIso, rawSlot, durationMins || 30, studentTz);
      const teacherLocalParts = interval ? utcMsToZonedParts(interval.startMs, teacherTz) : null;
      return {
        studentTimezone: studentTz,
        studentTimeSlot: rawSlot,
        teacherTimezone: teacherTz,
        teacherTimeSlot: teacherLocalParts ? teacherLocalParts.time12 : rawSlot,
      };
    };

    const classes = [
      ...scheduled.map((item) => {
        const log = (db.teacherClassLogs || []).find(
          (l) =>
            l.teacherId === teacherId &&
            l.date === dateIso &&
            ((item.scheduleId && l.scheduleId === item.scheduleId) ||
              (item.makeUpId && l.makeUpId === item.makeUpId) ||
              (l.studentId === item.studentId && l.timeSlot === item.timeSlot))
        );

        let status: TeacherClassSessionStatus =
          log?.arrangedAction === 'substitute' || log?.substituteTeacherId
            ? 'Substituted'
            : log?.status || (item.isMakeUp ? 'Make-Up' : 'Scheduled');

        // Automatic check if teacher missed a scheduled class earlier today/past (timezone-aware)
        if (!log && !item.isMakeUp && (dayStatus === 'Absent' || dayStatus === 'Present')) {
          const schObj = item.scheduleId
            ? db.schedules.find((s) => s.id === item.scheduleId)
            : undefined;
          const stuObj = db.portalUsers.find((u) => u.id === item.studentId);
          const classTz = schObj?.timezoneLabel || stuObj?.timezone || teacherTz;
          const win = classWallTimeToUtcInterval(
            dateIso,
            item.timeSlot,
            item.durationMinutes || 30,
            classTz
          );
          const nowMs = Date.now();
          if (win) {
            if (nowMs >= win.startMs - 5 * 60000 && nowMs <= win.endMs + 5 * 60000) {
              status = 'Live Active';
            } else if (nowMs > win.endMs + 15 * 60000) {
              const ranLessonLog = db.lessonLogs.some(
                (ll) => ll.teacherId === teacherId && ll.studentId === item.studentId && ll.date === dateIso
              );
              status = ranLessonLog ? 'On Time' : 'Missed';
            }
          } else if (dateIso < todayIso) {
            const ranLessonLog = db.lessonLogs.some(
              (ll) => ll.teacherId === teacherId && ll.studentId === item.studentId && ll.date === dateIso
            );
            status = ranLessonLog ? 'On Time' : 'Missed';
          }
        }

        const dualTimes = computeDualTimes(
          item.studentId,
          item.scheduleId,
          item.timeSlot,
          item.durationMinutes || 30
        );

        return {
          ...item,
          ...dualTimes,
          logId: log?.id,
          status,
          joinedAt: log?.joinedAt,
          leftAt: log?.leftAt,
          actualDurationMinutes: log?.actualDurationMinutes,
          withTeacherMinutes: log?.withTeacherMinutes,
          autoRecorded: log?.autoRecorded,
          lateMinutes: log?.lateMinutes,
          arrangedAction: log?.arrangedAction,
          arrangedNote: log?.arrangedNote,
          substituteTeacherId: log?.substituteTeacherId,
          substituteTeacherName: log?.substituteTeacherName,
          createdMakeUpId: log?.createdMakeUpId,
          parentPreference: log?.parentPreference,
        };
      }),
      ...adHocLogs.map((log) => ({
        scheduleId: log.scheduleId,
        makeUpId: log.makeUpId,
        studentId: log.studentId,
        studentName: log.studentName,
        courseTitle: log.courseTitle,
        timeSlot: log.timeSlot,
        durationMinutes: log.durationMinutes,
        isMakeUp: false,
        ...computeDualTimes(log.studentId, log.scheduleId, log.timeSlot, log.durationMinutes || 30),
        logId: log.id,
        status: log.status,
        joinedAt: log.joinedAt,
        leftAt: log.leftAt,
        actualDurationMinutes: log.actualDurationMinutes,
        withTeacherMinutes: log.withTeacherMinutes,
        autoRecorded: log.autoRecorded,
        lateMinutes: log.lateMinutes,
        arrangedAction: log.arrangedAction,
        arrangedNote: log.arrangedNote,
        substituteTeacherId: log.substituteTeacherId,
        substituteTeacherName: log.substituteTeacherName,
        createdMakeUpId: log.createdMakeUpId,
        parentPreference: log.parentPreference,
      })),
    ];

    return {
      date: dateIso,
      hasClasses: true,
      dayStatus,
      reason: dayRec?.reason || approvedLeave?.reason,
      classes,
    };
  };

  const pendingSubstitutes = (db.makeUpClasses || []).filter(
    (m) =>
      m.isSubstitute &&
      m.approvalStatus === 'Pending Approval' &&
      (!options.teacherIdsAllowed ||
        options.teacherIdsAllowed.has(m.originalTeacherId || '') ||
        options.teacherIdsAllowed.has(m.teacherId))
  );

  if (options.view === 'daily') {
    const teachersWithClasses = allTeachers
      .map((t) => {
        const dayInfo = resolveDayAndClasses(t.id, baseDate);
        if (!dayInfo.hasClasses) return null;
        return {
          teacherId: t.id,
          teacherName: t.fullName,
          specialty: t.specialty,
          timezone: t.timezone,
          ...dayInfo,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      view: 'daily' as const,
      date: baseDate,
      dates: [baseDate],
      rows: teachersWithClasses,
      pendingSubstitutes,
      leaveRequests: (db.teacherLeaveRequests || []).filter(
        (lr) => !options.teacherIdsAllowed || options.teacherIdsAllowed.has(lr.teacherId)
      ),
    };
  }

  if (options.view === 'weekly' || options.view === 'monthly') {
    let rangeDates: string[] = [];
    if (options.view === 'weekly') {
      const d = new Date(`${baseDate}T12:00:00Z`);
      const dayOfWeek = d.getUTCDay();
      const offsetToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      d.setUTCDate(d.getUTCDate() + offsetToMon);
      for (let i = 0; i < 7; i += 1) {
        rangeDates.push(d.toISOString().slice(0, 10));
        d.setUTCDate(d.getUTCDate() + 1);
      }
    } else {
      const yearNum = Number(baseDate.slice(0, 4));
      const monthNum = Number(baseDate.slice(5, 7));
      const daysInMonth = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();
      for (let day = 1; day <= daysInMonth; day += 1) {
        rangeDates.push(
          `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        );
      }
    }

    const teacherRows = allTeachers.map((t) => {
      const cells = rangeDates.map((dIso) => resolveDayAndClasses(t.id, dIso));
      const activeCells = cells.filter((c) => c.hasClasses);
      return {
        teacherId: t.id,
        teacherName: t.fullName,
        specialty: t.specialty,
        scheduledDaysCount: activeCells.length,
        presentDays: activeCells.filter((c) => c.dayStatus === 'Present').length,
        absentDays: activeCells.filter((c) => c.dayStatus === 'Absent').length,
        leaveDays: activeCells.filter((c) => c.dayStatus === 'Leave').length,
        sickDays: activeCells.filter((c) => c.dayStatus === 'Sick').length,
        cells,
      };
    });

    return {
      view: options.view,
      date: baseDate,
      dates: rangeDates,
      teacherGridRows: teacherRows,
      pendingSubstitutes,
      leaveRequests: (db.teacherLeaveRequests || []).filter(
        (lr) => !options.teacherIdsAllowed || options.teacherIdsAllowed.has(lr.teacherId)
      ),
    };
  }

  // Yearly summary by month
  const yearPrefix = baseDate.slice(0, 4);
  const months = Array.from({ length: 12 }, (_, idx) => `${yearPrefix}-${String(idx + 1).padStart(2, '0')}`);

  const yearlyRows = allTeachers.map((t) => {
    const monthlyBreakdown = months.map((mk) => {
      const yNum = Number(mk.slice(0, 4));
      const mNum = Number(mk.slice(5, 7));
      const dim = new Date(Date.UTC(yNum, mNum, 0)).getUTCDate();
      let scheduledDays = 0;
      let present = 0;
      let absent = 0;
      let leave = 0;
      let sick = 0;
      let onTime = 0;
      let late = 0;
      let missed = 0;

      for (let day = 1; day <= dim; day += 1) {
        const dIso = `${mk}-${String(day).padStart(2, '0')}`;
        const dayRes = resolveDayAndClasses(t.id, dIso);
        if (!dayRes.hasClasses) continue;
        scheduledDays += 1;
        if (dayRes.dayStatus === 'Present') present += 1;
        else if (dayRes.dayStatus === 'Absent') absent += 1;
        else if (dayRes.dayStatus === 'Leave') leave += 1;
        else if (dayRes.dayStatus === 'Sick') sick += 1;
        for (const c of dayRes.classes) {
          if (c.status === 'On Time') onTime += 1;
          else if (c.status === 'Late') late += 1;
          else if (c.status === 'Missed') missed += 1;
        }
      }

      return {
        monthKey: mk,
        scheduledDays,
        present,
        absent,
        leave,
        sick,
        onTime,
        late,
        missed,
      };
    });

    return {
      teacherId: t.id,
      teacherName: t.fullName,
      specialty: t.specialty,
      months: monthlyBreakdown,
      totals: monthlyBreakdown.reduce(
        (acc, m) => ({
          scheduledDays: acc.scheduledDays + m.scheduledDays,
          present: acc.present + m.present,
          absent: acc.absent + m.absent,
          leave: acc.leave + m.leave,
          sick: acc.sick + m.sick,
          onTime: acc.onTime + m.onTime,
          late: acc.late + m.late,
          missed: acc.missed + m.missed,
        }),
        {
          scheduledDays: 0,
          present: 0,
          absent: 0,
          leave: 0,
          sick: 0,
          onTime: 0,
          late: 0,
          missed: 0,
        }
      ),
    };
  });

  return {
    view: 'yearly' as const,
    date: baseDate,
    year: yearPrefix,
    months,
    yearlyRows,
    pendingSubstitutes,
    leaveRequests: (db.teacherLeaveRequests || []).filter(
      (lr) => !options.teacherIdsAllowed || options.teacherIdsAllowed.has(lr.teacherId)
    ),
  };
}

export function notifyAffectedStudentsForTeacherLeave(
  db: AcademyDatabase,
  params: {
    teacherId: string;
    teacherName: string;
    leaveType: 'Leave' | 'Sick';
    dates: string[];
    reason: string;
    leaveRequestId?: string;
  }
): string[] {
  const nowIso = new Date().toISOString();
  const affectedStudentMap = new Map<string, { studentName: string; timeSlots: string[] }>();

  for (const dateIso of params.dates) {
    const classes = getScheduledTeacherClassesForDate(db, params.teacherId, dateIso);
    for (const c of classes) {
      const existing = affectedStudentMap.get(c.studentId);
      if (existing) {
        if (!existing.timeSlots.includes(`${dateIso} ${c.timeSlot}`)) {
          existing.timeSlots.push(`${dateIso} ${c.timeSlot}`);
        }
      } else {
        affectedStudentMap.set(c.studentId, {
          studentName: c.studentName,
          timeSlots: [`${dateIso} ${c.timeSlot}`],
        });
      }
    }
  }

  const dateRangeText =
    params.dates.length <= 1
      ? params.dates[0]
      : `${params.dates[0]} to ${params.dates[params.dates.length - 1]} (${params.dates.length} days)`;

  const statusPhrase =
    params.leaveType === 'Sick'
      ? `is unwell (Sick Leave)`
      : `is on scheduled Leave`;

  const notifiedStudentIds: string[] = [];

  for (const [studentId, info] of affectedStudentMap.entries()) {
    notifiedStudentIds.push(studentId);
    const title = `Teacher ${params.leaveType} Notice: ${params.teacherName}`;
    const message = `Assalamu Alaikum ${info.studentName}, your teacher ${params.teacherName} ${statusPhrase} for ${dateRangeText}.${params.reason ? ` Note: "${params.reason}".` : ''} Academy coordination is arranging a substitute teacher or you may choose to take a make-up class with ${params.teacherName} when they return.`;

    db.notifications.unshift({
      id: crypto.randomUUID(),
      recipientRole: 'student',
      recipientUserId: studentId,
      title,
      message,
      category: 'makeup',
      targetTab: 'overview',
      readByUserIds: [],
      createdAt: nowIso,
    });

    const linkedParents = db.portalUsers.filter(
      (u) => u.role === 'parent' && u.linkedStudentIds?.includes(studentId)
    );
    for (const parent of linkedParents) {
      db.notifications.unshift({
        id: crypto.randomUUID(),
        recipientRole: 'parent',
        recipientUserId: parent.id,
        title: `${title} (${info.studentName})`,
        message,
        category: 'makeup',
        targetTab: 'overview',
        readByUserIds: [],
        createdAt: nowIso,
      });
    }
  }

  return notifiedStudentIds;
}

function intervalsOverlapMs(
  a: { startMs: number; endMs: number },
  b: { startMs: number; endMs: number }
): boolean {
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

function isTeacherUnavailableOnDate(
  db: AcademyDatabase,
  teacherId: string,
  dateIso: string
): boolean {
  const dayRec = (db.teacherAttendanceDays || []).find(
    (d) => d.teacherId === teacherId && d.date === dateIso
  );
  if (dayRec && (dayRec.status === 'Leave' || dayRec.status === 'Sick' || dayRec.status === 'Absent')) {
    return true;
  }
  const hasLeave = (db.teacherLeaveRequests || []).some(
    (lr) =>
      lr.teacherId === teacherId &&
      lr.status !== 'Rejected' &&
      dateIso >= lr.startDate &&
      dateIso <= lr.endDate
  );
  return hasLeave;
}

export interface AutoSubstituteResultItem {
  date: string;
  studentId: string;
  studentName: string;
  courseTitle: string;
  timeSlot: string;
  assigned: boolean;
  approvalStatus?: 'Pending Approval' | 'Approved' | 'Declined';
  proposedOffsetMinutes?: number;
  proposedTimeSlot?: string;
  proposedDate?: string;
  substituteTeacherId?: string;
  substituteTeacherName?: string;
  makeUpId?: string;
  reasonIfUnassigned?: string;
}

const SUBSTITUTE_OFFSET_CANDIDATES = [0, -30, 30, -60, 60, -90, 90, -120, 120] as const;

function doesStudentHaveOverlap(
  db: AcademyDatabase,
  studentId: string,
  ignoreScheduleId: string | undefined,
  candidateInterval: { startMs: number; endMs: number },
  fallbackTz: string
): boolean {
  const approxDate = new Date(candidateInterval.startMs).toISOString().slice(0, 10);
  const datesToCheck = [addDaysToIso(approxDate, -1), approxDate, addDaysToIso(approxDate, 1)];
  for (const dIso of datesToCheck) {
    const wd = getWeekdayShortFromIso(dIso);
    for (const sch of db.schedules) {
      if (sch.studentId !== studentId || sch.active === false || sch.id === ignoreScheduleId) continue;
      if (!Array.isArray(sch.daysOfWeek) || !sch.daysOfWeek.includes(wd)) continue;
      const win = classWallTimeToUtcInterval(
        dIso,
        sch.timeSlot,
        sch.durationMinutes || 30,
        sch.timezoneLabel || fallbackTz
      );
      if (win && intervalsOverlapMs(candidateInterval, win)) return true;
    }
    for (const mk of db.makeUpClasses) {
      if (
        mk.studentId !== studentId ||
        mk.makeUpDate !== dIso ||
        mk.status === 'Cancelled' ||
        mk.approvalStatus === 'Declined'
      ) {
        continue;
      }
      const win = classWallTimeToUtcInterval(
        dIso,
        mk.timeSlot,
        mk.durationMinutes || 30,
        mk.studentTimezoneLabel || fallbackTz
      );
      if (win && intervalsOverlapMs(candidateInterval, win)) return true;
    }
  }
  return false;
}

export function autoAssignSubstitutesForTeacherLeave(
  db: AcademyDatabase,
  params: {
    teacherId: string;
    teacherName: string;
    leaveType: 'Leave' | 'Sick' | 'Absent';
    dates: string[];
    reason: string;
    leaveRequestId?: string;
    baseAppUrl?: string;
    notifyMode?: 'admin-approval-first' | 'direct';
  }
): {
  affectedStudentIds: string[];
  assignedCount: number;
  unassignedCount: number;
  assignments: AutoSubstituteResultItem[];
  summaryText: string;
} {
  if (!Array.isArray(db.teacherClassLogs)) db.teacherClassLogs = [];
  if (!Array.isArray(db.makeUpClasses)) db.makeUpClasses = [];
  if (!Array.isArray(db.notifications)) db.notifications = [];
  if (!Array.isArray(db.directMessages)) db.directMessages = [];
  const notifyMode = params.notifyMode || 'admin-approval-first';

  const nowIso = new Date().toISOString();
  const baseUrl = (params.baseAppUrl || 'https://alfurqanacademy.online').replace(/\/$/, '');
  const origTeacher = db.portalUsers.find(
    (u) => u.id === params.teacherId && u.role === 'teacher'
  );
  const allCandidateTeachers = db.portalUsers.filter(
    (u) => u.role === 'teacher' && u.active && u.id !== params.teacherId
  );

  const affectedStudentSet = new Set<string>();
  const assignments: AutoSubstituteResultItem[] = [];
  let assignedCount = 0;
  let unassignedCount = 0;

  // Track newly proposed substitute blocks in-memory (UTC epoch intervals per candidate teacher)
  const newlyBookedWindows = new Map<string, Array<{ startMs: number; endMs: number }>>();

  for (const dateIso of params.dates) {
    const classes = getScheduledTeacherClassesForDate(db, params.teacherId, dateIso);
    for (const cls of classes) {
      if (cls.isMakeUp) continue;
      affectedStudentSet.add(cls.studentId);

      // Idempotency: skip if already proposed/assigned for this date & class
      const existingLog = db.teacherClassLogs.find(
        (l) =>
          l.teacherId === params.teacherId &&
          l.date === dateIso &&
          ((cls.scheduleId && l.scheduleId === cls.scheduleId) ||
            (l.studentId === cls.studentId && l.timeSlot === cls.timeSlot))
      );
      if (existingLog?.substituteTeacherId && existingLog.createdMakeUpId) {
        const existingMk = db.makeUpClasses.find((m) => m.id === existingLog.createdMakeUpId);
        if (existingMk && existingMk.approvalStatus !== 'Declined' && existingMk.status !== 'Cancelled') {
          assignedCount += 1;
          assignments.push({
            date: dateIso,
            studentId: cls.studentId,
            studentName: cls.studentName,
            courseTitle: cls.courseTitle,
            timeSlot: cls.timeSlot,
            assigned: true,
            approvalStatus: existingMk.approvalStatus || 'Pending Approval',
            proposedOffsetMinutes: existingMk.proposedOffsetMinutes || 0,
            proposedTimeSlot: existingMk.timeSlot,
            proposedDate: existingMk.makeUpDate,
            substituteTeacherId: existingLog.substituteTeacherId,
            substituteTeacherName: existingLog.substituteTeacherName,
            makeUpId: existingLog.createdMakeUpId,
          });
          continue;
        }
      }

      const scheduleObj = cls.scheduleId
        ? db.schedules.find((s) => s.id === cls.scheduleId)
        : undefined;
      const studentObj = db.portalUsers.find((u) => u.id === cls.studentId);
      const classTz =
        scheduleObj?.timezoneLabel ||
        studentObj?.timezone ||
        origTeacher?.timezone ||
        'UTC+00:00';
      const durationMins = cls.durationMinutes || 30;
      const baseInterval = classWallTimeToUtcInterval(
        dateIso,
        cls.timeSlot,
        durationMins,
        classTz
      );

      const inferGender = (u?: { gender?: string; specialty?: string; fullName?: string }) => {
        if (!u) return '';
        if (u.gender) return u.gender.toLowerCase();
        const hint = `${u.specialty || ''} ${u.fullName || ''}`.toLowerCase();
        if (/\b(ustadha|alima|hafiza|qaria|female|sister|ms\.|mrs\.)\b/.test(hint)) return 'female';
        if (/\b(ustadh|ustaz|qari|hafiz|male|brother|mr\.)\b/.test(hint)) return 'male';
        return '';
      };

      const scoreCandidate = (cand: typeof allCandidateTeachers[number], checkDateIso: string, offsetMinutes: number) => {
        const candLoad = getScheduledTeacherClassesForDate(db, cand.id, checkDateIso).length;
        let score = 100 - candLoad * 8 - (offsetMinutes === 0 ? 0 : Math.abs(offsetMinutes) / 10);
        const courseWords = (cls.courseTitle || '').toLowerCase();
        const specWords = (cand.specialty || '').toLowerCase();
        if (
          (courseWords.includes('hifz') && specWords.includes('hifz')) ||
          (courseWords.includes('tajweed') && specWords.includes('tajweed')) ||
          (courseWords.includes('qaida') && specWords.includes('qaida')) ||
          (courseWords.includes('arabic') && specWords.includes('arabic'))
        ) {
          score += 20;
        }
        const origGender = inferGender(origTeacher);
        const candGender = inferGender(cand);
        if (origGender && candGender && origGender === candGender) {
          score += 15;
        }
        if (cand.lastSeenAt && Date.now() - Date.parse(cand.lastSeenAt) < 10 * 60 * 1000) {
          score += 10;
        }
        return score;
      };

      const isCandidateFreeForInterval = (
        cand: typeof allCandidateTeachers[number],
        targetInterval: { startMs: number; endMs: number }
      ): boolean => {
        const candTz = cand.timezone || cand.countryOrTimezone || 'Asia/Karachi (PKT UTC+05:00)';
        const coveredHours = getCoveredLocalHoursForTeacher(
          targetInterval.startMs,
          durationMins,
          candTz
        );

        // 1) Reject if ANY covered local date falls on candidate's leave/sick/absent day
        if (coveredHours.some((cov) => isTeacherUnavailableOnDate(db, cand.id, cov.dateIso))) {
          return false;
        }
        if (isTeacherUnavailableOnDate(db, cand.id, dateIso)) {
          return false;
        }

        // 2) Reject if ANY covered local hour & weekday is locked/blocked on candidate's 24-hour timetable
        if (
          coveredHours.some((cov) =>
            isHourBlockedInAvailability(cand.teacherWeeklyAvailability, cov.weekdayShort, cov.hourSlotKey)
          )
        ) {
          return false;
        }

        // 3) Check candidate's existing confirmed classes AND pending substitute proposals across [-1, 0, +1] days
        const baseCandDate = coveredHours[0]?.dateIso || dateIso;
        const surroundingDates = [
          addDaysToIso(baseCandDate, -1),
          baseCandDate,
          addDaysToIso(baseCandDate, 1),
        ];
        for (const cDateIso of surroundingDates) {
          const candDayClasses = getScheduledTeacherClassesForDate(db, cand.id, cDateIso);
          for (const cCls of candDayClasses) {
            const cSched = cCls.scheduleId
              ? db.schedules.find((s) => s.id === cCls.scheduleId)
              : undefined;
            const cStu = db.portalUsers.find((u) => u.id === cCls.studentId);
            const cTz = cSched?.timezoneLabel || cStu?.timezone || candTz;
            const cWin = classWallTimeToUtcInterval(
              cDateIso,
              cCls.timeSlot,
              cCls.durationMinutes || 30,
              cTz
            );
            if (cWin && intervalsOverlapMs(targetInterval, cWin)) {
              return false;
            }
          }
          // Also check pending substitute proposals already offered to this candidate teacher
          for (const pendingMk of db.makeUpClasses) {
            if (
              pendingMk.teacherId !== cand.id ||
              pendingMk.makeUpDate !== cDateIso ||
              pendingMk.status === 'Cancelled' ||
              pendingMk.approvalStatus !== 'Pending Approval'
            ) {
              continue;
            }
            const pStu = db.portalUsers.find((u) => u.id === pendingMk.studentId);
            const pWin = classWallTimeToUtcInterval(
              cDateIso,
              pendingMk.timeSlot,
              pendingMk.durationMinutes || 30,
              pendingMk.studentTimezoneLabel || pStu?.timezone || candTz
            );
            if (pWin && intervalsOverlapMs(targetInterval, pWin)) {
              return false;
            }
          }
        }

        // 4) Check in-memory newly reserved windows from this batch
        const bookedList = newlyBookedWindows.get(cand.id) || [];
        if (bookedList.some((bw) => intervalsOverlapMs(targetInterval, bw))) {
          return false;
        }
        return true;
      };

      let chosen: typeof allCandidateTeachers[number] | undefined;
      let chosenOffsetMinutes = 0;
      let chosenInterval = baseInterval;

      if (baseInterval) {
        // First try exact regular class slot (offset 0), then scan +/- 30, 60, 90, 120 minutes
        for (const offsetMinutes of SUBSTITUTE_OFFSET_CANDIDATES) {
          const candidateInterval = {
            startMs: baseInterval.startMs + offsetMinutes * 60000,
            endMs: baseInterval.endMs + offsetMinutes * 60000,
          };
          if (
            offsetMinutes !== 0 &&
            doesStudentHaveOverlap(db, cls.studentId, cls.scheduleId, candidateInterval, classTz)
          ) {
            continue;
          }
          const ranked = allCandidateTeachers
            .filter((cand) => isCandidateFreeForInterval(cand, candidateInterval))
            .map((cand) => ({ cand, score: scoreCandidate(cand, dateIso, offsetMinutes) }))
            .sort((a, b) => b.score - a.score);
          if (ranked.length > 0) {
            chosen = ranked[0].cand;
            chosenOffsetMinutes = offsetMinutes;
            chosenInterval = candidateInterval;
            break;
          }
        }
      } else {
        // Fallback if time string could not parse to UTC
        const normSlot = cls.timeSlot.trim().toLowerCase();
        const ranked = allCandidateTeachers
          .filter((cand) => {
            if (isTeacherUnavailableOnDate(db, cand.id, dateIso)) return false;
            const candClasses = getScheduledTeacherClassesForDate(db, cand.id, dateIso);
            return !candClasses.some((cCls) => cCls.timeSlot.trim().toLowerCase() === normSlot);
          })
          .map((cand) => ({ cand, score: scoreCandidate(cand, dateIso, 0) }))
          .sort((a, b) => b.score - a.score);
        chosen = ranked[0]?.cand;
      }

      // Gather student's complete learning & homework history so far
      const studentPastLogs = db.lessonLogs
        .filter((l) => l.studentId === cls.studentId)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
      const latestLesson = studentPastLogs[0];
      const latestWithHomework = studentPastLogs.find((l) => Boolean(l.homework && l.homework.trim()));
      const lastLessonSummary = latestLesson
        ? `${latestLesson.date}: ${latestLesson.lessonCovered} (Tajweed ${latestLesson.tajweedRating}/5)`
        : studentObj?.currentMilestone || 'No prior lesson logged yet — confirm starting Sabaq.';
      const lastHomeworkSummary = latestWithHomework
        ? `${latestWithHomework.homework}${latestWithHomework.homeworkCompleted ? ' (Completed ✓)' : ' (Pending)'}${latestWithHomework.dueDate ? ` · Due ${latestWithHomework.dueDate}` : ''}`
        : 'No previous homework assigned yet.';
      const studentProgressNote = `${studentPastLogs.length} prior lesson(s) logged. Current course: ${cls.courseTitle}.${latestLesson?.teacherNotes ? ` Regular teacher note: "${latestLesson.teacherNotes}"` : ''}`;

      const linkedParents = db.portalUsers.filter(
        (u) => u.role === 'parent' && u.linkedStudentIds?.includes(cls.studentId)
      );

      if (!chosen) {
        unassignedCount += 1;
        assignments.push({
          date: dateIso,
          studentId: cls.studentId,
          studentName: cls.studentName,
          courseTitle: cls.courseTitle,
          timeSlot: cls.timeSlot,
          assigned: false,
          reasonIfUnassigned:
            'No active teacher had an unlocked/free 24-hour grid slot at the exact time or within ±2 hours.',
        });

        if (notifyMode === 'direct') {
          const fallbackMsg = `Assalamu Alaikum ${cls.studentName}, due to the unavailability of your regular teacher today (${dateIso}, ${cls.timeSlot}), our coordination team is finalizing alternative arrangements within the 24-hour teacher schedule for your ${cls.courseTitle} class. We will update you shortly.`;
          db.notifications.unshift({
            id: crypto.randomUUID(),
            recipientRole: 'student',
            recipientUserId: cls.studentId,
            title: `Class Coverage Update (${dateIso})`,
            message: fallbackMsg,
            category: 'makeup',
            targetTab: 'overview',
            readByUserIds: [],
            createdAt: nowIso,
          });
          for (const parent of linkedParents) {
            db.notifications.unshift({
              id: crypto.randomUUID(),
              recipientRole: 'parent',
              recipientUserId: parent.id,
              title: `Class Coverage Update for ${cls.studentName}`,
              message: fallbackMsg,
              category: 'makeup',
              targetTab: 'overview',
              readByUserIds: [],
              createdAt: nowIso,
            });
          }
        }
        for (const staffRole of ['admin', 'manager'] as const) {
          db.notifications.unshift({
            id: crypto.randomUUID(),
            recipientRole: staffRole,
            title: `Substitute Needed: ${cls.studentName} (${dateIso})`,
            message: `Auto-substitute found no free teacher at ${cls.timeSlot} or within ±2h on ${dateIso} for ${cls.studentName} (regular teacher: ${params.teacherName}). Please arrange a substitute or make-up before notifying the family.`,
            category: 'system',
            targetTab: 'teacher-attendance',
            readByUserIds: [],
            createdAt: nowIso,
          });
        }
        if (origTeacher?.assignedCoordinatorId) {
          db.notifications.unshift({
            id: crypto.randomUUID(),
            recipientRole: 'coordinator',
            recipientUserId: origTeacher.assignedCoordinatorId,
            title: `Substitute Needed: ${cls.studentName} (${dateIso})`,
            message: `Auto-substitute found no free teacher for ${cls.studentName} on ${dateIso} at ${cls.timeSlot}. Please arrange coverage.`,
            category: 'system',
            targetTab: 'teacher-attendance',
            readByUserIds: [],
            createdAt: nowIso,
          });
        }
        continue;
      }

      // Reserve window in memory for this batch so another class doesn't overlap
      if (chosenInterval) {
        const arr = newlyBookedWindows.get(chosen.id) || [];
        arr.push(chosenInterval);
        newlyBookedWindows.set(chosen.id, arr);
      }

      const studentParts = chosenInterval ? utcMsToZonedParts(chosenInterval.startMs, classTz) : null;
      const proposedDateIso = studentParts ? studentParts.dateIso : dateIso;
      const proposedTimeSlot = studentParts ? studentParts.time12 : cls.timeSlot;
      const chosenTz = chosen.timezone || chosen.countryOrTimezone || 'Asia/Karachi (PKT)';
      const subLocalParts = chosenInterval ? utcMsToZonedParts(chosenInterval.startMs, chosenTz) : null;
      const teacherDateIso = subLocalParts ? subLocalParts.dateIso : proposedDateIso;
      const teacherTimeSlot = subLocalParts ? subLocalParts.time12 : proposedTimeSlot;

      const roomLink = studentObj?.permanentMeetingCode
        ? `${baseUrl}/#classroom/${studentObj.permanentMeetingCode}`
        : scheduleObj?.meetingLink ||
          chosen.defaultMeetingLink ||
          `${baseUrl}/#classroom/afq-room`;

      const shiftNote =
        chosenOffsetMinutes === 0
          ? 'Your class time remains unchanged'
          : `Rescheduled within ±2h fallback window (${chosenOffsetMinutes > 0 ? `+${chosenOffsetMinutes}` : chosenOffsetMinutes} min from regular ${cls.timeSlot})`;

      const makeUpRec: MakeUpClassRecord = {
        id: crypto.randomUUID(),
        teacherId: chosen.id,
        teacherName: chosen.fullName,
        studentId: cls.studentId,
        studentName: cls.studentName,
        parentId: linkedParents[0]?.id,
        originalDate: dateIso,
        makeUpDate: proposedDateIso,
        timeSlot: proposedTimeSlot,
        durationMinutes: ((durationMins as 30 | 40 | 60) || 30),
        courseTitle: cls.courseTitle,
        meetingLink: roomLink,
        reason: `Temporary substitute coverage request for ${params.teacherName} (${params.leaveType}: ${params.reason})`,
        status: 'Scheduled',
        approvalStatus: 'Pending Approval',
        proposedOffsetMinutes: chosenOffsetMinutes,
        studentTimezoneLabel: classTz,
        teacherDateIso,
        teacherTimeSlot,
        teacherTimezoneLabel: chosenTz,
        isSubstitute: true,
        originalTeacherId: params.teacherId,
        originalTeacherName: params.teacherName,
        leaveRequestId: params.leaveRequestId,
        lastLessonSummary,
        lastHomeworkSummary,
        studentProgressNote,
        createdAt: nowIso,
      };
      db.makeUpClasses.unshift(makeUpRec);

      const logIdx = db.teacherClassLogs.findIndex(
        (l) =>
          l.teacherId === params.teacherId &&
          l.date === dateIso &&
          ((cls.scheduleId && l.scheduleId === cls.scheduleId) ||
            (l.studentId === cls.studentId && l.timeSlot === cls.timeSlot))
      );
      const nextLog: TeacherClassSessionLog = {
        id: logIdx >= 0 ? db.teacherClassLogs[logIdx].id : crypto.randomUUID(),
        teacherId: params.teacherId,
        date: dateIso,
        scheduleId: cls.scheduleId,
        studentId: cls.studentId,
        studentName: cls.studentName,
        courseTitle: cls.courseTitle,
        timeSlot: cls.timeSlot,
        durationMinutes: durationMins,
        status: 'Substituted',
        arrangedAction: 'pending-approval',
        arrangedNote:
          notifyMode === 'admin-approval-first'
            ? `Proposed substitute ${chosen.fullName} at ${proposedTimeSlot} (${proposedDateIso}) — Awaiting Admin / Coordinator / Manager Approval`
            : `Awaiting approval for substitute ${chosen.fullName} at ${proposedTimeSlot} (${proposedDateIso})`,
        substituteTeacherId: chosen.id,
        substituteTeacherName: chosen.fullName,
        createdMakeUpId: makeUpRec.id,
        updatedAt: nowIso,
      };
      if (logIdx >= 0) {
        db.teacherClassLogs[logIdx] = { ...db.teacherClassLogs[logIdx], ...nextLog };
      } else {
        db.teacherClassLogs.unshift(nextLog);
      }

      if (notifyMode === 'direct') {
        const respectfulNotice = `Due to the unavailability of your regular teacher today, we have matched an available qualified substitute teacher (${chosen.fullName}) from our 24-hour schedule. ${shiftNote}. Please approve or decline this arrangement in your portal.`;
        const studentDetailLine = `${respectfulNotice} (Proposed: ${proposedDateIso} at ${proposedTimeSlot} ${classTz} · ${cls.courseTitle})`;

        db.notifications.unshift({
          id: crypto.randomUUID(),
          recipientRole: 'student',
          recipientUserId: cls.studentId,
          title: `Action Needed: Approve Substitute Class (${proposedDateIso})`,
          message: studentDetailLine,
          category: 'makeup',
          targetTab: 'overview',
          readByUserIds: [],
          createdAt: nowIso,
        });
        db.directMessages.push({
          id: crypto.randomUUID(),
          senderId: 'admin',
          senderName: 'Alfurqan Academy Coordination',
          senderRole: 'admin',
          recipientId: cls.studentId,
          recipientName: cls.studentName,
          recipientRole: 'student',
          studentId: cls.studentId,
          studentName: cls.studentName,
          body: studentDetailLine,
          createdAt: nowIso,
        });

        for (const parent of linkedParents) {
          const parentDetailLine = `For ${cls.studentName}: ${respectfulNotice} (Proposed: ${proposedDateIso} at ${proposedTimeSlot} ${classTz} · ${cls.courseTitle})`;
          db.notifications.unshift({
            id: crypto.randomUUID(),
            recipientRole: 'parent',
            recipientUserId: parent.id,
            title: `Action Needed: Approve Substitute for ${cls.studentName}`,
            message: parentDetailLine,
            category: 'makeup',
            targetTab: 'overview',
            readByUserIds: [],
            createdAt: nowIso,
          });
          db.directMessages.push({
            id: crypto.randomUUID(),
            senderId: 'admin',
            senderName: 'Alfurqan Academy Coordination',
            senderRole: 'admin',
            recipientId: parent.id,
            recipientName: parent.fullName,
            recipientRole: 'parent',
            studentId: cls.studentId,
            studentName: cls.studentName,
            body: parentDetailLine,
            createdAt: nowIso,
          });
        }
      } else {
        // Admin / Coordinator / Manager review notification ONLY (Student & Parent notified only after Staff/Admin approves)
        const staffMsg = `Substitute Proposal Pending Review: ${params.teacherName} (${params.leaveType}) → Proposed ${chosen.fullName} for ${cls.studentName} on ${proposedDateIso} at ${proposedTimeSlot} (${classTz}). Student & Parent will be notified ONLY after Admin / Coordinator / Manager approval.`;
        for (const staffRole of ['admin', 'manager'] as const) {
          db.notifications.unshift({
            id: crypto.randomUUID(),
            recipientRole: staffRole,
            title: `Approve Substitute Request: ${cls.studentName} (${proposedDateIso})`,
            message: staffMsg,
            category: 'makeup',
            targetTab: 'teacher-attendance',
            readByUserIds: [],
            createdAt: nowIso,
          });
        }
        if (origTeacher?.assignedCoordinatorId) {
          db.notifications.unshift({
            id: crypto.randomUUID(),
            recipientRole: 'coordinator',
            recipientUserId: origTeacher.assignedCoordinatorId,
            title: `Approve Substitute Request: ${cls.studentName} (${proposedDateIso})`,
            message: staffMsg,
            category: 'makeup',
            targetTab: 'teacher-attendance',
            readByUserIds: [],
            createdAt: nowIso,
          });
        }
      }

      // Original teacher acknowledgement
      const origTeacherMsg =
        notifyMode === 'admin-approval-first'
          ? `Leave & Substitute Proposal Submitted: For ${cls.studentName} (${cls.courseTitle} on ${dateIso} at ${cls.timeSlot}), our system matched ${chosen.fullName} at ${proposedDateIso} ${proposedTimeSlot}. Pending Admin / Coordinator / Manager approval before notifying Student & Parent.`
          : `Substitute Proposal Sent: For ${cls.studentName} (${cls.courseTitle} on ${dateIso} at ${cls.timeSlot}), our 24-hour scheduler proposed ${chosen.fullName} at ${proposedDateIso} ${proposedTimeSlot}.`;
      db.notifications.unshift({
        id: crypto.randomUUID(),
        recipientRole: 'teacher',
        recipientUserId: params.teacherId,
        title:
          notifyMode === 'admin-approval-first'
            ? `Substitute Pending Staff Approval (${cls.studentName})`
            : `Substitute Request Sent (${cls.studentName})`,
        message: origTeacherMsg,
        category: 'makeup',
        targetTab: 'overview',
        readByUserIds: [],
        createdAt: nowIso,
      });

      assignedCount += 1;
      assignments.push({
        date: dateIso,
        studentId: cls.studentId,
        studentName: cls.studentName,
        courseTitle: cls.courseTitle,
        timeSlot: cls.timeSlot,
        assigned: true,
        approvalStatus: 'Pending Approval',
        proposedOffsetMinutes: chosenOffsetMinutes,
        proposedTimeSlot,
        proposedDate: proposedDateIso,
        substituteTeacherId: chosen.id,
        substituteTeacherName: chosen.fullName,
        makeUpId: makeUpRec.id,
      });
    }
  }

  if (db.directMessages.length > 5000) {
    db.directMessages = db.directMessages.slice(-5000);
  }

  const summaryText =
    assignments.length === 0
      ? 'No classes scheduled on selected leave date(s).'
      : notifyMode === 'admin-approval-first'
        ? `${assignedCount} substitute proposal(s) queued for Admin / Coordinator / Manager approval${unassignedCount > 0 ? ` (${unassignedCount} slot needs manual coverage)` : ''}.`
        : `${assignedCount} substitute proposal(s) sent to Student & Parent for approval${unassignedCount > 0 ? ` (${unassignedCount} slot had no free teacher)` : ''}.`;

  // Admin & Coordinator summary audit notice
  if (assignments.length > 0 && notifyMode === 'direct') {
    db.notifications.unshift({
      id: crypto.randomUUID(),
      recipientRole: 'admin',
      title: `Substitute Approvals Sent for ${params.teacherName}`,
      message: `${params.teacherName} (${params.leaveType}): ${summaryText}`,
      category: 'system',
      targetTab: 'teacher-attendance',
      readByUserIds: [],
      createdAt: nowIso,
    });
    if (origTeacher?.assignedCoordinatorId) {
      db.notifications.unshift({
        id: crypto.randomUUID(),
        recipientRole: 'coordinator',
        recipientUserId: origTeacher.assignedCoordinatorId,
        title: `Substitute Approvals Sent: ${params.teacherName}`,
        message: `${params.teacherName} (${params.leaveType}): ${summaryText}`,
        category: 'system',
        targetTab: 'teacher-attendance',
        readByUserIds: [],
        createdAt: nowIso,
      });
    }
  }

  return {
    affectedStudentIds: Array.from(affectedStudentSet),
    assignedCount,
    unassignedCount,
    assignments,
    summaryText,
  };
}

export function respondToSubstituteApproval(
  db: AcademyDatabase,
  params: {
    makeUpId: string;
    responderUserId: string;
    responderName: string;
    responderRole: 'student' | 'parent' | 'staff' | 'admin';
    decision: 'approve' | 'decline';
    reason?: string;
  }
): {
  ok: boolean;
  error?: string;
  alreadyResolved?: boolean;
  makeUp?: MakeUpClassRecord;
} {
  const idx = db.makeUpClasses.findIndex((m) => m.id === params.makeUpId);
  if (idx === -1) {
    return { ok: false, error: 'Substitute arrangement not found.' };
  }
  const mk = db.makeUpClasses[idx];
  if (mk.approvalStatus === 'Approved' || mk.approvalStatus === 'Declined') {
    return { ok: true, alreadyResolved: true, makeUp: mk };
  }

  const nowIso = new Date().toISOString();
  const linkedParents = db.portalUsers.filter(
    (u) => u.role === 'parent' && u.linkedStudentIds?.includes(mk.studentId)
  );
  const subTeacher = db.portalUsers.find((u) => u.id === mk.teacherId);
  const origTeacher = mk.originalTeacherId
    ? db.portalUsers.find((u) => u.id === mk.originalTeacherId)
    : undefined;

  if (params.decision === 'approve') {
    const updated: MakeUpClassRecord = {
      ...mk,
      status: 'Scheduled',
      approvalStatus: 'Approved',
      approvedByUserId: params.responderUserId,
      approvedByName: params.responderName,
      approvedByRole: params.responderRole,
      approvedAt: nowIso,
    };
    db.makeUpClasses[idx] = updated;

    // Update TeacherClassSessionLog to confirmed substitute
    const logIdx = db.teacherClassLogs.findIndex((l) => l.createdMakeUpId === mk.id);
    if (logIdx >= 0) {
      db.teacherClassLogs[logIdx] = {
        ...db.teacherClassLogs[logIdx],
        status: 'Substituted',
        arrangedAction: 'substitute',
        arrangedNote: `Approved by ${params.responderName} (${params.responderRole}) — confirmed with ${mk.teacherName} on ${mk.makeUpDate} at ${mk.timeSlot}`,
        updatedAt: nowIso,
      };
    }

    const subTimeDisplay = mk.teacherTimeSlot
      ? `${mk.teacherDateIso || mk.makeUpDate} at ${mk.teacherTimeSlot} (${mk.teacherTimezoneLabel || subTeacher?.timezone || 'Teacher Time'})`
      : `${mk.makeUpDate} at ${mk.timeSlot}`;
    const studentTimeDisplay = `${mk.makeUpDate} at ${mk.timeSlot}${mk.studentTimezoneLabel ? ` (${mk.studentTimezoneLabel})` : ''}`;

    // 1) Confirm to Substitute Teacher with student lesson & homework history
    const subMsg = `Substitute Assignment Confirmed (${subTimeDisplay} | Student time: ${studentTimeDisplay}): Approved by ${params.responderName}. Please teach ${mk.studentName} (${mk.courseTitle}) in place of ${mk.originalTeacherName || 'regular teacher'}. Latest Lesson Covered: ${mk.lastLessonSummary || 'Check student portal'} | Previous Homework: ${mk.lastHomeworkSummary || 'None'}`;
    db.notifications.unshift({
      id: crypto.randomUUID(),
      recipientRole: 'teacher',
      recipientUserId: mk.teacherId,
      title: `Substitute Confirmed: ${mk.studentName} (${mk.teacherTimeSlot || mk.timeSlot})`,
      message: subMsg,
      category: 'makeup',
      targetTab: 'timetable',
      readByUserIds: [],
      createdAt: nowIso,
    });
    db.directMessages.push({
      id: crypto.randomUUID(),
      senderId: 'admin',
      senderName: 'Alfurqan Academy Coordination',
      senderRole: 'admin',
      recipientId: mk.teacherId,
      recipientName: mk.teacherName,
      recipientRole: 'teacher',
      studentId: mk.studentId,
      studentName: mk.studentName,
      body: subMsg,
      createdAt: nowIso,
    });

    // 2) Notify Student & Parents + Direct Messages ONLY once confirmed/approved
    const confirmMsg = `Your temporary substitute class with ${mk.teacherName} is confirmed for ${studentTimeDisplay} (${mk.courseTitle}).`;
    db.notifications.unshift({
      id: crypto.randomUUID(),
      recipientRole: 'student',
      recipientUserId: mk.studentId,
      title: `Substitute Class Confirmed (${mk.makeUpDate})`,
      message: confirmMsg,
      category: 'makeup',
      targetTab: 'overview',
      readByUserIds: [],
      createdAt: nowIso,
    });
    db.directMessages.push({
      id: crypto.randomUUID(),
      senderId: 'admin',
      senderName: 'Alfurqan Academy Coordination',
      senderRole: 'admin',
      recipientId: mk.studentId,
      recipientName: mk.studentName,
      recipientRole: 'student',
      studentId: mk.studentId,
      studentName: mk.studentName,
      body: confirmMsg,
      createdAt: nowIso,
    });
    for (const parent of linkedParents) {
      db.notifications.unshift({
        id: crypto.randomUUID(),
        recipientRole: 'parent',
        recipientUserId: parent.id,
        title: `Substitute Confirmed for ${mk.studentName}`,
        message: confirmMsg,
        category: 'makeup',
        targetTab: 'overview',
        readByUserIds: [],
        createdAt: nowIso,
      });
      db.directMessages.push({
        id: crypto.randomUUID(),
        senderId: 'admin',
        senderName: 'Alfurqan Academy Coordination',
        senderRole: 'admin',
        recipientId: parent.id,
        recipientName: parent.fullName,
        recipientRole: 'parent',
        studentId: mk.studentId,
        studentName: mk.studentName,
        body: confirmMsg,
        createdAt: nowIso,
      });
    }

    // 3) Notify Original Teacher & Admin/Coordinator
    if (origTeacher) {
      db.notifications.unshift({
        id: crypto.randomUUID(),
        recipientRole: 'teacher',
        recipientUserId: origTeacher.id,
        title: `Substitute Confirmed: ${mk.studentName}`,
        message: `${params.responderName} approved the substitute arrangement. ${mk.teacherName} is now confirmed for ${mk.studentName} on ${studentTimeDisplay}.`,
        category: 'makeup',
        targetTab: 'overview',
        readByUserIds: [],
        createdAt: nowIso,
      });
    }
    db.notifications.unshift({
      id: crypto.randomUUID(),
      recipientRole: 'admin',
      title: `Substitute Approved: ${mk.studentName}`,
      message: `${params.responderName} (${params.responderRole}) approved ${mk.teacherName} covering ${mk.studentName} on ${studentTimeDisplay}.`,
      category: 'system',
      targetTab: 'teacher-attendance',
      readByUserIds: [],
      createdAt: nowIso,
    });

    return { ok: true, makeUp: updated };
  }

  // Declined flow
  const cleanReason = String(params.reason || '').trim();
  const declined: MakeUpClassRecord = {
    ...mk,
    status: 'Cancelled',
    approvalStatus: 'Declined',
    declinedByUserId: params.responderUserId,
    declinedByRole: params.responderRole,
    declinedAt: nowIso,
    declineReason: cleanReason || 'Declined by student/parent.',
  };
  db.makeUpClasses[idx] = declined;

  const logIdx = db.teacherClassLogs.findIndex((l) => l.createdMakeUpId === mk.id);
  if (logIdx >= 0) {
    db.teacherClassLogs[logIdx] = {
      ...db.teacherClassLogs[logIdx],
      arrangedAction: 'pending',
      arrangedNote: `Substitute (${mk.teacherName}) declined by ${params.responderName}${cleanReason ? `: ${cleanReason}` : ''}. Needs manual make-up or reassignment.`,
      updatedAt: nowIso,
    };
  }

  db.notifications.unshift({
    id: crypto.randomUUID(),
    recipientRole: 'admin',
    title: `Substitute Proposal Declined: ${mk.studentName}`,
    message: `${params.responderName} (${params.responderRole}) declined the substitute proposal (${mk.teacherName} at ${mk.timeSlot} on ${mk.makeUpDate}). Please arrange an alternative time.`,
    category: 'system',
    targetTab: 'teacher-attendance',
    readByUserIds: [],
    createdAt: nowIso,
  });
  if (origTeacher) {
    db.notifications.unshift({
      id: crypto.randomUUID(),
      recipientRole: 'teacher',
      recipientUserId: origTeacher.id,
      title: `Substitute Declined: ${mk.studentName}`,
      message: `${params.responderName} declined the substitute arrangement for ${mk.makeUpDate} (${mk.timeSlot}). Coordination will reschedule a make-up slot.`,
      category: 'makeup',
      targetTab: 'overview',
      readByUserIds: [],
      createdAt: nowIso,
    });
    if (origTeacher.assignedCoordinatorId) {
      db.notifications.unshift({
        id: crypto.randomUUID(),
        recipientRole: 'coordinator',
        recipientUserId: origTeacher.assignedCoordinatorId,
        title: `Substitute Declined: ${mk.studentName}`,
        message: `${params.responderName} declined substitute ${mk.teacherName} on ${mk.makeUpDate} (${mk.timeSlot}). Please follow up.`,
        category: 'system',
        targetTab: 'teacher-attendance',
        readByUserIds: [],
        createdAt: nowIso,
      });
    }
  }

  return { ok: true, makeUp: declined };
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '').replace(/\r?\n/g, ' ');
  if (s.includes(',') || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\n');
}

function matchesPeriodFilter(
  dateStr: string | undefined,
  scope: 'all' | 'year' | 'month',
  year?: string,
  month?: string
): boolean {
  if (scope === 'all') return true;
  const clean = String(dateStr || '').trim();
  if (!clean) return false;
  if (scope === 'month' && month) return clean.startsWith(month);
  if (scope === 'year' && year) return clean.startsWith(year);
  return true;
}

export async function buildDatabaseZipArchive(
  db: AcademyDatabase,
  uploadsDir: string,
  options: { scope: 'all' | 'year' | 'month'; year?: string; month?: string }
): Promise<Buffer> {
  const zip = new JSZip();
  const { scope, year, month } = options;

  const filteredLeads = db.leads.filter((l) => matchesPeriodFilter(l.createdAt, scope, year, month));
  const filteredLogs = db.lessonLogs.filter((l) => matchesPeriodFilter(l.date, scope, year, month));
  const filteredLedger = db.feeLedger.filter((f) => matchesPeriodFilter(f.monthKey, scope, year, month));
  const filteredInvoices = db.invoices.filter((i) =>
    matchesPeriodFilter(i.paidAt || i.createdAt, scope, year, month)
  );
  const filteredPayments = db.payments.filter((p) => matchesPeriodFilter(p.createdAt, scope, year, month));
  const filteredSalaries = db.teacherSalaries.filter((s) => matchesPeriodFilter(s.monthKey, scope, year, month));
  const filteredFinance = db.financeTransactions.filter((t) =>
    matchesPeriodFilter(t.date || t.monthKey, scope, year, month)
  );
  const filteredDonations = (db.donationLedger || []).filter((d) =>
    matchesPeriodFilter(d.date || d.createdAt, scope, year, month)
  );
  const filteredMakeUps = db.makeUpClasses.filter((m) =>
    matchesPeriodFilter(m.makeUpDate || m.createdAt, scope, year, month)
  );
  const filteredTeacherAttendance = (db.teacherAttendanceDays || []).filter((a) =>
    matchesPeriodFilter(a.date, scope, year, month)
  );
  const filteredTeacherSessions = (db.teacherClassLogs || []).filter((s) =>
    matchesPeriodFilter(s.date, scope, year, month)
  );
  const filteredSupport = (db.supportTickets || []).filter((t) =>
    matchesPeriodFilter(t.createdAt, scope, year, month)
  );

  zip.file(
    'manifest.json',
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        scope,
        year: year || null,
        month: month || null,
        counts: {
          users: db.portalUsers.length,
          leads: filteredLeads.length,
          schedules: db.schedules.length,
          lessonLogs: filteredLogs.length,
          feeLedger: filteredLedger.length,
          invoices: filteredInvoices.length,
          payments: filteredPayments.length,
          teacherSalaries: filteredSalaries.length,
          financeTransactions: filteredFinance.length,
          donationLedger: filteredDonations.length,
          teacherAttendanceDays: filteredTeacherAttendance.length,
          supportTickets: filteredSupport.length,
        },
      },
      null,
      2
    )
  );

  zip.file(
    'backup-data.json',
    JSON.stringify(
      scope === 'all'
        ? db
        : {
            leads: filteredLeads,
            portalUsers: db.portalUsers.map((u) => {
              const { passwordSalt: _s, passwordHash: _h, visiblePassword: _v, ...safe } = u;
              return safe;
            }),
            schedules: db.schedules,
            lessonLogs: filteredLogs,
            feeLedger: filteredLedger,
            invoices: filteredInvoices,
            payments: filteredPayments,
            teacherSalaries: filteredSalaries,
            financeTransactions: filteredFinance,
            donationLedger: filteredDonations,
            makeUpClasses: filteredMakeUps,
            teacherAttendanceDays: filteredTeacherAttendance,
            teacherClassLogs: filteredTeacherSessions,
            supportTickets: filteredSupport,
          },
      null,
      2
    )
  );

  zip.file(
    'csv/leads.csv',
    toCsv(
      ['Reference', 'Type', 'Status', 'Name', 'Email', 'Phone', 'Region', 'Course', 'CreatedAt'],
      filteredLeads.map((l) => [
        l.referenceId,
        l.type,
        l.status,
        l.fullName,
        l.email,
        l.phone,
        l.regionOrCountry,
        l.courseTitle || '',
        l.createdAt,
      ])
    )
  );

  zip.file(
    'csv/users.csv',
    toCsv(
      ['ID', 'Role', 'FullName', 'Email', 'Phone', 'Country', 'Timezone', 'Currency', 'FeeLocal', 'Active', 'CreatedAt'],
      db.portalUsers.map((u) => [
        u.id,
        u.role,
        u.fullName,
        u.email,
        u.phone || '',
        u.country || '',
        u.timezone || '',
        u.tuitionCurrency || 'USD',
        u.customMonthlyFeeLocal ?? u.customMonthlyFeeUsd ?? '',
        u.active ? 'Active' : 'Inactive',
        u.createdAt,
      ])
    )
  );

  zip.file(
    'csv/lesson-logs.csv',
    toCsv(
      ['Date', 'Student', 'Teacher', 'Attendance', 'LessonCovered', 'Homework', 'TajweedRating'],
      filteredLogs.map((l) => [
        l.date,
        l.studentName,
        l.teacherName,
        l.attendance,
        l.lessonCovered,
        l.homework,
        l.tajweedRating,
      ])
    )
  );

  zip.file(
    'csv/fee-ledger.csv',
    toCsv(
      ['MonthKey', 'StudentId', 'Status', 'AmountUsd', 'PaymentMethod', 'ReferenceNote', 'PaidAt'],
      filteredLedger.map((r) => [
        r.monthKey,
        r.studentId,
        r.status,
        r.amountUsd,
        r.paymentMethod || '',
        r.referenceNote || '',
        r.paidAt || '',
      ])
    )
  );

  zip.file(
    'csv/invoices.csv',
    toCsv(
      ['InvoiceNumber', 'Student', 'Recipient', 'Email', 'Period', 'Currency', 'FinalUsd', 'FinalLocal', 'Donation', 'Status', 'DueDate', 'PaidAt'],
      filteredInvoices.map((inv) => [
        inv.invoiceNumber,
        inv.studentName,
        inv.recipientName,
        inv.recipientEmail,
        inv.billingMonth,
        inv.currency || 'USD',
        inv.finalAmountUsd,
        inv.finalAmountLocal ?? inv.finalAmountUsd,
        inv.donationAmount || 0,
        inv.status,
        inv.dueDate,
        inv.paidAt || '',
      ])
    )
  );

  zip.file(
    'csv/payments.csv',
    toCsv(
      ['ReferenceId', 'Type', 'Item', 'Payer', 'Email', 'AmountUsd', 'Donation', 'Method', 'Status', 'CreatedAt'],
      filteredPayments.map((p) => [
        p.referenceId,
        p.itemType,
        p.itemTitle,
        p.payerName,
        p.payerEmail,
        p.amountUsd,
        p.donationAmount || 0,
        p.paymentMethod || p.method,
        p.status,
        p.createdAt,
      ])
    )
  );

  zip.file(
    'csv/teacher-salaries.csv',
    toCsv(
      ['Month', 'Teacher', 'Sessions', 'LoggedHours', 'RatePKR', 'BonusPKR', 'DeductionPKR', 'TotalPKR', 'Status', 'PaidAt'],
      filteredSalaries.map((s) => [
        s.monthKey,
        s.teacherName,
        s.attendedSessions,
        s.loggedHours,
        s.hourlyRatePkrSnapshot,
        s.bonusPkr,
        s.deductionPkr,
        s.totalSalaryPkr,
        s.status,
        s.paidAt || '',
      ])
    )
  );

  zip.file(
    'csv/finance-transactions.csv',
    toCsv(
      ['Date', 'Month', 'Type', 'Category', 'Title', 'Currency', 'OriginalAmount', 'AmountPKR', 'Notes'],
      filteredFinance.map((t) => [
        t.date,
        t.monthKey,
        t.type,
        t.category,
        t.title,
        t.originalCurrency,
        t.originalAmount,
        t.amountPkr,
        t.notes || '',
      ])
    )
  );

  zip.file(
    'csv/donations-sadqa.csv',
    toCsv(
      ['Date', 'Type', 'Currency', 'Amount', 'AmountPKR', 'Donor', 'InvoiceNumber', 'PurposeOrRecipient', 'Notes'],
      filteredDonations.map((d) => [
        d.date,
        d.type,
        d.currency,
        d.amount,
        d.amountPkr,
        d.donorName || '',
        d.invoiceNumber || '',
        d.recipientOrPurpose,
        d.notes || '',
      ])
    )
  );

  zip.file(
    'csv/teacher-attendance.csv',
    toCsv(
      ['Date', 'TeacherId', 'Status', 'Reason', 'UpdatedBy', 'UpdatedAt'],
      filteredTeacherAttendance.map((a) => [
        a.date,
        a.teacherId,
        a.status,
        a.reason || '',
        a.updatedBy || '',
        a.updatedAt,
      ])
    )
  );

  zip.file(
    'csv/support-tickets.csv',
    toCsv(
      ['Date', 'User', 'Role', 'Student', 'Topic', 'Subject', 'Status', 'Message'],
      filteredSupport.map((st) => [
        st.createdAt,
        st.userName,
        st.userRole,
        st.studentName || '',
        st.topic,
        st.subject,
        st.status,
        st.message,
      ])
    )
  );

  if (scope === 'all' && fs.existsSync(uploadsDir)) {
    const uploadFiles = fs.readdirSync(uploadsDir);
    for (const fileName of uploadFiles) {
      const fullPath = path.join(uploadsDir, fileName);
      if (fs.statSync(fullPath).isFile()) {
        zip.file(`uploads/${fileName}`, fs.readFileSync(fullPath));
      }
    }
  }

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export function getDatabaseStorageStats(
  db: AcademyDatabase,
  dbFilePath: string,
  uploadsDir: string
) {
  const dbBytes = fs.existsSync(dbFilePath) ? fs.statSync(dbFilePath).size : 0;
  let uploadsBytes = 0;
  let uploadFileCount = 0;
  if (fs.existsSync(uploadsDir)) {
    for (const entry of fs.readdirSync(uploadsDir)) {
      const full = path.join(uploadsDir, entry);
      const st = fs.statSync(full);
      if (st.isFile()) {
        uploadsBytes += st.size;
        uploadFileCount += 1;
      }
    }
  }

  const yearsSet = new Set<string>();
  const collectYear = (val?: string) => {
    const m = /^(\d{4})/.exec(String(val || '').trim());
    if (m) yearsSet.add(m[1]);
  };
  db.lessonLogs.forEach((l) => collectYear(l.date));
  db.invoices.forEach((i) => collectYear(i.createdAt));
  db.payments.forEach((p) => collectYear(p.createdAt));
  db.feeLedger.forEach((f) => collectYear(f.monthKey));
  db.financeTransactions.forEach((t) => collectYear(t.date || t.monthKey));
  (db.donationLedger || []).forEach((d) => collectYear(d.date || d.createdAt));
  db.teacherSalaries.forEach((s) => collectYear(s.monthKey));
  db.leads.forEach((l) => collectYear(l.createdAt));
  (db.teacherAttendanceDays || []).forEach((a) => collectYear(a.date));
  (db.supportTickets || []).forEach((t) => collectYear(t.createdAt));

  return {
    dbBytes,
    uploadsBytes,
    totalBytes: dbBytes + uploadsBytes,
    uploadFileCount,
    availableYears: Array.from(yearsSet).sort((a, b) => b.localeCompare(a)),
    counts: {
      users: db.portalUsers.length,
      leads: db.leads.length,
      schedules: db.schedules.length,
      lessonLogs: db.lessonLogs.length,
      invoices: db.invoices.length,
      payments: db.payments.length,
      feeLedger: db.feeLedger.length,
      financeTransactions: db.financeTransactions.length,
      donationLedger: (db.donationLedger || []).length,
      teacherSalaries: db.teacherSalaries.length,
      teacherAttendanceDays: (db.teacherAttendanceDays || []).length,
      teacherClassLogs: (db.teacherClassLogs || []).length,
      supportTickets: (db.supportTickets || []).length,
      notifications: db.notifications.length,
      blogs: db.blogArticles.length,
      selfPacedCourses: db.selfPacedCourses.length,
      ebooks: db.ebooks.length,
      interactiveCourses: db.interactiveCourses.length,
      videos: db.videos.length,
      featuredTeachers: (db.featuredTeachers || []).length,
      customPages: db.customPages.length,
    },
  };
}

export type ContentPackCategoryKey =
  | 'blogs'
  | 'selfPacedCourses'
  | 'ebooks'
  | 'interactiveCourses'
  | 'videos'
  | 'featuredTeachers'
  | 'customPages';

export type ContentMergeConflictMode = 'skip_existing' | 'update_matching';

export interface ContentPackExportOptions {
  categories?: ContentPackCategoryKey[];
  selectedIds?: Partial<Record<ContentPackCategoryKey, string[]>>;
}

const VALID_UPLOAD_FILENAME_REGEX = /^[a-f0-9-]{8,64}\.(png|jpg|webp|pdf)$/i;

export async function buildContentOnlyZipArchive(
  db: AcademyDatabase,
  uploadsDir: string,
  options: ContentPackExportOptions = {}
): Promise<Buffer> {
  const zip = new JSZip();
  const enabledCats = new Set<ContentPackCategoryKey>(
    Array.isArray(options.categories) && options.categories.length > 0
      ? options.categories
      : [
          'blogs',
          'selfPacedCourses',
          'ebooks',
          'interactiveCourses',
          'videos',
          'featuredTeachers',
          'customPages',
        ]
  );
  const selectedIds = options.selectedIds || {};

  const pickItems = <T extends { id: string }>(cat: ContentPackCategoryKey, items: T[]): T[] => {
    if (!enabledCats.has(cat)) return [];
    const filterList = selectedIds[cat];
    if (Array.isArray(filterList) && filterList.length > 0) {
      const allowed = new Set(filterList.map((id) => String(id)));
      return items.filter((item) => allowed.has(item.id));
    }
    return items;
  };

  const blogArticles = pickItems('blogs', db.blogArticles);
  const blogCategories = enabledCats.has('blogs') ? db.blogCategories : [];
  const selfPacedCourses = pickItems('selfPacedCourses', db.selfPacedCourses);
  const ebooks = pickItems('ebooks', db.ebooks);
  const interactiveCourses = pickItems('interactiveCourses', db.interactiveCourses);
  const videos = pickItems('videos', db.videos);
  const featuredTeachers = pickItems('featuredTeachers', db.featuredTeachers || []);
  const customPages = pickItems('customPages', db.customPages);

  const contentPayload = {
    blogCategories,
    blogArticles,
    selfPacedCourses,
    ebooks,
    interactiveCourses,
    videos,
    featuredTeachers,
    customPages,
  };

  // Bundle only media/PDF files referenced by the exported content items
  const serializedContent = JSON.stringify(contentPayload);
  const referencedUploads = new Set<string>();
  const uploadUrlPattern = /\/api\/uploads\/([a-f0-9-]{8,64}\.(?:png|jpg|webp|pdf))/gi;
  let match: RegExpExecArray | null = null;
  while ((match = uploadUrlPattern.exec(serializedContent)) !== null) {
    const cleanName = path.basename(match[1]);
    if (VALID_UPLOAD_FILENAME_REGEX.test(cleanName)) {
      referencedUploads.add(cleanName);
    }
  }

  let bundledUploadsCount = 0;
  if (referencedUploads.size > 0 && fs.existsSync(uploadsDir)) {
    const resolvedBase = path.resolve(uploadsDir);
    for (const fileName of referencedUploads) {
      const resolvedFile = path.resolve(resolvedBase, fileName);
      if (
        resolvedFile.startsWith(resolvedBase + path.sep) &&
        fs.existsSync(resolvedFile) &&
        fs.statSync(resolvedFile).isFile()
      ) {
        zip.file(`uploads/${fileName}`, fs.readFileSync(resolvedFile));
        bundledUploadsCount += 1;
      }
    }
  }

  zip.file(
    'content-manifest.json',
    JSON.stringify(
      {
        type: 'alfurqan-content-pack',
        version: 1,
        exportedAt: new Date().toISOString(),
        counts: {
          blogCategories: blogCategories.length,
          blogArticles: blogArticles.length,
          selfPacedCourses: selfPacedCourses.length,
          ebooks: ebooks.length,
          interactiveCourses: interactiveCourses.length,
          videos: videos.length,
          featuredTeachers: featuredTeachers.length,
          customPages: customPages.length,
          uploadedFiles: bundledUploadsCount,
        },
      },
      null,
      2
    )
  );

  zip.file('content-data.json', JSON.stringify(contentPayload, null, 2));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export interface ContentMergeResult {
  conflictMode: ContentMergeConflictMode;
  totalAdded: number;
  totalUpdated: number;
  totalSkipped: number;
  uploadedFilesAdded: number;
  breakdown: Record<
    string,
    { added: number; updated: number; skipped: number }
  >;
}

export async function mergeContentPackZipArchive(
  db: AcademyDatabase,
  uploadsDir: string,
  zipBuffer: Buffer,
  conflictMode: ContentMergeConflictMode = 'skip_existing'
): Promise<ContentMergeResult> {
  if (!Buffer.isBuffer(zipBuffer) || zipBuffer.length === 0 || zipBuffer.length > 28 * 1024 * 1024) {
    throw new Error('Content backup ZIP must be between 1 byte and 28 MB.');
  }

  const zip = await JSZip.loadAsync(zipBuffer);
  const manifestEntry = zip.file('content-manifest.json');
  const dataEntry = zip.file('content-data.json');
  if (!manifestEntry || !dataEntry) {
    throw new Error(
      'Invalid Content Pack ZIP. Please select a ZIP created with "Export Content Only".'
    );
  }

  const manifestRaw = await manifestEntry.async('string');
  const manifest = JSON.parse(manifestRaw) as { type?: string; version?: number };
  if (manifest?.type !== 'alfurqan-content-pack') {
    throw new Error(
      'This ZIP is not an Alfurqan Content Pack. Live student/fee data cannot be overwritten here.'
    );
  }

  const dataRaw = await dataEntry.async('string');
  const parsedContent = JSON.parse(dataRaw) as Record<string, unknown>;
  if (!parsedContent || typeof parsedContent !== 'object' || Array.isArray(parsedContent)) {
    throw new Error('Content pack data is malformed.');
  }

  // Safely extract valid referenced upload assets with path-confinement & zip-bomb guard
  const resolvedUploadsBase = path.resolve(uploadsDir);
  if (!fs.existsSync(resolvedUploadsBase)) {
    fs.mkdirSync(resolvedUploadsBase, { recursive: true });
  }

  let uploadedFilesAdded = 0;
  let totalExtractedBytes = 0;
  const maxTotalExtractBytes = 32 * 1024 * 1024;
  const maxSingleFileBytes = 10 * 1024 * 1024;

  for (const [entryPath, zipObj] of Object.entries(zip.files)) {
    if (zipObj.dir || !entryPath.startsWith('uploads/')) continue;
    const relativeName = entryPath.slice('uploads/'.length);
    const safeName = path.basename(relativeName);
    if (safeName !== relativeName || !VALID_UPLOAD_FILENAME_REGEX.test(safeName)) {
      continue;
    }
    const destPath = path.resolve(resolvedUploadsBase, safeName);
    if (!destPath.startsWith(resolvedUploadsBase + path.sep)) {
      continue;
    }
    const fileBuf = await zipObj.async('nodebuffer');
    if (fileBuf.length === 0 || fileBuf.length > maxSingleFileBytes) {
      continue;
    }
    totalExtractedBytes += fileBuf.length;
    if (totalExtractedBytes > maxTotalExtractBytes) {
      throw new Error('Extracted media exceeds maximum allowed 32 MB limit.');
    }
    const alreadyExists = fs.existsSync(destPath);
    if (!alreadyExists || conflictMode === 'update_matching') {
      fs.writeFileSync(destPath, fileBuf);
      if (!alreadyExists) uploadedFilesAdded += 1;
    }
  }

  const breakdown: Record<string, { added: number; updated: number; skipped: number }> = {};

  const mergeArray = <T extends { id: string; slug?: string }>(
    fieldLabel: string,
    targetArr: T[],
    incomingRaw: unknown,
    prependNew: boolean,
    seedKey?: keyof SyncedSeedRegistry
  ) => {
    const stats = { added: 0, updated: 0, skipped: 0 };
    breakdown[fieldLabel] = stats;
    if (!Array.isArray(incomingRaw)) return;

    for (const rawItem of incomingRaw) {
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue;
      const item = rawItem as T;
      if (typeof item.id !== 'string' || !item.id.trim() || item.id.length > 160) continue;

      const itemId = item.id.trim();
      const itemSlug =
        typeof item.slug === 'string' && item.slug.trim() ? item.slug.trim() : '';

      const existingIdx = targetArr.findIndex(
        (existing) =>
          existing.id === itemId ||
          (itemSlug.length > 0 &&
            typeof existing.slug === 'string' &&
            existing.slug.trim() === itemSlug)
      );

      if (existingIdx !== -1) {
        if (conflictMode === 'update_matching') {
          targetArr[existingIdx] = structuredClone({
            ...item,
            id: targetArr[existingIdx].id,
          });
          stats.updated += 1;
        } else {
          stats.skipped += 1;
        }
      } else {
        const cloned = structuredClone(item);
        if (prependNew) {
          targetArr.unshift(cloned);
        } else {
          targetArr.push(cloned);
        }
        stats.added += 1;
        if (seedKey && db.syncedSeedRegistry && !db.syncedSeedRegistry[seedKey].includes(itemId)) {
          db.syncedSeedRegistry[seedKey].push(itemId);
        }
      }
    }
  };

  if (!db.featuredTeachers) db.featuredTeachers = [];
  mergeArray('blogCategories', db.blogCategories, parsedContent.blogCategories, false, 'blogCategories');
  mergeArray('blogArticles', db.blogArticles, parsedContent.blogArticles, true, 'blogArticles');
  mergeArray('selfPacedCourses', db.selfPacedCourses, parsedContent.selfPacedCourses, true, 'selfPacedCourses');
  mergeArray('ebooks', db.ebooks, parsedContent.ebooks, true, 'ebooks');
  mergeArray('interactiveCourses', db.interactiveCourses, parsedContent.interactiveCourses, false, 'interactiveCourses');
  mergeArray('videos', db.videos, parsedContent.videos, true, 'videos');
  mergeArray('featuredTeachers', db.featuredTeachers, parsedContent.featuredTeachers, false, 'featuredTeachers');
  mergeArray('customPages', db.customPages, parsedContent.customPages, true);

  let totalAdded = 0;
  let totalUpdated = 0;
  let totalSkipped = 0;
  for (const s of Object.values(breakdown)) {
    totalAdded += s.added;
    totalUpdated += s.updated;
    totalSkipped += s.skipped;
  }

  return {
    conflictMode,
    totalAdded,
    totalUpdated,
    totalSkipped,
    uploadedFilesAdded,
    breakdown,
  };
}

export function purgePreviousYearData(db: AcademyDatabase, targetYear: string) {
  const prefix = `${targetYear}-`;
  const removed: Record<string, number> = {};

  const filterOut = <T,>(arr: T[], getDate: (item: T) => string | undefined, key: string): T[] => {
    const next = arr.filter((item) => !String(getDate(item) || '').startsWith(prefix));
    removed[key] = arr.length - next.length;
    return next;
  };

  db.lessonLogs = filterOut(db.lessonLogs, (x) => x.date, 'lessonLogs');
  db.invoices = filterOut(db.invoices, (x) => x.paidAt || x.createdAt, 'invoices');
  db.payments = filterOut(db.payments, (x) => x.createdAt, 'payments');
  db.feeLedger = filterOut(db.feeLedger, (x) => x.monthKey, 'feeLedger');
  db.feeReminders = filterOut(db.feeReminders, (x) => x.sentAt, 'feeReminders');
  db.teacherSalaries = filterOut(db.teacherSalaries, (x) => x.monthKey, 'teacherSalaries');
  db.financeTransactions = filterOut(db.financeTransactions, (x) => x.date || x.monthKey, 'financeTransactions');
  db.donationLedger = filterOut(db.donationLedger || [], (x) => x.date || x.createdAt, 'donationLedger');
  db.makeUpClasses = filterOut(db.makeUpClasses, (x) => x.makeUpDate || x.createdAt, 'makeUpClasses');
  db.notifications = filterOut(db.notifications, (x) => x.createdAt, 'notifications');
  db.parentMessages = filterOut(db.parentMessages, (x) => x.createdAt, 'parentMessages');
  db.directMessages = filterOut(db.directMessages, (x) => x.createdAt, 'directMessages');
  db.supervisionReminders = filterOut(db.supervisionReminders, (x) => x.createdAt, 'supervisionReminders');
  db.progressReports = filterOut(db.progressReports, (x) => x.createdAt, 'progressReports');
  db.teacherAttendanceDays = filterOut(db.teacherAttendanceDays || [], (x) => x.date, 'teacherAttendanceDays');
  db.teacherClassLogs = filterOut(db.teacherClassLogs || [], (x) => x.date, 'teacherClassLogs');
  db.teacherLeaveRequests = filterOut(db.teacherLeaveRequests || [], (x) => x.startDate, 'teacherLeaveRequests');
  db.supportTickets = filterOut(db.supportTickets || [], (x) => x.createdAt, 'supportTickets');

  const beforeLeads = db.leads.length;
  db.leads = db.leads.filter((l) => !(l.status === 'archived' && l.createdAt.startsWith(prefix)));
  removed.archivedLeads = beforeLeads - db.leads.length;

  const totalRemoved = Object.values(removed).reduce((a, b) => a + b, 0);
  return { totalRemoved, removed };
}

export interface StudentMeritProfile {
  totalPoints: number;
  attendancePoints: number;
  homeworkPoints: number;
  tajweedPoints: number;
  learningAppPoints: number;
  manualBonusPoints: number;
  tierName: string;
  nextTierName: string | null;
  nextTierThreshold: number;
  progressPercent: number;
  attendedCount: number;
  homeworkCompletedCount: number;
}

export function computeStudentMeritProfile(
  db: AcademyDatabase,
  studentId: string
): StudentMeritProfile {
  const student = db.portalUsers.find((u) => u.id === studentId);
  const logs = db.lessonLogs.filter((l) => l.studentId === studentId);
  const attendedCount = logs.filter(
    (l) => l.attendance === 'Present' || l.attendance === 'Make-Up' || l.attendance === 'Late'
  ).length;
  const homeworkCompletedCount = logs.filter((l) => l.homeworkCompleted).length;
  const highTajweedCount = logs.filter((l) => (l.tajweedRating || 0) >= 4).length;

  const attendancePoints = attendedCount * 5;
  const homeworkPoints = homeworkCompletedCount * 4;
  const tajweedPoints = highTajweedCount * 3;
  const learningAppPoints = Math.floor((student?.interactiveXp || 0) / 10);
  const manualBonusPoints = Math.max(0, Number(student?.meritPoints) || 0);

  const totalPoints =
    attendancePoints + homeworkPoints + tajweedPoints + learningAppPoints + manualBonusPoints;

  const tiers = [
    { name: 'Seedling Learner', threshold: 0 },
    { name: 'Steady Reciter', threshold: 50 },
    { name: 'Tajweed Star', threshold: 150 },
    { name: 'Hifz & Quran Achiever', threshold: 300 },
    { name: 'Alfurqan Gold Scholar', threshold: 600 },
  ];

  let currentIdx = 0;
  for (let i = 0; i < tiers.length; i += 1) {
    if (totalPoints >= tiers[i].threshold) currentIdx = i;
  }
  const currentTier = tiers[currentIdx];
  const nextTier = tiers[currentIdx + 1] || null;
  const nextTierThreshold = nextTier ? nextTier.threshold : currentTier.threshold || 600;
  const progressPercent = nextTier
    ? Math.min(
        100,
        Math.max(
          5,
          Math.round(
            ((totalPoints - currentTier.threshold) /
              Math.max(1, nextTier.threshold - currentTier.threshold)) *
              100
          )
        )
      )
    : 100;

  return {
    totalPoints,
    attendancePoints,
    homeworkPoints,
    tajweedPoints,
    learningAppPoints,
    manualBonusPoints,
    tierName: currentTier.name,
    nextTierName: nextTier ? nextTier.name : null,
    nextTierThreshold,
    progressPercent,
    attendedCount,
    homeworkCompletedCount,
  };
}

export function generateMonthlyTeacherPerformanceReports(
  db: AcademyDatabase,
  monthKey: string,
  opts?: { generatedBy?: string; overwriteExisting?: boolean }
): TeacherMonthlyReportRecord[] {
  const validMonthKey = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)
    ? monthKey
    : new Date().toISOString().slice(0, 7);
  const [yrStr, moStr] = validMonthKey.split('-');
  const yrNum = Number(yrStr);
  const moNum = Number(moStr);
  const monthLabel = new Date(Date.UTC(yrNum, moNum - 1, 15)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  if (!Array.isArray(db.teacherMonthlyReports)) db.teacherMonthlyReports = [];

  const activeTeachers = db.portalUsers.filter((u) => u.role === 'teacher' && u.active);
  const firstDayIso = `${validMonthKey}-01`;
  const daysInMonth = new Date(Date.UTC(yrNum, moNum, 0)).getUTCDate();
  const lastDayIso = `${validMonthKey}-${String(daysInMonth).padStart(2, '0')}`;
  const yearlyCheck = buildTeacherAttendanceView(db, {
    view: 'yearly',
    dateIso: firstDayIso,
  });
  const nowIso = new Date().toISOString();
  const createdOrUpdated: TeacherMonthlyReportRecord[] = [];

  for (const teacher of activeTeachers) {
    const existingIdx = db.teacherMonthlyReports.findIndex(
      (r) => r.teacherId === teacher.id && r.monthKey === validMonthKey
    );
    if (existingIdx >= 0 && !opts?.overwriteExisting) {
      createdOrUpdated.push(db.teacherMonthlyReports[existingIdx]);
      continue;
    }

    const yearlyRow = yearlyCheck.yearlyRows?.find((y) => y.teacherId === teacher.id);
    const monthRow = yearlyRow?.months.find((m) => m.monthKey === validMonthKey);

    const monthClassLogs = (db.teacherClassLogs || []).filter(
      (l) => l.teacherId === teacher.id && l.date.startsWith(validMonthKey)
    );
    const monthLessonLogs = db.lessonLogs.filter(
      (l) => l.teacherId === teacher.id && l.date.startsWith(validMonthKey)
    );
    const assignedStudentsCount = db.portalUsers.filter(
      (u) =>
        u.role === 'student' &&
        u.active &&
        u.studentStatus !== 'left' &&
        u.assignedTeacherId === teacher.id
    ).length;

    const scheduledDays = monthRow?.scheduledDays || 0;
    const presentDays = monthRow?.present || 0;
    const leaveDaysCount = (monthRow?.leave || 0) + (monthRow?.sick || 0);
    const onTimeCount = monthRow?.onTime || monthClassLogs.filter((c) => c.status === 'On Time').length;
    const lateCount = monthRow?.late || monthClassLogs.filter((c) => c.status === 'Late').length;
    const missedCount = monthRow?.missed || monthClassLogs.filter((c) => c.status === 'Missed').length;
    const attendedClassesCount =
      onTimeCount + lateCount + monthClassLogs.filter((c) => c.status === 'Make-Up').length;
    const scheduledClassesCount = Math.max(
      attendedClassesCount + missedCount,
      scheduledDays
    );
    const coPresenceMinutes = monthClassLogs.reduce(
      (sum, c) => sum + (c.withTeacherMinutes || c.actualDurationMinutes || 0),
      0
    );

    const hwLogs = monthLessonLogs.filter((l) => Boolean(l.homework && l.homework.trim()));
    const homeworkTrackedRate =
      monthLessonLogs.length > 0
        ? Math.round((hwLogs.length / monthLessonLogs.length) * 100)
        : attendedClassesCount > 0
          ? 75
          : 100;

    const ratedLogs = monthLessonLogs.filter((l) => typeof l.tajweedRating === 'number' && l.tajweedRating > 0);
    const averageTajweedRating =
      ratedLogs.length > 0
        ? Math.round(
            (ratedLogs.reduce((s, l) => s + l.tajweedRating, 0) / ratedLogs.length) * 10
          ) / 10
        : 4.5;

    const teacherTickets = (db.supportTickets || []).filter(
      (t) =>
        (t.assignedTeacherName?.toLowerCase() === teacher.fullName.toLowerCase() ||
          db.portalUsers.some((u) => u.id === t.studentId && u.assignedTeacherId === teacher.id)) &&
        t.createdAt >= firstDayIso &&
        t.createdAt.slice(0, 10) <= lastDayIso
    );
    const openComplaintsCount = teacherTickets.filter((t) => t.status !== 'Resolved').length;
    const resolvedComplaintsCount = teacherTickets.filter((t) => t.status === 'Resolved').length;

    const attendanceRate =
      scheduledDays > 0 ? Math.min(100, Math.round((presentDays / scheduledDays) * 100)) : 100;
    const punctualityRate =
      attendedClassesCount > 0
        ? Math.min(100, Math.round((onTimeCount / attendedClassesCount) * 100))
        : 100;

    const complaintPenalty = Math.min(20, openComplaintsCount * 6);
    const overallScore = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          attendanceRate * 0.4 +
            punctualityRate * 0.3 +
            (averageTajweedRating / 5) * 20 +
            (homeworkTrackedRate / 100) * 10 -
            complaintPenalty
        )
      )
    );

    const performanceGrade: TeacherMonthlyReportRecord['performanceGrade'] =
      overallScore >= 90
        ? 'Outstanding'
        : overallScore >= 78
          ? 'Very Good'
          : overallScore >= 65
            ? 'Satisfactory'
            : 'Needs Attention';

    const summaryText = `${teacher.fullName} completed ${attendedClassesCount} class(es) with ${assignedStudentsCount} active student(s) in ${monthLabel}. Attendance ${attendanceRate}%, Punctuality ${punctualityRate}%, Avg Student Tajweed ${averageTajweedRating}/5, Co-presence ${coPresenceMinutes}m${
      openComplaintsCount > 0 ? `, ${openComplaintsCount} open support ticket(s)` : ''
    }. Grade: ${performanceGrade} (${overallScore}/100).`;

    const report: TeacherMonthlyReportRecord = {
      id: existingIdx >= 0 ? db.teacherMonthlyReports[existingIdx].id : crypto.randomUUID(),
      monthKey: validMonthKey,
      monthLabel,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      specialty: teacher.specialty,
      assignedStudentsCount,
      scheduledClassesCount,
      attendedClassesCount,
      onTimeCount,
      lateCount,
      missedCount,
      leaveDaysCount,
      coPresenceMinutes,
      homeworkTrackedRate,
      averageTajweedRating,
      openComplaintsCount,
      resolvedComplaintsCount,
      attendanceRate,
      punctualityRate,
      overallScore,
      performanceGrade,
      summaryText,
      generatedBy: opts?.generatedBy || 'Auto Monthly Scheduler',
      generatedAt: nowIso,
    };

    if (existingIdx >= 0) {
      db.teacherMonthlyReports[existingIdx] = report;
    } else {
      db.teacherMonthlyReports.unshift(report);
    }
    createdOrUpdated.push(report);
  }

  return createdOrUpdated;
}
