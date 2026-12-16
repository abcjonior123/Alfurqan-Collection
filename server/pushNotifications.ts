import crypto from 'crypto';
import type { Server as SocketIOServer } from 'socket.io';
import * as webpushNs from 'web-push';

const webpush =
  (webpushNs as unknown as { default?: typeof webpushNs }).default || webpushNs;
import {
  addDaysToIso,
  classWallTimeToUtcInterval,
  utcMsToZonedParts,
} from '../src/utils/timezoneEngine.ts';
import { emitPortalLiveAlert } from './classroomSocket.ts';
import {
  readDatabase,
  writeDatabase,
  type AcademyDatabase,
  type PortalRole,
  type PushSubscriptionRecord,
  type VapidKeyPairConfig,
} from './store.ts';

export interface WebPushAction {
  action: string;
  title: string;
}

export interface WebPushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  url?: string;
  roomCode?: string;
  role?: string;
  requireInteraction?: boolean;
  renotify?: boolean;
  vibrate?: number[];
  actions?: WebPushAction[];
  actionUrls?: Record<string, string>;
}

let cachedVapid: VapidKeyPairConfig | null = null;
let schedulerHandle: ReturnType<typeof setInterval> | null = null;
let schedulerRunning = false;

function toValidVapidSubject(raw?: string | null): string {
  const fallback = 'mailto:support@myquranschool.com';
  const trimmed = (raw || '').trim();
  if (!trimmed) return fallback;
  const candidate =
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
      ? trimmed
      : `mailto:${trimmed}`;
  try {
    new URL(candidate);
    return candidate;
  } catch {
    return fallback;
  }
}

export function ensureVapidConfig(existingDb?: AcademyDatabase): VapidKeyPairConfig {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = toValidVapidSubject(process.env.VAPID_SUBJECT);

  if (envPublic && envPrivate) {
    try {
      webpush.setVapidDetails(subject, envPublic, envPrivate);
      cachedVapid = {
        publicKey: envPublic,
        privateKey: envPrivate,
        subject,
        createdAt: new Date().toISOString(),
      };
      return cachedVapid;
    } catch (err) {
      cachedVapid = null;
      console.warn(
        '[WebPush] Ignoring invalid VAPID env keys and falling back to generated keys:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  if (cachedVapid) {
    try {
      webpush.setVapidDetails(cachedVapid.subject, cachedVapid.publicKey, cachedVapid.privateKey);
      return cachedVapid;
    } catch {
      cachedVapid = null;
    }
  }

  const db = existingDb || readDatabase();
  if (db.vapidKeys?.publicKey && db.vapidKeys?.privateKey) {
    const validDbSub = toValidVapidSubject(db.vapidKeys.subject || subject);
    try {
      webpush.setVapidDetails(
        validDbSub,
        db.vapidKeys.publicKey,
        db.vapidKeys.privateKey
      );
      cachedVapid = {
        ...db.vapidKeys,
        subject: validDbSub,
      };
      return cachedVapid;
    } catch {
      cachedVapid = null;
    }
  }

  const generated = webpush.generateVAPIDKeys();
  const nextKeys: VapidKeyPairConfig = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject,
    createdAt: new Date().toISOString(),
  };
  db.vapidKeys = nextKeys;
  if (!existingDb) {
    writeDatabase(db);
  }
  cachedVapid = nextKeys;
  webpush.setVapidDetails(subject, nextKeys.publicKey, nextKeys.privateKey);
  return nextKeys;
}

export function getVapidPublicKey(): string {
  return ensureVapidConfig().publicKey;
}

export function upsertPushSubscription(params: {
  userId: string;
  role: 'admin' | PortalRole;
  userName: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  deviceLabel?: string;
  userAgent?: string;
}): PushSubscriptionRecord {
  const db = readDatabase();
  if (!Array.isArray(db.pushSubscriptions)) db.pushSubscriptions = [];
  const nowIso = new Date().toISOString();
  const existingIdx = db.pushSubscriptions.findIndex(
    (s) => s.endpoint === params.endpoint
  );

  const record: PushSubscriptionRecord = {
    id: existingIdx >= 0 ? db.pushSubscriptions[existingIdx].id : crypto.randomUUID(),
    endpoint: params.endpoint,
    keys: {
      p256dh: params.keys.p256dh,
      auth: params.keys.auth,
    },
    userId: params.userId,
    role: params.role,
    userName: params.userName,
    deviceLabel: params.deviceLabel,
    userAgent: params.userAgent,
    createdAt: existingIdx >= 0 ? db.pushSubscriptions[existingIdx].createdAt : nowIso,
    updatedAt: nowIso,
  };

  if (existingIdx >= 0) {
    db.pushSubscriptions[existingIdx] = record;
  } else {
    db.pushSubscriptions.unshift(record);
    if (db.pushSubscriptions.length > 1000) {
      db.pushSubscriptions = db.pushSubscriptions.slice(0, 1000);
    }
  }
  writeDatabase(db);
  return record;
}

export function removePushSubscription(params: {
  endpoint: string;
  userId?: string;
}): boolean {
  const db = readDatabase();
  if (!Array.isArray(db.pushSubscriptions)) return false;
  const before = db.pushSubscriptions.length;
  db.pushSubscriptions = db.pushSubscriptions.filter(
    (s) =>
      !(
        s.endpoint === params.endpoint &&
        (!params.userId || s.userId === params.userId)
      )
  );
  if (db.pushSubscriptions.length !== before) {
    writeDatabase(db);
    return true;
  }
  return false;
}

export function getSubscriptionsForUser(
  userId: string,
  role: 'admin' | PortalRole
): PushSubscriptionRecord[] {
  const db = readDatabase();
  return (db.pushSubscriptions || []).filter(
    (s) => s.userId === userId && s.role === role
  );
}

export async function sendWebPushToRecipients(opts: {
  userIds?: string[];
  roles?: Array<'admin' | PortalRole>;
  endpoints?: string[];
  payload: WebPushPayload;
}): Promise<{ delivered: number; removedStale: number; attempted: number }> {
  const db = readDatabase();
  const subs = Array.isArray(db.pushSubscriptions) ? db.pushSubscriptions : [];
  if (subs.length === 0) {
    return { delivered: 0, removedStale: 0, attempted: 0 };
  }

  const userIdSet = new Set((opts.userIds || []).filter(Boolean));
  const roleSet = new Set((opts.roles || []).filter(Boolean));
  const endpointSet = new Set((opts.endpoints || []).filter(Boolean));

  const seenEndpoints = new Set<string>();
  const targets = subs.filter((s) => {
    if (seenEndpoints.has(s.endpoint)) return false;
    const match =
      endpointSet.has(s.endpoint) ||
      userIdSet.has(s.userId) ||
      roleSet.has(s.role);
    if (match) {
      seenEndpoints.add(s.endpoint);
      return true;
    }
    return false;
  });

  if (targets.length === 0) {
    return { delivered: 0, removedStale: 0, attempted: 0 };
  }

  ensureVapidConfig(db);
  const serializedPayload = JSON.stringify({
    ...opts.payload,
    icon: opts.payload.icon || '/pwa-192x192.png',
    badge: opts.payload.badge || '/pwa-192x192.png',
  });

  const staleEndpoints = new Set<string>();
  let delivered = 0;

  await Promise.allSettled(
    targets.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          serializedPayload,
          {
            TTL: 1800,
            urgency: 'high',
          }
        );
        delivered += 1;
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          staleEndpoints.add(sub.endpoint);
        }
      }
    })
  );

  if (staleEndpoints.size > 0) {
    const freshDb = readDatabase();
    freshDb.pushSubscriptions = (freshDb.pushSubscriptions || []).filter(
      (s) => !staleEndpoints.has(s.endpoint)
    );
    writeDatabase(freshDb);
  }

  return {
    delivered,
    removedStale: staleEndpoints.size,
    attempted: targets.length,
  };
}

export function getLinkedParentIdsForStudent(
  db: AcademyDatabase,
  studentId?: string
): string[] {
  if (!studentId) return [];
  return db.portalUsers
    .filter(
      (u) =>
        u.role === 'parent' &&
        u.active &&
        Array.isArray(u.linkedStudentIds) &&
        u.linkedStudentIds.includes(studentId)
    )
    .map((u) => u.id);
}

export async function notifySupervisorsPush(opts: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  coordinatorId?: string;
  managerId?: string;
}): Promise<void> {
  const db = readDatabase();
  const coordinatorUserIds = opts.coordinatorId
    ? [opts.coordinatorId]
    : db.portalUsers
        .filter((u) => u.role === 'coordinator' && u.active)
        .map((u) => u.id);
  const managerUserIds = opts.managerId
    ? [opts.managerId]
    : db.portalUsers
        .filter((u) => u.role === 'manager' && u.active)
        .map((u) => u.id);

  await sendWebPushToRecipients({
    roles: ['admin'],
    userIds: [...coordinatorUserIds, ...managerUserIds],
    payload: {
      title: opts.title,
      body: opts.body,
      url: opts.url || '/#coordinator',
      tag: opts.tag || `afq-supervision-${Date.now()}`,
      renotify: true,
      actions: [{ action: 'open-portal', title: 'Open Dashboard' }],
      actionUrls: { 'open-portal': opts.url || '/#coordinator' },
    },
  });
}

function resolvePortalHomeHashForRole(role: string): string {
  if (role === 'admin') return '/#admin';
  if (role === 'manager') return '/#manager';
  if (role === 'coordinator') return '/#coordinator';
  if (role === 'accountant') return '/#accountant';
  return '/#portal';
}

export { resolvePortalHomeHashForRole };

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function appendInAppNotificationIfFresh(
  db: AcademyDatabase,
  entry: {
    recipientRole: 'admin' | PortalRole;
    recipientUserId?: string;
    title: string;
    message: string;
    category: 'lead' | 'trial' | 'makeup' | 'fee' | 'homework' | 'message' | 'system';
    targetTab?: string;
  },
  nowIso: string
) {
  db.notifications.unshift({
    id: crypto.randomUUID(),
    ...entry,
    readByUserIds: [],
    createdAt: nowIso,
  });
  if (db.notifications.length > 350) {
    db.notifications = db.notifications.slice(0, 350);
  }
}

export async function dispatchAutomatedClassReminders(
  io?: SocketIOServer | null
): Promise<void> {
  if (schedulerRunning) return;
  schedulerRunning = true;

  try {
    const db = readDatabase();
    if (!db.sentPushReminderKeys) db.sentPushReminderKeys = {};
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    let dbDirty = false;

    // Prune sentPushReminderKeys older than 48 hours to keep database lean
    for (const [key, sentAt] of Object.entries(db.sentPushReminderKeys)) {
      const ts = Date.parse(sentAt);
      if (Number.isNaN(ts) || nowMs - ts > 48 * 3600 * 1000) {
        delete db.sentPushReminderKeys[key];
        dbDirty = true;
      }
    }

    const userById = new Map(db.portalUsers.map((u) => [u.id, u]));
    const todayUtcIso = nowIso.slice(0, 10);
    const candidateDates = [
      addDaysToIso(todayUtcIso, -1),
      todayUtcIso,
      addDaysToIso(todayUtcIso, 1),
    ];

    interface ScheduledOccurrenceCandidate {
      occurrenceKey: string;
      studentId: string;
      studentName: string;
      teacherId: string;
      teacherName: string;
      courseTitle: string;
      utcStartMs: number;
      studentTz: string;
      teacherTz: string;
      roomCode: string;
      isMakeUp: boolean;
    }

    const occurrences: ScheduledOccurrenceCandidate[] = [];

    for (const dateIso of candidateDates) {
      const wdShort = WEEKDAY_SHORT[new Date(`${dateIso}T12:00:00Z`).getUTCDay()];
      for (const sch of db.schedules) {
        if (sch.active === false) continue;
        if (
          !Array.isArray(sch.daysOfWeek) ||
          !sch.daysOfWeek.some((d) =>
            d.trim().toLowerCase().startsWith(wdShort.toLowerCase())
          )
        ) {
          continue;
        }
        const stu = userById.get(sch.studentId);
        const tch = userById.get(sch.teacherId);
        const srcTz = sch.timezoneLabel || stu?.timezone || 'UTC+00:00';
        const tchTz = sch.teacherTimezoneLabel || tch?.timezone || srcTz;
        const interval = classWallTimeToUtcInterval(
          dateIso,
          sch.timeSlot,
          sch.durationMinutes || 30,
          srcTz
        );
        if (!interval) continue;

        const roomCode =
          stu?.permanentMeetingCode ||
          tch?.personalMeetingCode ||
          sch.meetingLink.replace(/^#classroom\//, '') ||
          'afq-room';

        occurrences.push({
          occurrenceKey: `sch-${sch.id}-${dateIso}`,
          studentId: sch.studentId,
          studentName: stu?.fullName || sch.studentName,
          teacherId: sch.teacherId,
          teacherName: tch?.fullName || sch.teacherName,
          courseTitle: sch.courseTitle || '1-on-1 Live Quran Class',
          utcStartMs: interval.startMs,
          studentTz: srcTz,
          teacherTz: tchTz,
          roomCode,
          isMakeUp: false,
        });
      }
    }

    for (const mk of db.makeUpClasses) {
      if (
        mk.status !== 'Scheduled' ||
        mk.approvalStatus === 'Pending Approval' ||
        mk.approvalStatus === 'Declined'
      ) {
        continue;
      }
      const stu = userById.get(mk.studentId);
      const tch = userById.get(mk.teacherId);
      const srcTz = mk.studentTimezoneLabel || stu?.timezone || 'UTC+00:00';
      const tchTz = mk.teacherTimezoneLabel || tch?.timezone || srcTz;
      const interval = classWallTimeToUtcInterval(
        mk.makeUpDate,
        mk.timeSlot,
        mk.durationMinutes || 30,
        srcTz
      );
      if (!interval) continue;

      const roomCode =
        stu?.permanentMeetingCode ||
        tch?.personalMeetingCode ||
        mk.meetingLink.replace(/^#classroom\//, '') ||
        'afq-room';

      occurrences.push({
        occurrenceKey: `mk-${mk.id}`,
        studentId: mk.studentId,
        studentName: stu?.fullName || mk.studentName,
        teacherId: mk.teacherId,
        teacherName: tch?.fullName || mk.teacherName,
        courseTitle: mk.courseTitle || 'Make-Up 1-on-1 Class',
        utcStartMs: interval.startMs,
        studentTz: srcTz,
        teacherTz: tchTz,
        roomCode,
        isMakeUp: true,
      });
    }

    const queuedPushes: Array<{
      userIds: string[];
      payload: WebPushPayload;
    }> = [];

    for (const occ of occurrences) {
      const minsUntilStart = (occ.utcStartMs - nowMs) / 60000;
      if (minsUntilStart < -3 || minsUntilStart > 64) continue;

      const classroomUrl = `/#classroom/${encodeURIComponent(occ.roomCode)}`;
      const studentLocalTime = utcMsToZonedParts(occ.utcStartMs, occ.studentTz).time12;
      const teacherLocalTime = utcMsToZonedParts(occ.utcStartMs, occ.teacherTz).time12;
      const parentIds = getLinkedParentIdsForStudent(db, occ.studentId);
      const familyIds = Array.from(new Set([occ.studentId, ...parentIds].filter(Boolean)));

      // 1. Student & Parent: 1 Hour before class
      if (minsUntilStart > 56 && minsUntilStart <= 62) {
        const key = `${occ.occurrenceKey}:stu-60m`;
        if (!db.sentPushReminderKeys[key]) {
          db.sentPushReminderKeys[key] = nowIso;
          dbDirty = true;
          const title = `Class Reminder in 1 Hour · ${occ.courseTitle}`;
          const body = `${occ.studentName}'s live class with ${occ.teacherName} starts at ${studentLocalTime}. Prepare your Mushaf & study space.`;
          queuedPushes.push({
            userIds: familyIds,
            payload: {
              title,
              body,
              tag: `class-60m-${occ.occurrenceKey}`,
              url: '/#portal',
              roomCode: occ.roomCode,
              actions: [{ action: 'open-portal', title: 'Open Portal' }],
              actionUrls: { 'open-portal': '/#portal' },
            },
          });
          appendInAppNotificationIfFresh(
            db,
            {
              recipientRole: 'student',
              recipientUserId: occ.studentId,
              title,
              message: body,
              category: 'system',
              targetTab: 'overview',
            },
            nowIso
          );
        }
      }

      // 2. Student & Parent: 30 Minutes before class (with quick "Join Class" button)
      if (minsUntilStart > 26 && minsUntilStart <= 32) {
        const key = `${occ.occurrenceKey}:stu-30m`;
        if (!db.sentPushReminderKeys[key]) {
          db.sentPushReminderKeys[key] = nowIso;
          dbDirty = true;
          const title = `Class in 30 Minutes · ${occ.courseTitle}`;
          const body = `Reminder: ${occ.studentName}'s live 1-on-1 class with ${occ.teacherName} starts at ${studentLocalTime}.`;
          queuedPushes.push({
            userIds: familyIds,
            payload: {
              title,
              body,
              tag: `class-30m-${occ.occurrenceKey}`,
              url: classroomUrl,
              roomCode: occ.roomCode,
              renotify: true,
              actions: [
                { action: 'join-class', title: 'Join Class' },
                { action: 'open-portal', title: 'Open Portal' },
              ],
              actionUrls: {
                'join-class': classroomUrl,
                'open-portal': '/#portal',
              },
            },
          });
        }
      }

      // 3. Teacher: 15 Minutes before class (prepare classroom & materials)
      if (minsUntilStart > 12 && minsUntilStart <= 17 && occ.teacherId) {
        const key = `${occ.occurrenceKey}:tch-15m`;
        if (!db.sentPushReminderKeys[key]) {
          db.sentPushReminderKeys[key] = nowIso;
          dbDirty = true;
          const title = `Prepare Classroom (15 Min) · ${occ.studentName}`;
          const body = `Upcoming ${occ.isMakeUp ? 'Make-Up ' : ''}class (${occ.courseTitle}) at ${teacherLocalTime}. Prepare lesson materials & whiteboard.`;
          queuedPushes.push({
            userIds: [occ.teacherId],
            payload: {
              title,
              body,
              tag: `tch-15m-${occ.occurrenceKey}`,
              url: classroomUrl,
              roomCode: occ.roomCode,
              renotify: true,
              actions: [
                { action: 'join-class', title: 'Prepare Room' },
                { action: 'open-portal', title: 'Teacher Portal' },
              ],
              actionUrls: {
                'join-class': classroomUrl,
                'open-portal': '/#portal',
              },
            },
          });
          appendInAppNotificationIfFresh(
            db,
            {
              recipientRole: 'teacher',
              recipientUserId: occ.teacherId,
              title,
              message: body,
              category: 'system',
              targetTab: 'timetable',
            },
            nowIso
          );
        }
      }

      // 4. Student & Parent: Exact Class Start Time
      if (minsUntilStart >= -2 && minsUntilStart <= 2) {
        const key = `${occ.occurrenceKey}:stu-start`;
        if (!db.sentPushReminderKeys[key]) {
          db.sentPushReminderKeys[key] = nowIso;
          dbDirty = true;
          const title = 'Your Live Class is Starting Now! Click to Join.';
          const body = `${occ.teacherName} is scheduled with ${occ.studentName} (${occ.courseTitle}) right now at ${studentLocalTime}.`;
          queuedPushes.push({
            userIds: familyIds,
            payload: {
              title,
              body,
              tag: `class-now-${occ.occurrenceKey}`,
              url: classroomUrl,
              roomCode: occ.roomCode,
              requireInteraction: true,
              renotify: true,
              vibrate: [300, 120, 300, 120, 400],
              actions: [{ action: 'join-class', title: 'Join Class' }],
              actionUrls: { 'join-class': classroomUrl },
            },
          });
          emitPortalLiveAlert(io, {
            userIds: familyIds,
            payload: {
              title,
              message: body,
              roomCode: occ.roomCode,
              category: 'classroom',
              kind: 'info',
            },
          });
        }
      }
    }

    if (dbDirty) {
      writeDatabase(db);
    }

    for (const item of queuedPushes) {
      await sendWebPushToRecipients({
        userIds: item.userIds,
        payload: item.payload,
      });
    }
  } catch (err) {
    console.warn(
      '[WebPushScheduler] Tick error:',
      err instanceof Error ? err.message : String(err)
    );
  } finally {
    schedulerRunning = false;
  }
}

export function startPushReminderScheduler(getIo: () => SocketIOServer | null): void {
  try {
    ensureVapidConfig();
  } catch (err) {
    console.warn(
      '[WebPushScheduler] VAPID setup failed:',
      err instanceof Error ? err.message : String(err)
    );
  }
  if (schedulerHandle) {
    clearInterval(schedulerHandle);
  }
  // Initial check 12 seconds after startup, then every 60 seconds
  setTimeout(() => {
    void dispatchAutomatedClassReminders(getIo());
  }, 12000);
  schedulerHandle = setInterval(() => {
    void dispatchAutomatedClassReminders(getIo());
  }, 60 * 1000);
}
