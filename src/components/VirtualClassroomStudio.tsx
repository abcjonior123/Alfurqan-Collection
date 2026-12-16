import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Hand,
  Home,
  Languages,
  LayoutGrid,
  Link2,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorOff,
  MonitorUp,
  MoreHorizontal,
  Pause,
  PenTool,
  Play,
  Plus,
  Radio,
  Send,
  Settings,
  ShieldCheck,
  Sliders,
  Smile,
  Sparkles,
  Square,
  Upload,
  User,
  Users,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { ACADEMY_BRAND_NAME, ACADEMY_ICON_URL, ACADEMY_LOGO_URL } from '../data/catalogData';
import {
  createDefaultRoomTranslationState,
  getTranslationLanguageByCode,
  isTranslationControllerRole,
  type RoomTranslationState,
  type TeacherVoiceBlueprintRecord,
  type TranslationStaffTelemetryPacket,
  type TranslationStudentPacket,
} from '../data/translationLanguages';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  clearSavedVoiceBlueprint,
  createProcessedMicStream,
  loadSavedVoiceBlueprint,
  type AudioModeType,
  type BlueprintMatchDiagnostics,
  type ProcessedAudioSession,
  type VoiceBlueprint,
} from '../utils/audioProcessor';
import { computeUpcomingOccurrencesForSchedules } from '../utils/timezoneEngine';
import {
  LiveClassAudioCaptureController,
  type CaptureAgentState,
} from '../utils/liveClassCapture';
import ClassroomSettingsModal, {
  loadStudioPreferences,
  saveStudioPreferences,
  type SettingsTabId,
  type StudioPreferences,
} from './ClassroomSettingsModal';
import ClassroomTranslationPanel from './ClassroomTranslationPanel';
import InfiniteWhiteboard, { type SyncedWhiteboardObject } from './InfiniteWhiteboard';
import PWAInstallPrompt from './PWAInstallPrompt';
import VoiceBlueprintModal from './VoiceBlueprintModal';

interface HubDataResponse {
  ok: boolean;
  authenticated: boolean;
  role?: ClassroomViewerRole;
  canCreateRooms?: boolean;
  user?: {
    id: string;
    role: ClassroomViewerRole;
    fullName: string;
    email?: string;
    phone?: string;
    specialty?: string;
    timezone?: string;
    avatarUrl?: string;
  };
  schedules?: Array<{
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
  makeUpClasses?: Array<{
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
    originalTeacherName?: string;
    studentTimezoneLabel?: string;
    teacherTimeSlot?: string;
    teacherTimezoneLabel?: string;
    approvalStatus?: 'Pending Approval' | 'Approved' | 'Declined';
  }>;
  students?: Array<{ id: string; fullName: string; timezone?: string }>;
  virtualRooms?: Array<{
    id: string;
    roomCode: string;
    title: string;
    studentId?: string;
    studentName?: string;
    teacherId?: string;
    teacherName?: string;
    courseTitle?: string;
  }>;
  liveRooms?: Array<{
    roomCode: string;
    participantCount: number;
  }>;
}

function tuneOpusSdp(sdp?: string): string | undefined {
  if (!sdp) return sdp;
  const opusRtpMatch = /a=rtpmap:(\d+)\s+opus\/48000\/2/i.exec(sdp);
  if (!opusRtpMatch) return sdp;
  const pt = opusRtpMatch[1];
  const desiredParams =
    'maxaveragebitrate=64000;stereo=0;sprop-stereo=0;useinbandfec=1;usedtx=0;cbr=0';
  const fmtpRegex = new RegExp(`a=fmtp:${pt}\\s+([^\\r\\n]+)`, 'i');
  if (fmtpRegex.test(sdp)) {
    return sdp.replace(fmtpRegex, `a=fmtp:${pt} ${desiredParams}`);
  }
  return sdp.replace(
    new RegExp(`(a=rtpmap:${pt}\\s+opus\\/48000\\/2[^\\r\\n]*)`, 'i'),
    `$1\r\na=fmtp:${pt} ${desiredParams}`
  );
}

export type ClassroomViewerRole =
  | 'admin'
  | 'manager'
  | 'coordinator'
  | 'accountant'
  | 'teacher'
  | 'student'
  | 'parent'
  | 'guest';

interface LiveParticipant {
  socketId: string;
  userId?: string;
  name: string;
  role: ClassroomViewerRole;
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

interface HostClassroomSettings {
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

interface ChatMessage {
  id: string;
  senderSocketId: string;
  senderName: string;
  senderRole: ClassroomViewerRole;
  recipientSocketId?: string;
  recipientName?: string;
  body: string;
  createdAt: string;
}

interface FloatingReaction {
  id: string;
  senderName: string;
  emoji: string;
}

interface RoomMetadata {
  roomCode: string;
  title: string;
  studentName?: string;
  studentTimezone?: string;
  teacherName?: string;
  teacherTimezone?: string;
  courseTitle?: string;
  isPermanentStudentRoom?: boolean;
  isOpenPersonalRoom?: boolean;
  isOpenGuestRoom?: boolean;
  activeParticipantsCount?: number;
  schedules?: HubDataResponse['schedules'];
  makeUpClasses?: HubDataResponse['makeUpClasses'];
}

interface LocalRecordingAudioTrack {
  id: string;
  participantName: string;
  url: string;
}

interface LocalRecordingItem {
  id: string;
  title: string;
  url: string;
  durationSec: number;
  createdAt: string;
  audioTracks: LocalRecordingAudioTrack[];
}

interface VirtualClassroomStudioProps {
  initialRoomCode?: string;
  authToken?: string;
  onAuthTokenChange?: (token: string | null, roleKind?: 'admin' | 'portal') => void;
  onExitStudio?: () => void;
  presetViewer?: {
    name: string;
    role: ClassroomViewerRole;
    userId?: string;
  };
}

const DEFAULT_SETTINGS: HostClassroomSettings = {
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

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function StreamVideoElement({
  stream,
  muted = false,
  mirrored = false,
  blur = false,
  autoFrame = false,
  filterCss = '',
  originalRatio = false,
  className = '',
}: {
  stream: MediaStream | null | undefined;
  muted?: boolean;
  mirrored?: boolean;
  blur?: boolean;
  autoFrame?: boolean;
  filterCss?: string;
  originalRatio?: boolean;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== (stream || null)) {
      el.srcObject = stream || null;
    }
  }, [stream]);

  const combinedFilter = [blur ? 'saturate(1.06)' : '', filterCss]
    .filter(Boolean)
    .join(' ');

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={muted}
      className={`w-full h-full ${originalRatio ? 'object-contain' : 'object-cover'} transition-all duration-300 ${
        mirrored ? 'scale-x-[-1]' : ''
      } ${blur ? 'backdrop-blur-md contrast-105' : ''} ${
        autoFrame ? 'scale-[1.08]' : ''
      } ${className}`}
      style={
        blur || combinedFilter
          ? {
              filter: combinedFilter || undefined,
              boxShadow: blur ? 'inset 0 0 36px rgba(11,59,46,0.45)' : undefined,
            }
          : undefined
      }
    />
  );
}

function AudioStreamPlayer({
  stream,
  ducked = false,
  outputVolume = 1.0,
}: {
  stream: MediaStream;
  ducked?: boolean;
  outputVolume?: number;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
  }, [stream]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const baseVol = Math.max(0, Math.min(1, outputVolume));
    el.volume = ducked ? baseVol * 0.05 : baseVol;
  }, [ducked, outputVolume]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
}

function StudioProfileAvatar({
  avatarUrl,
  name,
  className = 'w-8 h-8 rounded-full',
  fallbackToIcon = false,
}: {
  avatarUrl?: string;
  name?: string;
  className?: string;
  fallbackToIcon?: boolean;
}) {
  const [imgBroken, setImgBroken] = useState(false);
  useEffect(() => {
    setImgBroken(false);
  }, [avatarUrl]);

  if (avatarUrl && !imgBroken) {
    return (
      <img
        src={avatarUrl}
        alt={name || ACADEMY_BRAND_NAME}
        referrerPolicy="no-referrer"
        onError={() => setImgBroken(true)}
        className={`${className} object-cover`}
      />
    );
  }
  if (fallbackToIcon) {
    return (
      <img
        src={ACADEMY_ICON_URL}
        alt={name || ACADEMY_BRAND_NAME}
        className={`${className} object-contain p-0.5 bg-white`}
      />
    );
  }
  return (
    <div
      className={`${className} bg-[#0B3B2E] text-[#F5D68E] flex items-center justify-center font-bold`}
    >
      {(name || 'A').charAt(0).toUpperCase()}
    </div>
  );
}

async function compressProfileAvatarFile(file: File): Promise<string> {
  if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
    throw new Error('Please choose a PNG, JPEG, or WebP image file.');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Image file must be under 8 MB.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Could not process selected image.'));
    i.src = dataUrl;
  });
  const targetSize = 256;
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas image processing unavailable.');
  const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const sx = Math.max(0, Math.floor(((img.naturalWidth || img.width) - side) / 2));
  const sy = Math.max(0, Math.floor(((img.naturalHeight || img.height) - side) / 2));
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetSize, targetSize);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export default function VirtualClassroomStudio({
  initialRoomCode,
  authToken,
  onAuthTokenChange,
  onExitStudio,
  presetViewer,
}: VirtualClassroomStudioProps) {
  const { isInstalled, canPromptNative, promptInstall } = usePWAInstall();

  // Studio view mode: 'hub' (Zoom Workplace Home), 'lobby' (Direct Join Gate), 'meeting' (Active Dark Zoom Studio)
  const [viewMode, setViewMode] = useState<'hub' | 'lobby' | 'meeting'>(() =>
    initialRoomCode ? 'lobby' : 'hub'
  );
  const [hubNav, setHubNav] = useState<'home' | 'whiteboards' | 'recordings'>('home');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('general');
  const [studioPrefs, setStudioPrefs] = useState<StudioPreferences>(() =>
    loadStudioPreferences()
  );
  const handleUpdateStudioPrefs = useCallback((patch: Partial<StudioPreferences>) => {
    setStudioPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveStudioPreferences(next);
      return next;
    });
  }, []);
  const [isControlsMinimized, setIsControlsMinimized] = useState(false);
  const [confirmLeaveModalOpen, setConfirmLeaveModalOpen] = useState(false);
  const [hubAppearance, setHubAppearance] = useState<'light' | 'dark' | 'system'>('light');
  const [hubThemeAccent, setHubThemeAccent] = useState<'classic' | 'bloom' | 'agave' | 'rose'>(
    'agave'
  );
  const [joinCodeInput, setJoinCodeInput] = useState(initialRoomCode || '');
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showCreateMeetingModal, setShowCreateMeetingModal] = useState(false);
  const [newMeetingTitle, setNewMeetingTitle] = useState('');
  const [newMeetingAllowGuest, setNewMeetingAllowGuest] = useState(true);
  const [generatedMeetingCode, setGeneratedMeetingCode] = useState('');
  const [isGeneratingMeeting, setIsGeneratingMeeting] = useState(false);
  const [copiedGeneratedLink, setCopiedGeneratedLink] = useState(false);

  // Strict Memory-Only Verified Identity & Role Lock State
  const [localAuthToken, setLocalAuthToken] = useState<string | undefined>(authToken);
  useEffect(() => {
    setLocalAuthToken(authToken);
  }, [authToken]);
  const [isVerifyingIdentity, setIsVerifyingIdentity] = useState<boolean>(
    () => Boolean(authToken) && !presetViewer
  );

  const [verifiedViewer, setVerifiedViewer] = useState<{
    authenticated: boolean;
    role: ClassroomViewerRole;
    userId?: string;
    fullName?: string;
    avatarUrl?: string;
    timezone?: string;
    canJoin: boolean;
    deniedReason?: string;
  }>(() =>
    presetViewer
      ? {
          authenticated: true,
          role: presetViewer.role,
          userId: presetViewer.userId,
          fullName: presetViewer.name,
          canJoin: true,
        }
      : {
          authenticated: false,
          role: 'student',
          canJoin: true,
        }
  );

  // Quick inline sign-in form for Teacher / Parent / Staff opening standalone direct links
  const [showRoleSignIn, setShowRoleSignIn] = useState(false);
  const [signInKind, setSignInKind] = useState<'portal' | 'admin'>('portal');
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [signInError, setSignInError] = useState('');
  const [isSigningInRole, setIsSigningInRole] = useState(false);

  // Room & Viewer Identity
  const [roomCode, setRoomCode] = useState(initialRoomCode || '');
  const [roomMeta, setRoomMeta] = useState<RoomMetadata | null>(null);
  const [displayName, setDisplayName] = useState(presetViewer?.name || '');
  const [viewerRole, setViewerRole] = useState<ClassroomViewerRole>(
    presetViewer?.role || 'student'
  );
  const [viewerUserId, setViewerUserId] = useState<string | undefined>(presetViewer?.userId);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Media Devices & Pre-join / Live Media State
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [blurBg, setBlurBg] = useState(false);
  const [autoFrame, setAutoFrame] = useState(false);
  const [mirrorVideo, setMirrorVideo] = useState(true);
  const canUseProStudioAudio =
    viewerRole === 'teacher' ||
    viewerRole === 'coordinator' ||
    viewerRole === 'manager' ||
    viewerRole === 'admin';
  const [audioMode, setAudioMode] = useState<AudioModeType>(() =>
    presetViewer &&
    (presetViewer.role === 'teacher' ||
      presetViewer.role === 'coordinator' ||
      presetViewer.role === 'manager' ||
      presetViewer.role === 'admin')
      ? 'studio_broadcast'
      : 'noise_removal'
  );
  const hasCustomAudioModeRef = useRef(false);
  const [hubData, setHubData] = useState<HubDataResponse | null>(null);
  const [hubLoading, setHubLoading] = useState(false);
  const [wbMeta, setWbMeta] = useState<{ background?: string; activePage?: number }>({});
  const [activeDeviceSession, setActiveDeviceSession] = useState<{
    hasActiveSession: boolean;
    roomCode?: string;
    deviceLabel?: string;
    joinedAt?: string;
  } | null>(null);
  const [switchedAwayNotice, setSwitchedAwayNotice] = useState<string | null>(null);
  const [bassGainDb, setBassGainDb] = useState<number>(2);
  const [echoAmount, setEchoAmount] = useState<number>(0);
  const [voiceBlueprint, setVoiceBlueprint] = useState<VoiceBlueprint | null>(() =>
    loadSavedVoiceBlueprint()
  );
  const [voiceBlueprintEnabled, setVoiceBlueprintEnabled] = useState<boolean>(() =>
    Boolean(loadSavedVoiceBlueprint())
  );
  const [showBlueprintModal, setShowBlueprintModal] = useState(false);
  const [blueprintDiagnostics, setBlueprintDiagnostics] =
    useState<BlueprintMatchDiagnostics | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([]);
  const [videoInputs, setVideoInputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [selectedCamId, setSelectedCamId] = useState<string>('');

  const [localCamStream, setLocalCamStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const [screenSharePaused, setScreenSharePaused] = useState(false);

  const audioSessionRef = useRef<ProcessedAudioSession | null>(null);
  const localCamStreamRef = useRef<MediaStream | null>(null);
  const localScreenStreamRef = useRef<MediaStream | null>(null);
  const whiteboardCanvasElRef = useRef<HTMLCanvasElement | null>(null);

  // Socket & WebRTC Mesh State
  const socketRef = useRef<Socket | null>(null);
  const [socketInstance, setSocketInstance] = useState<Socket | null>(null);
  const [selfSocketId, setSelfSocketId] = useState<string>('');
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [hostSettings, setHostSettings] = useState<HostClassroomSettings>(DEFAULT_SETTINGS);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatTargetSocketId, setChatTargetSocketId] = useState<string>('');
  const [chatInput, setChatInput] = useState('');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [initialWbObjects, setInitialWbObjects] = useState<SyncedWhiteboardObject[]>([]);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);

  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const screenPeerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const [remoteCamStreams, setRemoteCamStreams] = useState<Record<string, MediaStream>>({});
  const [remoteScreenStreams, setRemoteScreenStreams] = useState<
    Record<string, { stream: MediaStream; name: string }>
  >({});

  // Meeting UI Controls & Sidebars
  const [stageLayout, setStageLayout] = useState<'speaker' | 'gallery' | 'multi-screen'>('speaker');
  const [showWhiteboard, setShowWhiteboard] = useState(false);
  const [annotateOverShare, setAnnotateOverShare] = useState(false);
  const [rightSidebar, setRightSidebar] = useState<
    'none' | 'participants' | 'chat' | 'translation'
  >('none');
  const [openMenu, setOpenMenu] = useState<
    'none' | 'audio' | 'video' | 'react' | 'host' | 'share' | 'more' | 'profile' | 'end'
  >('none');
  const [handRaised, setHandRaised] = useState(false);
  const [myStatusEmoji, setMyStatusEmoji] = useState<string | undefined>(undefined);
  const [meetingNotice, setMeetingNotice] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [nowClock, setNowClock] = useState(() => new Date());

  // Real-Time Multilingual Voice-Cloned Translation State (STRICT DEFAULT: OFF)
  const isTranslationController = isTranslationControllerRole(viewerRole);
  const [translationState, setTranslationState] = useState<RoomTranslationState>(() =>
    createDefaultRoomTranslationState()
  );
  const [serverVoiceBlueprint, setServerVoiceBlueprint] =
    useState<TeacherVoiceBlueprintRecord | null>(null);
  const [translationTelemetry, setTranslationTelemetry] = useState<
    TranslationStaffTelemetryPacket[]
  >([]);
  const [translationDeniedNotice, setTranslationDeniedNotice] = useState<string | null>(null);
  const [activeTranslatedPacket, setActiveTranslatedPacket] =
    useState<TranslationStudentPacket | null>(null);
  const [isDuckingTeacherAudio, setIsDuckingTeacherAudio] = useState(false);
  const translationQueueRef = useRef<TranslationStudentPacket[]>([]);
  const isPlayingDubRef = useRef(false);
  const dubAudioElRef = useRef<HTMLAudioElement | null>(null);
  const captionClearTimerRef = useRef<number | null>(null);
  const [activeTeacherTranslatedPacket, setActiveTeacherTranslatedPacket] =
    useState<TranslationStudentPacket | null>(null);
  const [isDuckingStudentAudio, setIsDuckingStudentAudio] = useState(false);
  const teacherTranslationQueueRef = useRef<TranslationStudentPacket[]>([]);
  const isPlayingTeacherDubRef = useRef(false);
  const teacherDubAudioElRef = useRef<HTMLAudioElement | null>(null);
  const teacherCaptionClearTimerRef = useRef<number | null>(null);

  // Multi-track Recording State (Combined Video + Isolated Participant Audio Stems)
  const [isRecording, setIsRecording] = useState(false);
  const [recordingsList, setRecordingsList] = useState<LocalRecordingItem[]>([]);
  const [latestRecording, setLatestRecording] = useState<LocalRecordingItem | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const trackRecordersRef = useRef<
    Array<{
      recorder: MediaRecorder;
      chunks: Blob[];
      participantName: string;
    }>
  >([]);
  const recAudioCtxRef = useRef<AudioContext | null>(null);
  const recordingStartTsRef = useRef<number>(0);

  // Automatic Live Class AI Transcription & PDF Reporting Agent (DEFAULT: OFF, Controlled by Teacher/Staff)
  const isAuthorizedNotesController =
    viewerRole === 'teacher' ||
    viewerRole === 'admin' ||
    viewerRole === 'coordinator' ||
    viewerRole === 'manager';
  const [aiNotesEnabled, setAiNotesEnabled] = useState(false);
  const [aiCaptureState, setAiCaptureState] = useState<CaptureAgentState>('idle');
  const [aiTemplateOverride, setAiTemplateOverride] = useState<string>('');
  const aiCaptureRef = useRef<LiveClassAudioCaptureController | null>(null);
  const aiParticipantsRef = useRef<Array<{ name: string; role: string; userId?: string }>>([]);
  const aiElapsedSecRef = useRef<number>(0);
  const aiCourseTitleRef = useRef<string>('');
  const aiTemplateRef = useRef<string>('');

  aiParticipantsRef.current = participants.map((p) => ({
    name: p.name,
    role: p.role,
    userId: p.userId,
  }));
  aiElapsedSecRef.current = elapsedSec;
  aiCourseTitleRef.current = roomMeta?.courseTitle || '';
  aiTemplateRef.current = aiTemplateOverride;

  // Sync incoming initialRoomCode prop
  useEffect(() => {
    if (initialRoomCode && initialRoomCode !== roomCode) {
      setRoomCode(initialRoomCode);
      setViewMode('lobby');
    }
  }, [initialRoomCode, roomCode]);

  // Live Clock for Hub + Elapsed Timer for Meeting
  useEffect(() => {
    const iv = window.setInterval(() => {
      setNowClock(new Date());
      if (viewMode === 'meeting') {
        setElapsedSec((prev) => prev + 1);
      }
    }, 1000);
    return () => window.clearInterval(iv);
  }, [viewMode]);

  // Load room metadata & strictly lock viewer identity to authenticated account (or student-only on direct links)
  useEffect(() => {
    let cancelled = false;
    if (localAuthToken && !presetViewer) {
      setIsVerifyingIdentity(true);
    } else {
      setIsVerifyingIdentity(false);
    }
    const targetCode = roomCode || 'personal-hub';
    fetch(`/api/classroom/room/${encodeURIComponent(targetCode)}`, {
      headers: localAuthToken ? { Authorization: `Bearer ${localAuthToken}` } : {},
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.ok) {
          if (roomCode && data.room) {
            setRoomMeta(data.room);
          }
          if (data.viewer?.authenticated && data.viewer.role && !presetViewer) {
            const vRole = data.viewer.role as ClassroomViewerRole;
            const canJoin = data.viewer.canJoinVirtualClassrooms !== false;
            setVerifiedViewer({
              authenticated: true,
              role: vRole,
              userId: data.viewer.userId,
              fullName: data.viewer.fullName,
              avatarUrl: data.viewer.avatarUrl,
              timezone: data.viewer.timezone,
              canJoin,
              deniedReason: data.viewer.deniedReason,
            });
            setViewerRole(vRole);
            setViewerUserId(data.viewer.userId);
            if (data.viewer.fullName) {
              setDisplayName(data.viewer.fullName);
            }
            if (!canJoin && data.viewer.deniedReason) {
              setJoinError(data.viewer.deniedReason);
            } else {
              setJoinError(null);
            }
          } else if (!presetViewer) {
            setVerifiedViewer({
              authenticated: false,
              role: 'student',
              canJoin: true,
            });
            setViewerRole('student');
            setViewerUserId(undefined);
            if (roomCode && data.room?.studentName) {
              setDisplayName((prev) => prev || data.room.studentName);
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsVerifyingIdentity(false);
      });
    return () => {
      cancelled = true;
    };
  }, [roomCode, localAuthToken, presetViewer]);

  // Auto-fetch Hub data (assigned classes, rooms & role permissions) whenever authenticated
  const refreshHubData = useCallback(async () => {
    setHubLoading(true);
    try {
      const res = await fetch('/api/classroom/hub-data', {
        headers: localAuthToken ? { Authorization: `Bearer ${localAuthToken}` } : {},
      });
      const json = (await res.json()) as HubDataResponse;
      if (json?.ok) {
        setHubData(json);
        if (json.authenticated && json.user && !presetViewer) {
          const vRole = json.user.role || json.role || 'student';
          setVerifiedViewer((prev) => ({
            ...prev,
            authenticated: true,
            role: vRole,
            userId: json.user?.id,
            fullName: json.user?.fullName,
            avatarUrl: json.user?.avatarUrl ?? prev.avatarUrl,
            timezone: json.user?.timezone ?? prev.timezone,
            canJoin: prev.canJoin,
          }));
          setViewerRole(vRole);
          setViewerUserId(json.user.id);
          if (json.user.fullName) setDisplayName(json.user.fullName);
        }
      }
    } catch {
      // Ignore network errors cleanly
    } finally {
      setHubLoading(false);
    }
  }, [localAuthToken, presetViewer]);

  const handleSaveStudioProfile = useCallback(
    async (payload: {
      fullName: string;
      phone: string;
      timezone: string;
      specialty: string;
      avatarUrl: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!localAuthToken || !verifiedViewer.authenticated) {
        return { ok: false, error: 'Please sign in first to update your profile.' };
      }
      const endpoint =
        verifiedViewer.role === 'admin' ? '/api/admin/profile' : '/api/portal/profile';
      try {
        const res = await fetch(endpoint, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localAuthToken}`,
          },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          user?: {
            fullName?: string;
            phone?: string;
            timezone?: string;
            specialty?: string;
            avatarUrl?: string;
          };
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Could not update profile.' };
        }
        const u = data.user || payload;
        if (u.fullName) setDisplayName(u.fullName);
        setVerifiedViewer((prev) => ({
          ...prev,
          fullName: u.fullName || prev.fullName,
          avatarUrl: 'avatarUrl' in u ? u.avatarUrl : payload.avatarUrl,
          timezone: u.timezone || prev.timezone,
        }));
        setHubData((prev) =>
          prev?.user
            ? {
                ...prev,
                user: {
                  ...prev.user,
                  fullName: u.fullName || prev.user.fullName,
                  phone: u.phone ?? prev.user.phone,
                  timezone: u.timezone || prev.user.timezone,
                  specialty: u.specialty ?? prev.user.specialty,
                  avatarUrl: 'avatarUrl' in u ? u.avatarUrl : payload.avatarUrl,
                },
              }
            : prev
        );
        void refreshHubData();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error saving profile changes.' };
      }
    },
    [localAuthToken, verifiedViewer.authenticated, verifiedViewer.role, refreshHubData]
  );

  useEffect(() => {
    void refreshHubData();
  }, [refreshHubData]);

  // Pre-join Multi-Device Session Detection (Hub / Lobby)
  useEffect(() => {
    if (!localAuthToken || viewMode === 'meeting') {
      if (viewMode === 'meeting') setActiveDeviceSession(null);
      return;
    }
    const probeSocket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });
    probeSocket.on('connect', () => {
      probeSocket.emit('session:check-active', { authToken: localAuthToken });
    });
    probeSocket.on(
      'session:active-info',
      (info: {
        hasActiveSession: boolean;
        roomCode?: string;
        deviceLabel?: string;
        joinedAt?: string;
      }) => {
        if (info?.hasActiveSession) {
          setActiveDeviceSession(info);
        } else {
          setActiveDeviceSession(null);
        }
      }
    );
    return () => {
      probeSocket.disconnect();
    };
  }, [localAuthToken, viewMode]);

  const handleQuickRoleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignInError('');
    if (!signInPassword) {
      setSignInError('Please enter your password.');
      return;
    }
    if (signInKind === 'portal' && !signInEmail.trim()) {
      setSignInError('Please enter your academy portal email.');
      return;
    }
    setIsSigningInRole(true);
    try {
      const endpoint = signInKind === 'admin' ? '/api/admin/login' : '/api/portal/login';
      const bodyPayload =
        signInKind === 'admin'
          ? { password: signInPassword }
          : { email: signInEmail.trim(), password: signInPassword };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.token) {
        setSignInError(json.error || 'Invalid credentials.');
        return;
      }
      setLocalAuthToken(json.token);
      onAuthTokenChange?.(json.token, signInKind === 'admin' ? 'admin' : 'portal');
      setSignInPassword('');
      setShowRoleSignIn(false);
    } catch {
      setSignInError('Network error while signing in.');
    } finally {
      setIsSigningInRole(false);
    }
  };

  const handleStudioSignOut = () => {
    const prevRole = verifiedViewer.role;
    setLocalAuthToken(undefined);
    onAuthTokenChange?.(null, prevRole === 'admin' ? 'admin' : 'portal');
    setVerifiedViewer({
      authenticated: false,
      role: 'student',
      canJoin: true,
    });
    setViewerRole('student');
    setViewerUserId(undefined);
    setJoinError(null);
  };

  // Enumerate Audio/Video devices once on mount
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((devs) => {
        setAudioInputs(devs.filter((d) => d.kind === 'audioinput'));
        setAudioOutputs(devs.filter((d) => d.kind === 'audiooutput'));
        setVideoInputs(devs.filter((d) => d.kind === 'videoinput'));
      })
      .catch(() => {});
  }, []);

  // Live mic level & Voice Blueprint isolation diagnostics poll
  useEffect(() => {
    const iv = window.setInterval(() => {
      if (audioSessionRef.current && micOn) {
        setMicLevel(audioSessionRef.current.getLevel());
        setBlueprintDiagnostics(audioSessionRef.current.getBlueprintDiagnostics());
      } else {
        setMicLevel(0);
        setBlueprintDiagnostics(null);
      }
    }, 140);
    return () => window.clearInterval(iv);
  }, [micOn]);

  // Enforce role-based audio profile defaults & student restrictions
  useEffect(() => {
    if (!canUseProStudioAudio) {
      if (audioMode === 'studio_broadcast') {
        setAudioMode(
          voiceBlueprint && voiceBlueprintEnabled ? 'personalized_isolation' : 'noise_removal'
        );
      }
    } else if (!hasCustomAudioModeRef.current && audioMode === 'noise_removal') {
      setAudioMode('studio_broadcast');
    }
  }, [canUseProStudioAudio, audioMode, voiceBlueprint, voiceBlueprintEnabled]);

  const handleSelectAudioMode = useCallback(
    (nextMode: AudioModeType) => {
      if (nextMode === 'studio_broadcast' && !canUseProStudioAudio) {
        return;
      }
      hasCustomAudioModeRef.current = true;
      setAudioMode(nextMode);
    },
    [canUseProStudioAudio]
  );

  // Update Audio DSP mode & sliders in real time
  useEffect(() => {
    const safeMode: AudioModeType =
      !canUseProStudioAudio && audioMode === 'studio_broadcast' ? 'noise_removal' : audioMode;
    audioSessionRef.current?.updateMode(safeMode);
    if (viewMode === 'meeting' && socketRef.current) {
      socketRef.current.emit('media:state-change', { audioMode: safeMode });
    }
  }, [audioMode, viewMode, canUseProStudioAudio]);

  useEffect(() => {
    audioSessionRef.current?.updateDsp({
      bassGainDb: canUseProStudioAudio ? bassGainDb : 0,
      echoAmount: canUseProStudioAudio ? echoAmount : 0,
      voiceBlueprintEnabled,
    });
  }, [bassGainDb, echoAmount, voiceBlueprintEnabled, canUseProStudioAudio]);

  const handleSaveVoiceBlueprint = useCallback(
    (bp: VoiceBlueprint) => {
      setVoiceBlueprint(bp);
      setVoiceBlueprintEnabled(true);
      if (audioMode !== 'studio_broadcast' && audioMode !== 'personalized_isolation') {
        hasCustomAudioModeRef.current = true;
        setAudioMode(canUseProStudioAudio ? 'studio_broadcast' : 'personalized_isolation');
      }
      audioSessionRef.current?.setVoiceBlueprint(bp);
      audioSessionRef.current?.updateDsp({ voiceBlueprintEnabled: true });
      setMeetingNotice(
        `Multilingual Voice Blueprint locked (${bp.languagesCovered.join(' · ')}, ${bp.fundamentalHz} Hz).`
      );
      window.setTimeout(() => setMeetingNotice(null), 3800);
    },
    [audioMode, canUseProStudioAudio]
  );

  const handleClearVoiceBlueprint = useCallback(() => {
    clearSavedVoiceBlueprint();
    setVoiceBlueprint(null);
    setVoiceBlueprintEnabled(false);
    audioSessionRef.current?.setVoiceBlueprint(null);
    audioSessionRef.current?.updateDsp({ voiceBlueprintEnabled: false });
    setMeetingNotice('Voice Blueprint cleared.');
    window.setTimeout(() => setMeetingNotice(null), 2500);
  }, []);

  // Helper to acquire / update local camera & processed mic stream
  const startLocalMedia = useCallback(
    async (enableMic: boolean, enableCam: boolean) => {
      try {
        const tracks: MediaStreamTrack[] = [];

        if (enableMic) {
          const safeMode: AudioModeType =
            !canUseProStudioAudio && audioMode === 'studio_broadcast' ? 'noise_removal' : audioMode;
          if (!audioSessionRef.current) {
            const session = await createProcessedMicStream(
              selectedMicId || undefined,
              safeMode,
              {
                bassGainDb: canUseProStudioAudio ? bassGainDb : 0,
                echoAmount: canUseProStudioAudio ? echoAmount : 0,
                voiceBlueprintEnabled,
              },
              voiceBlueprint
            );
            audioSessionRef.current = session;
          }
          const audioTrack = audioSessionRef.current.processedStream.getAudioTracks()[0];
          if (audioTrack) {
            audioTrack.enabled = true;
            tracks.push(audioTrack);
          }
        }

        let videoTrack: MediaStreamTrack | undefined = localCamStreamRef.current?.getVideoTracks()[0];
        if (enableCam) {
          if (!videoTrack || videoTrack.readyState === 'ended') {
            const targetWidth = studioPrefs.hdVideo ? 1280 : 640;
            const targetHeight = studioPrefs.hdVideo ? 720 : 480;
            const vStream = await navigator.mediaDevices.getUserMedia({
              video: selectedCamId
                ? {
                    deviceId: { exact: selectedCamId },
                    width: { ideal: targetWidth },
                    height: { ideal: targetHeight },
                  }
                : {
                    width: { ideal: targetWidth },
                    height: { ideal: targetHeight },
                    facingMode: 'user',
                  },
              audio: false,
            });
            videoTrack = vStream.getVideoTracks()[0];
          }
          if (videoTrack) {
            videoTrack.enabled = true;
            tracks.push(videoTrack);
          }
        } else if (videoTrack) {
          videoTrack.enabled = false;
        }

        const combined = new MediaStream(tracks);
        localCamStreamRef.current = combined;
        setLocalCamStream(combined);
        return combined;
      } catch {
        setMeetingNotice(
          'Microphone or Camera permission was declined or unavailable — you can still use Chat & Whiteboard.'
        );
        window.setTimeout(() => setMeetingNotice(null), 4000);
        return null;
      }
    },
    [
      selectedMicId,
      selectedCamId,
      audioMode,
      bassGainDb,
      echoAmount,
      voiceBlueprintEnabled,
      voiceBlueprint,
      canUseProStudioAudio,
    ]
  );

  const stopAllLocalMedia = useCallback(() => {
    audioSessionRef.current?.cleanup();
    audioSessionRef.current = null;
    localCamStreamRef.current?.getTracks().forEach((t) => t.stop());
    localCamStreamRef.current = null;
    setLocalCamStream(null);
    localScreenStreamRef.current?.getTracks().forEach((t) => t.stop());
    localScreenStreamRef.current = null;
    setLocalScreenStream(null);
  }, []);

  // Create/get WebRTC PeerConnection for a remote peer
  const getOrCreatePeer = useCallback(
    (remoteSocketId: string, streamKind: 'camera' | 'screen', socket: Socket) => {
      const map =
        streamKind === 'screen' ? screenPeerConnectionsRef.current : peerConnectionsRef.current;
      const existing = map.get(remoteSocketId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(ICE_SERVERS);
      map.set(remoteSocketId, pc);

      if (streamKind === 'camera' && localCamStreamRef.current) {
        localCamStreamRef.current.getTracks().forEach((t) => {
          pc.addTrack(t, localCamStreamRef.current!);
        });
      } else if (streamKind === 'screen' && localScreenStreamRef.current) {
        localScreenStreamRef.current.getTracks().forEach((t) => {
          pc.addTrack(t, localScreenStreamRef.current!);
        });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          socket.emit('webrtc:ice-candidate', {
            targetSocketId: remoteSocketId,
            candidate: ev.candidate,
            streamKind,
          });
        }
      };

      pc.ontrack = (ev) => {
        const remoteStream = ev.streams[0] || new MediaStream([ev.track]);
        if (streamKind === 'screen') {
          setRemoteScreenStreams((prev) => ({
            ...prev,
            [remoteSocketId]: {
              stream: remoteStream,
              name:
                participants.find((p) => p.socketId === remoteSocketId)?.name || 'Participant',
            },
          }));
        } else {
          setRemoteCamStreams((prev) => ({
            ...prev,
            [remoteSocketId]: remoteStream,
          }));
        }
      };

      return pc;
    },
    [participants]
  );

  const sendOfferToPeer = useCallback(
    async (targetSocketId: string, streamKind: 'camera' | 'screen', socket: Socket) => {
      const pc = getOrCreatePeer(targetSocketId, streamKind, socket);
      const rawOffer = await pc.createOffer();
      const tunedSdp = tuneOpusSdp(rawOffer.sdp);
      const offer: RTCSessionDescriptionInit = tunedSdp
        ? { type: rawOffer.type, sdp: tunedSdp }
        : rawOffer;
      await pc.setLocalDescription(offer);
      socket.emit('webrtc:offer', {
        targetSocketId,
        sdp: offer,
        streamKind,
      });
    },
    [getOrCreatePeer]
  );

  // Automatic AI Class Audio Capture (Active ONLY when authorized Staff/Teacher turns it ON)
  useEffect(() => {
    if (viewMode !== 'meeting' || !isAuthorizedNotesController || !localAuthToken || !aiNotesEnabled) {
      if (!aiNotesEnabled && aiCaptureRef.current) {
        void aiCaptureRef.current.cancel();
        aiCaptureRef.current = null;
        setAiCaptureState('idle');
      }
      return;
    }
    if (aiCaptureRef.current) return;

    const controller = new LiveClassAudioCaptureController({
      authToken: localAuthToken,
      roomCode,
      title: roomMeta?.title,
      courseTitle: roomMeta?.courseTitle,
      templateId: aiTemplateRef.current || undefined,
      getParticipants: () => aiParticipantsRef.current,
      getElapsedMinutes: () => Math.max(1, Math.round(aiElapsedSecRef.current / 60)),
      onStateChange: (nextState, detail) => {
        setAiCaptureState(nextState);
        if (nextState === 'sent') {
          setMeetingNotice('AI Class PDF Agent completed — report will be sent to all portals.');
          window.setTimeout(() => setMeetingNotice(null), 3500);
        } else if (nextState === 'error' && detail) {
          setMeetingNotice(detail);
          window.setTimeout(() => setMeetingNotice(null), 3000);
        }
      },
    });
    aiCaptureRef.current = controller;

    const initialStreams: Array<{ key: string; stream: MediaStream | null | undefined }> = [
      {
        key: 'local',
        stream: audioSessionRef.current?.processedStream || localCamStreamRef.current,
      },
      ...Object.entries(remoteCamStreams).map(([sockId, rStream]) => ({
        key: `remote-${sockId}`,
        stream: rStream,
      })),
    ];
    void controller.start(initialStreams);
  }, [viewMode, isAuthorizedNotesController, localAuthToken, aiNotesEnabled, roomCode, roomMeta, remoteCamStreams]);

  // Attach any newly joined participant streams or updated local mic stream into active AI capture mixer
  useEffect(() => {
    const controller = aiCaptureRef.current;
    if (!controller || viewMode !== 'meeting') return;
    controller.attachStream(
      'local-processed',
      audioSessionRef.current?.processedStream || localCamStream
    );
    for (const [sockId, rStream] of Object.entries(remoteCamStreams)) {
      controller.attachStream(`remote-${sockId}`, rStream);
    }
  }, [viewMode, localCamStream, remoteCamStreams, audioMode, voiceBlueprintEnabled]);

  // Fetch consented server Voice Blueprint profile for authorized staff/teachers
  useEffect(() => {
    if (!localAuthToken || !isTranslationController) {
      setServerVoiceBlueprint(null);
      return;
    }
    fetch('/api/portal/voice-blueprint', {
      headers: { Authorization: `Bearer ${localAuthToken}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok) {
          setServerVoiceBlueprint(data.blueprint || null);
        }
      })
      .catch(() => {});
  }, [localAuthToken, isTranslationController]);

  const playNextTranslatedPacket = useCallback(() => {
    if (isPlayingDubRef.current) return;
    const next = translationQueueRef.current.shift();
    if (!next) {
      setIsDuckingTeacherAudio(false);
      return;
    }

    setActiveTranslatedPacket(next);
    if (captionClearTimerRef.current !== null) {
      window.clearTimeout(captionClearTimerRef.current);
    }
    captionClearTimerRef.current = window.setTimeout(() => {
      setActiveTranslatedPacket(null);
    }, 6500);

    // Pure Quranic recitation / fallback passes raw teacher WebRTC voice untouched!
    if (next.fallbackToOriginalAudio || !next.audioBase64) {
      setIsDuckingTeacherAudio(false);
      playNextTranslatedPacket();
      return;
    }

    isPlayingDubRef.current = true;
    setIsDuckingTeacherAudio(true);

    const src = `data:${next.audioMimeType || 'audio/wav'};base64,${next.audioBase64}`;
    const audio = new Audio(src);
    audio.volume = Math.max(0.05, Math.min(1, studioPrefs.outputVolume));
    dubAudioElRef.current = audio;

    const finish = () => {
      isPlayingDubRef.current = false;
      dubAudioElRef.current = null;
      if (translationQueueRef.current.length === 0) {
        setIsDuckingTeacherAudio(false);
      }
      playNextTranslatedPacket();
    };

    audio.onended = finish;
    audio.onerror = finish;
    audio.play().catch(finish);
  }, [studioPrefs.outputVolume]);

  const playNextTeacherTranslatedPacket = useCallback(() => {
    if (isPlayingTeacherDubRef.current) return;
    const next = teacherTranslationQueueRef.current.shift();
    if (!next) {
      setIsDuckingStudentAudio(false);
      return;
    }

    setActiveTeacherTranslatedPacket(next);
    if (teacherCaptionClearTimerRef.current !== null) {
      window.clearTimeout(teacherCaptionClearTimerRef.current);
    }
    teacherCaptionClearTimerRef.current = window.setTimeout(() => {
      setActiveTeacherTranslatedPacket(null);
    }, 6500);

    if (next.fallbackToOriginalAudio || !next.audioBase64) {
      setIsDuckingStudentAudio(false);
      playNextTeacherTranslatedPacket();
      return;
    }

    isPlayingTeacherDubRef.current = true;
    setIsDuckingStudentAudio(true);

    const src = `data:${next.audioMimeType || 'audio/wav'};base64,${next.audioBase64}`;
    const audio = new Audio(src);
    audio.volume = Math.max(0.05, Math.min(1, studioPrefs.outputVolume));
    teacherDubAudioElRef.current = audio;

    const finish = () => {
      isPlayingTeacherDubRef.current = false;
      teacherDubAudioElRef.current = null;
      if (teacherTranslationQueueRef.current.length === 0) {
        setIsDuckingStudentAudio(false);
      }
      playNextTeacherTranslatedPacket();
    };

    audio.onended = finish;
    audio.onerror = finish;
    audio.play().catch(finish);
  }, [studioPrefs.outputVolume]);

  // Teacher-side VAD Audio Chunker: runs ONLY when Master Translation Toggle is ON and >=1 student has an active translated language!
  useEffect(() => {
    const hasActiveStudentTranslation = Object.values(
      translationState.studentAssignments
    ).some((a) => a.enabled && a.languageCode !== 'original');

    if (
      viewMode !== 'meeting' ||
      !isTranslationController ||
      !micOn ||
      !translationState.masterEnabled ||
      !hasActiveStudentTranslation
    ) {
      return;
    }

    const sourceStream = audioSessionRef.current?.processedStream || localCamStream;
    const audioTrack = sourceStream?.getAudioTracks().find((t) => t.readyState === 'live');
    if (!sourceStream || !audioTrack || typeof MediaRecorder === 'undefined') {
      return;
    }

    let cancelled = false;
    const audioOnlyStream = new MediaStream([audioTrack]);
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx({ latencyHint: 'interactive' });
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const srcNode = ctx.createMediaStreamSource(audioOnlyStream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    srcNode.connect(analyser);
    const timeData = new Uint8Array(analyser.fftSize);

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';

    let activeRecorder: MediaRecorder | null = null;
    let speechChunks: Blob[] = [];
    let isSpeakingTurn = false;
    let turnStartedAt = 0;
    let lastVoiceAt = 0;

    const flushTurnRecorder = () => {
      const rec = activeRecorder;
      activeRecorder = null;
      isSpeakingTurn = false;
      if (rec && rec.state !== 'inactive') {
        try {
          rec.stop();
        } catch {
          // Ignore stop race
        }
      }
    };

    const startTurnRecorder = () => {
      if (cancelled || activeRecorder) return;
      try {
        speechChunks = [];
        const rec = new MediaRecorder(audioOnlyStream, { mimeType });
        rec.ondataavailable = (ev) => {
          if (ev.data.size > 0) speechChunks.push(ev.data);
        };
        rec.onstop = () => {
          if (cancelled || speechChunks.length === 0) return;
          const blob = new Blob(speechChunks, { type: mimeType });
          if (blob.size < 1800) return;
          const reader = new FileReader();
          reader.onloadend = () => {
            if (cancelled) return;
            const resStr = String(reader.result || '');
            const commaIdx = resStr.indexOf(',');
            const base64 = commaIdx >= 0 ? resStr.slice(commaIdx + 1) : '';
            if (base64 && socketRef.current) {
              socketRef.current.emit('translation:teacher-audio-chunk', {
                audioBase64: base64,
                audioMimeType: mimeType,
              });
            }
          };
          reader.readAsDataURL(blob);
        };
        rec.start(220);
        activeRecorder = rec;
        isSpeakingTurn = true;
        turnStartedAt = Date.now();
        lastVoiceAt = turnStartedAt;
      } catch {
        activeRecorder = null;
        isSpeakingTurn = false;
      }
    };

    const vadTimer = window.setInterval(() => {
      if (cancelled) return;
      analyser.getByteTimeDomainData(timeData);
      let sumSq = 0;
      for (let i = 0; i < timeData.length; i += 1) {
        const norm = (timeData[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / timeData.length);
      const now = Date.now();

      if (rms > 0.022) {
        lastVoiceAt = now;
        if (!isSpeakingTurn) {
          startTurnRecorder();
        } else if (now - turnStartedAt >= 3200) {
          flushTurnRecorder();
        }
      } else if (isSpeakingTurn) {
        if (now - lastVoiceAt >= 620 && now - turnStartedAt >= 900) {
          flushTurnRecorder();
        } else if (now - turnStartedAt >= 3800) {
          flushTurnRecorder();
        }
      }
    }, 85);

    return () => {
      cancelled = true;
      window.clearInterval(vadTimer);
      flushTurnRecorder();
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => {});
      }
    };
  }, [
    viewMode,
    isTranslationController,
    micOn,
    translationState.masterEnabled,
    translationState.studentAssignments,
    localCamStream,
  ]);

  // Student-side VAD Audio Chunker: runs ONLY when Master Toggle is ON AND Student -> Teacher bidirectional mode is ON!
  useEffect(() => {
    if (
      viewMode !== 'meeting' ||
      isTranslationController ||
      !micOn ||
      !translationState.masterEnabled ||
      !translationState.studentToTeacherEnabled ||
      translationState.teacherTargetLanguageCode === 'original'
    ) {
      return;
    }

    const sourceStream = audioSessionRef.current?.processedStream || localCamStream;
    const audioTrack = sourceStream?.getAudioTracks().find((t) => t.readyState === 'live');
    if (!sourceStream || !audioTrack || typeof MediaRecorder === 'undefined') {
      return;
    }

    let cancelled = false;
    const audioOnlyStream = new MediaStream([audioTrack]);
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx({ latencyHint: 'interactive' });
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const srcNode = ctx.createMediaStreamSource(audioOnlyStream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    srcNode.connect(analyser);
    const timeData = new Uint8Array(analyser.fftSize);

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';

    let activeRecorder: MediaRecorder | null = null;
    let speechChunks: Blob[] = [];
    let isSpeakingTurn = false;
    let turnStartedAt = 0;
    let lastVoiceAt = 0;

    const flushTurnRecorder = () => {
      const rec = activeRecorder;
      activeRecorder = null;
      isSpeakingTurn = false;
      if (rec && rec.state !== 'inactive') {
        try {
          rec.stop();
        } catch {
          // Ignore stop race
        }
      }
    };

    const startTurnRecorder = () => {
      if (cancelled || activeRecorder) return;
      try {
        speechChunks = [];
        const rec = new MediaRecorder(audioOnlyStream, { mimeType });
        rec.ondataavailable = (ev) => {
          if (ev.data.size > 0) speechChunks.push(ev.data);
        };
        rec.onstop = () => {
          if (cancelled || speechChunks.length === 0) return;
          const blob = new Blob(speechChunks, { type: mimeType });
          if (blob.size < 1800) return;
          const reader = new FileReader();
          reader.onloadend = () => {
            if (cancelled) return;
            const resStr = String(reader.result || '');
            const commaIdx = resStr.indexOf(',');
            const base64 = commaIdx >= 0 ? resStr.slice(commaIdx + 1) : '';
            if (base64 && socketRef.current) {
              socketRef.current.emit('translation:student-audio-chunk', {
                audioBase64: base64,
                audioMimeType: mimeType,
              });
            }
          };
          reader.readAsDataURL(blob);
        };
        rec.start(220);
        activeRecorder = rec;
        isSpeakingTurn = true;
        turnStartedAt = Date.now();
        lastVoiceAt = turnStartedAt;
      } catch {
        activeRecorder = null;
        isSpeakingTurn = false;
      }
    };

    const vadTimer = window.setInterval(() => {
      if (cancelled) return;
      analyser.getByteTimeDomainData(timeData);
      let sumSq = 0;
      for (let i = 0; i < timeData.length; i += 1) {
        const norm = (timeData[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / timeData.length);
      const now = Date.now();

      if (rms > 0.022) {
        lastVoiceAt = now;
        if (!isSpeakingTurn) {
          startTurnRecorder();
        } else if (now - turnStartedAt >= 3200) {
          flushTurnRecorder();
        }
      } else if (isSpeakingTurn) {
        if (now - lastVoiceAt >= 620 && now - turnStartedAt >= 900) {
          flushTurnRecorder();
        } else if (now - turnStartedAt >= 3800) {
          flushTurnRecorder();
        }
      }
    }, 85);

    return () => {
      cancelled = true;
      window.clearInterval(vadTimer);
      flushTurnRecorder();
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => {});
      }
    };
  }, [
    viewMode,
    isTranslationController,
    micOn,
    translationState.masterEnabled,
    translationState.studentToTeacherEnabled,
    translationState.teacherTargetLanguageCode,
    localCamStream,
  ]);

  // Ensure unexpected tab close / navigation finalizes any open AI audio capture cleanly
  useEffect(() => {
    const onPageHide = () => {
      const controller = aiCaptureRef.current;
      if (controller) {
        aiCaptureRef.current = null;
        void controller.finalize({
          templateId: aiTemplateRef.current || undefined,
          courseTitle: aiCourseTitleRef.current || undefined,
        });
      }
    };
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, []);

  // Cleanup socket + peers on unmount or leave
  const disconnectClassroom = useCallback(() => {
    const activeAi = aiCaptureRef.current;
    if (activeAi) {
      aiCaptureRef.current = null;
      void activeAi.finalize({
        templateId: aiTemplateRef.current || undefined,
        courseTitle: aiCourseTitleRef.current || undefined,
      });
    }
    translationQueueRef.current = [];
    isPlayingDubRef.current = false;
    if (dubAudioElRef.current) {
      dubAudioElRef.current.pause();
      dubAudioElRef.current = null;
    }
    teacherTranslationQueueRef.current = [];
    isPlayingTeacherDubRef.current = false;
    if (teacherDubAudioElRef.current) {
      teacherDubAudioElRef.current.pause();
      teacherDubAudioElRef.current = null;
    }
    setIsDuckingTeacherAudio(false);
    setActiveTranslatedPacket(null);
    setIsDuckingStudentAudio(false);
    setActiveTeacherTranslatedPacket(null);
    setTranslationState(createDefaultRoomTranslationState());
    for (const pc of peerConnectionsRef.current.values()) pc.close();
    peerConnectionsRef.current.clear();
    for (const pc of screenPeerConnectionsRef.current.values()) pc.close();
    screenPeerConnectionsRef.current.clear();
    setRemoteCamStreams({});
    setRemoteScreenStreams({});
    if (socketRef.current) {
      socketRef.current.emit('room:leave');
      socketRef.current.disconnect();
      socketRef.current = null;
      setSocketInstance(null);
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    stopAllLocalMedia();
  }, [stopAllLocalMedia]);

  useEffect(() => {
    return () => {
      disconnectClassroom();
    };
  }, [disconnectClassroom]);

  const enterMeetingRoom = useCallback(
    async (
      targetRoomCode: string,
      autoStartShare = false,
      replaceExistingSession = false
    ) => {
      if (verifiedViewer.authenticated && !verifiedViewer.canJoin) {
        setJoinError(
          verifiedViewer.deniedReason ||
            'Joining virtual classrooms is disabled for your role by Administrator.'
        );
        return;
      }
      const cleanRoom = targetRoomCode.trim() || `afq-mtg-${Date.now().toString(36)}`;
      const lockedRole: ClassroomViewerRole = verifiedViewer.authenticated
        ? verifiedViewer.role
        : (roomMeta?.isOpenPersonalRoom || roomMeta?.isOpenGuestRoom) && viewerRole === 'guest'
          ? 'guest'
          : 'student';
      const cleanName =
        (verifiedViewer.authenticated && verifiedViewer.fullName) ||
        displayName.trim() ||
        (lockedRole === 'guest' ? 'Guest' : 'Student');
      const deviceLabel =
        typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
          ? 'Mobile Device'
          : 'Desktop Browser';

      const roleAllowedProStudio =
        lockedRole === 'teacher' ||
        lockedRole === 'coordinator' ||
        lockedRole === 'manager' ||
        lockedRole === 'admin';
      const safeJoinAudioMode: AudioModeType =
        !roleAllowedProStudio && audioMode === 'studio_broadcast'
          ? voiceBlueprint && voiceBlueprintEnabled
            ? 'personalized_isolation'
            : 'noise_removal'
          : audioMode;

      const initialMicOn = roleAllowedProStudio && studioPrefs.muteOnJoin ? false : micOn;
      const initialCamOn = roleAllowedProStudio && studioPrefs.camOffOnJoin ? false : camOn;
      setMicOn(initialMicOn);
      setCamOn(initialCamOn);
      setIsControlsMinimized(false);

      setRoomCode(cleanRoom);
      setViewerRole(lockedRole);
      setJoinError(null);
      setSwitchedAwayNotice(null);
      setActiveDeviceSession(null);
      setElapsedSec(0);

      await startLocalMedia(initialMicOn, initialCamOn);

      if (roleAllowedProStudio && studioPrefs.autoCopyInviteOnStart && typeof window !== 'undefined') {
        navigator.clipboard
          ?.writeText(`${window.location.origin}/#classroom/${cleanRoom}`)
          .catch(() => {});
      }

      const socket = io({
        path: '/socket.io',
        transports: ['websocket', 'polling'],
      });
      socketRef.current = socket;
      setSocketInstance(socket);

      socket.on('connect', () => {
        socket.emit('room:join', {
          roomCode: cleanRoom,
          name: cleanName,
          role: lockedRole,
          authToken: localAuthToken,
          userId: verifiedViewer.authenticated ? verifiedViewer.userId : undefined,
          deviceLabel,
          replaceExistingSession,
          micOn: initialMicOn,
          camOn: initialCamOn,
          blurBg,
          autoFrame,
          audioMode: safeJoinAudioMode,
        });
      });

      socket.on('room:join-denied', (data: { reason?: string }) => {
        setJoinError(data?.reason || 'Unable to join room.');
        disconnectClassroom();
        setViewMode('lobby');
      });

      socket.on('session:switched-away', (data: { reason?: string }) => {
        setSwitchedAwayNotice(
          data?.reason || 'Moved to your other device. This session has been disconnected.'
        );
        disconnectClassroom();
        setViewMode('hub');
      });

      socket.on(
        'room:state',
        async (state: {
          selfSocketId: string;
          participants: LiveParticipant[];
          settings: HostClassroomSettings;
          chat: ChatMessage[];
          whiteboardObjects: SyncedWhiteboardObject[];
          whiteboardActive: boolean;
          whiteboardBackground?: string;
          whiteboardActivePage?: number;
          translationState?: RoomTranslationState;
        }) => {
          setSelfSocketId(state.selfSocketId);
          setParticipants(state.participants || []);
          setHostSettings(state.settings || DEFAULT_SETTINGS);
          setChatMessages(state.chat || []);
          setInitialWbObjects(state.whiteboardObjects || []);
          setWbMeta({
            background: state.whiteboardBackground || 'dotted',
            activePage: state.whiteboardActivePage || 1,
          });
          setTranslationState(
            state.translationState || createDefaultRoomTranslationState()
          );
          if (state.whiteboardActive) setShowWhiteboard(true);
          setViewMode('meeting');

          // Initiate WebRTC offers to all peers already inside the room
          for (const p of state.participants || []) {
            if (p.socketId !== state.selfSocketId) {
              await sendOfferToPeer(p.socketId, 'camera', socket);
            }
          }
        }
      );

      socket.on('translation:state-updated', (nextTx: RoomTranslationState) => {
        if (nextTx) {
          setTranslationState(nextTx);
          if (!nextTx.masterEnabled) {
            translationQueueRef.current = [];
            setIsDuckingTeacherAudio(false);
          }
          if (!nextTx.masterEnabled || !nextTx.studentToTeacherEnabled) {
            teacherTranslationQueueRef.current = [];
            setIsDuckingStudentAudio(false);
          }
        }
      });

      socket.on('translation:denied', (data: { reason?: string }) => {
        const msg =
          data?.reason || 'Action restricted: Only authorized staff can control live translation.';
        setTranslationDeniedNotice(msg);
        setMeetingNotice(msg);
        window.setTimeout(() => setMeetingNotice(null), 3200);
        window.setTimeout(() => setTranslationDeniedNotice(null), 5000);
      });

      socket.on('translation:staff-telemetry', (pkt: TranslationStaffTelemetryPacket) => {
        if (!pkt) return;
        setTranslationTelemetry((prev) => [pkt, ...prev].slice(0, 14));
      });

      socket.on('translation:student-packet', (pkt: TranslationStudentPacket) => {
        if (!pkt) return;
        translationQueueRef.current.push(pkt);
        playNextTranslatedPacket();
      });

      socket.on('translation:teacher-packet', (pkt: TranslationStudentPacket) => {
        if (!pkt) return;
        teacherTranslationQueueRef.current.push(pkt);
        playNextTeacherTranslatedPacket();
      });

      socket.on(
        'room:participant-joined',
        (data: { participant: LiveParticipant; participants: LiveParticipant[] }) => {
          setParticipants(data.participants || []);
          // If we are currently sharing screen, send our screen stream to newcomer
          if (localScreenStreamRef.current && data.participant?.socketId) {
            sendOfferToPeer(data.participant.socketId, 'screen', socket);
          }
        }
      );

      socket.on(
        'room:participant-left',
        (data: { socketId: string; participants: LiveParticipant[] }) => {
          setParticipants(data.participants || []);
          peerConnectionsRef.current.get(data.socketId)?.close();
          peerConnectionsRef.current.delete(data.socketId);
          screenPeerConnectionsRef.current.get(data.socketId)?.close();
          screenPeerConnectionsRef.current.delete(data.socketId);
          setRemoteCamStreams((prev) => {
            const next = { ...prev };
            delete next[data.socketId];
            return next;
          });
          setRemoteScreenStreams((prev) => {
            const next = { ...prev };
            delete next[data.socketId];
            return next;
          });
        }
      );

      socket.on(
        'room:participants-updated',
        (data: { participants: LiveParticipant[] }) => {
          setParticipants(data.participants || []);
        }
      );

      socket.on('room:settings-updated', (next: HostClassroomSettings) => {
        setHostSettings(next);
      });

      socket.on('room:force-mute', (data: { byName: string }) => {
        audioSessionRef.current?.rawStream.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
        audioSessionRef.current?.processedStream.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
        setMicOn(false);
        setMeetingNotice(`Muted by Host (${data?.byName || 'Host'})`);
        window.setTimeout(() => setMeetingNotice(null), 2600);
      });

      socket.on('room:notice', (data: { message: string }) => {
        if (data?.message) {
          setMeetingNotice(data.message);
          window.setTimeout(() => setMeetingNotice(null), 3000);
        }
      });

      socket.on('room:ended', () => {
        setMeetingNotice('Meeting ended by Host.');
        disconnectClassroom();
        setViewMode('hub');
      });

      socket.on('chat:message', (msg: ChatMessage) => {
        setChatMessages((prev) => [...prev, msg]);
        setRightSidebar((cur) => {
          if (cur !== 'chat') setUnreadChatCount((c) => c + 1);
          return cur;
        });
      });

      socket.on('reaction:received', (r: FloatingReaction) => {
        setFloatingReactions((prev) => [...prev.slice(-12), r]);
        window.setTimeout(() => {
          setFloatingReactions((prev) => prev.filter((item) => item.id !== r.id));
        }, 3200);
      });

      socket.on('wb:board-toggled', (data: { active: boolean }) => {
        setShowWhiteboard(Boolean(data?.active));
      });

      socket.on(
        'screen:share-state',
        (data: { socketId: string; name: string; active: boolean }) => {
          if (!data.active) {
            screenPeerConnectionsRef.current.get(data.socketId)?.close();
            screenPeerConnectionsRef.current.delete(data.socketId);
            setRemoteScreenStreams((prev) => {
              const next = { ...prev };
              delete next[data.socketId];
              return next;
            });
          } else {
            setRemoteScreenStreams((prev) =>
              prev[data.socketId]
                ? { ...prev, [data.socketId]: { ...prev[data.socketId], name: data.name } }
                : prev
            );
          }
        }
      );

      socket.on(
        'webrtc:offer',
        async (data: {
          fromSocketId: string;
          sdp: RTCSessionDescriptionInit;
          streamKind: 'camera' | 'screen';
        }) => {
          const pc = getOrCreatePeer(data.fromSocketId, data.streamKind || 'camera', socket);
          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
          const rawAnswer = await pc.createAnswer();
          const tunedSdp = tuneOpusSdp(rawAnswer.sdp);
          const answer: RTCSessionDescriptionInit = tunedSdp
            ? { type: rawAnswer.type, sdp: tunedSdp }
            : rawAnswer;
          await pc.setLocalDescription(answer);
          socket.emit('webrtc:answer', {
            targetSocketId: data.fromSocketId,
            sdp: answer,
            streamKind: data.streamKind || 'camera',
          });
        }
      );

      socket.on(
        'webrtc:answer',
        async (data: {
          fromSocketId: string;
          sdp: RTCSessionDescriptionInit;
          streamKind: 'camera' | 'screen';
        }) => {
          const map =
            data.streamKind === 'screen'
              ? screenPeerConnectionsRef.current
              : peerConnectionsRef.current;
          const pc = map.get(data.fromSocketId);
          if (pc && pc.signalingState !== 'stable') {
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
          }
        }
      );

      socket.on(
        'webrtc:ice-candidate',
        async (data: {
          fromSocketId: string;
          candidate: RTCIceCandidateInit;
          streamKind: 'camera' | 'screen';
        }) => {
          const map =
            data.streamKind === 'screen'
              ? screenPeerConnectionsRef.current
              : peerConnectionsRef.current;
          const pc = map.get(data.fromSocketId);
          if (pc && data.candidate) {
            await pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
          }
        }
      );

      if (autoStartShare) {
        window.setTimeout(() => {
          void toggleScreenShare(true);
        }, 700);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      displayName,
      viewerRole,
      viewerUserId,
      localAuthToken,
      verifiedViewer,
      micOn,
      camOn,
      blurBg,
      autoFrame,
      audioMode,
    ]
  );

  const toggleMic = async () => {
    const next = !micOn;
    if (
      next &&
      !hostSettings.allowUnmute &&
      !isHostUser &&
      !['admin', 'manager', 'coordinator', 'teacher'].includes(viewerRole)
    ) {
      setMeetingNotice('Host has disabled unmuting right now.');
      window.setTimeout(() => setMeetingNotice(null), 2500);
      return;
    }
    if (next && !audioSessionRef.current) {
      await startLocalMedia(true, camOn);
    }
    audioSessionRef.current?.rawStream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    audioSessionRef.current?.processedStream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicOn(next);
    if (studioPrefs.chimeMuteUnmute) {
      playStudioCue(next ? 580 : 420);
    }
    socketRef.current?.emit('media:state-change', { micOn: next });
  };

  const toggleCam = async () => {
    const next = !camOn;
    if (
      next &&
      !hostSettings.allowVideo &&
      !isHostUser &&
      !['admin', 'manager', 'coordinator', 'teacher'].includes(viewerRole)
    ) {
      setMeetingNotice('Host has disabled video.');
      window.setTimeout(() => setMeetingNotice(null), 2500);
      return;
    }
    const stream = await startLocalMedia(micOn, next);
    if (next && stream) {
      const vTrack = stream.getVideoTracks()[0];
      if (vTrack) {
        for (const [peerId, pc] of peerConnectionsRef.current.entries()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) {
            await sender.replaceTrack(vTrack);
          } else {
            pc.addTrack(vTrack, stream);
            if (socketRef.current) {
              await sendOfferToPeer(peerId, 'camera', socketRef.current);
            }
          }
        }
      }
    }
    setCamOn(next);
    socketRef.current?.emit('media:state-change', { camOn: next });
  };

  const toggleScreenShare = async (forceStart?: boolean) => {
    const currentlySharing = Boolean(localScreenStreamRef.current);
    const shouldStart = typeof forceStart === 'boolean' ? forceStart : !currentlySharing;

    if (!shouldStart) {
      localScreenStreamRef.current?.getTracks().forEach((t) => t.stop());
      localScreenStreamRef.current = null;
      setLocalScreenStream(null);
      setScreenSharePaused(false);
      setAnnotateOverShare(false);
      setIsControlsMinimized(false);
      for (const pc of screenPeerConnectionsRef.current.values()) pc.close();
      screenPeerConnectionsRef.current.clear();
      socketRef.current?.emit('screen:share-state', { active: false });
      return;
    }

    if (
      !hostSettings.allowScreenShare &&
      !isHostUser &&
      !['admin', 'manager', 'coordinator', 'teacher'].includes(viewerRole)
    ) {
      setMeetingNotice('Host has restricted screen sharing.');
      window.setTimeout(() => setMeetingNotice(null), 2500);
      return;
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 } },
        audio: true,
      });
      localScreenStreamRef.current = screenStream;
      setLocalScreenStream(screenStream);
      setScreenSharePaused(false);
      if (
        typeof window !== 'undefined' &&
        window.innerWidth < 768 &&
        studioPrefs.autoMinimizeMobileShare
      ) {
        setIsControlsMinimized(true);
      }

      screenStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        void toggleScreenShare(false);
      });

      const socket = socketRef.current;
      if (socket) {
        socket.emit('screen:share-state', {
          active: true,
          streamId: screenStream.id,
          label: `${displayName || 'Presenter'}'s Screen`,
        });
        for (const p of participants) {
          if (p.socketId !== selfSocketId) {
            await sendOfferToPeer(p.socketId, 'screen', socket);
          }
        }
      }
    } catch {
      // User cancelled display picker
    }
  };

  const togglePauseScreenShare = () => {
    const next = !screenSharePaused;
    localScreenStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setScreenSharePaused(next);
  };

  // Multi-track Session Recording (Combined Video+Mixed Audio + Isolated Participant Audio Stems)
  const toggleRecording = async () => {
    if (isRecording && mediaRecorderRef.current) {
      for (const tr of trackRecordersRef.current) {
        if (tr.recorder.state !== 'inactive') {
          tr.recorder.stop();
        }
      }
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }
    if (!hostSettings.allowRecord && !isHostUser) {
      setMeetingNotice('Recording is restricted by Host.');
      window.setTimeout(() => setMeetingNotice(null), 2500);
      return;
    }
    try {
      let videoStream: MediaStream | null = localScreenStreamRef.current;
      if (!videoStream && whiteboardCanvasElRef.current) {
        videoStream = whiteboardCanvasElRef.current.captureStream(30);
      } else if (!videoStream && localCamStreamRef.current?.getVideoTracks().length) {
        videoStream = localCamStreamRef.current;
      } else if (!videoStream) {
        videoStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const mixCtx = new AudioCtx();
      recAudioCtxRef.current = mixCtx;
      const mixDest = mixCtx.createMediaStreamDestination();
      let hasMixedAudio = false;

      const participantAudioSources: Array<{ name: string; stream: MediaStream }> = [];
      const selfAudioStream =
        audioSessionRef.current?.processedStream ||
        (localCamStreamRef.current?.getAudioTracks().length ? localCamStreamRef.current : null);
      if (selfAudioStream && selfAudioStream.getAudioTracks().length > 0) {
        participantAudioSources.push({
          name: `${displayName || 'Host'} (You)`,
          stream: selfAudioStream,
        });
      }
      for (const [sockId, rStream] of Object.entries(remoteCamStreams)) {
        if (rStream.getAudioTracks().length > 0) {
          const pName = participants.find((p) => p.socketId === sockId)?.name || 'Participant';
          participantAudioSources.push({ name: pName, stream: rStream });
        }
      }

      for (const srcItem of participantAudioSources) {
        try {
          const node = mixCtx.createMediaStreamSource(srcItem.stream);
          node.connect(mixDest);
          hasMixedAudio = true;
        } catch {
          // Skip incompatible stream tracks safely
        }
      }

      if (!hasMixedAudio && videoStream?.getAudioTracks().length) {
        try {
          const fallbackNode = mixCtx.createMediaStreamSource(videoStream);
          fallbackNode.connect(mixDest);
          hasMixedAudio = true;
        } catch {
          // Ignore
        }
      }

      const tracks: MediaStreamTrack[] = [...(videoStream?.getVideoTracks() || [])];
      if (hasMixedAudio) {
        const mixedTrack = mixDest.stream.getAudioTracks()[0];
        if (mixedTrack) tracks.push(mixedTrack);
      }

      const recStream = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';
      const audioMimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';

      // Spin up isolated audio-only recorders for each active speaker
      trackRecordersRef.current = [];
      for (const srcItem of participantAudioSources) {
        try {
          const isoStream = new MediaStream(srcItem.stream.getAudioTracks());
          const isoChunks: Blob[] = [];
          const isoRec = new MediaRecorder(isoStream, { mimeType: audioMimeType });
          isoRec.ondataavailable = (ev) => {
            if (ev.data.size > 0) isoChunks.push(ev.data);
          };
          isoRec.start(1000);
          trackRecordersRef.current.push({
            recorder: isoRec,
            chunks: isoChunks,
            participantName: srcItem.name,
          });
        } catch {
          // Continue recording master even if browser limits sub-recorder
        }
      }

      const recorder = new MediaRecorder(recStream, { mimeType });
      recordedChunksRef.current = [];
      recordingStartTsRef.current = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const finalize = () => {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          const durSec = Math.max(1, Math.round((Date.now() - recordingStartTsRef.current) / 1000));
          const audioTracks: LocalRecordingAudioTrack[] = trackRecordersRef.current
            .filter((tr) => tr.chunks.length > 0)
            .map((tr, idx) => ({
              id: `${Date.now()}-aud-${idx}`,
              participantName: tr.participantName,
              url: URL.createObjectURL(new Blob(tr.chunks, { type: 'audio/webm' })),
            }));

          const item: LocalRecordingItem = {
            id: `${Date.now()}`,
            title: `${roomMeta?.title || roomCode} · Class Recording`,
            url,
            durationSec: durSec,
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            audioTracks,
          };
          setRecordingsList((prev) => [item, ...prev]);
          setLatestRecording(item);

          if (recAudioCtxRef.current && recAudioCtxRef.current.state !== 'closed') {
            recAudioCtxRef.current.close().catch(() => {});
            recAudioCtxRef.current = null;
          }

          setMeetingNotice('Multi-track Recording ready (Combined Video + Isolated Audio Tracks).');
          window.setTimeout(() => setMeetingNotice(null), 4000);
        };
        window.setTimeout(finalize, 180);
      };

      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      setMeetingNotice('Could not start recording. Please allow screen or audio capture.');
      window.setTimeout(() => setMeetingNotice(null), 3000);
    }
  };

  const selfParticipant = useMemo(
    () => participants.find((p) => p.socketId === selfSocketId),
    [participants, selfSocketId]
  );

  const isHostUser = selfParticipant
    ? Boolean(selfParticipant.isHost)
    : ['admin', 'manager', 'coordinator', 'teacher'].includes(viewerRole);

  const canCreateMeetings =
    verifiedViewer.authenticated &&
    (verifiedViewer.role === 'admin' ||
      ((verifiedViewer.role === 'manager' || verifiedViewer.role === 'coordinator') &&
        (hubData?.canCreateRooms ?? true)));

  const canDrawOnWhiteboard = isHostUser || hostSettings.allowWhiteboardDraw;

  const activeScreenShares = useMemo(() => {
    const list: Array<{ key: string; name: string; stream: MediaStream; isSelf: boolean }> = [];
    if (localScreenStream) {
      list.push({
        key: 'self-screen',
        name: `${displayName || 'You'} (Your Screen)`,
        stream: localScreenStream,
        isSelf: true,
      });
    }
    for (const [sockId, item] of Object.entries(remoteScreenStreams)) {
      list.push({
        key: `screen-${sockId}`,
        name: `${item.name}'s Screen`,
        stream: item.stream,
        isSelf: false,
      });
    }
    return list;
  }, [localScreenStream, remoteScreenStreams, displayName]);

  const permanentJoinUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/#classroom/${roomCode || 'new-room'}`;
  }, [roomCode]);

  const myStudentAssignment = useMemo(() => {
    if (isTranslationController) return null;
    return (
      (viewerUserId && translationState.studentAssignments[viewerUserId]) ||
      (selfSocketId && translationState.studentAssignments[`sock:${selfSocketId}`]) ||
      Object.values(translationState.studentAssignments).find(
        (a) =>
          (selfSocketId && a.socketId === selfSocketId) ||
          a.studentName.trim().toLowerCase() === (displayName || '').trim().toLowerCase()
      ) ||
      null
    );
  }, [
    isTranslationController,
    viewerUserId,
    selfSocketId,
    displayName,
    translationState.studentAssignments,
  ]);

  const copyInviteLink = () => {
    if (!permanentJoinUrl) return;
    navigator.clipboard?.writeText(permanentJoinUrl).catch(() => {});
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2000);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    const h = Math.floor(m / 60);
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !socketRef.current) return;
    socketRef.current.emit('chat:send', {
      body: chatInput.trim(),
      recipientSocketId: chatTargetSocketId || undefined,
    });
    setChatInput('');
  };

  const triggerReaction = (emoji: string) => {
    socketRef.current?.emit('reaction:send', { emoji });
    setOpenMenu('none');
  };

  const toggleStatusEmoji = (emoji?: string) => {
    const next = myStatusEmoji === emoji ? undefined : emoji;
    setMyStatusEmoji(next);
    socketRef.current?.emit('media:state-change', { statusEmoji: next || '' });
    setOpenMenu('none');
  };

  const playStudioCue = useCallback(
    (freq: number) => {
      if (studioPrefs.dndNotifications) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.18);
        window.setTimeout(() => void ctx.close().catch(() => {}), 220);
      } catch {
        // Ignore audio cue error
      }
    },
    [studioPrefs.dndNotifications]
  );

  // Spacebar Push-to-Talk & Keyboard Shortcuts when in meeting
  const spaceHeldUnmutedRef = useRef(false);
  useEffect(() => {
    if (viewMode !== 'meeting') return;
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName?.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (isTypingTarget(ev.target)) return;
      if (
        studioPrefs.pushToTalkSpacebar &&
        ev.code === 'Space' &&
        !ev.repeat &&
        !micOn
      ) {
        ev.preventDefault();
        spaceHeldUnmutedRef.current = true;
        void toggleMic();
        return;
      }
      if (ev.altKey && (ev.key === 'a' || ev.key === 'A')) {
        ev.preventDefault();
        void toggleMic();
      } else if (ev.altKey && (ev.key === 'v' || ev.key === 'V')) {
        ev.preventDefault();
        void toggleCam();
      }
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.code === 'Space' && spaceHeldUnmutedRef.current) {
        ev.preventDefault();
        spaceHeldUnmutedRef.current = false;
        if (micOn) {
          void toggleMic();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  });

  const toggleRaiseHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    if (next && studioPrefs.chimeRaiseHand) {
      playStudioCue(660);
    }
    socketRef.current?.emit('media:state-change', { handRaised: next });
  };

  const selfVideoFilterCss = useMemo(() => {
    const filters: string[] = [];
    if (studioPrefs.adjustLowLight) filters.push('brightness(1.18) contrast(1.04)');
    if (studioPrefs.touchUpAppearance) filters.push('saturate(1.05) contrast(0.97) brightness(1.03)');
    if (studioPrefs.videoFilter === 'warm') filters.push('sepia(0.18) saturate(1.14)');
    if (studioPrefs.videoFilter === 'daylight') filters.push('brightness(1.06) contrast(1.08) saturate(1.05)');
    if (studioPrefs.videoFilter === 'emerald') filters.push('hue-rotate(12deg) saturate(1.08)');
    if (studioPrefs.videoFilter === 'sepia') filters.push('sepia(0.42) contrast(1.04)');
    return filters.join(' ');
  }, [studioPrefs.adjustLowLight, studioPrefs.touchUpAppearance, studioPrefs.videoFilter]);

  const voiceBlueprintModalNode = (
    <VoiceBlueprintModal
      isOpen={showBlueprintModal}
      displayName={displayName}
      selectedMicId={selectedMicId}
      existingRawStream={audioSessionRef.current?.rawStream || null}
      currentBlueprint={voiceBlueprint}
      canUseProStudioAudio={canUseProStudioAudio}
      currentAudioMode={audioMode}
      authToken={localAuthToken}
      viewerRole={viewerRole}
      getLiveDiagnostics={() =>
        audioSessionRef.current ? audioSessionRef.current.getBlueprintDiagnostics() : null
      }
      onSaveBlueprint={handleSaveVoiceBlueprint}
      onServerBlueprintUpdated={(rec) => setServerVoiceBlueprint(rec)}
      onClearBlueprint={handleClearVoiceBlueprint}
      onClose={() => setShowBlueprintModal(false)}
    />
  );

  // ---------------------------------------------------------------------------
  // 1. ALFURQAN ACADEMY PRE-MEETING LOBBY
  // ---------------------------------------------------------------------------
  if (viewMode === 'lobby') {
    return (
      <div className="min-h-screen bg-[#071D17] text-white flex flex-col justify-between p-4 sm:p-6">
        <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-3 pb-3 border-b border-[#C28E2B]/25">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-11 px-2.5 rounded-xl bg-white flex items-center justify-center shrink-0 shadow-md border border-[#C28E2B]/40">
              <img
                src={ACADEMY_LOGO_URL}
                alt={ACADEMY_BRAND_NAME}
                className="h-8 w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold text-[#F5D68E] truncate">
                {ACADEMY_BRAND_NAME} · Live Classroom
              </p>
              <p className="text-xs text-emerald-200/80 truncate">
                Room ID: <span className="font-mono text-white font-semibold">{roomCode}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('hub')}
              className="px-3 py-2 rounded-xl bg-[#0B3B2E] border border-[#C28E2B]/40 hover:bg-[#125241] text-xs font-semibold text-[#F5D68E] cursor-pointer whitespace-nowrap"
            >
              Hub &amp; Schedule
            </button>
            {onExitStudio && (
              <button
                type="button"
                onClick={onExitStudio}
                className="px-3 py-2 rounded-xl border border-white/20 hover:bg-white/10 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
              >
                Back to Portal
              </button>
            )}
          </div>
        </header>

        <main className="max-w-5xl w-full mx-auto my-auto py-5 space-y-5">
          <PWAInstallPrompt
            variant="inline-card"
            autoPromptForClassroom
            contextTitle="Alfurqan Live Classroom"
          />

          {activeDeviceSession?.hasActiveSession && (
            <div className="p-4 rounded-2xl bg-[#0B3B2E] border-2 border-[#C28E2B] text-white flex flex-wrap items-center justify-between gap-3 shadow-xl">
              <div className="space-y-0.5">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Live Meeting Active on {activeDeviceSession.deviceLabel || 'Another Device'}
                </p>
                <p className="text-sm font-semibold text-[#F5D68E]">
                  Switch room <span className="font-mono text-white">{activeDeviceSession.roomCode || roomCode}</span> to this device?
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void enterMeetingRoom(roomCode || activeDeviceSession.roomCode || '', false, true)}
                  className="px-4 py-2 rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Switch Meeting Here
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDeviceSession(null)}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 bg-[#0C2A22] border border-[#C28E2B]/30 rounded-3xl p-4 sm:p-7 shadow-2xl">
            {/* Left Video / Audio Check Stage */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative aspect-video rounded-2xl bg-[#051410] border border-[#C28E2B]/25 overflow-hidden flex items-center justify-center">
                {camOn && localCamStream?.getVideoTracks().some((t) => t.enabled) ? (
                  <StreamVideoElement
                    stream={localCamStream}
                    muted
                    mirrored={mirrorVideo}
                    blur={blurBg}
                    autoFrame={autoFrame}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
                    <div className="w-24 h-24 rounded-2xl bg-white p-1.5 shadow-xl border-2 border-[#C28E2B]/50 overflow-hidden">
                      <StudioProfileAvatar
                        avatarUrl={hubData?.user?.avatarUrl || verifiedViewer.avatarUrl}
                        name={displayName || ACADEMY_BRAND_NAME}
                        fallbackToIcon
                        className="w-full h-full rounded-xl"
                      />
                    </div>
                    <p className="text-sm font-semibold text-[#F5D68E]">
                      {displayName || 'Ready to join classroom'}
                    </p>
                  </div>
                )}

                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-[#071D17]/90 backdrop-blur-md px-3 py-1.5 rounded-full border border-[#C28E2B]/40">
                  <button
                    type="button"
                    onClick={async () => {
                      const next = !micOn;
                      setMicOn(next);
                      await startLocalMedia(next, camOn);
                    }}
                    className={`min-h-[40px] px-3 rounded-full flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      micOn ? 'bg-white/10 text-white' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                    <span>{micOn ? 'Mic On' : 'Muted'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = !camOn;
                      setCamOn(next);
                      await startLocalMedia(micOn, next);
                    }}
                    className={`min-h-[40px] px-3 rounded-full flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      camOn ? 'bg-white/10 text-white' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                    <span>{camOn ? 'Camera On' : 'Cam Off'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlurBg((b) => !b)}
                    className={`min-h-[40px] px-3 rounded-full text-xs font-semibold cursor-pointer ${
                      blurBg ? 'bg-[#C28E2B] text-slate-950 font-bold' : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    Blur BG
                  </button>
                </div>
              </div>

              {/* Mobile / Tablet / Desktop Pro Audio Studio Panel */}
              <div className="rounded-2xl bg-[#071D17] border border-[#C28E2B]/30 p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#F5D68E]" />
                    <span className="text-xs font-bold text-[#F5D68E]">
                      Multilingual Voice Blueprint {canUseProStudioAudio ? '& Vocal Studio' : '& Mic Clarity'}
                    </span>
                  </div>
                  {voiceBlueprint && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-200">
                      {voiceBlueprint.languagesCovered.length} Languages · {voiceBlueprint.fundamentalHz} Hz
                    </span>
                  )}
                </div>

                {voiceBlueprint && voiceBlueprint.languagesCovered.length > 0 && (
                  <p className="text-[11px] text-emerald-200/80">
                    Enrolled: <strong className="text-white">{voiceBlueprint.languagesCovered.join(' · ')}</strong>
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBlueprintModal(true)}
                    className="flex-1 min-w-[180px] min-h-[38px] px-3 rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {voiceBlueprint ? 'Update / Test Voice Blueprint' : 'Record Voice Blueprint'}
                  </button>
                  {voiceBlueprint && (
                    <>
                      <button
                        type="button"
                        onClick={() => setVoiceBlueprintEnabled((v) => !v)}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                          voiceBlueprintEnabled
                            ? 'bg-emerald-600/30 border-emerald-400/50 text-emerald-100'
                            : 'bg-white/5 border-white/15 text-slate-300'
                        }`}
                      >
                        Isolation: {voiceBlueprintEnabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={handleClearVoiceBlueprint}
                        className="min-h-[38px] px-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 text-xs text-slate-300 cursor-pointer"
                      >
                        Reset
                      </button>
                    </>
                  )}
                </div>

                {canUseProStudioAudio && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <label className="space-y-1 text-[11px] text-emerald-100/90">
                      <div className="flex items-center justify-between">
                        <span>Voice Bass Warmth</span>
                        <span className="font-mono text-[#F5D68E]">+{bassGainDb} dB</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={12}
                        step={1}
                        value={bassGainDb}
                        onChange={(e) => setBassGainDb(Number(e.target.value))}
                        className="w-full accent-[#C28E2B] cursor-pointer"
                      />
                    </label>
                    <label className="space-y-1 text-[11px] text-emerald-100/90">
                      <div className="flex items-center justify-between">
                        <span>Recitation Room Echo</span>
                        <span className="font-mono text-[#F5D68E]">{Math.round((echoAmount / 0.6) * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.6}
                        step={0.05}
                        value={echoAmount}
                        onChange={(e) => setEchoAmount(Number(e.target.value))}
                        className="w-full accent-[#C28E2B] cursor-pointer"
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* Right Quick Direct Join Card */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
                    <Radio className="w-3.5 h-3.5" />
                    {roomMeta?.isPermanentStudentRoom ? 'Permanent Student Room' : 'Live Classroom'}
                  </span>
                  <h1 className="mt-1 text-lg sm:text-xl font-bold text-white leading-snug">
                    {roomMeta?.title || `Live Classroom · ${roomCode}`}
                  </h1>
                  {roomMeta?.teacherName && (
                    <p className="text-xs text-emerald-200/80 mt-1">
                      Assigned Teacher: <strong className="text-white">{roomMeta.teacherName}</strong>
                    </p>
                  )}
                </div>

                {joinError && (
                  <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-xs text-rose-200">
                    {joinError}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-emerald-100">
                    Your Display Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    disabled={verifiedViewer.authenticated || isVerifyingIdentity}
                    placeholder={
                      isVerifyingIdentity
                        ? 'Loading your Academy Portal profile...'
                        : 'e.g., Abdullah'
                    }
                    className={`w-full min-h-[44px] px-3.5 rounded-xl bg-[#071D17] border border-[#C28E2B]/30 text-sm text-white focus:outline-none focus:border-[#C28E2B] ${
                      verifiedViewer.authenticated || isVerifyingIdentity
                        ? 'opacity-80 cursor-not-allowed'
                        : ''
                    }`}
                  />
                </div>

                {(roomMeta?.isOpenGuestRoom || roomMeta?.isOpenPersonalRoom) && (
                  <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-100">
                    Open Direct Meeting Link — No Academy account or login required. Simply enter your name and join below.
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-emerald-100">
                      Join Role {roomMeta?.isOpenGuestRoom ? '(Open Guest Link)' : '(Locked to Your Account)'}
                    </label>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C28E2B]/20 border border-[#C28E2B]/40 text-[10px] font-bold uppercase tracking-wide text-[#F5D68E]">
                      <Lock className="w-3 h-3" />
                      {verifiedViewer.authenticated
                        ? verifiedViewer.role
                        : viewerRole === 'guest'
                          ? 'guest'
                          : 'student'}
                    </span>
                  </div>
                  {isVerifyingIdentity ? (
                    <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-100 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#F5D68E] shrink-0" />
                      <span>
                        Signing you in automatically with your Academy Portal session...
                      </span>
                    </div>
                  ) : (
                    <>
                  {(() => {
                    const isOpenLinkRoom = Boolean(
                      roomMeta?.isOpenPersonalRoom || roomMeta?.isOpenGuestRoom
                    );
                    const staffSlotRole: ClassroomViewerRole =
                      verifiedViewer.authenticated &&
                      (verifiedViewer.role === 'admin' ||
                        verifiedViewer.role === 'manager' ||
                        verifiedViewer.role === 'coordinator' ||
                        verifiedViewer.role === 'accountant')
                        ? verifiedViewer.role
                        : 'coordinator';
                    const staffSlotLabel =
                      verifiedViewer.role === 'admin'
                        ? 'Admin (Host)'
                        : verifiedViewer.role === 'manager'
                          ? 'Manager (Host)'
                          : verifiedViewer.role === 'accountant'
                            ? 'Accountant'
                            : 'Manager / Coord.';
                    const roleOptions: Array<{ id: ClassroomViewerRole; label: string }> = [
                      { id: 'student', label: 'Student' },
                      isOpenLinkRoom && !verifiedViewer.authenticated
                        ? { id: 'guest', label: 'Guest (Direct)' }
                        : { id: 'parent', label: 'Parent (Monitor)' },
                      { id: 'teacher', label: 'Teacher (Host)' },
                      { id: staffSlotRole, label: staffSlotLabel },
                    ];
                    return (
                      <div className="grid grid-cols-2 gap-2">
                        {roleOptions.map((r) => {
                          const isAllowed = verifiedViewer.authenticated
                            ? verifiedViewer.role === r.id
                            : r.id === 'student' || (isOpenLinkRoom && r.id === 'guest');
                          const isSelected = viewerRole === r.id && isAllowed;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              disabled={!isAllowed}
                              onClick={() => {
                                if (isAllowed) setViewerRole(r.id);
                              }}
                              title={
                                isAllowed
                                  ? `Joining as ${r.label}`
                                  : 'Disabled — only available when signed in with that role'
                              }
                              className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border flex items-center justify-between gap-1.5 transition-colors ${
                                isSelected
                                  ? 'bg-[#0B3B2E] border-[#C28E2B] text-[#F5D68E] cursor-pointer'
                                  : isAllowed
                                    ? 'bg-[#071D17] border-white/25 text-white hover:border-[#C28E2B]/60 cursor-pointer'
                                    : 'bg-[#071D17]/60 border-white/10 text-slate-400 opacity-45 cursor-not-allowed'
                              }`}
                            >
                              <span className="truncate">{r.label}</span>
                              {isSelected ? (
                                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#F5D68E]" />
                              ) : isAllowed ? (
                                <User className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
                              ) : (
                                <Lock className="w-3 h-3 shrink-0 opacity-75" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {verifiedViewer.authenticated ? (
                    <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-200/90 pt-1">
                      <span>
                        Auto-Signed In via Portal:{' '}
                        <strong className="text-white">{verifiedViewer.fullName}</strong>
                      </span>
                      {!authToken && (
                        <button
                          type="button"
                          onClick={handleStudioSignOut}
                          className="text-[#F5D68E] hover:underline cursor-pointer"
                        >
                          Switch account
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="pt-1 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-200/80">
                        <span>
                          {roomMeta?.isOpenGuestRoom || roomMeta?.isOpenPersonalRoom
                            ? 'Guests & Students need no login.'
                            : 'Other roles require sign-in.'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setShowRoleSignIn((s) => !s);
                            setSignInError('');
                          }}
                          className="text-[#F5D68E] hover:underline font-semibold cursor-pointer"
                        >
                          {showRoleSignIn ? 'Cancel' : 'Teacher / Parent / Staff Sign In'}
                        </button>
                      </div>

                      {showRoleSignIn && (
                        <form
                          onSubmit={handleQuickRoleSignIn}
                          className="p-3 rounded-xl bg-[#071D17] border border-[#C28E2B]/30 space-y-2.5 text-xs"
                        >
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSignInKind('portal')}
                              className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer ${
                                signInKind === 'portal'
                                  ? 'bg-[#C28E2B] text-slate-950 font-bold'
                                  : 'bg-white/5 text-slate-300'
                              }`}
                            >
                              Teacher / Parent / Staff
                            </button>
                            <button
                              type="button"
                              onClick={() => setSignInKind('admin')}
                              className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer ${
                                signInKind === 'admin'
                                  ? 'bg-[#C28E2B] text-slate-950 font-bold'
                                  : 'bg-white/5 text-slate-300'
                              }`}
                            >
                              Admin
                            </button>
                          </div>
                          {signInKind === 'portal' && (
                            <input
                              type="email"
                              value={signInEmail}
                              onChange={(e) => setSignInEmail(e.target.value)}
                              placeholder="Portal Email"
                              className="w-full h-9 px-3 rounded-lg bg-[#0C2A22] border border-white/15 text-xs text-white"
                            />
                          )}
                          <input
                            type="password"
                            value={signInPassword}
                            onChange={(e) => setSignInPassword(e.target.value)}
                            placeholder={signInKind === 'admin' ? 'Admin Password' : 'Password'}
                            className="w-full h-9 px-3 rounded-lg bg-[#0C2A22] border border-white/15 text-xs text-white"
                          />
                          {signInError && (
                            <p className="text-[11px] text-rose-300">{signInError}</p>
                          )}
                          <button
                            type="submit"
                            disabled={isSigningInRole}
                            className="w-full h-9 rounded-lg bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 font-bold cursor-pointer disabled:opacity-60"
                          >
                            {isSigningInRole ? 'Verifying...' : 'Verify & Unlock My Role'}
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                    </>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-emerald-100">
                    Audio Quality Profile
                  </label>
                  <select
                    value={audioMode}
                    onChange={(e) => handleSelectAudioMode(e.target.value as AudioModeType)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#071D17] border border-[#C28E2B]/30 text-xs text-white focus:outline-none focus:border-[#C28E2B]"
                  >
                    {canUseProStudioAudio && (
                      <option value="studio_broadcast">
                        Studio Broadcast HD (Recommended · Voice Blueprint + Tajweed EQ)
                      </option>
                    )}
                    <option value="personalized_isolation">
                      Personalized Audio Isolation (Voice Blueprint Gate)
                    </option>
                    <option value="noise_removal">Noise Removal (Background Suppression)</option>
                    <option value="original_sound">
                      Original Sound (Uncompressed Acoustic / Qiraat)
                    </option>
                  </select>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  disabled={
                    isVerifyingIdentity ||
                    (verifiedViewer.authenticated && !verifiedViewer.canJoin)
                  }
                  onClick={() => enterMeetingRoom(roomCode)}
                  className="w-full min-h-[48px] rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] disabled:bg-slate-700 disabled:cursor-not-allowed text-slate-950 text-sm font-bold shadow-lg cursor-pointer transition-colors flex items-center justify-center gap-2"
                >
                  <Video className="w-4 h-4" />
                  <span>
                    {isVerifyingIdentity
                      ? 'Preparing Your Classroom...'
                      : `Enter Classroom Now (${
                          verifiedViewer.authenticated
                            ? verifiedViewer.role.charAt(0).toUpperCase() +
                              verifiedViewer.role.slice(1)
                            : viewerRole === 'guest'
                              ? 'Guest'
                              : 'Student'
                        })`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={copyInviteLink}
                  className="w-full min-h-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-emerald-100 text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 border border-white/10"
                >
                  {copiedInvite ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedInvite ? 'Room Link Copied!' : 'Copy Classroom Link'}</span>
                </button>
              </div>
            </div>
          </div>
        </main>

        <footer className="max-w-5xl w-full mx-auto text-center text-[11px] text-emerald-200/70">
          {ACADEMY_BRAND_NAME} Virtual Classroom · Works seamlessly on Desktop, Tablet &amp; Mobile
        </footer>
        {voiceBlueprintModalNode}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. ALFURQAN ACADEMY WORKPLACE HOME HUB
  // ---------------------------------------------------------------------------
  if (viewMode === 'hub') {
    const isDarkHub = hubAppearance === 'dark';
    const accentBg =
      hubThemeAccent === 'bloom'
        ? 'bg-[#1D4ED8]'
        : hubThemeAccent === 'agave'
          ? 'bg-[#0B3B2E]'
          : hubThemeAccent === 'rose'
            ? 'bg-[#881337]'
            : 'bg-[#0B3B2E]';

    return (
      <div
        className={`min-h-screen flex flex-col ${
          isDarkHub ? 'bg-[#071D17] text-white' : 'bg-[#F8F6F1] text-slate-900'
        }`}
      >
        {/* Top Workplace Chrome */}
        <header
          className={`h-14 px-4 border-b flex items-center justify-between gap-3 ${
            isDarkHub ? 'bg-[#0B2B22] border-[#C28E2B]/30' : 'bg-white border-amber-200/80'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={ACADEMY_LOGO_URL}
              alt={ACADEMY_BRAND_NAME}
              className="h-9 w-auto rounded-lg object-contain bg-white px-1.5 py-0.5 border border-amber-200 shrink-0"
            />
            <span className="text-sm sm:text-base font-bold tracking-tight whitespace-nowrap text-[#0B3B2E] dark:text-[#F5D68E]">
              <span className={isDarkHub ? 'text-[#F5D68E]' : 'text-[#0B3B2E]'}>
                Virtual Classroom Hub
              </span>
            </span>
          </div>

          <div className="hidden md:flex items-center flex-1 max-w-md mx-4">
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && joinCodeInput.trim()) {
                  const code = joinCodeInput.trim().replace(/^.*#classroom\//, '');
                  setRoomCode(code);
                  setViewMode('lobby');
                }
              }}
              placeholder="Paste permanent student link or room ID..."
              className={`w-full h-9 px-3.5 rounded-lg text-xs border focus:outline-none ${
                isDarkHub
                  ? 'bg-[#071D17] border-[#C28E2B]/30 text-white'
                  : 'bg-[#F8F6F1] border-slate-300 text-slate-800 focus:border-[#0B3B2E]'
              }`}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            {!isInstalled && (
              <button
                type="button"
                onClick={() => void promptInstall()}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${accentBg} border border-[#C28E2B]/40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap`}
              >
                <Download className="w-3.5 h-3.5 text-[#F5D68E]" />
                <span className="hidden sm:inline">
                  {canPromptNative ? 'Install App' : 'Get Desktop / Mobile App'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              aria-label="Classroom Settings"
              className={`p-2 rounded-lg cursor-pointer ${
                isDarkHub ? 'hover:bg-white/10' : 'hover:bg-slate-100'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'profile' ? 'none' : 'profile'))}
              className="w-8 h-8 rounded-full bg-white border border-[#C28E2B]/60 overflow-hidden cursor-pointer relative"
            >
              <StudioProfileAvatar
                avatarUrl={hubData?.user?.avatarUrl || verifiedViewer.avatarUrl}
                name={displayName || hubData?.user?.fullName || ACADEMY_BRAND_NAME}
                fallbackToIcon
                className="w-full h-full rounded-full"
              />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
            </button>
            {onExitStudio && (
              <button
                type="button"
                onClick={onExitStudio}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                  isDarkHub
                    ? 'border-[#C28E2B]/40 text-[#F5D68E] hover:bg-white/10'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Exit
              </button>
            )}

            {openMenu === 'profile' && (
              <div
                className={`absolute right-0 top-11 z-40 w-64 rounded-2xl border shadow-2xl p-4 space-y-3 ${
                  isDarkHub ? 'bg-[#0C2A22] border-[#C28E2B]/40 text-white' : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex flex-col items-center text-center gap-1 pb-2 border-b border-current/10">
                  <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#C28E2B]/40 bg-white">
                    <StudioProfileAvatar
                      avatarUrl={hubData?.user?.avatarUrl || verifiedViewer.avatarUrl}
                      name={displayName || ACADEMY_BRAND_NAME}
                      fallbackToIcon
                      className="w-full h-full rounded-xl"
                    />
                  </div>
                  <p className="font-bold text-sm">{displayName || ACADEMY_BRAND_NAME}</p>
                  <p className="text-xs text-emerald-500 font-semibold flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    {verifiedViewer.authenticated
                      ? `Verified · ${verifiedViewer.role.toUpperCase()}`
                      : 'Role Locked · STUDENT'}
                  </p>
                </div>
                <div className="space-y-1 text-xs">
                  {verifiedViewer.authenticated && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu('none');
                        setSettingsTab('account');
                        setShowSettingsModal(true);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-current/5 flex items-center justify-between cursor-pointer font-semibold"
                    >
                      <span>Edit Profile &amp; Photo</span>
                      <User className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu('none');
                      void promptInstall();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-current/5 flex items-center justify-between cursor-pointer"
                  >
                    <span>Download Desktop / Mobile App</span>
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu('none');
                      setSettingsTab('audio');
                      setShowSettingsModal(true);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-current/5 flex items-center justify-between cursor-pointer"
                  >
                    <span>Voice Blueprint &amp; Audio DSP</span>
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                  {verifiedViewer.authenticated && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu('none');
                        handleStudioSignOut();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-rose-500 hover:bg-rose-500/10 flex items-center justify-between cursor-pointer font-semibold"
                    >
                      <span>Sign Out Account</span>
                      <Lock className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Left Rail */}
          <aside
            className={`hidden md:flex w-20 border-r flex-col items-center py-4 gap-3 shrink-0 ${
              isDarkHub ? 'bg-[#09221B] border-[#C28E2B]/25' : 'bg-[#EFECE4] border-amber-200/80'
            }`}
          >
            {(
              [
                { id: 'home', label: 'Home', Icon: Home },
                { id: 'whiteboards', label: 'Whiteboards', Icon: PenTool },
                { id: 'recordings', label: 'Recordings', Icon: Radio },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setHubNav(item.id)}
                className={`w-16 py-2 rounded-xl flex flex-col items-center gap-1 text-[11px] font-medium cursor-pointer transition-colors ${
                  hubNav === item.id
                    ? isDarkHub
                      ? 'bg-[#C28E2B] text-slate-950 font-bold'
                      : 'bg-[#0B3B2E] text-[#F5D68E] shadow-sm font-bold'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                <item.Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="mt-auto w-16 py-2 rounded-xl flex flex-col items-center gap-1 text-[11px] font-medium opacity-70 hover:opacity-100 cursor-pointer"
            >
              <Settings className="w-5 h-5" />
              <span>Settings</span>
            </button>
          </aside>

          {/* Center Workplace Canvas */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-8">
            {hubNav === 'home' && (
              <div className="max-w-4xl mx-auto space-y-6">
                <div className="text-center space-y-1">
                  <h1 className="text-4xl sm:text-5xl font-bold font-mono tabular-nums tracking-tight">
                    <span className={isDarkHub ? 'text-[#F5D68E]' : 'text-[#0B3B2E]'}>
                      {nowClock.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </span>
                  </h1>
                  <p className="text-sm opacity-75">
                    {nowClock.toLocaleDateString([], {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </div>

                {switchedAwayNotice && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                    <div className="text-xs">
                      <p className="font-bold">Moved to your other device</p>
                      <p className="text-amber-800 mt-0.5">{switchedAwayNotice}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSwitchedAwayNotice(null)}
                      className="px-3 py-1.5 rounded-lg bg-amber-900 text-white text-xs font-semibold cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {activeDeviceSession?.hasActiveSession && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#0B3B2E] border-2 border-[#C28E2B] text-white flex flex-wrap items-center justify-between gap-3 shadow-xl">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[10px] font-bold uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        Live Session Active on Another Device
                      </span>
                      <p className="text-sm font-bold text-[#F5D68E]">
                        Class Room <span className="font-mono text-white">{activeDeviceSession.roomCode}</span> is open on{' '}
                        {activeDeviceSession.deviceLabel || 'another device'}
                      </p>
                      <p className="text-xs text-emerald-100/80">
                        You can seamlessly move this live meeting to this device without interrupting class attendance.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const targetCode = activeDeviceSession.roomCode || roomCode;
                          if (!targetCode) return;
                          void enterMeetingRoom(targetCode, false, true);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        Switch Meeting Here
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveDeviceSession(null)}
                        className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}

                {/* Alfurqan Branded Action Icons (Only Admin/Coordinator/Manager can generate new links) */}
                <div
                  className={`grid gap-4 max-w-2xl mx-auto ${
                    canCreateMeetings ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {canCreateMeetings && (
                    <button
                      type="button"
                      onClick={() => {
                        setGeneratedMeetingCode('');
                        setCopiedGeneratedLink(false);
                        setShowCreateMeetingModal(true);
                      }}
                      className="flex flex-col items-center gap-2 group cursor-pointer"
                    >
                      <div className="w-16 h-16 rounded-2xl bg-[#C28E2B] group-hover:bg-[#B07D1E] text-slate-950 flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                        <Link2 className="w-7 h-7" />
                      </div>
                      <span className="text-xs font-semibold">New Meeting Link</span>
                    </button>
                  )}

                  {canCreateMeetings && (
                    <button
                      type="button"
                      onClick={() => {
                        const newRoom = `afq-mtg-${Math.random().toString(36).slice(2, 8)}`;
                        void enterMeetingRoom(newRoom);
                      }}
                      className="flex flex-col items-center gap-2 group cursor-pointer"
                    >
                      <div className="w-16 h-16 rounded-2xl bg-[#0B3B2E] group-hover:bg-[#08261E] border border-[#C28E2B]/50 text-[#F5D68E] flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                        <Video className="w-7 h-7" />
                      </div>
                      <span className="text-xs font-semibold">Start Instant</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowJoinModal(true)}
                    className="flex flex-col items-center gap-2 group cursor-pointer"
                  >
                    <div className="w-16 h-16 rounded-2xl bg-[#0B3B2E] group-hover:bg-[#08261E] border border-[#C28E2B]/50 text-[#F5D68E] flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                      <Plus className="w-7 h-7" />
                    </div>
                    <span className="text-xs font-semibold">Join with Link</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (roomCode) {
                        void enterMeetingRoom(roomCode, true);
                      } else if (hubData?.virtualRooms?.[0]?.roomCode) {
                        void enterMeetingRoom(hubData.virtualRooms[0].roomCode, true);
                      } else {
                        setShowJoinModal(true);
                      }
                    }}
                    className="flex flex-col items-center gap-2 group cursor-pointer"
                  >
                    <div className="w-16 h-16 rounded-2xl bg-[#0B3B2E] group-hover:bg-[#08261E] border border-[#C28E2B]/40 text-[#F5D68E] flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                      <MonitorUp className="w-7 h-7" />
                    </div>
                    <span className="text-xs font-semibold">Share Screen</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setHubNav('whiteboards')}
                    className="flex flex-col items-center gap-2 group cursor-pointer"
                  >
                    <div className="w-16 h-16 rounded-2xl bg-[#0B3B2E] group-hover:bg-[#08261E] border border-[#C28E2B]/40 text-[#F5D68E] flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                      <PenTool className="w-7 h-7" />
                    </div>
                    <span className="text-xs font-semibold">Whiteboards</span>
                  </button>
                </div>

                {/* Unauthenticated Smart Entry: Portal Account Login OR Join with Meeting Link + Room Schedule */}
                {!verifiedViewer.authenticated ? (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <form
                        onSubmit={handleQuickRoleSignIn}
                        className={`rounded-2xl border p-5 space-y-3 ${
                          isDarkHub
                            ? 'bg-[#0C2A22] border-[#C28E2B]/35 text-white'
                            : 'bg-white border-amber-200/90 text-slate-900 shadow-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#C28E2B]">
                              Portal Sign In
                            </p>
                            <h2 className="text-base font-bold">
                              Login to Alfurqan Workplace
                            </h2>
                          </div>
                          <ShieldCheck className="w-6 h-6 text-[#C28E2B]" />
                        </div>
                        <p className="text-xs opacity-75">
                          Sign in once to automatically load your schedule, student rooms, and live classes.
                        </p>

                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSignInKind('portal')}
                            className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                              signInKind === 'portal'
                                ? 'bg-[#0B3B2E] text-[#F5D68E]'
                                : isDarkHub
                                  ? 'bg-white/5 text-slate-300'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            Teacher / Student / Parent / Staff
                          </button>
                          <button
                            type="button"
                            onClick={() => setSignInKind('admin')}
                            className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                              signInKind === 'admin'
                                ? 'bg-[#0B3B2E] text-[#F5D68E]'
                                : isDarkHub
                                  ? 'bg-white/5 text-slate-300'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            Admin
                          </button>
                        </div>

                        {signInKind === 'portal' && (
                          <input
                            type="email"
                            value={signInEmail}
                            onChange={(e) => setSignInEmail(e.target.value)}
                            placeholder="Portal Email"
                            className={`w-full min-h-[42px] px-3.5 rounded-xl border text-xs ${
                              isDarkHub
                                ? 'bg-[#071D17] border-[#C28E2B]/30 text-white'
                                : 'bg-[#F8F6F1] border-slate-300 text-slate-900'
                            }`}
                          />
                        )}
                        <input
                          type="password"
                          value={signInPassword}
                          onChange={(e) => setSignInPassword(e.target.value)}
                          placeholder={signInKind === 'admin' ? 'Admin Password' : 'Password'}
                          className={`w-full min-h-[42px] px-3.5 rounded-xl border text-xs ${
                            isDarkHub
                              ? 'bg-[#071D17] border-[#C28E2B]/30 text-white'
                              : 'bg-[#F8F6F1] border-slate-300 text-slate-900'
                          }`}
                        />
                        {signInError && (
                          <p className="text-xs text-rose-500 font-semibold">{signInError}</p>
                        )}
                        <button
                          type="submit"
                          disabled={isSigningInRole}
                          className="w-full min-h-[44px] rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {isSigningInRole ? 'Signing In...' : 'Sign In & Load My Classes'}
                        </button>
                      </form>

                      <div
                        className={`rounded-2xl border p-5 flex flex-col justify-between space-y-3 ${
                          isDarkHub
                            ? 'bg-[#0C2A22] border-[#C28E2B]/35 text-white'
                            : 'bg-white border-amber-200/90 text-slate-900 shadow-sm'
                        }`}
                      >
                        <div className="space-y-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#C28E2B]">
                            Quick Classroom Access
                          </p>
                          <h2 className="text-base font-bold">Join with Meeting Link or Code</h2>
                          <p className="text-xs opacity-75">
                            Paste your permanent Alfurqan classroom URL or room code received from coordination.
                          </p>
                        </div>
                        <div className="space-y-2.5">
                          <input
                            type="text"
                            value={joinCodeInput}
                            onChange={(e) => setJoinCodeInput(e.target.value)}
                            placeholder="Paste link or enter Room Code (e.g. afq-stu-...)"
                            className={`w-full min-h-[42px] px-3.5 rounded-xl border text-xs ${
                              isDarkHub
                                ? 'bg-[#071D17] border-[#C28E2B]/30 text-white'
                                : 'bg-[#F8F6F1] border-slate-300 text-slate-900'
                            }`}
                          />
                          <input
                            type="text"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="Your Full Name"
                            className={`w-full min-h-[42px] px-3.5 rounded-xl border text-xs ${
                              isDarkHub
                                ? 'bg-[#071D17] border-[#C28E2B]/30 text-white'
                                : 'bg-[#F8F6F1] border-slate-300 text-slate-900'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const raw = joinCodeInput.trim();
                              const code = raw
                                .replace(/^.*#classroom\//, '')
                                .replace(/^.*\/virtual-class\//, '')
                                .replace(/\/$/, '');
                              if (!code) {
                                setShowJoinModal(true);
                                return;
                              }
                              setRoomCode(code);
                              setViewMode('lobby');
                            }}
                            className="w-full min-h-[44px] rounded-xl bg-[#0B3B2E] hover:bg-[#08261E] border border-[#C28E2B]/40 text-[#F5D68E] text-xs font-bold cursor-pointer"
                          >
                            Enter Classroom Pre-Check
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Upcoming Class Schedule visible directly in Hub for Unique Room Links / Signed-Out Visitors */}
                    {(() => {
                      const roomStuTz: Record<string, string | undefined> = {};
                      const roomTchTz: Record<string, string | undefined> = {};
                      if (roomMeta?.schedules) {
                        for (const sc of roomMeta.schedules) {
                          if (roomMeta.studentTimezone) roomStuTz[sc.studentId] = roomMeta.studentTimezone;
                          if (roomMeta.teacherTimezone) roomTchTz[sc.teacherId] = roomMeta.teacherTimezone;
                        }
                      }
                      const guestUpcoming = roomMeta?.schedules?.length || roomMeta?.makeUpClasses?.length
                        ? computeUpcomingOccurrencesForSchedules({
                            schedules: roomMeta.schedules || [],
                            makeUps: roomMeta.makeUpClasses || [],
                            viewerTz:
                              roomMeta.studentTimezone ||
                              Intl.DateTimeFormat().resolvedOptions().timeZone,
                            teacherTzById: roomTchTz,
                            studentTzById: roomStuTz,
                            maxResults: 6,
                            horizonDays: 7,
                          })
                        : [];

                      return (
                        <div
                          className={`rounded-2xl border overflow-hidden ${
                            isDarkHub
                              ? 'bg-[#0C2A22] border-[#C28E2B]/30'
                              : 'bg-white border-amber-200/80 shadow-sm'
                          }`}
                        >
                          <div
                            className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
                              isDarkHub
                                ? 'border-[#C28E2B]/25 bg-white/5'
                                : 'border-amber-200/70 bg-[#FAF7EF]'
                            }`}
                          >
                            <span className="text-xs font-bold flex items-center gap-2">
                              <Clock className="w-4 h-4 text-[#C28E2B]" />
                              {roomMeta?.studentName
                                ? `Upcoming Classes Schedule — ${roomMeta.studentName}`
                                : 'Upcoming Classes Schedule'}
                            </span>
                            {roomMeta?.roomCode && (
                              <span className="text-[11px] font-mono opacity-75">
                                {roomMeta.roomCode}
                              </span>
                            )}
                          </div>
                          <div className="p-4 space-y-2.5">
                            {guestUpcoming.length === 0 ? (
                              <p className="text-xs opacity-75 py-3 text-center">
                                Sign in above with your Portal account or open your permanent student link to view weekly class timings in both Student and Teacher timezones.
                              </p>
                            ) : (
                              guestUpcoming.map((occ) => (
                                <div
                                  key={occ.occurrenceKey}
                                  className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                                    occ.status === 'LIVE'
                                      ? 'border-emerald-400 bg-emerald-500/10'
                                      : 'border-current/10'
                                  }`}
                                >
                                  <div className="space-y-0.5 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      {occ.status === 'LIVE' && (
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase">
                                          Live Now
                                        </span>
                                      )}
                                      {occ.isMakeUp && (
                                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-[#C28E2B] text-[10px] font-bold uppercase">
                                          {occ.isSubstitute ? 'Substitute' : 'Make-Up'}
                                        </span>
                                      )}
                                      <p className="text-sm font-bold truncate">
                                        {occ.courseTitle} · {occ.studentName}
                                      </p>
                                    </div>
                                    <p className="text-xs opacity-80 tabular-nums">
                                      {occ.viewerWeekdayFull}, {occ.viewerDateLabel} at{' '}
                                      <strong>{occ.viewerTimeSlot}</strong> ({occ.viewerTz})
                                      {occ.teacherTimeSlot && occ.teacherTz
                                        ? ` · Teacher: ${occ.teacherTimeSlot} (${occ.teacherTz})`
                                        : ''}{' '}
                                      · {occ.teacherName}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (roomCode) void enterMeetingRoom(roomCode);
                                    }}
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0B3B2E] hover:bg-[#08261E] border border-[#C28E2B]/40 text-[#F5D68E] cursor-pointer whitespace-nowrap"
                                  >
                                    Enter Room
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  /* Authenticated User Workplace Hub: Direct Auto-Loaded Upcoming Classes & Rooms */
                  <div className="space-y-5">
                    <div
                      className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                        isDarkHub
                          ? 'bg-[#0C2A22] border-[#C28E2B]/35'
                          : 'bg-white border-amber-200/80 shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl border border-[#C28E2B]/50 overflow-hidden shrink-0">
                          <StudioProfileAvatar
                            avatarUrl={hubData?.user?.avatarUrl || verifiedViewer.avatarUrl}
                            name={displayName || hubData?.user?.fullName || 'Member'}
                            className="w-full h-full rounded-xl"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">
                            Assalamu Alaikum, {displayName || hubData?.user?.fullName || 'Member'}
                          </p>
                          <p className="text-xs opacity-75">
                            Role: <strong className="uppercase">{viewerRole}</strong>
                            {hubData?.user?.timezone ? ` · ${hubData.user.timezone}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsTab('account');
                            setShowSettingsModal(true);
                          }}
                          className="px-3 py-2 rounded-xl border border-current/20 text-xs font-semibold hover:bg-current/5 cursor-pointer whitespace-nowrap"
                        >
                          Edit Profile &amp; Photo
                        </button>
                        {canCreateMeetings && (
                          <button
                            type="button"
                            onClick={() => {
                              setGeneratedMeetingCode('');
                              setCopiedGeneratedLink(false);
                              setShowCreateMeetingModal(true);
                            }}
                            className="px-3 py-2 rounded-xl text-xs font-bold bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 cursor-pointer whitespace-nowrap"
                          >
                            + Generate Link
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleStudioSignOut}
                          className="px-3 py-2 rounded-xl border border-current/15 text-xs font-semibold opacity-80 hover:opacity-100 cursor-pointer whitespace-nowrap"
                        >
                          Switch Account
                        </button>
                      </div>
                    </div>

                    {/* Auto-Fetched Upcoming & Live Classes */}
                    {(() => {
                      const stuTzById: Record<string, string | undefined> = {};
                      (hubData?.students || []).forEach((st) => {
                        if (st.timezone) stuTzById[st.id] = st.timezone;
                      });
                      const upcoming = computeUpcomingOccurrencesForSchedules({
                        schedules: hubData?.schedules || [],
                        makeUps: (hubData?.makeUpClasses || []).filter(
                          (m) =>
                            m.approvalStatus !== 'Pending Approval' &&
                            m.approvalStatus !== 'Declined'
                        ),
                        viewerTz: hubData?.user?.timezone,
                        studentTzById: stuTzById,
                        maxResults: 8,
                        horizonDays: 7,
                      });
                      const liveRoomSet = new Set((hubData?.liveRooms || []).map((lr) => lr.roomCode));

                      return (
                        <div
                          className={`rounded-2xl border overflow-hidden ${
                            isDarkHub
                              ? 'bg-[#0C2A22] border-[#C28E2B]/30'
                              : 'bg-white border-amber-200/80 shadow-sm'
                          }`}
                        >
                          <div
                            className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
                              isDarkHub
                                ? 'border-[#C28E2B]/25 bg-white/5'
                                : 'border-amber-200/70 bg-[#FAF7EF]'
                            }`}
                          >
                            <span className="text-xs font-bold flex items-center gap-2">
                              <Clock className="w-4 h-4 text-[#C28E2B]" />
                              Your Upcoming &amp; Live Classes
                            </span>
                            {hubLoading && (
                              <span className="text-[11px] opacity-70">Syncing...</span>
                            )}
                          </div>

                          <div className="p-4 space-y-2.5">
                            {upcoming.length === 0 && (hubData?.virtualRooms || []).length === 0 ? (
                              <p className="text-xs opacity-70 py-4 text-center">
                                No scheduled classes found in the next 7 days. You can join via room link above anytime.
                              </p>
                            ) : (
                              upcoming.map((occ) => {
                                const code = occ.meetingLink
                                  .replace(/^.*#classroom\//, '')
                                  .replace(/^.*\/virtual-class\//, '')
                                  .replace(/\/$/, '');
                                const isSocketLive = code ? liveRoomSet.has(code) : false;
                                const isLive = occ.status === 'LIVE' || isSocketLive;
                                return (
                                  <div
                                    key={occ.occurrenceKey}
                                    className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                                      isLive
                                        ? 'border-emerald-400 bg-emerald-500/10'
                                        : 'border-current/10'
                                    }`}
                                  >
                                    <div className="space-y-0.5 min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        {isLive && (
                                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase">
                                            Live Now
                                          </span>
                                        )}
                                        {occ.isMakeUp && (
                                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-[#C28E2B] text-[10px] font-bold uppercase">
                                            {occ.isSubstitute ? 'Substitute' : 'Make-Up'}
                                          </span>
                                        )}
                                        <p className="text-sm font-bold truncate">
                                          {occ.courseTitle} · {occ.studentName}
                                        </p>
                                      </div>
                                      <p className="text-xs opacity-75">
                                        {occ.viewerWeekdayFull}, {occ.viewerDateLabel} at{' '}
                                        <strong className="tabular-nums">{occ.viewerTimeSlot}</strong> ({occ.viewerTz})
                                        {occ.teacherTimeSlot && occ.teacherTz && occ.teacherTz !== occ.viewerTz
                                          ? ` · Teacher: ${occ.teacherTimeSlot} (${occ.teacherTz})`
                                          : ''}{' '}
                                        · {occ.teacherName}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!code) return;
                                        void enterMeetingRoom(code);
                                      }}
                                      className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${
                                        isLive
                                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                          : 'bg-[#0B3B2E] hover:bg-[#08261E] border border-[#C28E2B]/40 text-[#F5D68E]'
                                      }`}
                                    >
                                      {isLive ? 'Join Live Class' : 'Open Classroom'}
                                    </button>
                                  </div>
                                );
                              })
                            )}

                            {(hubData?.virtualRooms || []).length > 0 && (
                              <div className="pt-2 border-t border-current/10 space-y-2">
                                <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                                  Permanent Classroom Rooms
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {(hubData?.virtualRooms || []).slice(0, 6).map((rm) => (
                                    <div
                                      key={rm.id}
                                      className="p-3 rounded-xl border border-current/10 flex items-center justify-between gap-2"
                                    >
                                      <div className="min-w-0">
                                        <p className="text-xs font-bold truncate">{rm.title}</p>
                                        <p className="text-[11px] opacity-65 font-mono truncate">
                                          {rm.roomCode}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => void enterMeetingRoom(rm.roomCode)}
                                        className="px-3 py-1.5 rounded-lg bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 text-xs font-bold cursor-pointer shrink-0"
                                      >
                                        Enter
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Audio Studio & Recordings Quick Strip */}
                <div
                  className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-2 ${
                    isDarkHub
                      ? 'bg-[#0C2A22] border-[#C28E2B]/30'
                      : 'bg-white border-amber-200/80 shadow-sm'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setHubNav('recordings')}
                    className="text-xs font-semibold text-[#C28E2B] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Open recordings ({recordingsList.length})</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsTab('audio');
                      setShowSettingsModal(true);
                    }}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {voiceBlueprint
                        ? `Voice Blueprint Active (${voiceBlueprint.fundamentalHz} Hz)`
                        : 'Configure Studio Broadcast HD Audio & Bass'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {hubNav === 'whiteboards' && (
              <div className="h-[72vh] rounded-2xl overflow-hidden border border-slate-300 shadow-lg">
                <InfiniteWhiteboard
                  socket={null}
                  roomCode={roomCode || 'standalone-board'}
                  canDraw
                />
              </div>
            )}

            {hubNav === 'recordings' && (
              <div className="max-w-3xl mx-auto space-y-4">
                <h2 className="text-xl font-bold">Saved Multi-Track Class Recordings</h2>
                {recordingsList.length === 0 ? (
                  <div
                    className={`rounded-2xl border p-8 text-center space-y-2 ${
                      isDarkHub ? 'bg-[#0C2A22] border-[#C28E2B]/30' : 'bg-white border-amber-200'
                    }`}
                  >
                    <p className="text-sm font-semibold">No recordings captured yet in this session.</p>
                    <p className="text-xs opacity-70">
                      Tap Record inside any live classroom to capture both combined video and separate per-participant audio files.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {recordingsList.map((rec) => (
                      <div
                        key={rec.id}
                        className={`p-4 rounded-2xl border space-y-3 ${
                          isDarkHub ? 'bg-[#0C2A22] border-[#C28E2B]/30' : 'bg-white border-amber-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold">{rec.title}</p>
                            <p className="text-xs opacity-70">
                              {rec.createdAt} · {rec.durationSec}s · {rec.audioTracks.length} isolated voice tracks
                            </p>
                          </div>
                          <a
                            href={rec.url}
                            download={`alfurqan-video-full-${rec.id}.webm`}
                            className="px-3.5 py-2 rounded-xl bg-[#0B3B2E] border border-[#C28E2B]/40 text-[#F5D68E] text-xs font-semibold flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Full Video + Audio (.webm)
                          </a>
                        </div>
                        {rec.audioTracks.length > 0 && (
                          <div className="pt-2 border-t border-current/10 flex flex-wrap gap-2">
                            {rec.audioTracks.map((tr) => (
                              <a
                                key={tr.id}
                                href={tr.url}
                                download={`alfurqan-audio-${tr.participantName.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.webm`}
                                className="px-3 py-1.5 rounded-lg bg-[#C28E2B]/15 hover:bg-[#C28E2B]/25 border border-[#C28E2B]/35 text-xs font-semibold flex items-center gap-1.5"
                              >
                                <Mic className="w-3 h-3 text-[#C28E2B]" />
                                <span>{tr.participantName} Audio Only</span>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </main>
        </div>

        {/* Mobile Bottom Tab Bar */}
        <nav
          className={`md:hidden border-t grid grid-cols-4 h-16 ${
            isDarkHub ? 'bg-[#09221B] border-[#C28E2B]/25' : 'bg-white border-amber-200'
          }`}
        >
          {(
            [
              { id: 'home', label: 'Home', Icon: Home },
              { id: 'whiteboards', label: 'Board', Icon: PenTool },
              { id: 'recordings', label: 'Recordings', Icon: Radio },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setHubNav(t.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                hubNav === t.id ? 'text-[#C28E2B] font-bold' : 'opacity-70'
              }`}
            >
              <t.Icon className="w-5 h-5" />
              <span>{t.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium opacity-70 cursor-pointer"
          >
            <Settings className="w-5 h-5" />
            <span>Settings</span>
          </button>
        </nav>

        {/* Join Modal */}
        {showJoinModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="w-full max-w-md my-auto rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/40 text-white p-5 sm:p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#F5D68E]">Join Classroom</h3>
                <button
                  type="button"
                  onClick={() => setShowJoinModal(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value)}
                placeholder="Enter Room ID (e.g., afq-stu-1) or paste full link"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#071D17] border border-[#C28E2B]/30 text-sm text-white"
              />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={verifiedViewer.authenticated}
                placeholder="Your Name"
                className={`w-full min-h-[44px] px-3.5 rounded-xl bg-[#071D17] border border-[#C28E2B]/30 text-sm text-white ${
                  verifiedViewer.authenticated ? 'opacity-75 cursor-not-allowed' : ''
                }`}
              />
              <button
                type="button"
                onClick={() => {
                  const raw = joinCodeInput.trim();
                  const code = raw
                    .replace(/^.*#classroom\//, '')
                    .replace(/^.*\/virtual-class\//, '')
                    .replace(/\/$/, '');
                  if (!code) return;
                  setShowJoinModal(false);
                  setRoomCode(code);
                  setViewMode('lobby');
                }}
                className="w-full min-h-[44px] rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 text-sm font-bold cursor-pointer"
              >
                Continue to Room
              </button>
            </div>
          </div>
        )}

        {/* Create & Share New Meeting Link Modal (Admin / Coordinator / Manager Only) */}
        {showCreateMeetingModal && canCreateMeetings && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="w-full max-w-md my-auto rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/40 text-white p-5 sm:p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
                    Alfurqan Studio Room Generator
                  </p>
                  <h3 className="text-base font-bold text-white">Generate New Meeting Link</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateMeetingModal(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#F5D68E]/90 mb-1">
                    Meeting Title (Optional)
                  </label>
                  <input
                    type="text"
                    value={newMeetingTitle}
                    onChange={(e) => setNewMeetingTitle(e.target.value)}
                    placeholder="e.g., Quran Evaluation · Parent Meeting"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#071D17] border border-[#C28E2B]/30 text-sm text-white"
                  />
                </div>

                <label className="flex items-start gap-2 p-2.5 rounded-xl bg-[#071D17] border border-white/10 text-xs text-emerald-100 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newMeetingAllowGuest}
                    onChange={(e) => setNewMeetingAllowGuest(e.target.checked)}
                    className="mt-0.5 accent-[#C28E2B] w-4 h-4"
                  />
                  <span>
                    <strong className="block text-white">Open Link (No Account Required)</strong>
                    <span className="text-[11px] text-emerald-200/75">
                      Anyone with this link can join directly as Guest or Student without logging in.
                    </span>
                  </span>
                </label>

                <button
                  type="button"
                  disabled={isGeneratingMeeting}
                  onClick={async () => {
                    setIsGeneratingMeeting(true);
                    setCopiedGeneratedLink(false);
                    const fallbackCode = `afq-mtg-${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 5)}`;
                    try {
                      const endpoint =
                        verifiedViewer.authenticated && localAuthToken
                          ? verifiedViewer.role === 'admin'
                            ? '/api/admin/classrooms'
                            : verifiedViewer.role === 'manager' ||
                                verifiedViewer.role === 'coordinator'
                              ? '/api/staff/classrooms'
                              : null
                          : null;
                      if (endpoint && localAuthToken) {
                        const res = await fetch(endpoint, {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${localAuthToken}`,
                          },
                          body: JSON.stringify({
                            title: newMeetingTitle.trim() || `${ACADEMY_BRAND_NAME} Live Meeting`,
                            allowDirectGuestJoin: newMeetingAllowGuest,
                          }),
                        });
                        const json = (await res.json()) as {
                          ok?: boolean;
                          room?: { roomCode?: string };
                        };
                        if (res.ok && json.ok && json.room?.roomCode) {
                          setGeneratedMeetingCode(json.room.roomCode);
                          void refreshHubData();
                          return;
                        }
                      }
                      setGeneratedMeetingCode(fallbackCode);
                    } catch {
                      setGeneratedMeetingCode(fallbackCode);
                    } finally {
                      setIsGeneratingMeeting(false);
                    }
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] disabled:opacity-60 text-slate-950 text-sm font-bold cursor-pointer"
                >
                  {isGeneratingMeeting ? 'Generating Link...' : 'Generate New Meeting Link'}
                </button>

                {generatedMeetingCode && (
                  <div className="p-3.5 rounded-xl bg-[#071D17] border border-[#C28E2B]/40 space-y-2.5">
                    <p className="text-[11px] font-semibold text-[#F5D68E]">
                      Shareable Meeting URL Ready:
                    </p>
                    <p className="text-xs font-mono text-white break-all">
                      {`${window.location.origin}/#classroom/${generatedMeetingCode}`}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard
                            ?.writeText(
                              `${window.location.origin}/#classroom/${generatedMeetingCode}`
                            )
                            .catch(() => {});
                          setCopiedGeneratedLink(true);
                        }}
                        className="flex-1 min-h-[38px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedGeneratedLink ? 'Copied ✓' : 'Copy Link'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateMeetingModal(false);
                          enterMeetingRoom(generatedMeetingCode);
                        }}
                        className="flex-1 min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>Join Now</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {showSettingsModal && (
          <ClassroomSettingsModal
            tab={settingsTab}
            onTabChange={setSettingsTab}
            prefs={studioPrefs}
            onUpdatePrefs={handleUpdateStudioPrefs}
            appearance={hubAppearance}
            onAppearanceChange={setHubAppearance}
            themeAccent={hubThemeAccent}
            onThemeAccentChange={setHubThemeAccent}
            audioMode={audioMode}
            onAudioModeChange={handleSelectAudioMode}
            canUseProStudioAudio={canUseProStudioAudio}
            bassGainDb={bassGainDb}
            onBassGainDbChange={setBassGainDb}
            echoAmount={echoAmount}
            onEchoAmountChange={setEchoAmount}
            voiceBlueprint={voiceBlueprint}
            voiceBlueprintEnabled={voiceBlueprintEnabled}
            onVoiceBlueprintToggle={setVoiceBlueprintEnabled}
            onOpenVoiceBlueprintModal={() => {
              setShowSettingsModal(false);
              setShowBlueprintModal(true);
            }}
            onClearVoiceBlueprint={handleClearVoiceBlueprint}
            blurBg={blurBg}
            onBlurBgChange={setBlurBg}
            autoFrame={autoFrame}
            onAutoFrameChange={setAutoFrame}
            mirrorVideo={mirrorVideo}
            onMirrorVideoChange={setMirrorVideo}
            audioInputs={audioInputs}
            audioOutputs={audioOutputs}
            videoInputs={videoInputs}
            selectedMicId={selectedMicId}
            onSelectedMicIdChange={setSelectedMicId}
            selectedCamId={selectedCamId}
            onSelectedCamIdChange={setSelectedCamId}
            micLevel={micLevel}
            localCamStream={localCamStream}
            inMeeting={false}
            isAuthorizedNotesController={isAuthorizedNotesController}
            aiNotesEnabled={aiNotesEnabled}
            onAiNotesEnabledChange={setAiNotesEnabled}
            aiTemplateOverride={aiTemplateOverride}
            onAiTemplateOverrideChange={setAiTemplateOverride}
            authenticated={verifiedViewer.authenticated}
            role={verifiedViewer.role}
            profileData={{
              fullName: hubData?.user?.fullName || verifiedViewer.fullName || displayName,
              phone: hubData?.user?.phone || '',
              timezone: hubData?.user?.timezone || verifiedViewer.timezone || '',
              specialty: hubData?.user?.specialty || '',
              avatarUrl: hubData?.user?.avatarUrl || verifiedViewer.avatarUrl || '',
            }}
            onSaveProfile={handleSaveStudioProfile}
            onClose={() => setShowSettingsModal(false)}
          />
        )}
        {voiceBlueprintModalNode}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. ACTIVE DARK ZOOM-STYLE IN-MEETING STUDIO
  // ---------------------------------------------------------------------------
  const remotePeersList = participants.filter((p) => p.socketId !== selfSocketId);
  const totalTiles = 1 + remotePeersList.length;

  return (
    <div className="h-[100dvh] w-full bg-[#061813] text-white flex flex-col overflow-hidden relative select-none">
      {/* Hidden WebRTC remote audio elements (duck speaker stream smoothly during translated speech) */}
      {Object.entries(remoteCamStreams).map(([sockId, stream]) => {
        const peer = participants.find((p) => p.socketId === sockId);
        const shouldDuckTeacher =
          isDuckingTeacherAudio &&
          Boolean(peer && isTranslationControllerRole(peer.role));
        const shouldDuckStudent =
          isDuckingStudentAudio &&
          Boolean(peer && !isTranslationControllerRole(peer.role));
        return (
          <AudioStreamPlayer
            key={`aud-${sockId}`}
            stream={stream}
            ducked={shouldDuckTeacher || shouldDuckStudent}
            outputVolume={studioPrefs.outputVolume}
          />
        );
      })}

      {/* Floating Screen-Share Top Bar (Collapses cleanly into Corner Pill on Mobile/Click) */}
      {localScreenStream && !isControlsMinimized && (
        <div className="z-40 bg-[#0A261E] border-b border-[#C28E2B]/40 px-3 py-1.5 flex items-center justify-center gap-2 flex-wrap">
          <div className="px-3 py-1 rounded-lg bg-[#16A34A] text-white text-xs font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{screenSharePaused ? 'Screen sharing paused' : 'You are screen sharing'}</span>
          </div>
          <button
            type="button"
            onClick={togglePauseScreenShare}
            className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            {screenSharePaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{screenSharePaused ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            onClick={() => setAnnotateOverShare((a) => !a)}
            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
              annotateOverShare ? 'bg-[#C28E2B] text-slate-950 font-bold' : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Annotate</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleScreenShare(false)}
            className="px-3 py-1 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <MonitorOff className="w-3.5 h-3.5" />
            <span>Stop share</span>
          </button>
          <button
            type="button"
            onClick={() => setIsControlsMinimized(true)}
            className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[#F5D68E] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            title="Minimize control panel to corner"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Hide Controls</span>
          </button>
        </div>
      )}

      {/* Compact Corner Capsule when Controls are Hidden during Screen Share */}
      {isControlsMinimized && activeScreenShares.length > 0 && (
        <div className="fixed top-3 right-3 z-50 flex items-center gap-1.5 rounded-full bg-[#08241C]/95 backdrop-blur-md border border-[#C28E2B]/60 px-2.5 py-1.5 shadow-2xl">
          <button
            type="button"
            onClick={() => setIsControlsMinimized(false)}
            className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[#F5D68E] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Controls</span>
          </button>
          {localScreenStream && (
            <button
              type="button"
              onClick={() => void toggleScreenShare(false)}
              className="px-2.5 py-1 rounded-full bg-[#DC2626] hover:bg-red-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <MonitorOff className="w-3.5 h-3.5" />
              <span>Stop</span>
            </button>
          )}
        </div>
      )}

      {/* Always-Visible Floating Mic On/Off Button during Mobile Screen Share OR Minimized Controls */}
      {activeScreenShares.length > 0 && (
        <button
          type="button"
          onClick={() => void toggleMic()}
          aria-label={micOn ? 'Mute Microphone' : 'Unmute Microphone'}
          className={`fixed z-50 w-14 h-14 rounded-full shadow-2xl border-2 flex flex-col items-center justify-center cursor-pointer transition-transform active:scale-95 ${
            isControlsMinimized ? 'bottom-4 right-4 flex' : 'bottom-20 right-3 md:hidden flex'
          } ${
            micOn
              ? 'bg-[#0B3B2E] border-[#C28E2B] text-white'
              : 'bg-[#DC2626] border-white/50 text-white'
          }`}
        >
          {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
          <span className="text-[9px] font-bold leading-none mt-0.5">
            {micOn ? 'MIC ON' : 'MUTED'}
          </span>
        </button>
      )}

      {/* Alfurqan Branded Top Header Bar (hidden smoothly when controls minimized during share) */}
      {!(isControlsMinimized && activeScreenShares.length > 0) && (
      <header className="h-12 px-3 sm:px-4 bg-[#0B3B2E] border-b border-[#C28E2B]/35 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-8 px-1.5 rounded-lg bg-white flex items-center justify-center shrink-0 border border-[#C28E2B]/40">
            <img
              src={ACADEMY_LOGO_URL}
              alt={ACADEMY_BRAND_NAME}
              className="h-6 w-auto object-contain hidden sm:block"
            />
            <img
              src={ACADEMY_ICON_URL}
              alt={ACADEMY_BRAND_NAME}
              className="h-6 w-6 object-contain sm:hidden"
            />
          </div>
          <p className="text-xs sm:text-sm font-semibold text-[#F5D68E] truncate">
            {roomMeta?.title || `${ACADEMY_BRAND_NAME} Classroom (${roomCode})`}
          </p>
          {studioPrefs.alwaysShowTimer && (
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-[#071D17] border border-[#C28E2B]/30 text-[11px] font-mono tabular-nums text-[#F5D68E] shrink-0">
              {formatTimer(elapsedSec)}
            </span>
          )}
          <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#071D17] border border-[#C28E2B]/30 text-[11px] text-emerald-100 shrink-0">
            <Sparkles className="w-3 h-3 text-[#F5D68E]" />
            <span>
              {canUseProStudioAudio && audioMode === 'studio_broadcast'
                ? voiceBlueprint && voiceBlueprintEnabled
                  ? `Studio HD · Voice ${voiceBlueprint.fundamentalHz}Hz`
                  : 'Studio Broadcast HD'
                : audioMode === 'personalized_isolation'
                  ? voiceBlueprint && voiceBlueprintEnabled
                    ? `Voice Blueprint: ${voiceBlueprint.fundamentalHz}Hz`
                    : 'Vocal Clarity: on'
                  : audioMode === 'original_sound'
                    ? 'Original sound: on'
                    : 'Noise removal: on'}
            </span>
          </span>
          {isRecording && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-[11px] font-bold animate-pulse shrink-0">
              <span className="w-2 h-2 rounded-full bg-white" /> REC
            </span>
          )}
          {isAuthorizedNotesController && (
            <button
              type="button"
              onClick={() => {
                const next = !aiNotesEnabled;
                setAiNotesEnabled(next);
                if (!next && aiCaptureRef.current) {
                  void aiCaptureRef.current.cancel();
                  aiCaptureRef.current = null;
                  setAiCaptureState('idle');
                  setMeetingNotice('AI Notes turned OFF.');
                  window.setTimeout(() => setMeetingNotice(null), 2500);
                } else if (next) {
                  setMeetingNotice('AI Notes turned ON — listening for class instruction.');
                  window.setTimeout(() => setMeetingNotice(null), 2500);
                }
              }}
              title={
                aiNotesEnabled
                  ? 'AI Notes is ON (Click to turn OFF)'
                  : 'AI Notes is OFF (Click to turn ON)'
              }
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${
                aiNotesEnabled
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-[#071D17] border-white/20 text-slate-300 hover:border-[#C28E2B]/50 hover:text-white'
              }`}
            >
              <Sparkles
                className={`w-3 h-3 ${
                  aiNotesEnabled ? 'text-emerald-400 animate-pulse' : 'text-slate-400'
                }`}
              />
              <span>
                {aiNotesEnabled
                  ? aiCaptureState === 'recording'
                    ? 'AI Notes: ON · Live'
                    : aiCaptureState === 'finalizing'
                      ? 'AI Notes: Sending PDF...'
                      : 'AI Notes: ON'
                  : 'AI Notes: OFF'}
              </span>
            </button>
          )}
          {isTranslationController && (
            <button
              type="button"
              onClick={() =>
                setRightSidebar((r) => (r === 'translation' ? 'none' : 'translation'))
              }
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${
                translationState.masterEnabled
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-[#071D17] border-white/15 text-slate-300 hover:border-[#C28E2B]/50'
              }`}
            >
              <Languages className="w-3 h-3 text-[#F5D68E]" />
              <span>
                {translationState.masterEnabled
                  ? 'Voice Dub: ON'
                  : 'Voice Dub: OFF'}
              </span>
            </button>
          )}
          {!isTranslationController &&
            translationState.masterEnabled &&
            myStudentAssignment?.enabled &&
            myStudentAssignment.languageCode !== 'original' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-[11px] text-emerald-200 shrink-0">
                <Languages className="w-3 h-3 text-[#F5D68E]" />
                <span>
                  Audio: {getTranslationLanguageByCode(myStudentAssignment.languageCode).label}
                </span>
              </span>
            )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={copyInviteLink}
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer"
          >
            {copiedInvite ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedInvite ? 'Copied' : 'Invite'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setStageLayout((cur) =>
                cur === 'speaker'
                  ? 'gallery'
                  : cur === 'gallery'
                    ? 'multi-screen'
                    : 'speaker'
              )
            }
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline capitalize">{stageLayout}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            aria-label="Audio and Video Settings"
            className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>
      )}

      {/* Main Content Area: Stage + Optional Right Drawer */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Stage */}
        <div className="flex-1 flex flex-col p-2 sm:p-3 gap-2 overflow-hidden relative">
          {meetingNotice && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full bg-[#0B3B2E]/95 border border-[#C28E2B]/50 text-xs font-semibold text-[#F5D68E] shadow-xl">
              {meetingNotice}
            </div>
          )}

          {/* Read-Only Student Live Translated Subtitle Bar (Zero Student Controls; Arabic Tajweed Highlighted Untouched) */}
          {studioPrefs.showCaptions &&
            !isTranslationController &&
            translationState.masterEnabled &&
            activeTranslatedPacket && (
              <div
                className={`absolute left-1/2 -translate-x-1/2 z-30 max-w-2xl w-[92%] rounded-2xl px-4 py-2.5 shadow-2xl backdrop-blur-md border ${
                  studioPrefs.captionPosition === 'top' ? 'top-3' : 'bottom-3'
                } ${
                  studioPrefs.captionTheme === 'high_contrast'
                    ? 'bg-black/95 border-white/30'
                    : studioPrefs.captionTheme === 'emerald_cream'
                      ? 'bg-[#0B3B2E]/95 border-[#C28E2B]/55'
                      : 'bg-[#071D17]/95 border-[#C28E2B]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] text-emerald-200/80 mb-1">
                  <span className="font-bold text-[#F5D68E]">
                    {activeTranslatedPacket.teacherName} · {activeTranslatedPacket.targetLanguageLabel}
                  </span>
                  <span>
                    {activeTranslatedPacket.fallbackToOriginalAudio
                      ? 'Original Arabic Voice'
                      : 'Voice-Cloned Translation'}
                  </span>
                </div>
                <div
                  className={`flex flex-wrap gap-1.5 leading-relaxed ${
                    studioPrefs.captionFontSize === 'lg'
                      ? 'text-sm'
                      : studioPrefs.captionFontSize === 'sm'
                        ? 'text-[11px]'
                        : 'text-xs'
                  }`}
                >
                  {activeTranslatedPacket.segments.map((seg, i) => (
                    <span
                      key={`${activeTranslatedPacket.packetId}-${i}`}
                      className={
                        seg.kind === 'PROTECTED_ARABIC_TAJWEED'
                          ? 'px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[#F5D68E] font-semibold'
                          : 'text-white'
                      }
                    >
                      {seg.translatedText}
                    </span>
                  ))}
                </div>
              </div>
            )}

          {/* Teacher / Staff Live Student->Teacher Translated Subtitle Bar */}
          {isTranslationController &&
            translationState.masterEnabled &&
            translationState.studentToTeacherEnabled &&
            activeTeacherTranslatedPacket && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 max-w-2xl w-[92%] rounded-2xl bg-[#071D17]/95 border border-sky-400/45 px-4 py-2.5 shadow-2xl backdrop-blur-md">
                <div className="flex items-center justify-between gap-2 text-[10px] text-sky-200/85 mb-1">
                  <span className="font-bold text-[#F5D68E]">
                    Student ({activeTeacherTranslatedPacket.speakerName || 'Student'}) → {activeTeacherTranslatedPacket.targetLanguageLabel}
                  </span>
                  <span>
                    {activeTeacherTranslatedPacket.fallbackToOriginalAudio
                      ? 'Original Recitation'
                      : 'Live Student Translation'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs leading-relaxed">
                  {activeTeacherTranslatedPacket.segments.map((seg, i) => (
                    <span
                      key={`${activeTeacherTranslatedPacket.packetId}-${i}`}
                      className={
                        seg.kind === 'PROTECTED_ARABIC_TAJWEED'
                          ? 'px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[#F5D68E] font-semibold'
                          : 'text-white'
                      }
                    >
                      {seg.translatedText}
                    </span>
                  ))}
                </div>
                <p className="mt-1 text-[10px] text-slate-300/80 italic truncate">
                  Original: “{activeTeacherTranslatedPacket.sourceTranscript}”
                </p>
              </div>
            )}

          {latestRecording && (
            <div className="z-30 bg-[#0A261E] border border-[#C28E2B]/45 rounded-2xl p-3 shadow-xl flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-[#F5D68E]">
                  Multi-Track Recording Ready ({latestRecording.durationSec}s)
                </p>
                <p className="text-[11px] text-emerald-200/80">
                  Download full video+audio or isolated voice files separately:
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <a
                  href={latestRecording.url}
                  download={`alfurqan-video-${roomCode || 'session'}.webm`}
                  className="px-3 py-1.5 rounded-lg bg-[#C28E2B] text-slate-950 font-bold flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  Full Video
                </a>
                {latestRecording.audioTracks.map((tr) => (
                  <a
                    key={tr.id}
                    href={tr.url}
                    download={`alfurqan-voice-${tr.participantName.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.webm`}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0B3B2E] border border-[#C28E2B]/40 text-emerald-100 font-semibold flex items-center gap-1"
                  >
                    <Mic className="w-3 h-3 text-[#F5D68E]" />
                    <span>{tr.participantName}</span>
                  </a>
                ))}
                <button
                  type="button"
                  onClick={() => setLatestRecording(null)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Floating Emoji Reactions */}
          <div className="pointer-events-none absolute bottom-6 right-6 z-30 flex flex-col items-end gap-2">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                className="px-3 py-1.5 rounded-full bg-black/75 border border-white/15 text-sm font-medium flex items-center gap-2 animate-bounce shadow-lg"
              >
                <span className="text-xl">{r.emoji}</span>
                <span className="text-xs text-slate-200">{r.senderName}</span>
              </div>
            ))}
          </div>

          {/* Whiteboard Workspace OR Active Screen Share OR Video Grid */}
          {showWhiteboard ? (
            <div className="flex-1 flex flex-col lg:flex-row gap-2 overflow-hidden">
              <div className="flex-1 min-h-0">
                <InfiniteWhiteboard
                  socket={socketInstance}
                  roomCode={roomCode}
                  canDraw={canDrawOnWhiteboard}
                  initialObjects={initialWbObjects}
                  initialBackground={wbMeta.background}
                  initialActivePage={wbMeta.activePage}
                  onExportCanvasRef={(el) => {
                    whiteboardCanvasElRef.current = el;
                  }}
                />
              </div>
              {/* Compact Participant Filmstrip beside/below Whiteboard */}
              <div className="lg:w-56 flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto shrink-0 h-28 lg:h-auto">
                <ParticipantTile
                  name={`${displayName || 'You'} (You)`}
                  role={viewerRole}
                  camOn={camOn}
                  micOn={micOn}
                  handRaised={handRaised}
                  statusEmoji={myStatusEmoji}
                  stream={localCamStream}
                  isSelf
                  mirrored={mirrorVideo}
                  blurBg={blurBg}
                  autoFrame={autoFrame}
                  filterCss={selfVideoFilterCss}
                  originalRatio={studioPrefs.originalAspectRatio}
                />
                {remotePeersList.map((p) => (
                  <ParticipantTile
                    key={p.socketId}
                    name={p.name}
                    role={p.role}
                    camOn={p.camOn}
                    micOn={p.micOn}
                    handRaised={p.handRaised}
                    statusEmoji={p.statusEmoji}
                    stream={remoteCamStreams[p.socketId]}
                    blurBg={p.blurBg}
                    autoFrame={p.autoFrame}
                  />
                ))}
              </div>
            </div>
          ) : activeScreenShares.length > 0 ? (
            <div className="flex-1 flex flex-col lg:flex-row gap-2 overflow-hidden relative">
              {/* Screen Share Canvas (supports 1 or Multiple simultaneous screen shares!) */}
              <div
                className={`flex-1 grid gap-2 min-h-0 relative ${
                  activeScreenShares.length > 1
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1'
                }`}
              >
                {activeScreenShares.map((scr) => (
                  <div
                    key={scr.key}
                    className={`relative rounded-2xl bg-black overflow-hidden flex items-center justify-center ${
                      scr.isSelf && studioPrefs.shareGreenBorder
                        ? 'border-2 border-emerald-500 shadow-[0_0_24px_rgba(16,185,129,0.2)]'
                        : 'border border-white/10'
                    }`}
                  >
                    <StreamVideoElement
                      stream={scr.stream}
                      muted={scr.isSelf}
                      className={studioPrefs.scaleShareToFit ? '!object-contain' : '!object-cover'}
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/75 text-xs font-semibold border border-white/10">
                      {scr.name}
                    </span>
                  </div>
                ))}

                {/* Annotate over shared screen! */}
                {annotateOverShare && (
                  <div className="absolute inset-0 z-20">
                    <InfiniteWhiteboard
                      socket={socketInstance}
                      roomCode={`${roomCode}-annot`}
                      canDraw={canDrawOnWhiteboard}
                      transparentOverlay
                    />
                  </div>
                )}
              </div>

              {/* Mini Floating Corner Video Tiles (Hidden smoothly on mobile when controls minimized for clean screen share) */}
              {!(isControlsMinimized && activeScreenShares.length > 0) && (
              <div className="lg:w-52 flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto shrink-0 h-28 lg:h-auto">
                {(studioPrefs.selfViewMode !== 'hide' || remotePeersList.length === 0) && (
                  <ParticipantTile
                    name={`${displayName || 'You'} (You)`}
                    role={viewerRole}
                    camOn={camOn}
                    micOn={micOn}
                    handRaised={handRaised}
                    statusEmoji={myStatusEmoji}
                    stream={localCamStream}
                    isSelf
                    mirrored={mirrorVideo}
                    blurBg={blurBg}
                    autoFrame={autoFrame}
                    filterCss={selfVideoFilterCss}
                    originalRatio={studioPrefs.originalAspectRatio}
                  />
                )}
                {remotePeersList.map((p) => (
                  <ParticipantTile
                    key={p.socketId}
                    name={p.name}
                    role={p.role}
                    camOn={p.camOn}
                    micOn={p.micOn}
                    handRaised={p.handRaised}
                    statusEmoji={p.statusEmoji}
                    stream={remoteCamStreams[p.socketId]}
                    blurBg={p.blurBg}
                    autoFrame={p.autoFrame}
                  />
                ))}
              </div>
              )}
            </div>
          ) : (
            /* Video Stage (Gallery or Speaker View) */
            <div
              className={`flex-1 grid gap-3 min-h-0 ${
                totalTiles === 1
                  ? 'grid-cols-1 max-w-4xl w-full mx-auto'
                  : totalTiles === 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : totalTiles <= 4
                      ? 'grid-cols-2'
                      : 'grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {(studioPrefs.selfViewMode !== 'hide' || remotePeersList.length === 0) && (
                <ParticipantTile
                  name={`${displayName || ACADEMY_BRAND_NAME} (You)`}
                  role={viewerRole}
                  camOn={camOn}
                  micOn={micOn}
                  handRaised={handRaised}
                  statusEmoji={myStatusEmoji}
                  stream={localCamStream}
                  isSelf
                  mirrored={mirrorVideo}
                  blurBg={blurBg}
                  autoFrame={autoFrame}
                  filterCss={selfVideoFilterCss}
                  originalRatio={studioPrefs.originalAspectRatio}
                  large={totalTiles === 1}
                />
              )}
              {remotePeersList.map((p) => (
                <ParticipantTile
                  key={p.socketId}
                  name={p.name}
                  role={p.role}
                  camOn={p.camOn}
                  micOn={p.micOn}
                  handRaised={p.handRaised}
                  statusEmoji={p.statusEmoji}
                  stream={remoteCamStreams[p.socketId]}
                  blurBg={p.blurBg}
                  autoFrame={p.autoFrame}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Drawer: Chat OR Participants OR Staff-Only Live Translation */}
        {rightSidebar !== 'none' &&
          (rightSidebar !== 'translation' || isTranslationController) && (
          <aside className="absolute inset-y-0 right-0 z-30 w-full sm:w-80 lg:static bg-[#08241C] border-l border-[#C28E2B]/30 flex flex-col shrink-0">
            <div className="px-4 py-3 border-b border-[#C28E2B]/25 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#F5D68E] truncate">
                {rightSidebar === 'chat'
                  ? 'Meeting Chat'
                  : rightSidebar === 'translation'
                    ? 'Voice Translation & Tajweed'
                    : `Participants (${participants.length})`}
              </h2>
              <button
                type="button"
                onClick={() => setRightSidebar('none')}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {rightSidebar === 'translation' && isTranslationController ? (
              <ClassroomTranslationPanel
                viewerRole={viewerRole}
                translationState={translationState}
                participants={participants}
                localVoiceBlueprint={voiceBlueprint}
                serverVoiceBlueprint={serverVoiceBlueprint}
                telemetryHistory={translationTelemetry}
                deniedNotice={translationDeniedNotice}
                onToggleMaster={(enabled) => {
                  socketRef.current?.emit('translation:set-master', { enabled });
                }}
                onUpdateTeacherSettings={(patch) => {
                  socketRef.current?.emit('translation:set-teacher-settings', patch);
                }}
                onAssignStudent={(params) => {
                  socketRef.current?.emit('translation:assign-student', params);
                }}
                onOpenVoiceBlueprintModal={() => setShowBlueprintModal(true)}
              />
            ) : rightSidebar === 'participants' ? (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {participants.map((p) => (
                    <div
                      key={p.socketId}
                      className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {p.name} {p.socketId === selfSocketId ? '(You)' : ''}
                        </p>
                        <p className="text-[10px] text-slate-400 uppercase tracking-wide">
                          {p.isHost ? 'Host' : p.role}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {p.handRaised && <Hand className="w-3.5 h-3.5 text-amber-400" />}
                        {p.screenSharing && <MonitorUp className="w-3.5 h-3.5 text-emerald-400" />}
                        {p.micOn ? (
                          <Mic className="w-3.5 h-3.5 text-slate-300" />
                        ) : (
                          <MicOff className="w-3.5 h-3.5 text-rose-400" />
                        )}
                        {p.camOn ? (
                          <Video className="w-3.5 h-3.5 text-slate-300" />
                        ) : (
                          <VideoOff className="w-3.5 h-3.5 text-rose-400" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-3 border-t border-white/10 space-y-2">
                  <button
                    type="button"
                    onClick={copyInviteLink}
                    className="w-full py-2.5 rounded-xl bg-[#0B3B2E] hover:bg-[#08261E] border border-[#C28E2B]/40 text-[#F5D68E] text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedInvite ? 'Copied Permanent Link!' : 'Copy Invite Link'}</span>
                  </button>
                  {isHostUser && (
                    <button
                      type="button"
                      onClick={() => socketRef.current?.emit('host:mute-all')}
                      className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      Mute All Participants
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* Chat Body */
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="px-3 py-2 border-b border-white/10 flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">To:</span>
                  <select
                    value={chatTargetSocketId}
                    onChange={(e) => setChatTargetSocketId(e.target.value)}
                    className="flex-1 h-8 px-2 rounded-lg bg-[#071D17] border border-[#C28E2B]/30 text-xs text-white"
                  >
                    <option value="">Everyone</option>
                    {remotePeersList.map((p) => (
                      <option key={p.socketId} value={p.socketId}>
                        {p.name} (Direct)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">
                      No messages yet. Say Assalamu Alaikum to the class!
                    </p>
                  ) : (
                    chatMessages.map((msg) => (
                      <div key={msg.id} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#F5D68E]">
                            {msg.senderName}
                            {msg.recipientName ? ` → ${msg.recipientName}` : ''}
                          </span>
                          <span className="text-slate-500 font-mono">
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 bg-white/5 rounded-xl px-3 py-2 break-words">
                          {msg.body}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={sendChat} className="p-3 border-t border-white/10 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Message everyone..."
                      className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#071D17] border border-[#C28E2B]/30 text-xs text-white focus:outline-none focus:border-[#C28E2B]"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 flex items-center justify-center cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Alfurqan Studio Toolbar (Auto-hides cleanly when minimized during Screen Share) */}
      {!(isControlsMinimized && activeScreenShares.length > 0) && (
      <footer className="z-30 bg-[#08241C] border-t border-[#C28E2B]/30 px-2 sm:px-4 py-1.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar shrink-0">
        {/* Left Audio & Video */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center rounded-xl hover:bg-white/10 transition-colors">
            <button
              type="button"
              onClick={toggleMic}
              className="min-h-[44px] px-2.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              {micOn ? (
                <Mic className="w-5 h-5 text-white" />
              ) : (
                <MicOff className="w-5 h-5 text-rose-500" />
              )}
              <span className="text-[10px] font-medium text-slate-200 whitespace-nowrap">
                {micOn ? 'Mute' : 'Unmute'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'audio' ? 'none' : 'audio'))}
              aria-label="Audio Settings Menu"
              className="min-h-[44px] px-1 flex items-center text-slate-400 hover:text-white cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center rounded-xl hover:bg-white/10 transition-colors">
            <button
              type="button"
              onClick={toggleCam}
              className="min-h-[44px] px-2.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              {camOn ? (
                <Video className="w-5 h-5 text-white" />
              ) : (
                <VideoOff className="w-5 h-5 text-rose-500" />
              )}
              <span className="text-[10px] font-medium text-slate-200 whitespace-nowrap">
                {camOn ? 'Stop Video' : 'Video'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'video' ? 'none' : 'video'))}
              aria-label="Video Effects Menu"
              className="min-h-[44px] px-1 flex items-center text-slate-400 hover:text-white cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center Zoom Controls */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setRightSidebar((r) => (r === 'participants' ? 'none' : 'participants'))}
            className={`min-h-[44px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer relative ${
              rightSidebar === 'participants' ? 'bg-white/15' : 'hover:bg-white/10'
            }`}
          >
            <div className="relative">
              <Users className="w-5 h-5" />
              <span className="absolute -top-1.5 -right-2.5 px-1 rounded-full bg-slate-700 text-[9px] font-bold">
                {participants.length || 1}
              </span>
            </div>
            <span className="text-[10px] font-medium whitespace-nowrap">Participants</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRightSidebar((r) => (r === 'chat' ? 'none' : 'chat'));
              setUnreadChatCount(0);
            }}
            className={`min-h-[44px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer relative ${
              rightSidebar === 'chat' ? 'bg-white/15' : 'hover:bg-white/10'
            }`}
          >
            <div className="relative">
              <MessageSquare className="w-5 h-5" />
              {unreadChatCount > 0 && (
                <span className="absolute -top-1.5 -right-2 px-1 rounded-full bg-[#C28E2B] text-slate-950 text-[9px] font-bold">
                  {unreadChatCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-medium whitespace-nowrap">Chat</span>
          </button>

          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'react' ? 'none' : 'react'))}
            className={`min-h-[44px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              openMenu === 'react' ? 'bg-white/15' : 'hover:bg-white/10'
            }`}
          >
            <Smile className="w-5 h-5" />
            <span className="text-[10px] font-medium whitespace-nowrap">React</span>
          </button>

          <button
            type="button"
            onClick={toggleRaiseHand}
            className={`min-h-[44px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              handRaised ? 'bg-amber-500/20 text-amber-300' : 'hover:bg-white/10'
            }`}
          >
            <Hand className="w-5 h-5" />
            <span className="text-[10px] font-medium whitespace-nowrap">Raise hand</span>
          </button>

          {isHostUser && (
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'host' ? 'none' : 'host'))}
              className={`hidden sm:flex min-h-[44px] px-2.5 rounded-xl flex-col items-center justify-center gap-0.5 cursor-pointer ${
                openMenu === 'host' ? 'bg-white/15' : 'hover:bg-white/10'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
              <span className="text-[10px] font-medium whitespace-nowrap">Host tools</span>
            </button>
          )}

          {/* Staff-Only Multilingual Voice Translation Toolbar Button (Zero Controls Rendered for Students) */}
          {isTranslationController && (
            <button
              type="button"
              onClick={() =>
                setRightSidebar((r) => (r === 'translation' ? 'none' : 'translation'))
              }
              className={`min-h-[44px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer relative ${
                rightSidebar === 'translation'
                  ? 'bg-white/15'
                  : translationState.masterEnabled
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                    : 'hover:bg-white/10'
              }`}
            >
              <div className="relative">
                <Languages className="w-5 h-5" />
                <span
                  className={`absolute -top-1.5 -right-3 px-1 rounded-full text-[8px] font-bold ${
                    translationState.masterEnabled
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-slate-600 text-white'
                  }`}
                >
                  {translationState.masterEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <span className="text-[10px] font-medium whitespace-nowrap">Translate</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !showWhiteboard;
              setShowWhiteboard(next);
              socketRef.current?.emit('wb:toggle-board', { active: next });
            }}
            className={`min-h-[44px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              showWhiteboard ? 'bg-[#C28E2B] text-slate-950 font-bold' : 'hover:bg-white/10'
            }`}
          >
            <PenTool className="w-5 h-5" />
            <span className="text-[10px] font-medium whitespace-nowrap">Whiteboard</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleScreenShare()}
            className={`min-h-[44px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              localScreenStream ? 'bg-emerald-600 text-white' : 'hover:bg-white/10 text-emerald-400'
            }`}
          >
            <MonitorUp className="w-5 h-5" />
            <span className="text-[10px] font-medium whitespace-nowrap text-white">
              {localScreenStream ? 'Sharing' : 'Share'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void toggleRecording()}
            className={`flex min-h-[44px] px-2.5 rounded-xl flex-col items-center justify-center gap-0.5 cursor-pointer ${
              isRecording ? 'bg-rose-600 text-white' : 'hover:bg-white/10 text-[#F5D68E]'
            }`}
          >
            {isRecording ? <Square className="w-5 h-5" /> : <Radio className="w-5 h-5" />}
            <span className="text-[10px] font-medium whitespace-nowrap">
              {isRecording ? 'Stop Rec' : 'Record'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'more' ? 'none' : 'more'))}
            className="min-h-[44px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 hover:bg-white/10 cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] font-medium whitespace-nowrap">More</span>
          </button>

          {activeScreenShares.length > 0 && (
            <button
              type="button"
              onClick={() => setIsControlsMinimized(true)}
              className="min-h-[44px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 hover:bg-white/10 text-[#F5D68E] cursor-pointer"
              title="Minimize toolbar to corner while screen sharing"
            >
              <Minimize2 className="w-5 h-5" />
              <span className="text-[10px] font-medium whitespace-nowrap">Hide Bar</span>
            </button>
          )}
        </div>

        {/* Right Red End Button (matching Screenshot 181242!) */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'end' ? 'none' : 'end'))}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#E02424] hover:bg-red-700 text-white text-xs font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span className="text-[10px] leading-none">End</span>
          </button>
        </div>
      </footer>
      )}

      {/* POPOVERS OVERLAYING BOTTOM BAR (Matched to Screenshots!) */}

      {/* Audio Modes, Voice Blueprint & Bass/Echo Menu (Mobile, Tablet & Desktop) */}
      {openMenu === 'audio' && (
        <div className="absolute bottom-16 left-2 sm:left-4 z-40 w-[calc(100vw-1rem)] max-w-sm max-h-[75vh] overflow-y-auto rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/40 p-4 shadow-2xl space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#F5D68E]">
              {canUseProStudioAudio ? 'Microphone Mode & Vocal Studio' : 'Microphone Mode & Voice Clarity'}
            </span>
            <button type="button" onClick={() => setOpenMenu('none')} className="text-slate-300 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-1.5">
            {(
              [
                ...(canUseProStudioAudio
                  ? [
                      {
                        id: 'studio_broadcast' as const,
                        label: 'Studio Broadcast HD (recommended)',
                        desc: 'Full 64kbps Opus + EQ warmth, Tajweed clarity & Voice Blueprint',
                        supportsBlueprint: true,
                      },
                    ]
                  : []),
                {
                  id: 'personalized_isolation' as const,
                  label: 'Personalized audio isolation',
                  desc: 'Strict Voice Blueprint isolation filter (EN, AR, Tilawat, UR)',
                  supportsBlueprint: true,
                },
                {
                  id: 'noise_removal' as const,
                  label: 'Noise removal',
                  desc: 'Suppresses fans & background clutter',
                  supportsBlueprint: false,
                },
                {
                  id: 'original_sound' as const,
                  label: 'Original sound for Qiraat',
                  desc: 'Uncompressed raw studio acoustics',
                  supportsBlueprint: false,
                },
              ]
            ).map((mode) => (
              <div
                key={mode.id}
                className={`w-full rounded-xl border transition-colors ${
                  audioMode === mode.id
                    ? 'bg-[#0B3B2E] border-[#C28E2B]'
                    : 'hover:bg-white/5 border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectAudioMode(mode.id)}
                  className="w-full text-left px-3 py-2 flex items-start justify-between gap-2 cursor-pointer"
                >
                  <div>
                    <p className="font-semibold text-white">{mode.label}</p>
                    <p className="text-[11px] text-emerald-200/75">{mode.desc}</p>
                  </div>
                  {audioMode === mode.id && <Check className="w-4 h-4 text-[#F5D68E] shrink-0 mt-0.5" />}
                </button>
                {mode.supportsBlueprint && audioMode === mode.id && (
                  <div className="px-3 pb-2.5 pt-0.5 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu('none');
                        setShowBlueprintModal(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 text-[11px] font-bold cursor-pointer"
                    >
                      {voiceBlueprint ? 'Manage Voice Blueprint' : 'Record Voice Blueprint'}
                    </button>
                    {voiceBlueprint && (
                      <span className="text-[10px] font-semibold text-emerald-200">
                        {voiceBlueprintEnabled
                          ? blueprintDiagnostics?.passing
                            ? 'Voice Locked ✓'
                            : 'Filtering Room'
                          : 'Paused'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Multilingual Voice Blueprint Calibration (Mobile + Tablet + Desktop) */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#F5D68E]">Multilingual Voice Blueprint</span>
              {voiceBlueprint && (
                <span className="text-[10px] font-mono text-emerald-300">
                  {voiceBlueprint.fundamentalHz} Hz
                </span>
              )}
            </div>
            {voiceBlueprint && (
              <p className="text-[11px] text-emerald-200/80">
                Profile: {voiceBlueprint.languagesCovered.join(' · ')}
              </p>
            )}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpenMenu('none');
                  setShowBlueprintModal(true);
                }}
                className="flex-1 min-w-[150px] py-2 px-3 rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 font-bold cursor-pointer"
              >
                {voiceBlueprint ? 'Update / Test Blueprint' : 'Record Voice Blueprint'}
              </button>
              {voiceBlueprint && (
                <>
                  <button
                    type="button"
                    onClick={() => setVoiceBlueprintEnabled((v) => !v)}
                    className={`py-2 px-2.5 rounded-xl font-semibold border cursor-pointer ${
                      voiceBlueprintEnabled
                        ? 'bg-emerald-600/30 border-emerald-400/50 text-emerald-100'
                        : 'bg-white/5 border-white/15 text-slate-300'
                    }`}
                  >
                    {voiceBlueprintEnabled ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearVoiceBlueprint}
                    className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-300 cursor-pointer"
                  >
                    Clear
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Bass Boost & Echo Sliders (Hidden for Students, visible for Teacher, Coordinator, Manager & Admin) */}
          {canUseProStudioAudio && (
            <div className="pt-2 border-t border-white/10 space-y-2.5">
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-[11px] text-emerald-100">
                  <span>Voice Bass Warmth</span>
                  <span className="font-mono text-[#F5D68E]">+{bassGainDb} dB</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={bassGainDb}
                  onChange={(e) => setBassGainDb(Number(e.target.value))}
                  className="w-full accent-[#C28E2B] cursor-pointer"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-[11px] text-emerald-100">
                  <span>Recitation Room Echo</span>
                  <span className="font-mono text-[#F5D68E]">{Math.round((echoAmount / 0.6) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.6}
                  step={0.05}
                  value={echoAmount}
                  onChange={(e) => setEchoAmount(Number(e.target.value))}
                  className="w-full accent-[#C28E2B] cursor-pointer"
                />
              </label>
            </div>
          )}

          <div className="space-y-1.5 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between text-[11px] text-emerald-200/80">
              <span>Live Mic Input Level</span>
              <span className="font-mono tabular-nums">{micLevel}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#C28E2B] transition-all duration-100"
                style={{ width: `${micLevel}%` }}
              />
            </div>
          </div>

          {audioInputs.length > 0 && (
            <div className="pt-2 border-t border-white/10 space-y-1">
              <label className="text-[11px] text-emerald-200/80">Select Microphone</label>
              <select
                value={selectedMicId}
                onChange={(e) => setSelectedMicId(e.target.value)}
                className="w-full h-8 px-2 rounded-lg bg-[#071D17] border border-[#C28E2B]/30 text-xs text-white"
              >
                <option value="">Default System Microphone</option>
                {audioInputs.map((d, idx) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Microphone ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Video Effects Menu */}
      {openMenu === 'video' && (
        <div className="absolute bottom-16 left-16 sm:left-24 z-40 w-72 rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/40 p-4 shadow-2xl space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#F5D68E]">Video Effects &amp; Camera</span>
            <button type="button" onClick={() => setOpenMenu('none')} className="text-slate-300 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <label className="flex items-center justify-between py-1.5 cursor-pointer">
            <span>Blur my background</span>
            <input
              type="checkbox"
              checked={blurBg}
              onChange={(e) => {
                setBlurBg(e.target.checked);
                socketRef.current?.emit('media:state-change', { blurBg: e.target.checked });
              }}
              className="accent-[#C28E2B] w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between py-1.5 cursor-pointer">
            <span>Auto-frame my video</span>
            <input
              type="checkbox"
              checked={autoFrame}
              onChange={(e) => {
                setAutoFrame(e.target.checked);
                socketRef.current?.emit('media:state-change', { autoFrame: e.target.checked });
              }}
              className="accent-[#C28E2B] w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between py-1.5 cursor-pointer">
            <span>Mirror my video</span>
            <input
              type="checkbox"
              checked={mirrorVideo}
              onChange={(e) => setMirrorVideo(e.target.checked)}
              className="accent-[#C28E2B] w-4 h-4"
            />
          </label>
          {videoInputs.length > 0 && (
            <div className="pt-2 border-t border-white/10 space-y-1">
              <label className="text-[11px] text-slate-400">Select Camera</label>
              <select
                value={selectedCamId}
                onChange={(e) => setSelectedCamId(e.target.value)}
                className="w-full h-8 px-2 rounded-lg bg-[#131517] border border-white/15 text-xs text-white"
              >
                <option value="">Default Camera</option>
                {videoInputs.map((d, idx) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Reactions & Status Menu */}
      {openMenu === 'react' && (
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-40 w-80 rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/40 p-4 shadow-2xl space-y-3 text-xs">
          <div className="grid grid-cols-6 gap-2 text-2xl">
            {['👏', '👍', '❤️', '🎉', '🤲', '✨'].map((emo) => (
              <button
                key={emo}
                type="button"
                onClick={() => triggerReaction(emo)}
                className="h-10 rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
              >
                {emo}
              </button>
            ))}
          </div>
          <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-1.5">
            {[
              { emoji: '✅', label: 'Yes' },
              { emoji: '❌', label: 'No' },
              { emoji: '🐢', label: 'Slower' },
              { emoji: '🚀', label: 'Faster' },
              { emoji: '☕', label: 'Away' },
              { emoji: '', label: 'Clear Status' },
            ].map((st) => (
              <button
                key={st.label}
                type="button"
                onClick={() => toggleStatusEmoji(st.emoji || undefined)}
                className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 text-left flex items-center gap-2 cursor-pointer"
              >
                <span>{st.emoji || '🧹'}</span>
                <span>{st.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Host Tools Menu */}
      {openMenu === 'host' && isHostUser && (
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-40 w-80 rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/40 p-4 shadow-2xl space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#F5D68E]">Host Controls · Alfurqan Studio</span>
            <button type="button" onClick={() => setOpenMenu('none')} className="text-slate-300 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              socketRef.current?.emit('host:suspend-activities');
              setOpenMenu('none');
            }}
            className="w-full py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-300 font-bold cursor-pointer"
          >
            Suspend participant activities
          </button>

          <div className="space-y-2 pt-1 border-t border-white/10">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-400" /> Lock meeting
              </span>
              <input
                type="checkbox"
                checked={hostSettings.lockMeeting}
                onChange={(e) =>
                  socketRef.current?.emit('host:update-settings', {
                    lockMeeting: e.target.checked,
                  })
                }
                className="accent-[#C28E2B] w-4 h-4"
              />
            </label>

            <p className="text-[11px] font-semibold text-emerald-200/80 pt-1">
              Allow all participants to:
            </p>
            {(
              [
                { key: 'allowScreenShare', label: 'Share screen' },
                { key: 'allowWhiteboardDraw', label: 'Draw on Whiteboard' },
                { key: 'allowChat', label: 'Chat' },
                { key: 'allowUnmute', label: 'Unmute themselves' },
                { key: 'allowVideo', label: 'Start video' },
                { key: 'allowRename', label: 'Rename themselves' },
              ] as const
            ).map((perm) => (
              <label key={perm.key} className="flex items-center justify-between cursor-pointer">
                <span>{perm.label}</span>
                <input
                  type="checkbox"
                  checked={hostSettings[perm.key]}
                  onChange={(e) =>
                    socketRef.current?.emit('host:update-settings', {
                      [perm.key]: e.target.checked,
                    })
                  }
                  className="accent-[#C28E2B] w-4 h-4"
                />
              </label>
            ))}

            {/* AI Class Notes & PDF Report Settings */}
            {isAuthorizedNotesController && (
              <div className="pt-2.5 mt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#F5D68E]">AI Class Report &amp; PDF Agent</span>
                  <input
                    type="checkbox"
                    checked={aiNotesEnabled}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setAiNotesEnabled(next);
                      if (!next && aiCaptureRef.current) {
                        void aiCaptureRef.current.cancel();
                        aiCaptureRef.current = null;
                        setAiCaptureState('idle');
                      }
                    }}
                    className="accent-[#C28E2B] w-4 h-4"
                  />
                </div>
                <select
                  value={aiTemplateOverride}
                  onChange={(e) => setAiTemplateOverride(e.target.value)}
                  className="w-full h-8 px-2 rounded-lg bg-[#071D17] border border-[#C28E2B]/30 text-[11px] text-white"
                >
                  <option value="">Auto Course Template ({roomMeta?.courseTitle || 'Class'})</option>
                  <option value="tajweed_nazra">Tajweed &amp; Quran Tilawat</option>
                  <option value="hifz">Hifz (Sabaq / Sabqi / Manzil)</option>
                  <option value="arabic_grammar">Arabic Grammar (Nahw &amp; Sarf)</option>
                  <option value="spoken_arabic">Spoken Arabic</option>
                  <option value="islamic_studies">Islamic Studies &amp; Duas</option>
                  <option value="urdu_english">Urdu / English Bilingual</option>
                  <option value="general">General Class Review</option>
                </select>
                {aiCaptureRef.current && aiCaptureState === 'recording' && (
                  <button
                    type="button"
                    onClick={() => {
                      const ctrl = aiCaptureRef.current;
                      if (!ctrl) return;
                      aiCaptureRef.current = null;
                      setOpenMenu('none');
                      void ctrl.finalize({
                        templateId: aiTemplateRef.current || undefined,
                        courseTitle: aiCourseTitleRef.current || undefined,
                      });
                    }}
                    className="w-full py-2 rounded-xl bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 font-bold cursor-pointer"
                  >
                    Generate &amp; Send PDF Report Now
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* More Menu (Mobile & Extra Actions) */}
      {openMenu === 'more' && (
        <div className="absolute bottom-16 right-4 z-40 w-64 rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/40 p-3 shadow-2xl space-y-1.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setOpenMenu('none');
              void toggleRecording();
            }}
            className="w-full px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center justify-between cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-rose-400" />
              {isRecording ? 'Stop Recording' : 'Record Class (Multi-Track)'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setOpenMenu('audio')}
            className="w-full px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#F5D68E]" />
            Voice Blueprint &amp; Bass Studio
          </button>
          {isHostUser && (
            <button
              type="button"
              onClick={() => setOpenMenu('host')}
              className="w-full px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Host Tools
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setOpenMenu('none');
              setShowSettingsModal(true);
            }}
            className="w-full px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-2 cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-[#F5D68E]" />
            Audio &amp; Video Settings
          </button>
          {!isInstalled && (
            <button
              type="button"
              onClick={() => {
                setOpenMenu('none');
                void promptInstall();
              }}
              className="w-full px-3 py-2.5 rounded-xl bg-[#C28E2B]/20 hover:bg-[#C28E2B]/35 text-[#F5D68E] font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Install Classroom App
            </button>
          )}
        </div>
      )}

      {/* End / Leave Confirmation Popover */}
      {openMenu === 'end' && (
        <div className="absolute bottom-16 right-3 z-40 w-64 rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/40 p-3 shadow-2xl space-y-2 text-xs">
          {isHostUser && (
            <button
              type="button"
              onClick={() => {
                socketRef.current?.emit('host:end-meeting');
                disconnectClassroom();
                setOpenMenu('none');
                if (onExitStudio) onExitStudio();
                else setViewMode('hub');
              }}
              className="w-full py-2.5 rounded-xl bg-[#E02424] hover:bg-red-700 text-white font-bold cursor-pointer"
            >
              End Meeting for All
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (studioPrefs.confirmOnLeave) {
                setConfirmLeaveModalOpen(true);
                setOpenMenu('none');
                return;
              }
              disconnectClassroom();
              setOpenMenu('none');
              if (onExitStudio) onExitStudio();
              else setViewMode('hub');
            }}
            className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer"
          >
            Leave Classroom
          </button>
          <button
            type="button"
            onClick={() => setOpenMenu('none')}
            className="w-full py-1.5 text-slate-300 hover:text-white cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {confirmLeaveModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-sm my-auto rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/50 p-5 space-y-4 text-white shadow-2xl">
            <h3 className="text-base font-bold text-[#F5D68E]">Leave Classroom?</h3>
            <p className="text-xs text-emerald-100/85">
              Are you sure you want to leave {roomMeta?.title || 'this live session'}?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmLeaveModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmLeaveModalOpen(false);
                  disconnectClassroom();
                  if (onExitStudio) onExitStudio();
                  else setViewMode('hub');
                }}
                className="px-4 py-2 rounded-xl bg-[#E02424] hover:bg-red-700 text-xs font-bold cursor-pointer"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      )}

      {showSettingsModal && (
        <ClassroomSettingsModal
          tab={settingsTab}
          onTabChange={setSettingsTab}
          prefs={studioPrefs}
          onUpdatePrefs={handleUpdateStudioPrefs}
          appearance={hubAppearance}
          onAppearanceChange={setHubAppearance}
          themeAccent={hubThemeAccent}
          onThemeAccentChange={setHubThemeAccent}
          audioMode={audioMode}
          onAudioModeChange={handleSelectAudioMode}
          canUseProStudioAudio={canUseProStudioAudio}
          bassGainDb={bassGainDb}
          onBassGainDbChange={setBassGainDb}
          echoAmount={echoAmount}
          onEchoAmountChange={setEchoAmount}
          voiceBlueprint={voiceBlueprint}
          voiceBlueprintEnabled={voiceBlueprintEnabled}
          onVoiceBlueprintToggle={setVoiceBlueprintEnabled}
          onOpenVoiceBlueprintModal={() => {
            setShowSettingsModal(false);
            setShowBlueprintModal(true);
          }}
          onClearVoiceBlueprint={handleClearVoiceBlueprint}
          blurBg={blurBg}
          onBlurBgChange={setBlurBg}
          autoFrame={autoFrame}
          onAutoFrameChange={setAutoFrame}
          mirrorVideo={mirrorVideo}
          onMirrorVideoChange={setMirrorVideo}
          audioInputs={audioInputs}
          audioOutputs={audioOutputs}
          videoInputs={videoInputs}
          selectedMicId={selectedMicId}
          onSelectedMicIdChange={setSelectedMicId}
          selectedCamId={selectedCamId}
          onSelectedCamIdChange={setSelectedCamId}
          micLevel={micLevel}
          localCamStream={localCamStream}
          inMeeting={true}
          roomCode={roomCode}
          participantsCount={participants.length}
          isHostUser={isHostUser}
          hostSettings={hostSettings}
          onUpdateHostSettings={(patch) => socketRef.current?.emit('host:update-settings', patch)}
          onMuteAllParticipants={() => socketRef.current?.emit('host:mute-all')}
          isAuthorizedNotesController={isAuthorizedNotesController}
          aiNotesEnabled={aiNotesEnabled}
          onAiNotesEnabledChange={(next) => {
            setAiNotesEnabled(next);
            if (!next && aiCaptureRef.current) {
              void aiCaptureRef.current.cancel();
              aiCaptureRef.current = null;
              setAiCaptureState('idle');
            }
          }}
          aiTemplateOverride={aiTemplateOverride}
          onAiTemplateOverrideChange={setAiTemplateOverride}
          translationActive={translationState.masterEnabled}
          screenSharingActive={Boolean(localScreenStream)}
          authenticated={verifiedViewer.authenticated}
          role={verifiedViewer.role}
          profileData={{
            fullName: hubData?.user?.fullName || verifiedViewer.fullName || displayName,
            phone: hubData?.user?.phone || '',
            timezone: hubData?.user?.timezone || verifiedViewer.timezone || '',
            specialty: hubData?.user?.specialty || '',
            avatarUrl: hubData?.user?.avatarUrl || verifiedViewer.avatarUrl || '',
          }}
          onSaveProfile={handleSaveStudioProfile}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
      {voiceBlueprintModalNode}
    </div>
  );
}

function ParticipantTile({
  name,
  role,
  camOn,
  micOn,
  handRaised,
  statusEmoji,
  stream,
  isSelf = false,
  mirrored = false,
  blurBg = false,
  autoFrame = false,
  filterCss = '',
  originalRatio = false,
  large = false,
}: {
  name: string;
  role: ClassroomViewerRole;
  camOn: boolean;
  micOn: boolean;
  handRaised: boolean;
  statusEmoji?: string;
  stream?: MediaStream | null;
  isSelf?: boolean;
  mirrored?: boolean;
  blurBg?: boolean;
  autoFrame?: boolean;
  filterCss?: string;
  originalRatio?: boolean;
  large?: boolean;
}) {
  const hasActiveVideo = camOn && Boolean(stream?.getVideoTracks().some((t) => t.enabled));

  return (
    <div
      className={`relative rounded-2xl bg-[#0A241D] border overflow-hidden flex items-center justify-center min-h-[140px] ${
        handRaised ? 'border-[#C28E2B] ring-2 ring-[#C28E2B]/40' : 'border-[#C28E2B]/25'
      }`}
    >
      {hasActiveVideo ? (
        <StreamVideoElement
          stream={stream}
          muted
          mirrored={mirrored}
          blur={blurBg}
          autoFrame={autoFrame}
          filterCss={filterCss}
          originalRatio={originalRatio}
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 p-4">
          <div
            className={`${
              large ? 'w-28 h-28 sm:w-36 sm:h-36 rounded-3xl p-4' : 'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl p-2'
            } bg-white shadow-xl flex items-center justify-center`}
          >
            <img
              src={ACADEMY_ICON_URL}
              alt={name}
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}

      {/* Top Left Badges: Hand Raised / Status Emoji / Role */}
      {(handRaised || statusEmoji) && (
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          {handRaised && (
            <span className="px-2 py-1 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-bold flex items-center gap-1 shadow">
              <Hand className="w-3.5 h-3.5" /> Raised
            </span>
          )}
          {statusEmoji && (
            <span className="px-2 py-1 rounded-lg bg-black/75 border border-white/15 text-sm shadow">
              {statusEmoji}
            </span>
          )}
        </div>
      )}

      {/* Bottom Name Tag */}
      <div className="absolute bottom-2.5 left-2.5 max-w-[85%] px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-sm border border-white/10 flex items-center gap-1.5 text-xs">
        {!micOn ? (
          <MicOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
        ) : (
          <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        )}
        <span className="font-medium text-white truncate">{name}</span>
        {role !== 'guest' && role !== 'student' && (
          <span className="px-1.5 py-0.2 rounded bg-white/15 text-[9px] uppercase font-bold text-slate-200">
            {role}
          </span>
        )}
      </div>
    </div>
  );
}

