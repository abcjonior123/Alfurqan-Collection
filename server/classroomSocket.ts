import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import {
  createDefaultRoomTranslationState,
  getTranslationLanguageByCode,
  isTranslationControllerRole,
  type RoomTranslationState,
  type StudentTranslationAssignment,
  type TeacherVoiceBlueprintRecord,
  type TranslationAuditLogEntry,
  type TranslationDirection,
  type TranslationStaffTelemetryPacket,
  type TranslationStudentPacket,
} from '../src/data/translationLanguages.ts';

export interface PortalLiveAlertPayload {
  id: string;
  title: string;
  message: string;
  roomCode?: string;
  category: string;
  kind: 'teacher-joined' | 'student-joined' | 'homework' | 'substitute' | 'info';
  createdAt: string;
}

const portalSocketsByUser = new Map<string, Set<string>>();
const portalSocketsByRole = new Map<string, Set<string>>();

export function emitPortalLiveAlert(
  io: SocketIOServer | null | undefined,
  params: {
    userIds?: string[];
    roles?: string[];
    payload: Omit<PortalLiveAlertPayload, 'id' | 'createdAt'>;
  }
): void {
  if (!io) return;
  const fullPayload: PortalLiveAlertPayload = {
    ...params.payload,
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  const targetSocketIds = new Set<string>();
  for (const uid of params.userIds || []) {
    if (!uid) continue;
    const set = portalSocketsByUser.get(uid);
    if (set) {
      for (const sid of set) targetSocketIds.add(sid);
    }
  }
  for (const role of params.roles || []) {
    if (!role) continue;
    const set = portalSocketsByRole.get(role);
    if (set) {
      for (const sid of set) targetSocketIds.add(sid);
    }
  }
  for (const sid of targetSocketIds) {
    io.to(sid).emit('portal:live-alert', fullPayload);
  }
}

export type ClassroomParticipantRole =
  | 'admin'
  | 'manager'
  | 'coordinator'
  | 'accountant'
  | 'teacher'
  | 'student'
  | 'parent'
  | 'guest';

export interface VerifiedClassroomSession {
  authenticated: boolean;
  role: ClassroomParticipantRole;
  userId?: string;
  fullName?: string;
  deniedReason?: string;
}

export type ClassroomTokenVerifier = (token?: string) => VerifiedClassroomSession;
export type OnTeacherJoinedRoom = (info: {
  roomCode: string;
  userId: string;
  fullName: string;
  joinedAt: string;
}) => void;

export interface ClassroomParticipantLifecycleEvent {
  roomCode: string;
  socketId: string;
  userId?: string;
  name: string;
  role: ClassroomParticipantRole;
  joinedAt: string;
}

export interface ClassroomParticipantLeaveEvent extends ClassroomParticipantLifecycleEvent {
  leftAt: string;
  durationMinutes: number;
  withTeacherMinutes: number;
  teacherUserId?: string;
  teacherName?: string;
}

export interface ClassroomSocketHooks {
  onTeacherJoined?: OnTeacherJoinedRoom;
  onParticipantJoined?: (info: ClassroomParticipantLifecycleEvent) => void;
  onParticipantLeft?: (info: ClassroomParticipantLeaveEvent) => void;
  onMeetingEnded?: (info: { roomCode: string; byName: string }) => void;
  isOpenPersonalRoom?: (roomCode: string) => boolean;
  getRoomPersistedTranslationConfig?: (
    roomCode: string
  ) => Record<
    string,
    {
      enabled: boolean;
      languageCode: string;
      spokenLanguageCode?: string;
      studentName: string;
      assignedBy: string;
      assignedByRole: string;
      updatedAt: string;
    }
  >;
  getRoomTranslationPreferences?: (
    roomCode: string
  ) => {
    teacherSpokenLanguage?: string;
    studentToTeacherEnabled?: boolean;
    teacherTargetLanguageCode?: string;
    updatedBy?: string;
    updatedByRole?: string;
    updatedAt?: string;
  } | null;
  onSaveRoomTranslationPreferences?: (
    roomCode: string,
    prefs: {
      teacherSpokenLanguage: string;
      studentToTeacherEnabled: boolean;
      teacherTargetLanguageCode: string;
      updatedBy: string;
      updatedByRole: string;
      updatedAt: string;
    }
  ) => void;
  getTeacherVoiceBlueprint?: (teacherUserId?: string) => TeacherVoiceBlueprintRecord | null;
  onSaveStudentLanguageConfig?: (
    roomCode: string,
    assignment: StudentTranslationAssignment
  ) => void;
  onTranslationAudit?: (
    entry: Omit<TranslationAuditLogEntry, 'id' | 'createdAt'>
  ) => void;
  processLiveAudioTranslation?: (params: {
    roomCode: string;
    direction?: TranslationDirection;
    speakerName?: string;
    speakerRole?: string;
    teacherName: string;
    teacherUserId?: string;
    sourceLanguageHint?: string;
    audioBase64: string;
    audioMimeType: string;
    targetLanguageCodes: string[];
    voiceBlueprint?: TeacherVoiceBlueprintRecord | null;
  }) => Promise<{
    hasSpeech: boolean;
    packetsByLanguage: Record<string, TranslationStudentPacket>;
    staffTelemetry?: TranslationStaffTelemetryPacket;
  }>;
}

export type AudioModeType = 'studio_broadcast' | 'noise_removal' | 'personalized_isolation' | 'original_sound';

export interface HostClassroomSettings {
  lockMeeting: boolean;
  waitingRoom: boolean;
  allowChat: boolean;
  allowRename: boolean;
  allowUnmute: boolean;
  allowVideo: boolean;
  allowScreenShare: boolean;
  allowWhiteboardDraw: boolean;
  allowRecord: boolean;
}

export interface LiveClassroomParticipant {
  socketId: string;
  userId?: string;
  name: string;
  role: ClassroomParticipantRole;
  isHost: boolean;
  micOn: boolean;
  camOn: boolean;
  handRaised: boolean;
  screenSharing: boolean;
  blurBg: boolean;
  autoFrame: boolean;
  audioMode: AudioModeType;
  statusEmoji?: string;
  joinedAt: string;
}

export interface ClassroomChatMessage {
  id: string;
  senderSocketId: string;
  senderName: string;
  senderRole: ClassroomParticipantRole;
  recipientSocketId?: string; // undefined => Everyone
  recipientName?: string;
  body: string;
  createdAt: string;
}

export interface WhiteboardSyncObject {
  objectId: string;
  payload: Record<string, unknown>;
}

interface PresenceSpan {
  socketId: string;
  role: ClassroomParticipantRole;
  userId?: string;
  name: string;
  joinedMs: number;
  leftMs?: number;
}

interface LiveRoomState {
  roomCode: string;
  startedAt: string;
  participants: Map<string, LiveClassroomParticipant>;
  presenceHistory: PresenceSpan[];
  settings: HostClassroomSettings;
  chat: ClassroomChatMessage[];
  whiteboardObjects: Map<string, Record<string, unknown>>;
  whiteboardOrder: string[];
  whiteboardActive: boolean;
  whiteboardBackground?: string;
  whiteboardActivePage?: number;
  activeAnnotatorCount: number;
  translationState: RoomTranslationState;
}

export interface ActiveUserMeetingSession {
  userId: string;
  socketId: string;
  roomCode: string;
  deviceLabel: string;
  joinedAt: string;
}

const DEFAULT_HOST_SETTINGS: HostClassroomSettings = {
  lockMeeting: false,
  waitingRoom: false,
  allowChat: true,
  allowRename: true,
  allowUnmute: true,
  allowVideo: true,
  allowScreenShare: true,
  allowWhiteboardDraw: true,
  allowRecord: true,
};

const activeRooms = new Map<string, LiveRoomState>();
const activeUserSessions = new Map<string, ActiveUserMeetingSession>();

function getOrCreateRoom(
  roomCode: string,
  hooks?: ClassroomSocketHooks
): LiveRoomState {
  let room = activeRooms.get(roomCode);
  if (!room) {
    // STRICT REQUIREMENT: Real-time Voice Translation ALWAYS starts OFF (masterEnabled: false).
    const translationState = createDefaultRoomTranslationState();
    const savedConfigs = hooks?.getRoomPersistedTranslationConfig?.(roomCode);
    if (savedConfigs) {
      for (const [key, cfg] of Object.entries(savedConfigs)) {
        translationState.studentAssignments[key] = {
          studentKey: key,
          studentUserId: key.startsWith('sock:') ? undefined : key,
          studentName: cfg.studentName,
          enabled: Boolean(cfg.enabled),
          languageCode: getTranslationLanguageByCode(cfg.languageCode).code,
          spokenLanguageCode: cfg.spokenLanguageCode || 'auto',
          assignedBy: cfg.assignedBy,
          assignedByRole: cfg.assignedByRole,
          updatedAt: cfg.updatedAt,
        };
      }
    }
    const roomPrefs = hooks?.getRoomTranslationPreferences?.(roomCode);
    if (roomPrefs) {
      if (roomPrefs.teacherSpokenLanguage) {
        translationState.sourceLanguage =
          roomPrefs.teacherSpokenLanguage === 'auto'
            ? 'auto'
            : getTranslationLanguageByCode(roomPrefs.teacherSpokenLanguage).code;
      }
      if (typeof roomPrefs.studentToTeacherEnabled === 'boolean') {
        translationState.studentToTeacherEnabled = roomPrefs.studentToTeacherEnabled;
      }
      if (roomPrefs.teacherTargetLanguageCode) {
        translationState.teacherTargetLanguageCode = getTranslationLanguageByCode(
          roomPrefs.teacherTargetLanguageCode
        ).code;
      }
      if (roomPrefs.updatedBy) translationState.updatedBy = roomPrefs.updatedBy;
      if (roomPrefs.updatedByRole) translationState.updatedByRole = roomPrefs.updatedByRole;
    }
    room = {
      roomCode,
      startedAt: new Date().toISOString(),
      participants: new Map(),
      presenceHistory: [],
      settings: { ...DEFAULT_HOST_SETTINGS },
      chat: [],
      whiteboardObjects: new Map(),
      whiteboardOrder: [],
      whiteboardActive: false,
      whiteboardBackground: 'ivory',
      whiteboardActivePage: 1,
      activeAnnotatorCount: 0,
      translationState,
    };
    activeRooms.set(roomCode, room);
  }
  return room;
}

function computeCounterpartOverlap(
  room: LiveRoomState,
  targetSocketId: string,
  spanStartMs: number,
  spanEndMs: number,
  counterpartRole: 'teacher' | 'student'
): { overlapMinutes: number; counterpartUserId?: string; counterpartName?: string } {
  if (spanEndMs <= spanStartMs) return { overlapMinutes: 0 };
  const rawSpans = room.presenceHistory
    .filter((s) => s.socketId !== targetSocketId && s.role === counterpartRole)
    .map((s) => ({
      start: Math.max(spanStartMs, s.joinedMs),
      end: Math.min(spanEndMs, s.leftMs ?? spanEndMs),
      userId: s.userId,
      name: s.name,
    }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start);

  if (rawSpans.length === 0) return { overlapMinutes: 0 };

  let totalMs = 0;
  let curStart = rawSpans[0].start;
  let curEnd = rawSpans[0].end;
  for (let i = 1; i < rawSpans.length; i += 1) {
    if (rawSpans[i].start <= curEnd) {
      curEnd = Math.max(curEnd, rawSpans[i].end);
    } else {
      totalMs += curEnd - curStart;
      curStart = rawSpans[i].start;
      curEnd = rawSpans[i].end;
    }
  }
  totalMs += curEnd - curStart;
  const overlapMinutes = totalMs >= 5000 ? Math.max(1, Math.round(totalMs / 60000)) : 0;
  const latest = rawSpans[rawSpans.length - 1];
  return {
    overlapMinutes,
    counterpartUserId: latest.userId,
    counterpartName: latest.name,
  };
}

function serializeRoomState(room: LiveRoomState) {
  return {
    roomCode: room.roomCode,
    startedAt: room.startedAt,
    participants: Array.from(room.participants.values()),
    settings: room.settings,
    chat: room.chat.slice(-120),
    whiteboardObjects: room.whiteboardOrder
      .map((id) => ({ objectId: id, payload: room.whiteboardObjects.get(id) }))
      .filter((item): item is WhiteboardSyncObject => Boolean(item.payload)),
    whiteboardActive: room.whiteboardActive,
    whiteboardBackground: room.whiteboardBackground || 'ivory',
    whiteboardActivePage: room.whiteboardActivePage || 1,
    translationState: room.translationState,
  };
}

export function getLiveRoomsSnapshot(): Array<{
  roomCode: string;
  startedAt: string;
  participantCount: number;
  participants: Array<{ name: string; role: ClassroomParticipantRole; screenSharing: boolean }>;
}> {
  const result: Array<{
    roomCode: string;
    startedAt: string;
    participantCount: number;
    participants: Array<{ name: string; role: ClassroomParticipantRole; screenSharing: boolean }>;
  }> = [];
  for (const room of activeRooms.values()) {
    if (room.participants.size === 0) continue;
    result.push({
      roomCode: room.roomCode,
      startedAt: room.startedAt,
      participantCount: room.participants.size,
      participants: Array.from(room.participants.values()).map((p) => ({
        name: p.name,
        role: p.role,
        screenSharing: p.screenSharing,
      })),
    });
  }
  return result;
}

export function getRoomParticipantCount(roomCode: string): number {
  return activeRooms.get(roomCode)?.participants.size ?? 0;
}

function isSupervisorOrHostRole(role: ClassroomParticipantRole): boolean {
  return role === 'admin' || role === 'manager' || role === 'coordinator' || role === 'teacher';
}

export function attachClassroomSocketServer(
  httpServer: HttpServer,
  verifyToken?: ClassroomTokenVerifier,
  hooksOrTeacherCb?: OnTeacherJoinedRoom | ClassroomSocketHooks
): SocketIOServer {
  const hooks: ClassroomSocketHooks =
    typeof hooksOrTeacherCb === 'function'
      ? { onTeacherJoined: hooksOrTeacherCb }
      : hooksOrTeacherCb || {};

  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    destroyUpgrade: false,
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    maxHttpBufferSize: 5 * 1024 * 1024, // 5MB for whiteboard image uploads
  });

  io.on('connection', (socket: Socket) => {
    let joinedRoomCode: string | null = null;

    const flushParticipantLeave = (
      roomCode: string,
      room: LiveRoomState,
      targetSocketId: string,
      removed: LiveClassroomParticipant
    ) => {
      const leftAt = new Date().toISOString();
      const leftMs = Date.parse(leftAt);
      const joinedMs = Date.parse(removed.joinedAt);
      const span = room.presenceHistory.find(
        (s: PresenceSpan) => s.socketId === targetSocketId && s.leftMs === undefined
      );
      if (span) {
        span.leftMs = leftMs;
      }
      const elapsedMs = Math.max(0, leftMs - joinedMs);
      const durationMinutes = elapsedMs >= 5000 ? Math.max(1, Math.round(elapsedMs / 60000)) : 0;
      const counterpart =
        removed.role === 'teacher'
          ? computeCounterpartOverlap(room, targetSocketId, joinedMs, leftMs, 'student')
          : computeCounterpartOverlap(room, targetSocketId, joinedMs, leftMs, 'teacher');

      if (hooks.onParticipantLeft && durationMinutes > 0) {
        try {
          hooks.onParticipantLeft({
            roomCode,
            socketId: targetSocketId,
            userId: removed.userId,
            name: removed.name,
            role: removed.role,
            joinedAt: removed.joinedAt,
            leftAt,
            durationMinutes,
            withTeacherMinutes: counterpart.overlapMinutes,
            teacherUserId:
              removed.role === 'teacher' ? removed.userId : counterpart.counterpartUserId,
            teacherName:
              removed.role === 'teacher' ? removed.name : counterpart.counterpartName,
          });
        } catch {
          // Keep leave flow resilient
        }
      }
      io.to(roomCode).emit('room:participant-left', {
        socketId: targetSocketId,
        name: removed.name,
        participants: Array.from(room.participants.values()),
      });
    };

    const leaveCurrentRoom = () => {
      if (!joinedRoomCode) return;
      const room = activeRooms.get(joinedRoomCode);
      if (!room) {
        joinedRoomCode = null;
        return;
      }
      const removed = room.participants.get(socket.id);
      room.participants.delete(socket.id);
      socket.leave(joinedRoomCode);

      if (removed?.userId) {
        const tracked = activeUserSessions.get(removed.userId);
        if (tracked && tracked.socketId === socket.id) {
          activeUserSessions.delete(removed.userId);
        }
      }

      if (removed) {
        flushParticipantLeave(joinedRoomCode, room, socket.id, removed);
      }

      if (room.participants.size === 0) {
        // Keep whiteboard state briefly or clean up empty room after 10 min
        const code = joinedRoomCode;
        setTimeout(() => {
          const check = activeRooms.get(code);
          if (check && check.participants.size === 0) {
            activeRooms.delete(code);
          }
        }, 10 * 60 * 1000);
      }
      joinedRoomCode = null;
    };

    socket.on(
      'session:check-active',
      (data: { authToken?: string }) => {
        const verified: VerifiedClassroomSession = verifyToken
          ? verifyToken(typeof data?.authToken === 'string' ? data.authToken : undefined)
          : { authenticated: false, role: 'student' };
        if (!verified.authenticated || !verified.userId) {
          socket.emit('session:active-info', { hasActiveSession: false });
          return;
        }
        const existing = activeUserSessions.get(verified.userId);
        if (existing && existing.socketId !== socket.id && activeRooms.get(existing.roomCode)?.participants.has(existing.socketId)) {
          socket.emit('session:active-info', {
            hasActiveSession: true,
            roomCode: existing.roomCode,
            deviceLabel: existing.deviceLabel,
            joinedAt: existing.joinedAt,
          });
        } else {
          socket.emit('session:active-info', { hasActiveSession: false });
        }
      }
    );

    socket.on(
      'session:switch-here',
      (data: { authToken?: string; targetRoomCode?: string }) => {
        const verified: VerifiedClassroomSession = verifyToken
          ? verifyToken(typeof data?.authToken === 'string' ? data.authToken : undefined)
          : { authenticated: false, role: 'student' };
        if (!verified.authenticated || !verified.userId) return;
        const existing = activeUserSessions.get(verified.userId);
        if (existing && existing.socketId !== socket.id) {
          io.to(existing.socketId).emit('session:switched-away', {
            reason: 'You switched this live class meeting to another device.',
          });
          const oldRoom = activeRooms.get(existing.roomCode);
          if (oldRoom) {
            const oldParticipant = oldRoom.participants.get(existing.socketId);
            oldRoom.participants.delete(existing.socketId);
            const oldSocket = io.sockets.sockets.get(existing.socketId);
            if (oldSocket) {
              oldSocket.leave(existing.roomCode);
            }
            if (oldParticipant) {
              flushParticipantLeave(existing.roomCode, oldRoom, existing.socketId, oldParticipant);
            }
          }
          activeUserSessions.delete(verified.userId);
        }
        socket.emit('session:switch-ready', {
          roomCode: data?.targetRoomCode || existing?.roomCode || '',
        });
      }
    );

    socket.on(
      'room:join',
      (payload: {
        roomCode: string;
        name: string;
        role?: ClassroomParticipantRole;
        authToken?: string;
        userId?: string;
        deviceLabel?: string;
        replaceExistingSession?: boolean;
        micOn?: boolean;
        camOn?: boolean;
        blurBg?: boolean;
        autoFrame?: boolean;
        audioMode?: AudioModeType;
      }) => {
        const roomCode = String(payload?.roomCode || '').trim().slice(0, 80);
        if (!roomCode) return;

        const verified: VerifiedClassroomSession = verifyToken
          ? verifyToken(typeof payload?.authToken === 'string' ? payload.authToken : undefined)
          : { authenticated: false, role: 'student' };

        if (verified.deniedReason) {
          socket.emit('room:join-denied', {
            reason: verified.deniedReason,
          });
          return;
        }

        // Block any attempt to claim a privileged/other role without a verified session
        if (!verified.authenticated) {
          const requestedRole = payload?.role;
          if (requestedRole && requestedRole !== 'student' && requestedRole !== 'guest') {
            socket.emit('room:join-denied', {
              reason:
                'Only Student access is permitted on direct links without signing in. Teachers, Parents, and Staff must sign in with their own account.',
            });
            return;
          }
        } else if (payload?.role && payload.role !== verified.role) {
          socket.emit('room:join-denied', {
            reason: `Your account is locked to the ${verified.role} role and cannot join as ${payload.role}.`,
          });
          return;
        }

        if (joinedRoomCode && joinedRoomCode !== roomCode) {
          leaveCurrentRoom();
        }

        const openRoom = Boolean(hooks.isOpenPersonalRoom?.(roomCode));
        const room = getOrCreateRoom(roomCode, hooks);
        const role: ClassroomParticipantRole = verified.authenticated
          ? verified.role
          : openRoom && payload?.role === 'guest'
            ? 'guest'
            : 'student';
        const isHost = isSupervisorOrHostRole(role);

        if (room.settings.lockMeeting && !isHost) {
          socket.emit('room:join-denied', {
            reason: 'This virtual classroom is currently locked by the host.',
          });
          return;
        }

        const payloadName = String(payload?.name || 'Student').trim().slice(0, 60) || 'Student';
        const cleanName =
          verified.authenticated && verified.fullName ? verified.fullName.slice(0, 60) : payloadName;

        const participant: LiveClassroomParticipant = {
          socketId: socket.id,
          userId: verified.authenticated ? verified.userId : undefined,
          name: cleanName,
          role,
          isHost,
          micOn: room.settings.allowUnmute || isHost ? Boolean(payload.micOn) : false,
          camOn: room.settings.allowVideo || isHost ? Boolean(payload.camOn) : false,
          handRaised: false,
          screenSharing: false,
          blurBg: Boolean(payload.blurBg),
          autoFrame: Boolean(payload.autoFrame),
          audioMode: payload.audioMode || 'personalized_isolation',
          joinedAt: new Date().toISOString(),
        };

        if (verified.authenticated && verified.userId) {
          const priorSession = activeUserSessions.get(verified.userId);
          if (priorSession && priorSession.socketId !== socket.id && payload?.replaceExistingSession) {
            io.to(priorSession.socketId).emit('session:switched-away', {
              reason: 'This live class meeting was switched to another device.',
            });
            const priorRoom = activeRooms.get(priorSession.roomCode);
            if (priorRoom) {
              const priorP = priorRoom.participants.get(priorSession.socketId);
              priorRoom.participants.delete(priorSession.socketId);
              io.sockets.sockets.get(priorSession.socketId)?.leave(priorSession.roomCode);
              if (priorP) {
                flushParticipantLeave(priorSession.roomCode, priorRoom, priorSession.socketId, priorP);
              }
            }
          }
          activeUserSessions.set(verified.userId, {
            userId: verified.userId,
            socketId: socket.id,
            roomCode,
            deviceLabel: String(payload?.deviceLabel || 'Web Studio').slice(0, 60),
            joinedAt: new Date().toISOString(),
          });
        }

        room.participants.set(socket.id, participant);
        if (participant.role === 'student' || participant.role === 'guest') {
          const matchedAssignment =
            (participant.userId &&
              room.translationState.studentAssignments[participant.userId]) ||
            Object.values(room.translationState.studentAssignments).find(
              (a) =>
                a.studentName.trim().toLowerCase() ===
                participant.name.trim().toLowerCase()
            );
          if (matchedAssignment) {
            matchedAssignment.socketId = socket.id;
            matchedAssignment.studentUserId = participant.userId || matchedAssignment.studentUserId;
          }
        }
        room.presenceHistory.push({
          socketId: socket.id,
          role: participant.role,
          userId: participant.userId,
          name: participant.name,
          joinedMs: Date.parse(participant.joinedAt) || Date.now(),
        });
        if (room.presenceHistory.length > 100) {
          room.presenceHistory = room.presenceHistory.slice(-100);
        }
        joinedRoomCode = roomCode;
        socket.join(roomCode);

        // Send full authoritative state to the joining user
        socket.emit('room:state', {
          selfSocketId: socket.id,
          ...serializeRoomState(room),
        });

        // Notify existing participants
        socket.to(roomCode).emit('room:participant-joined', {
          participant,
          participants: Array.from(room.participants.values()),
        });

        if (role === 'teacher' && verified.userId && hooks.onTeacherJoined) {
          try {
            hooks.onTeacherJoined({
              roomCode,
              userId: verified.userId,
              fullName: cleanName,
              joinedAt: participant.joinedAt,
            });
          } catch {
            // Do not interrupt classroom join if attendance hook fails
          }
        }
        if (hooks.onParticipantJoined) {
          try {
            hooks.onParticipantJoined({
              roomCode,
              socketId: socket.id,
              userId: verified.authenticated ? verified.userId : undefined,
              name: cleanName,
              role,
              joinedAt: participant.joinedAt,
            });
          } catch {
            // Keep join resilient
          }
        }
      }
    );

    socket.on('room:leave', () => {
      leaveCurrentRoom();
    });

    socket.on(
      'media:state-change',
      (patch: Partial<Pick<LiveClassroomParticipant, 'micOn' | 'camOn' | 'handRaised' | 'screenSharing' | 'blurBg' | 'autoFrame' | 'audioMode' | 'statusEmoji' | 'name'>>) => {
        if (!joinedRoomCode) return;
        const room = activeRooms.get(joinedRoomCode);
        const participant = room?.participants.get(socket.id);
        if (!room || !participant) return;

        if (typeof patch.micOn === 'boolean') {
          if (patch.micOn && !room.settings.allowUnmute && !participant.isHost && !isSupervisorOrHostRole(participant.role)) {
            socket.emit('room:notice', { message: 'Host has muted participants.' });
            return;
          }
          participant.micOn = patch.micOn;
        }
        if (typeof patch.camOn === 'boolean') {
          if (patch.camOn && !room.settings.allowVideo && !participant.isHost && !isSupervisorOrHostRole(participant.role)) {
            socket.emit('room:notice', { message: 'Host disabled participant video.' });
            return;
          }
          participant.camOn = patch.camOn;
        }
        if (typeof patch.handRaised === 'boolean') participant.handRaised = patch.handRaised;
        if (typeof patch.screenSharing === 'boolean') {
          if (patch.screenSharing && !room.settings.allowScreenShare && !participant.isHost && !isSupervisorOrHostRole(participant.role)) {
            socket.emit('room:notice', { message: 'Screen sharing is restricted by Host.' });
            return;
          }
          participant.screenSharing = patch.screenSharing;
        }
        if (typeof patch.blurBg === 'boolean') participant.blurBg = patch.blurBg;
        if (typeof patch.autoFrame === 'boolean') participant.autoFrame = patch.autoFrame;
        if (patch.audioMode) participant.audioMode = patch.audioMode;
        if (typeof patch.statusEmoji === 'string' || patch.statusEmoji === undefined) {
          if ('statusEmoji' in patch) {
            participant.statusEmoji = patch.statusEmoji ? String(patch.statusEmoji).slice(0, 12) : undefined;
          }
        }
        if (typeof patch.name === 'string' && patch.name.trim()) {
          if (room.settings.allowRename || participant.isHost || isSupervisorOrHostRole(participant.role)) {
            participant.name = patch.name.trim().slice(0, 60);
          }
        }

        io.to(joinedRoomCode).emit('room:participants-updated', {
          participants: Array.from(room.participants.values()),
        });
      }
    );

    // WebRTC Mesh Signaling (Camera/Audio & Screen Share streams)
    socket.on(
      'webrtc:offer',
      (data: { targetSocketId: string; sdp: unknown; streamKind?: 'camera' | 'screen' }) => {
        if (!joinedRoomCode || !data?.targetSocketId) return;
        io.to(data.targetSocketId).emit('webrtc:offer', {
          fromSocketId: socket.id,
          sdp: data.sdp,
          streamKind: data.streamKind || 'camera',
        });
      }
    );

    socket.on(
      'webrtc:answer',
      (data: { targetSocketId: string; sdp: unknown; streamKind?: 'camera' | 'screen' }) => {
        if (!joinedRoomCode || !data?.targetSocketId) return;
        io.to(data.targetSocketId).emit('webrtc:answer', {
          fromSocketId: socket.id,
          sdp: data.sdp,
          streamKind: data.streamKind || 'camera',
        });
      }
    );

    socket.on(
      'webrtc:ice-candidate',
      (data: { targetSocketId: string; candidate: unknown; streamKind?: 'camera' | 'screen' }) => {
        if (!joinedRoomCode || !data?.targetSocketId) return;
        io.to(data.targetSocketId).emit('webrtc:ice-candidate', {
          fromSocketId: socket.id,
          candidate: data.candidate,
          streamKind: data.streamKind || 'camera',
        });
      }
    );

    socket.on('screen:share-state', (data: { active: boolean; streamId?: string; label?: string }) => {
      if (!joinedRoomCode) return;
      const room = activeRooms.get(joinedRoomCode);
      const participant = room?.participants.get(socket.id);
      if (!room || !participant) return;
      if (data.active && !room.settings.allowScreenShare && !participant.isHost && !isSupervisorOrHostRole(participant.role)) {
        return;
      }
      participant.screenSharing = Boolean(data.active);
      io.to(joinedRoomCode).emit('room:participants-updated', {
        participants: Array.from(room.participants.values()),
      });
      socket.to(joinedRoomCode).emit('screen:share-state', {
        socketId: socket.id,
        name: participant.name,
        active: Boolean(data.active),
        streamId: data.streamId,
        label: data.label || `${participant.name}'s Screen`,
      });
    });

    // Chat
    socket.on(
      'chat:send',
      (data: { body: string; recipientSocketId?: string }) => {
        if (!joinedRoomCode) return;
        const room = activeRooms.get(joinedRoomCode);
        const sender = room?.participants.get(socket.id);
        if (!room || !sender) return;
        if (!room.settings.allowChat && !sender.isHost && !isSupervisorOrHostRole(sender.role)) {
          socket.emit('room:notice', { message: 'Chat is paused by Host.' });
          return;
        }
        const body = String(data?.body || '').trim().slice(0, 1200);
        if (!body) return;

        const targetRecipient = data.recipientSocketId
          ? room.participants.get(data.recipientSocketId)
          : undefined;

        const msg: ClassroomChatMessage = {
          id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
          senderSocketId: socket.id,
          senderName: sender.name,
          senderRole: sender.role,
          recipientSocketId: targetRecipient?.socketId,
          recipientName: targetRecipient?.name,
          body,
          createdAt: new Date().toISOString(),
        };
        room.chat.push(msg);
        if (room.chat.length > 200) {
          room.chat = room.chat.slice(-200);
        }

        if (targetRecipient) {
          socket.emit('chat:message', msg);
          if (targetRecipient.socketId !== socket.id) {
            io.to(targetRecipient.socketId).emit('chat:message', msg);
          }
        } else {
          io.to(joinedRoomCode).emit('chat:message', msg);
        }
      }
    );

    // Floating Reactions
    socket.on('reaction:send', (data: { emoji: string }) => {
      if (!joinedRoomCode) return;
      const room = activeRooms.get(joinedRoomCode);
      const sender = room?.participants.get(socket.id);
      if (!room || !sender) return;
      const emoji = String(data?.emoji || '').slice(0, 12);
      if (!emoji) return;
      io.to(joinedRoomCode).emit('reaction:received', {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        socketId: socket.id,
        senderName: sender.name,
        emoji,
      });
    });

    // Host Tools
    socket.on('host:update-settings', (patch: Partial<HostClassroomSettings>) => {
      if (!joinedRoomCode) return;
      const room = activeRooms.get(joinedRoomCode);
      const sender = room?.participants.get(socket.id);
      if (!room || !sender || (!sender.isHost && !isSupervisorOrHostRole(sender.role))) return;
      room.settings = { ...room.settings, ...patch };
      io.to(joinedRoomCode).emit('room:settings-updated', room.settings);
    });

    socket.on('host:mute-all', () => {
      if (!joinedRoomCode) return;
      const room = activeRooms.get(joinedRoomCode);
      const sender = room?.participants.get(socket.id);
      if (!room || !sender || (!sender.isHost && !isSupervisorOrHostRole(sender.role))) return;
      for (const p of room.participants.values()) {
        if (p.socketId !== socket.id && !isSupervisorOrHostRole(p.role)) {
          p.micOn = false;
        }
      }
      io.to(joinedRoomCode).emit('room:force-mute', { byName: sender.name });
      io.to(joinedRoomCode).emit('room:participants-updated', {
        participants: Array.from(room.participants.values()),
      });
    });

    socket.on('host:suspend-activities', () => {
      if (!joinedRoomCode) return;
      const room = activeRooms.get(joinedRoomCode);
      const sender = room?.participants.get(socket.id);
      if (!room || !sender || (!sender.isHost && !isSupervisorOrHostRole(sender.role))) return;
      room.settings = {
        ...room.settings,
        lockMeeting: true,
        allowChat: false,
        allowUnmute: false,
        allowVideo: false,
        allowScreenShare: false,
        allowWhiteboardDraw: false,
      };
      for (const p of room.participants.values()) {
        if (p.socketId !== socket.id && !isSupervisorOrHostRole(p.role)) {
          p.micOn = false;
          p.camOn = false;
          p.screenSharing = false;
        }
      }
      io.to(joinedRoomCode).emit('room:settings-updated', room.settings);
      io.to(joinedRoomCode).emit('room:force-mute', { byName: sender.name });
      io.to(joinedRoomCode).emit('room:participants-updated', {
        participants: Array.from(room.participants.values()),
      });
      io.to(joinedRoomCode).emit('room:notice', {
        message: 'Participant activities suspended by Host.',
      });
    });

    socket.on('host:end-meeting', () => {
      if (!joinedRoomCode) return;
      const room = activeRooms.get(joinedRoomCode);
      const sender = room?.participants.get(socket.id);
      if (!room || !sender || (!sender.isHost && !isSupervisorOrHostRole(sender.role))) return;

      // Flush leave + co-presence duration logs for all remaining active participants before closing room
      const endAtIso = new Date().toISOString();
      const endMs = Date.parse(endAtIso);
      for (const p of room.participants.values()) {
        const span = room.presenceHistory.find(
          (s) => s.socketId === p.socketId && s.leftMs === undefined
        );
        if (span) span.leftMs = endMs;
      }
      for (const p of room.participants.values()) {
        const joinedMs = Date.parse(p.joinedAt);
        const elapsedMs = Math.max(0, endMs - joinedMs);
        const durationMinutes = elapsedMs >= 5000 ? Math.max(1, Math.round(elapsedMs / 60000)) : 0;
        if (durationMinutes > 0 && hooks.onParticipantLeft) {
          const counterpart =
            p.role === 'teacher'
              ? computeCounterpartOverlap(room, p.socketId, joinedMs, endMs, 'student')
              : computeCounterpartOverlap(room, p.socketId, joinedMs, endMs, 'teacher');
          try {
            hooks.onParticipantLeft({
              roomCode: joinedRoomCode,
              socketId: p.socketId,
              userId: p.userId,
              name: p.name,
              role: p.role,
              joinedAt: p.joinedAt,
              leftAt: endAtIso,
              durationMinutes,
              withTeacherMinutes: counterpart.overlapMinutes,
              teacherUserId: p.role === 'teacher' ? p.userId : counterpart.counterpartUserId,
              teacherName: p.role === 'teacher' ? p.name : counterpart.counterpartName,
            });
          } catch {
            // Keep meeting end resilient
          }
        }
      }

      if (hooks.onMeetingEnded) {
        try {
          hooks.onMeetingEnded({ roomCode: joinedRoomCode, byName: sender.name });
        } catch {
          // Keep meeting end resilient
        }
      }

      io.to(joinedRoomCode).emit('room:ended', { byName: sender.name });
      activeRooms.delete(joinedRoomCode);
    });

    // Infinite Whiteboard Real-Time Sync
    socket.on('wb:toggle-board', (data: { active: boolean }) => {
      if (!joinedRoomCode) return;
      const room = activeRooms.get(joinedRoomCode);
      const sender = room?.participants.get(socket.id);
      if (!room || !sender) return;
      if (!room.settings.allowWhiteboardDraw && !sender.isHost && !isSupervisorOrHostRole(sender.role)) {
        return;
      }
      room.whiteboardActive = Boolean(data?.active);
      io.to(joinedRoomCode).emit('wb:board-toggled', { active: room.whiteboardActive });
    });

    socket.on(
      'wb:sync-object',
      (data: { objectId: string; payload: Record<string, unknown>; action: 'add' | 'modify' }) => {
        if (!joinedRoomCode || !data?.objectId || !data?.payload) return;
        const room = activeRooms.get(joinedRoomCode);
        const sender = room?.participants.get(socket.id);
        if (!room || !sender) return;
        if (!room.settings.allowWhiteboardDraw && !sender.isHost && !isSupervisorOrHostRole(sender.role)) {
          return;
        }
        if (!room.whiteboardObjects.has(data.objectId)) {
          room.whiteboardOrder.push(data.objectId);
        }
        room.whiteboardObjects.set(data.objectId, data.payload);
        socket.to(joinedRoomCode).emit('wb:object-synced', {
          objectId: data.objectId,
          payload: data.payload,
          action: data.action,
          senderSocketId: socket.id,
        });
      }
    );

    socket.on('wb:delete-object', (data: { objectId: string }) => {
      if (!joinedRoomCode || !data?.objectId) return;
      const room = activeRooms.get(joinedRoomCode);
      const sender = room?.participants.get(socket.id);
      if (!room || !sender) return;
      if (!room.settings.allowWhiteboardDraw && !sender.isHost && !isSupervisorOrHostRole(sender.role)) {
        return;
      }
      room.whiteboardObjects.delete(data.objectId);
      room.whiteboardOrder = room.whiteboardOrder.filter((id) => id !== data.objectId);
      socket.to(joinedRoomCode).emit('wb:object-deleted', { objectId: data.objectId });
    });

    socket.on('wb:clear', () => {
      if (!joinedRoomCode) return;
      const room = activeRooms.get(joinedRoomCode);
      const sender = room?.participants.get(socket.id);
      if (!room || !sender) return;
      if (!room.settings.allowWhiteboardDraw && !sender.isHost && !isSupervisorOrHostRole(sender.role)) {
        return;
      }
      room.whiteboardObjects.clear();
      room.whiteboardOrder = [];
      io.to(joinedRoomCode).emit('wb:cleared', { byName: sender.name });
    });

    socket.on(
      'wb:laser-move',
      (data: { x: number; y: number; page?: number; active?: boolean }) => {
        if (!joinedRoomCode) return;
        const room = activeRooms.get(joinedRoomCode);
        const sender = room?.participants.get(socket.id);
        if (!room || !sender) return;
        socket.to(joinedRoomCode).emit('wb:laser-moved', {
          socketId: socket.id,
          senderName: sender.name,
          x: Number(data?.x) || 0,
          y: Number(data?.y) || 0,
          page: Number(data?.page) || 1,
          active: data?.active !== false,
        });
      }
    );

    socket.on(
      'wb:board-meta',
      (data: { background?: string; activePage?: number }) => {
        if (!joinedRoomCode) return;
        const room = activeRooms.get(joinedRoomCode);
        const sender = room?.participants.get(socket.id);
        if (!room || !sender) return;
        if (!room.settings.allowWhiteboardDraw && !sender.isHost && !isSupervisorOrHostRole(sender.role)) {
          return;
        }
        if (typeof data?.background === 'string') room.whiteboardBackground = data.background;
        if (typeof data?.activePage === 'number') room.whiteboardActivePage = data.activePage;
        socket.to(joinedRoomCode).emit('wb:board-meta-updated', {
          background: room.whiteboardBackground,
          activePage: room.whiteboardActivePage,
        });
      }
    );

    // -------------------------------------------------------------------------
    // Real-Time Multilingual Voice-Cloned Translation (Strict RBAC + Default OFF)
    // -------------------------------------------------------------------------
    socket.on('translation:set-master', (data: { enabled?: boolean }) => {
      if (!joinedRoomCode) return;
      const room = activeRooms.get(joinedRoomCode);
      const sender = room?.participants.get(socket.id);
      if (!room || !sender) return;

      if (!isTranslationControllerRole(sender.role)) {
        try {
          hooks.onTranslationAudit?.({
            roomCode: joinedRoomCode,
            actorUserId: sender.userId,
            actorName: sender.name,
            actorRole: sender.role,
            action: 'DENIED_STUDENT_ATTEMPT',
            detail: `Unauthorized attempt to toggle live translation (${Boolean(data?.enabled) ? 'ON' : 'OFF'}) rejected.`,
          });
        } catch {
          // Keep resilient
        }
        socket.emit('translation:denied', {
          code: 'FORBIDDEN_ROLE',
          reason:
            'Only Teacher, Admin, Coordinator, or Manager can enable or disable real-time voice translation.',
        });
        return;
      }

      const nextEnabled = Boolean(data?.enabled);
      const nowIso = new Date().toISOString();
      room.translationState.masterEnabled = nextEnabled;
      room.translationState.lastUpdatedAt = nowIso;
      room.translationState.updatedBy = sender.name;
      room.translationState.updatedByRole = sender.role;
      if (sender.role === 'teacher') {
        room.translationState.activeTeacherSocketId = socket.id;
      }

      try {
        hooks.onTranslationAudit?.({
          roomCode: joinedRoomCode,
          actorUserId: sender.userId,
          actorName: sender.name,
          actorRole: sender.role,
          action: nextEnabled ? 'TOGGLE_ON' : 'TOGGLE_OFF',
          detail: `${sender.name} (${sender.role}) switched voice translation ${nextEnabled ? 'ON' : 'OFF'}.`,
        });
      } catch {
        // Keep resilient
      }

      io.to(joinedRoomCode).emit('translation:state-updated', room.translationState);
    });

    socket.on(
      'translation:set-teacher-settings',
      (data: {
        sourceLanguage?: string;
        studentToTeacherEnabled?: boolean;
        teacherTargetLanguageCode?: string;
      }) => {
        if (!joinedRoomCode) return;
        const room = activeRooms.get(joinedRoomCode);
        const sender = room?.participants.get(socket.id);
        if (!room || !sender) return;

        if (!isTranslationControllerRole(sender.role)) {
          try {
            hooks.onTranslationAudit?.({
              roomCode: joinedRoomCode,
              actorUserId: sender.userId,
              actorName: sender.name,
              actorRole: sender.role,
              action: 'DENIED_STUDENT_ATTEMPT',
              detail: 'Unauthorized attempt to modify bidirectional teacher translation settings rejected.',
            });
          } catch {
            // Keep resilient
          }
          socket.emit('translation:denied', {
            code: 'FORBIDDEN_ROLE',
            reason:
              'Only Teacher, Admin, Coordinator, or Manager can configure spoken or teacher-hearing translation languages.',
          });
          return;
        }

        const nowIso = new Date().toISOString();
        if (typeof data?.sourceLanguage === 'string' && data.sourceLanguage.trim()) {
          const cleanSrc = data.sourceLanguage.trim().toLowerCase();
          room.translationState.sourceLanguage =
            cleanSrc === 'auto' ? 'auto' : getTranslationLanguageByCode(cleanSrc).code;
        }
        if (typeof data?.studentToTeacherEnabled === 'boolean') {
          room.translationState.studentToTeacherEnabled = data.studentToTeacherEnabled;
        }
        if (
          typeof data?.teacherTargetLanguageCode === 'string' &&
          data.teacherTargetLanguageCode.trim()
        ) {
          const tgtDef = getTranslationLanguageByCode(data.teacherTargetLanguageCode);
          room.translationState.teacherTargetLanguageCode = tgtDef.code;
          if (tgtDef.isOriginalAudio) {
            room.translationState.studentToTeacherEnabled = false;
          }
        }

        room.translationState.lastUpdatedAt = nowIso;
        room.translationState.updatedBy = sender.name;
        room.translationState.updatedByRole = sender.role;

        try {
          hooks.onSaveRoomTranslationPreferences?.(joinedRoomCode, {
            teacherSpokenLanguage: room.translationState.sourceLanguage,
            studentToTeacherEnabled: room.translationState.studentToTeacherEnabled,
            teacherTargetLanguageCode: room.translationState.teacherTargetLanguageCode,
            updatedBy: sender.name,
            updatedByRole: sender.role,
            updatedAt: nowIso,
          });
          hooks.onTranslationAudit?.({
            roomCode: joinedRoomCode,
            actorUserId: sender.userId,
            actorName: sender.name,
            actorRole: sender.role,
            action:
              typeof data?.studentToTeacherEnabled === 'boolean'
                ? 'TOGGLE_BIDIRECTIONAL'
                : 'ASSIGN_TEACHER_LANGUAGE',
            languageCode: room.translationState.teacherTargetLanguageCode,
            detail: `${sender.name} updated 1-on-1 settings: Teacher Speaks=${room.translationState.sourceLanguage}, Student→Teacher=${
              room.translationState.studentToTeacherEnabled
                ? `ON (${room.translationState.teacherTargetLanguageCode})`
                : 'OFF'
            }.`,
          });
        } catch {
          // Keep resilient
        }

        io.to(joinedRoomCode).emit('translation:state-updated', room.translationState);
      }
    );

    socket.on(
      'translation:assign-student',
      (data: {
        studentKey?: string;
        targetSocketId?: string;
        targetUserId?: string;
        studentName?: string;
        enabled?: boolean;
        languageCode?: string;
        spokenLanguageCode?: string;
      }) => {
        if (!joinedRoomCode) return;
        const room = activeRooms.get(joinedRoomCode);
        const sender = room?.participants.get(socket.id);
        if (!room || !sender) return;

        if (!isTranslationControllerRole(sender.role)) {
          try {
            hooks.onTranslationAudit?.({
              roomCode: joinedRoomCode,
              actorUserId: sender.userId,
              actorName: sender.name,
              actorRole: sender.role,
              action: 'DENIED_STUDENT_ATTEMPT',
              languageCode: String(data?.languageCode || ''),
              detail: 'Unauthorized student/guest attempt to modify translation language rejected.',
            });
          } catch {
            // Keep resilient
          }
          socket.emit('translation:denied', {
            code: 'FORBIDDEN_ROLE',
            reason:
              'Students cannot assign or change translation languages. Ask your teacher or coordinator.',
          });
          return;
        }

        const matchedParticipant = data?.targetSocketId
          ? room.participants.get(data.targetSocketId)
          : data?.targetUserId
            ? Array.from(room.participants.values()).find(
                (p) => p.userId === data.targetUserId
              )
            : undefined;

        const cleanKey =
          String(
            data?.targetUserId ||
              matchedParticipant?.userId ||
              data?.studentKey ||
              (matchedParticipant ? `sock:${matchedParticipant.socketId}` : '') ||
              (data?.targetSocketId ? `sock:${data.targetSocketId}` : '')
          ).trim();
        if (!cleanKey) return;

        const existing = room.translationState.studentAssignments[cleanKey];
        const langDef = getTranslationLanguageByCode(
          data?.languageCode ?? existing?.languageCode
        );
        const rawSpoken =
          typeof data?.spokenLanguageCode === 'string'
            ? data.spokenLanguageCode.trim().toLowerCase()
            : existing?.spokenLanguageCode || 'auto';
        const spokenLanguageCode =
          !rawSpoken || rawSpoken === 'auto'
            ? 'auto'
            : getTranslationLanguageByCode(rawSpoken).code;

        const nowIso = new Date().toISOString();
        const assignedEnabled =
          langDef.isOriginalAudio
            ? false
            : typeof data?.enabled === 'boolean'
              ? data.enabled
              : Boolean(existing?.enabled);

        const assignment: StudentTranslationAssignment = {
          studentKey: cleanKey,
          studentUserId: matchedParticipant?.userId || data?.targetUserId || existing?.studentUserId,
          socketId: matchedParticipant?.socketId || data?.targetSocketId || existing?.socketId,
          studentName:
            matchedParticipant?.name ||
            String(data?.studentName || existing?.studentName || 'Student')
              .trim()
              .slice(0, 60) ||
            'Student',
          enabled: assignedEnabled,
          languageCode: langDef.code,
          spokenLanguageCode,
          assignedBy: sender.name,
          assignedByRole: sender.role,
          updatedAt: nowIso,
        };

        room.translationState.studentAssignments[cleanKey] = assignment;
        room.translationState.lastUpdatedAt = nowIso;
        room.translationState.updatedBy = sender.name;
        room.translationState.updatedByRole = sender.role;

        try {
          hooks.onSaveStudentLanguageConfig?.(joinedRoomCode, assignment);
          hooks.onTranslationAudit?.({
            roomCode: joinedRoomCode,
            actorUserId: sender.userId,
            actorName: sender.name,
            actorRole: sender.role,
            action: 'ASSIGN_STUDENT_LANGUAGE',
            targetStudentId: assignment.studentUserId || cleanKey,
            targetStudentName: assignment.studentName,
            languageCode: assignment.enabled ? assignment.languageCode : 'original',
            detail: `${sender.name} set ${assignment.studentName} -> Hears=${
              assignment.enabled ? `${langDef.label} (${langDef.code})` : 'Original Audio'
            }, Speaks=${spokenLanguageCode}.`,
          });
        } catch {
          // Keep resilient
        }

        io.to(joinedRoomCode).emit('translation:state-updated', room.translationState);
      }
    );

    socket.on(
      'translation:teacher-audio-chunk',
      async (data: { audioBase64?: string; audioMimeType?: string }) => {
        if (!joinedRoomCode || !hooks.processLiveAudioTranslation) return;
        const activeRoomCode = joinedRoomCode;
        const room = activeRooms.get(activeRoomCode);
        const sender = room?.participants.get(socket.id);
        if (!room || !sender) return;

        // Strict RBAC + Default OFF guard: zero processing when translation is OFF
        if (!isTranslationControllerRole(sender.role)) return;
        if (!room.translationState.masterEnabled) return;

        const audioBase64 = String(data?.audioBase64 || '').trim();
        if (!audioBase64 || audioBase64.length > 2_500_000) return;
        const audioMimeType = String(data?.audioMimeType || 'audio/webm').slice(0, 80);

        // Identify joined student-side recipients with active non-original assignments
        const recipients: Array<{
          participant: LiveClassroomParticipant;
          languageCode: string;
        }> = [];

        for (const p of room.participants.values()) {
          if (p.socketId === socket.id) continue;
          if (isTranslationControllerRole(p.role)) continue;
          const assignment =
            (p.userId && room.translationState.studentAssignments[p.userId]) ||
            room.translationState.studentAssignments[`sock:${p.socketId}`] ||
            Object.values(room.translationState.studentAssignments).find(
              (a) =>
                a.socketId === p.socketId ||
                a.studentName.trim().toLowerCase() === p.name.trim().toLowerCase()
            );
          if (assignment && assignment.enabled && assignment.languageCode !== 'original') {
            recipients.push({
              participant: p,
              languageCode: assignment.languageCode,
            });
          }
        }

        const uniqueLangs = Array.from(new Set(recipients.map((r) => r.languageCode)));
        if (uniqueLangs.length === 0) return;

        room.translationState.activeTeacherSocketId = socket.id;
        const voiceBlueprint = hooks.getTeacherVoiceBlueprint?.(sender.userId) ?? null;

        try {
          const result = await hooks.processLiveAudioTranslation({
            roomCode: activeRoomCode,
            direction: 'teacher_to_student',
            speakerName: sender.name,
            speakerRole: sender.role,
            teacherName: sender.name,
            teacherUserId: sender.userId,
            sourceLanguageHint: room.translationState.sourceLanguage || 'auto',
            audioBase64,
            audioMimeType,
            targetLanguageCodes: uniqueLangs,
            voiceBlueprint,
          });

          const freshRoom = activeRooms.get(activeRoomCode);
          if (!freshRoom || !freshRoom.translationState.masterEnabled || !result.hasSpeech) {
            return;
          }

          for (const rec of recipients) {
            const packet = result.packetsByLanguage[rec.languageCode];
            if (packet) {
              io.to(rec.participant.socketId).emit('translation:student-packet', packet);
            }
          }

          if (result.staffTelemetry) {
            for (const p of freshRoom.participants.values()) {
              if (isTranslationControllerRole(p.role)) {
                io.to(p.socketId).emit('translation:staff-telemetry', result.staffTelemetry);
              }
            }
          }
        } catch (err) {
          console.warn(
            `[LiveTranslation] Chunk routing error in ${activeRoomCode}:`,
            err instanceof Error ? err.message : String(err)
          );
        }
      }
    );

    socket.on(
      'translation:student-audio-chunk',
      async (data: { audioBase64?: string; audioMimeType?: string }) => {
        if (!joinedRoomCode || !hooks.processLiveAudioTranslation) return;
        const activeRoomCode = joinedRoomCode;
        const room = activeRooms.get(activeRoomCode);
        const sender = room?.participants.get(socket.id);
        if (!room || !sender) return;

        // Only student/parent/guest speakers trigger student -> teacher dubbing
        if (isTranslationControllerRole(sender.role)) return;
        if (!room.translationState.masterEnabled) return;
        if (!room.translationState.studentToTeacherEnabled) return;

        const targetTeacherLang = room.translationState.teacherTargetLanguageCode;
        if (!targetTeacherLang || targetTeacherLang === 'original') return;

        const audioBase64 = String(data?.audioBase64 || '').trim();
        if (!audioBase64 || audioBase64.length > 2_500_000) return;
        const audioMimeType = String(data?.audioMimeType || 'audio/webm').slice(0, 80);

        const controllerRecipients = Array.from(room.participants.values()).filter(
          (p) => p.socketId !== socket.id && isTranslationControllerRole(p.role)
        );
        if (controllerRecipients.length === 0) return;

        const studentAssignment =
          (sender.userId && room.translationState.studentAssignments[sender.userId]) ||
          room.translationState.studentAssignments[`sock:${sender.socketId}`] ||
          Object.values(room.translationState.studentAssignments).find(
            (a) =>
              a.socketId === sender.socketId ||
              a.studentName.trim().toLowerCase() === sender.name.trim().toLowerCase()
          );

        const primaryTeacher =
          controllerRecipients.find((p) => p.role === 'teacher') || controllerRecipients[0];

        try {
          const result = await hooks.processLiveAudioTranslation({
            roomCode: activeRoomCode,
            direction: 'student_to_teacher',
            speakerName: sender.name,
            speakerRole: sender.role,
            teacherName: primaryTeacher.name,
            sourceLanguageHint: studentAssignment?.spokenLanguageCode || 'auto',
            audioBase64,
            audioMimeType,
            targetLanguageCodes: [targetTeacherLang],
            voiceBlueprint: null,
          });

          const freshRoom = activeRooms.get(activeRoomCode);
          if (
            !freshRoom ||
            !freshRoom.translationState.masterEnabled ||
            !freshRoom.translationState.studentToTeacherEnabled ||
            !result.hasSpeech
          ) {
            return;
          }

          const packet = result.packetsByLanguage[targetTeacherLang];
          if (packet) {
            for (const p of freshRoom.participants.values()) {
              if (isTranslationControllerRole(p.role)) {
                io.to(p.socketId).emit('translation:teacher-packet', packet);
              }
            }
          }

          if (result.staffTelemetry) {
            for (const p of freshRoom.participants.values()) {
              if (isTranslationControllerRole(p.role)) {
                io.to(p.socketId).emit('translation:staff-telemetry', result.staffTelemetry);
              }
            }
          }
        } catch (err) {
          console.warn(
            `[LiveTranslation] Student->Teacher chunk error in ${activeRoomCode}:`,
            err instanceof Error ? err.message : String(err)
          );
        }
      }
    );

    socket.on('portal:subscribe', (data: { authToken?: string }) => {
      const token = String(data?.authToken || '').trim();
      if (!token || !verifyToken) return;
      const verified = verifyToken(token);
      if (!verified.authenticated || !verified.userId) return;
      if (!portalSocketsByUser.has(verified.userId)) {
        portalSocketsByUser.set(verified.userId, new Set());
      }
      portalSocketsByUser.get(verified.userId)!.add(socket.id);
      if (!portalSocketsByRole.has(verified.role)) {
        portalSocketsByRole.set(verified.role, new Set());
      }
      portalSocketsByRole.get(verified.role)!.add(socket.id);
      socket.emit('portal:subscribed', { ok: true, userId: verified.userId, role: verified.role });
    });

    socket.on('disconnect', () => {
      for (const [uid, sids] of portalSocketsByUser.entries()) {
        if (sids.has(socket.id)) {
          sids.delete(socket.id);
          if (sids.size === 0) portalSocketsByUser.delete(uid);
        }
      }
      for (const [role, sids] of portalSocketsByRole.entries()) {
        if (sids.has(socket.id)) {
          sids.delete(socket.id);
          if (sids.size === 0) portalSocketsByRole.delete(role);
        }
      }
      leaveCurrentRoom();
    });
  });

  return io;
}
