import {
  Accessibility,
  BarChart3,
  Bell,
  Camera,
  Check,
  Keyboard,
  Lock,
  Mic,
  MonitorUp,
  Play,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Upload,
  User,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ACADEMY_BRAND_NAME, ACADEMY_LOGO_URL } from '../data/catalogData';
import type { AudioModeType, VoiceBlueprint } from '../utils/audioProcessor';

export type SettingsTabId =
  | 'general'
  | 'video'
  | 'audio'
  | 'notifications'
  | 'meetings'
  | 'recording'
  | 'share'
  | 'accessibility'
  | 'shortcuts'
  | 'statistics'
  | 'account';

export type LegacySettingsTabId = 'general' | 'profile' | 'audio' | 'video' | 'recording';

export type VirtualBackdropId =
  | 'none'
  | 'blur'
  | 'emerald_study'
  | 'masjid_arch'
  | 'warm_library';

export type VideoFilterId = 'none' | 'warm' | 'daylight' | 'emerald' | 'sepia';

export interface StudioPreferences {
  // General
  confirmOnLeave: boolean;
  reactionSkinTone: '👏' | '👏🏻' | '👏🏼' | '👏🏽' | '👏🏾' | '👏🏿';
  alwaysShowTimer: boolean;
  alwaysShowNames: boolean;
  autoCopyInviteOnStart: boolean;
  // Video & Effects
  hdVideo: boolean;
  originalAspectRatio: boolean;
  touchUpAppearance: boolean;
  adjustLowLight: boolean;
  virtualBackdrop: VirtualBackdropId;
  videoFilter: VideoFilterId;
  // Audio
  selectedSpeakerId: string;
  outputVolume: number; // 0..1
  inputVolume: number; // 0..1
  autoAdjustMic: boolean;
  spatialAudio: boolean;
  pushToTalkSpacebar: boolean;
  // Notifications & Sounds
  chimeMuteUnmute: boolean;
  chimeRaiseHand: boolean;
  chatSound: boolean;
  dndNotifications: boolean;
  // Meetings & Display
  muteOnJoin: boolean;
  camOffOnJoin: boolean;
  keepControlsVisible: boolean;
  selfViewMode: 'gallery' | 'float' | 'hide';
  animateReactions: boolean;
  // Share Screen
  scaleShareToFit: boolean;
  shareGreenBorder: boolean;
  autoMinimizeMobileShare: boolean;
  hideChatDuringShare: boolean;
  // Recording
  recordIncludeNames: boolean;
  recordTimestamps: boolean;
  // Accessibility / Captions
  showCaptions: boolean;
  captionFontSize: 'sm' | 'md' | 'lg';
  captionTheme: 'dark_gold' | 'high_contrast' | 'emerald_cream';
  captionPosition: 'bottom' | 'top';
}

export const DEFAULT_STUDIO_PREFS: StudioPreferences = {
  confirmOnLeave: false,
  reactionSkinTone: '👏',
  alwaysShowTimer: true,
  alwaysShowNames: true,
  autoCopyInviteOnStart: false,
  hdVideo: true,
  originalAspectRatio: false,
  touchUpAppearance: false,
  adjustLowLight: false,
  virtualBackdrop: 'none',
  videoFilter: 'none',
  selectedSpeakerId: '',
  outputVolume: 1.0,
  inputVolume: 0.9,
  autoAdjustMic: true,
  spatialAudio: false,
  pushToTalkSpacebar: true,
  chimeMuteUnmute: false,
  chimeRaiseHand: true,
  chatSound: true,
  dndNotifications: false,
  muteOnJoin: false,
  camOffOnJoin: false,
  keepControlsVisible: true,
  selfViewMode: 'gallery',
  animateReactions: true,
  scaleShareToFit: true,
  shareGreenBorder: true,
  autoMinimizeMobileShare: true,
  hideChatDuringShare: false,
  recordIncludeNames: true,
  recordTimestamps: true,
  showCaptions: true,
  captionFontSize: 'md',
  captionTheme: 'dark_gold',
  captionPosition: 'bottom',
};

const STUDIO_PREFS_STORAGE_KEY = 'alfurqan_studio_prefs_v1';

export function loadStudioPreferences(): StudioPreferences {
  try {
    if (typeof window === 'undefined') return DEFAULT_STUDIO_PREFS;
    const raw = window.localStorage.getItem(STUDIO_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_STUDIO_PREFS;
    const parsed = JSON.parse(raw) as Partial<StudioPreferences>;
    return { ...DEFAULT_STUDIO_PREFS, ...parsed };
  } catch {
    return DEFAULT_STUDIO_PREFS;
  }
}

export function saveStudioPreferences(prefs: StudioPreferences): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STUDIO_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export interface HostClassroomSettingsView {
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

export interface ClassroomSettingsModalProps {
  tab: SettingsTabId;
  onTabChange: (tab: SettingsTabId) => void;
  prefs: StudioPreferences;
  onUpdatePrefs: (patch: Partial<StudioPreferences>) => void;
  appearance: 'light' | 'dark' | 'system';
  onAppearanceChange: (v: 'light' | 'dark' | 'system') => void;
  themeAccent: 'classic' | 'bloom' | 'agave' | 'rose';
  onThemeAccentChange: (v: 'classic' | 'bloom' | 'agave' | 'rose') => void;
  audioMode: AudioModeType;
  onAudioModeChange: (v: AudioModeType) => void;
  canUseProStudioAudio: boolean;
  bassGainDb: number;
  onBassGainDbChange: (v: number) => void;
  echoAmount: number;
  onEchoAmountChange: (v: number) => void;
  voiceBlueprint: VoiceBlueprint | null;
  voiceBlueprintEnabled: boolean;
  onVoiceBlueprintToggle: (v: boolean) => void;
  onOpenVoiceBlueprintModal: () => void;
  onClearVoiceBlueprint: () => void;
  blurBg: boolean;
  onBlurBgChange: (v: boolean) => void;
  autoFrame: boolean;
  onAutoFrameChange: (v: boolean) => void;
  mirrorVideo: boolean;
  onMirrorVideoChange: (v: boolean) => void;
  audioInputs: MediaDeviceInfo[];
  audioOutputs: MediaDeviceInfo[];
  videoInputs: MediaDeviceInfo[];
  selectedMicId: string;
  onSelectedMicIdChange: (id: string) => void;
  selectedCamId: string;
  onSelectedCamIdChange: (id: string) => void;
  micLevel: number;
  localCamStream: MediaStream | null;
  // Meeting & Host Context (optional when opened from Hub)
  inMeeting: boolean;
  roomCode?: string;
  participantsCount?: number;
  isHostUser?: boolean;
  hostSettings?: HostClassroomSettingsView;
  onUpdateHostSettings?: (patch: Partial<HostClassroomSettingsView>) => void;
  onMuteAllParticipants?: () => void;
  // AI Notes Settings (Staff/Teacher only)
  isAuthorizedNotesController?: boolean;
  aiNotesEnabled?: boolean;
  onAiNotesEnabledChange?: (v: boolean) => void;
  aiTemplateOverride?: string;
  onAiTemplateOverrideChange?: (v: string) => void;
  // Statistics context
  translationActive?: boolean;
  screenSharingActive?: boolean;
  authenticated: boolean;
  role: string;
  profileData: {
    fullName: string;
    phone: string;
    timezone: string;
    specialty: string;
    avatarUrl: string;
  };
  onSaveProfile: (payload: {
    fullName: string;
    phone: string;
    timezone: string;
    specialty: string;
    avatarUrl: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

async function compressAvatarFile(file: File): Promise<string> {
  if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
    throw new Error('Please select a PNG, JPEG, or WebP image file.');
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

const SKIN_TONE_CLAPS: StudioPreferences['reactionSkinTone'][] = [
  '👏',
  '👏🏻',
  '👏🏼',
  '👏🏽',
  '👏🏾',
  '👏🏿',
];

export default function ClassroomSettingsModal(props: ClassroomSettingsModalProps) {
  const {
    tab,
    onTabChange,
    prefs,
    onUpdatePrefs,
    appearance,
    onAppearanceChange,
    themeAccent,
    onThemeAccentChange,
    audioMode,
    onAudioModeChange,
    canUseProStudioAudio,
    bassGainDb,
    onBassGainDbChange,
    echoAmount,
    onEchoAmountChange,
    voiceBlueprint,
    voiceBlueprintEnabled,
    onVoiceBlueprintToggle,
    onOpenVoiceBlueprintModal,
    onClearVoiceBlueprint,
    blurBg,
    onBlurBgChange,
    autoFrame,
    onAutoFrameChange,
    mirrorVideo,
    onMirrorVideoChange,
    audioInputs,
    audioOutputs,
    videoInputs,
    selectedMicId,
    onSelectedMicIdChange,
    selectedCamId,
    onSelectedCamIdChange,
    micLevel,
    localCamStream,
    inMeeting,
    roomCode,
    participantsCount = 1,
    isHostUser = false,
    hostSettings,
    onUpdateHostSettings,
    onMuteAllParticipants,
    isAuthorizedNotesController = false,
    aiNotesEnabled = false,
    onAiNotesEnabledChange,
    aiTemplateOverride = '',
    onAiTemplateOverrideChange,
    translationActive = false,
    screenSharingActive = false,
    authenticated,
    role,
    profileData,
    onSaveProfile,
    onClose,
  } = props;

  // Strict RBAC check: Only Teacher, Admin, Coordinator, Manager see Staff/Host tabs & advanced DSP
  const isStaffOrInstructor =
    role === 'teacher' ||
    role === 'admin' ||
    role === 'coordinator' ||
    role === 'manager';

  const [searchQuery, setSearchQuery] = useState('');
  const [videoSubTab, setVideoSubTab] = useState<
    'video' | 'appearance' | 'backgrounds' | 'filters'
  >('video');

  // Speaker & Mic hardware self-tests
  const [testingSpeaker, setTestingSpeaker] = useState(false);
  const [speakerTestBar, setSpeakerTestBar] = useState(0);
  const [micTestPhase, setMicTestPhase] = useState<'idle' | 'recording' | 'playing'>('idle');
  const [micTestError, setMicTestError] = useState('');
  const [micTestBar, setMicTestBar] = useState(0);
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micPlaybackRef = useRef<HTMLAudioElement | null>(null);

  // Video Preview in Video & effects tab
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const [previewOwnedStream, setPreviewOwnedStream] = useState<MediaStream | null>(null);

  // Profile form state
  const [fullNameInput, setFullNameInput] = useState(profileData.fullName);
  const [phoneInput, setPhoneInput] = useState(profileData.phone);
  const [timezoneInput, setTimezoneInput] = useState(profileData.timezone);
  const [specialtyInput, setSpecialtyInput] = useState(profileData.specialty);
  const [avatarUrlInput, setAvatarUrlInput] = useState(profileData.avatarUrl);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveMsg, setProfileSaveMsg] = useState('');
  const [profileSaveErr, setProfileSaveErr] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFullNameInput(profileData.fullName);
    setPhoneInput(profileData.phone);
    setTimezoneInput(profileData.timezone);
    setSpecialtyInput(profileData.specialty);
    setAvatarUrlInput(profileData.avatarUrl);
  }, [profileData]);

  // Attach live camera preview when Video tab is active
  useEffect(() => {
    if (tab !== 'video') {
      if (previewOwnedStream) {
        previewOwnedStream.getTracks().forEach((t) => t.stop());
        setPreviewOwnedStream(null);
      }
      return;
    }
    let cancelled = false;
    const attach = async () => {
      if (localCamStream && localCamStream.getVideoTracks().some((t) => t.readyState === 'live')) {
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = localCamStream;
        }
        return;
      }
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: selectedCamId
            ? { deviceId: { exact: selectedCamId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: false,
        });
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        setPreviewOwnedStream(s);
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = s;
        }
      } catch {
        // Camera might be blocked or unavailable
      }
    };
    void attach();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, localCamStream, selectedCamId]);

  useEffect(() => {
    if (previewVideoRef.current) {
      const stream = localCamStream || previewOwnedStream;
      if (stream && previewVideoRef.current.srcObject !== stream) {
        previewVideoRef.current.srcObject = stream;
      }
    }
  }, [localCamStream, previewOwnedStream, videoSubTab]);

  // Cleanup audio/video tests on modal unmount
  useEffect(() => {
    return () => {
      if (previewOwnedStream) {
        previewOwnedStream.getTracks().forEach((t) => t.stop());
      }
      if (micRecorderRef.current && micRecorderRef.current.state !== 'inactive') {
        micRecorderRef.current.stop();
      }
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (micPlaybackRef.current) {
        micPlaybackRef.current.pause();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navItems = useMemo(() => {
    const basic: Array<{
      id: SettingsTabId;
      label: string;
      icon: typeof Settings;
      keywords: string;
    }> = [
      {
        id: 'general',
        label: 'General',
        icon: Settings,
        keywords: 'theme appearance dark light color skin tone confirm leave timer',
      },
      {
        id: 'video',
        label: 'Video & effects',
        icon: Camera,
        keywords: 'camera video mirror hd blur background virtual filter low light touch up auto frame',
      },
      {
        id: 'audio',
        label: 'Audio',
        icon: Mic,
        keywords:
          'speaker microphone mic volume test bass echo voice blueprint noise isolation spacebar push to talk',
      },
      {
        id: 'accessibility',
        label: 'Accessibility',
        icon: Accessibility,
        keywords: 'captions subtitles translation font size color position',
      },
      {
        id: 'account',
        label: 'My account',
        icon: User,
        keywords: 'profile avatar photo timezone name phone voice blueprint account',
      },
    ];

    if (!isStaffOrInstructor) {
      return basic;
    }

    const staffTabs: Array<{
      id: SettingsTabId;
      label: string;
      icon: typeof Settings;
      keywords: string;
    }> = [
      basic[0],
      basic[1],
      basic[2],
      {
        id: 'notifications',
        label: 'Notifications & sounds',
        icon: Bell,
        keywords: 'chime sound raise hand chat notification mute do not disturb',
      },
      {
        id: 'meetings',
        label: 'Meetings & classroom',
        icon: Video,
        keywords: 'host lock waiting room unmute chat whiteboard self view toolbar join defaults',
      },
      {
        id: 'recording',
        label: 'Recording & AI notes',
        icon: Radio,
        keywords: 'record multi-track stems ai class notes pdf report email template timestamp',
      },
      {
        id: 'share',
        label: 'Share screen',
        icon: MonitorUp,
        keywords: 'screen share border scale mobile minimize corner control bar',
      },
      basic[3],
      {
        id: 'shortcuts',
        label: 'Keyboard shortcuts',
        icon: Keyboard,
        keywords: 'hotkey shortcut spacebar mute video chat screen share',
      },
      {
        id: 'statistics',
        label: 'Statistics',
        icon: BarChart3,
        keywords: 'stats encryption audio sample rate webrtc connection telemetry',
      },
      basic[4],
    ];
    return staffTabs;
  }, [isStaffOrInstructor]);

  const filteredNavItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return navItems;
    return navItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q)
    );
  }, [navItems, searchQuery]);

  // Keep active tab valid if role changes or non-staff hits restricted tab
  useEffect(() => {
    if (!navItems.some((item) => item.id === tab)) {
      onTabChange('general');
    }
  }, [navItems, tab, onTabChange]);

  const handleTestSpeaker = () => {
    if (testingSpeaker) return;
    setTestingSpeaker(true);
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = Math.max(0.05, Math.min(1, prefs.outputVolume)) * 0.25;
      master.connect(ctx.destination);
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t = ctx.currentTime + idx * 0.16;
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(0.9, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 0.3);
      });
      let tick = 0;
      const meterIv = window.setInterval(() => {
        tick += 1;
        setSpeakerTestBar(tick % 2 === 0 ? 7 : 5);
      }, 150);
      window.setTimeout(() => {
        window.clearInterval(meterIv);
        setSpeakerTestBar(0);
        setTestingSpeaker(false);
        void ctx.close().catch(() => {});
      }, 950);
    } catch {
      setTestingSpeaker(false);
      setSpeakerTestBar(0);
    }
  };

  const handleTestMicrophone = async () => {
    setMicTestError('');
    if (micTestPhase !== 'idle') {
      if (micRecorderRef.current && micRecorderRef.current.state !== 'inactive') {
        micRecorderRef.current.stop();
      }
      if (micPlaybackRef.current) {
        micPlaybackRef.current.pause();
        micPlaybackRef.current = null;
      }
      setMicTestPhase('idle');
      setMicTestBar(0);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicTestError('Microphone testing is unavailable in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: selectedMicId ? { deviceId: { exact: selectedMicId } } : true,
        video: false,
      });
      micStreamRef.current = stream;
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      micRecorderRef.current = recorder;
      setMicTestPhase('recording');

      let step = 0;
      const animIv = window.setInterval(() => {
        step += 1;
        setMicTestBar(((step * 3) % 8) + 2);
      }, 180);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        window.clearInterval(animIv);
        stream.getTracks().forEach((t) => t.stop());
        micStreamRef.current = null;
        if (chunks.length === 0) {
          setMicTestPhase('idle');
          setMicTestBar(0);
          return;
        }
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.volume = Math.max(0.1, Math.min(1, prefs.outputVolume));
        micPlaybackRef.current = audio;
        setMicTestPhase('playing');
        setMicTestBar(6);
        audio.onended = () => {
          URL.revokeObjectURL(url);
          micPlaybackRef.current = null;
          setMicTestPhase('idle');
          setMicTestBar(0);
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          micPlaybackRef.current = null;
          setMicTestPhase('idle');
          setMicTestBar(0);
        };
        void audio.play().catch(() => {
          setMicTestPhase('idle');
          setMicTestBar(0);
        });
      };

      recorder.start();
      window.setTimeout(() => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      }, 3200);
    } catch {
      setMicTestError('Could not access microphone for test recording.');
      setMicTestPhase('idle');
      setMicTestBar(0);
    }
  };

  const handleAvatarUpload = async (file?: File) => {
    if (!file) return;
    setProfileSaveErr('');
    setProfileSaveMsg('');
    try {
      const compressed = await compressAvatarFile(file);
      setAvatarUrlInput(compressed);
    } catch (err) {
      setProfileSaveErr(err instanceof Error ? err.message : 'Invalid image file.');
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaveErr('');
    setProfileSaveMsg('');
    if (!fullNameInput.trim()) {
      setProfileSaveErr('Display name is required.');
      return;
    }
    setIsSavingProfile(true);
    const res = await onSaveProfile({
      fullName: fullNameInput.trim(),
      phone: phoneInput.trim(),
      timezone: timezoneInput.trim(),
      specialty: specialtyInput.trim(),
      avatarUrl: avatarUrlInput.trim(),
    });
    setIsSavingProfile(false);
    if (!res.ok) {
      setProfileSaveErr(res.error || 'Could not update profile.');
      return;
    }
    setProfileSaveMsg('Profile updated cleanly.');
    window.setTimeout(() => setProfileSaveMsg(''), 3000);
  };

  const previewFilterCss = useMemo(() => {
    const filters: string[] = [];
    if (prefs.adjustLowLight) filters.push('brightness(1.18) contrast(1.04)');
    if (prefs.touchUpAppearance) filters.push('saturate(1.05) contrast(0.97) brightness(1.03)');
    if (prefs.videoFilter === 'warm') filters.push('sepia(0.18) saturate(1.14)');
    if (prefs.videoFilter === 'daylight') filters.push('brightness(1.06) contrast(1.08) saturate(1.05)');
    if (prefs.videoFilter === 'emerald') filters.push('hue-rotate(12deg) saturate(1.08)');
    if (prefs.videoFilter === 'sepia') filters.push('sepia(0.42) contrast(1.04)');
    return filters.join(' ');
  }, [prefs.adjustLowLight, prefs.touchUpAppearance, prefs.videoFilter]);

  const activeLevelBlocks = Math.min(10, Math.round(micLevel / 10));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Alfurqan Classroom Settings"
    >
      <div className="w-full max-w-4xl h-[90dvh] sm:h-[640px] max-h-[92dvh] rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden flex flex-col md:flex-row">
        {/* Left Navigation Rail (Zoom Workplace Style + Alfurqan Emerald Brand) */}
        <aside className="w-full md:w-64 bg-[#F7F8FA] border-b md:border-b-0 md:border-r border-slate-200 flex flex-col shrink-0">
          <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={ACADEMY_LOGO_URL}
                alt={ACADEMY_BRAND_NAME}
                className="h-6 w-auto rounded bg-white p-0.5 border border-slate-200 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0B3B2E] truncate">Settings</p>
                <p className="text-[10px] text-slate-500 truncate">
                  {isStaffOrInstructor ? `${role.toUpperCase()} · Full Suite` : 'Basic Controls'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="md:hidden p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
              aria-label="Close Settings"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 pt-3 pb-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search settings"
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B3B2E]"
              />
            </div>
          </div>

          <nav className="flex md:flex-col gap-1 px-2.5 pb-3 overflow-x-auto md:overflow-y-auto no-scrollbar">
            {filteredNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-[#0B3B2E] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#F5D68E]' : 'text-slate-500'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
            {filteredNavItems.length === 0 && (
              <p className="text-xs text-slate-500 px-3 py-4">No matching settings found.</p>
            )}
          </nav>
        </aside>

        {/* Right Detail Viewport */}
        <section className="flex-1 flex flex-col min-w-0 bg-white overflow-hidden">
          <header className="hidden md:flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {navItems.find((n) => n.id === tab)?.label || 'Settings'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {ACADEMY_BRAND_NAME} Live Studio
                <span aria-hidden="true"> · </span>
                {isStaffOrInstructor
                  ? 'Instructor & Staff Controls'
                  : 'Participant Essential Preferences'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Settings"
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs">
            {/* ==================== GENERAL ==================== */}
            {tab === 'general' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <p className="text-sm font-bold text-slate-900">Appearance &amp; Theme</p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(['light', 'dark', 'system'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onAppearanceChange(m)}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                          appearance === m
                            ? 'border-[#0B3B2E] bg-[#EEF5F2] text-[#0B3B2E] font-bold'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div
                          className={`h-8 rounded-lg mb-2 border ${
                            m === 'dark'
                              ? 'bg-[#061813] border-emerald-900'
                              : m === 'system'
                                ? 'bg-gradient-to-r from-white to-[#061813] border-slate-300'
                                : 'bg-white border-slate-200'
                          }`}
                        />
                        <span className="capitalize">{m} mode</span>
                      </button>
                    ))}
                  </div>
                </div>

                {isStaffOrInstructor && (
                  <div className="space-y-2.5">
                    <p className="text-sm font-bold text-slate-900">Studio Accent Palette</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          { id: 'agave', label: 'Alfurqan Emerald', swatch: 'bg-[#0B3B2E]' },
                          { id: 'classic', label: 'Classic Cream', swatch: 'bg-[#C28E2B]' },
                          { id: 'bloom', label: 'Sapphire Sky', swatch: 'bg-[#1D4ED8]' },
                          { id: 'rose', label: 'Velvet Rose', swatch: 'bg-[#881337]' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onThemeAccentChange(t.id)}
                          className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer ${
                            themeAccent === t.id
                              ? 'border-[#0B3B2E] bg-[#EEF5F2] font-bold text-[#0B3B2E]'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <span className={`w-4 h-4 rounded-full ${t.swatch} shrink-0`} />
                          <span className="truncate">{t.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">Reaction Skin Tone</p>
                      <p className="text-[11px] text-slate-500">
                        Default tone for classroom hand claps and reactions
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {SKIN_TONE_CLAPS.map((tone) => (
                        <button
                          key={tone}
                          type="button"
                          onClick={() => onUpdatePrefs({ reactionSkinTone: tone })}
                          className={`w-8 h-8 rounded-lg text-base flex items-center justify-center cursor-pointer ${
                            prefs.reactionSkinTone === tone
                              ? 'bg-[#0B3B2E]/10 ring-2 ring-[#0B3B2E]'
                              : 'hover:bg-slate-100'
                          }`}
                        >
                          {tone}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                      <p className="font-semibold text-slate-900">Confirm when leaving classroom</p>
                      <p className="text-[11px] text-slate-500">
                        Ask before disconnecting when clicking Leave Classroom
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={prefs.confirmOnLeave}
                      onChange={(e) => onUpdatePrefs({ confirmOnLeave: e.target.checked })}
                      className="w-4 h-4 accent-[#0B3B2E] cursor-pointer"
                    />
                  </label>

                  {isStaffOrInstructor && (
                    <>
                      <label className="p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                        <div>
                          <p className="font-semibold text-slate-900">Show elapsed class timer</p>
                          <p className="text-[11px] text-slate-500">
                            Keep live duration clock pinned in studio header
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={prefs.alwaysShowTimer}
                          onChange={(e) => onUpdatePrefs({ alwaysShowTimer: e.target.checked })}
                          className="w-4 h-4 accent-[#0B3B2E] cursor-pointer"
                        />
                      </label>

                      <label className="p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                        <div>
                          <p className="font-semibold text-slate-900">
                            Automatically copy invite link on room launch
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Copy permanent room URL to clipboard when entering a session
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={prefs.autoCopyInviteOnStart}
                          onChange={(e) =>
                            onUpdatePrefs({ autoCopyInviteOnStart: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#0B3B2E] cursor-pointer"
                        />
                      </label>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* ==================== VIDEO & EFFECTS ==================== */}
            {tab === 'video' && (
              <div className="space-y-4">
                {/* Live Camera Preview Card */}
                <div className="relative aspect-video max-h-56 w-full rounded-2xl bg-[#071D17] overflow-hidden border border-slate-200 flex items-center justify-center">
                  <video
                    ref={previewVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full ${
                      prefs.originalAspectRatio ? 'object-contain' : 'object-cover'
                    } ${mirrorVideo ? 'scale-x-[-1]' : ''} ${
                      autoFrame ? 'scale-[1.08]' : ''
                    } transition-all duration-200`}
                    style={previewFilterCss ? { filter: previewFilterCss } : undefined}
                  />
                  {blurBg && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 backdrop-blur-[1px]"
                      style={{ boxShadow: 'inset 0 0 42px rgba(11,59,46,0.55)' }}
                    />
                  )}
                  {prefs.virtualBackdrop !== 'none' && prefs.virtualBackdrop !== 'blur' && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 border-4 ${
                        prefs.virtualBackdrop === 'emerald_study'
                          ? 'border-[#0B3B2E]/80 bg-emerald-950/10'
                          : prefs.virtualBackdrop === 'masjid_arch'
                            ? 'border-[#C28E2B]/70 bg-amber-950/10'
                            : 'border-amber-800/70 bg-orange-950/10'
                      }`}
                    />
                  )}
                  <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-medium">
                    Camera Preview
                    {prefs.hdVideo ? ' · HD' : ''}
                    {mirrorVideo ? ' · Mirrored' : ''}
                  </span>
                </div>

                {/* Zoom-Style Horizontal Sub-Tabs */}
                <div className="flex items-center gap-4 border-b border-slate-200 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'video', label: 'Video' },
                      { id: 'appearance', label: 'Appearance' },
                      { id: 'backgrounds', label: 'Backgrounds' },
                      { id: 'filters', label: 'Filters' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setVideoSubTab(st.id)}
                      className={`pb-2 text-xs font-semibold border-b-2 cursor-pointer whitespace-nowrap transition-colors ${
                        videoSubTab === st.id
                          ? 'border-[#0B3B2E] text-[#0B3B2E]'
                          : 'border-transparent text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {videoSubTab === 'video' && (
                  <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                    <div>
                      <label className="block font-semibold text-slate-800 mb-1.5">Camera</label>
                      <select
                        value={selectedCamId}
                        onChange={(e) => onSelectedCamIdChange(e.target.value)}
                        className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
                      >
                        <option value="">Integrated / Default Camera</option>
                        {videoInputs.map((cam, idx) => (
                          <option key={cam.deviceId} value={cam.deviceId}>
                            {cam.label || `Camera ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-5 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={prefs.hdVideo}
                          onChange={(e) => onUpdatePrefs({ hdVideo: e.target.checked })}
                          className="w-4 h-4 accent-[#0B3B2E]"
                        />
                        <span>HD (720p)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={prefs.originalAspectRatio}
                          onChange={(e) =>
                            onUpdatePrefs({ originalAspectRatio: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#0B3B2E]"
                        />
                        <span>Original ratio</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mirrorVideo}
                          onChange={(e) => onMirrorVideoChange(e.target.checked)}
                          className="w-4 h-4 accent-[#0B3B2E]"
                        />
                        <span>Mirror my video preview</span>
                      </label>
                    </div>
                  </div>
                )}

                {videoSubTab === 'appearance' && (
                  <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                    <label className="p-3.5 flex items-center justify-between cursor-pointer">
                      <div>
                        <p className="font-semibold text-slate-900">Touch up my appearance</p>
                        <p className="text-[11px] text-slate-500">
                          Softens lighting tone across your camera feed
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={prefs.touchUpAppearance}
                        onChange={(e) => onUpdatePrefs({ touchUpAppearance: e.target.checked })}
                        className="w-4 h-4 accent-[#0B3B2E]"
                      />
                    </label>
                    <label className="p-3.5 flex items-center justify-between cursor-pointer">
                      <div>
                        <p className="font-semibold text-slate-900">Adjust for low light</p>
                        <p className="text-[11px] text-slate-500">
                          Boosts brightness in dimly lit rooms
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={prefs.adjustLowLight}
                        onChange={(e) => onUpdatePrefs({ adjustLowLight: e.target.checked })}
                        className="w-4 h-4 accent-[#0B3B2E]"
                      />
                    </label>
                    <label className="p-3.5 flex items-center justify-between cursor-pointer">
                      <div>
                        <p className="font-semibold text-slate-900">Auto-framing</p>
                        <p className="text-[11px] text-slate-500">
                          Keeps you centered inside the video tile
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={autoFrame}
                        onChange={(e) => onAutoFrameChange(e.target.checked)}
                        className="w-4 h-4 accent-[#0B3B2E]"
                      />
                    </label>
                  </div>
                )}

                {videoSubTab === 'backgrounds' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          id: 'none',
                          label: 'None',
                          swatch: 'bg-slate-100 text-slate-700',
                        },
                        {
                          id: 'blur',
                          label: 'Soft Blur',
                          swatch: 'bg-slate-200 text-slate-800 backdrop-blur',
                        },
                        ...(isStaffOrInstructor
                          ? [
                              {
                                id: 'emerald_study',
                                label: 'Alfurqan Emerald Frame',
                                swatch: 'bg-[#0B3B2E] text-[#F5D68E]',
                              },
                              {
                                id: 'masjid_arch',
                                label: 'Gold Mihrab Accent',
                                swatch: 'bg-gradient-to-br from-[#0B3B2E] to-[#C28E2B] text-white',
                              },
                              {
                                id: 'warm_library',
                                label: 'Warm Quran Library',
                                swatch: 'bg-amber-900 text-amber-100',
                              },
                            ]
                          : []),
                      ] as Array<{ id: VirtualBackdropId; label: string; swatch: string }>
                    ).map((bg) => {
                      const active =
                        (bg.id === 'blur' && blurBg) ||
                        (bg.id !== 'blur' && !blurBg && prefs.virtualBackdrop === bg.id);
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => {
                            if (bg.id === 'blur') {
                              onBlurBgChange(true);
                              onUpdatePrefs({ virtualBackdrop: 'blur' });
                            } else {
                              onBlurBgChange(false);
                              onUpdatePrefs({ virtualBackdrop: bg.id });
                            }
                          }}
                          className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                            active
                              ? 'border-[#0B3B2E] ring-2 ring-[#0B3B2E]/20'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div
                            className={`h-14 rounded-lg mb-1.5 flex items-center justify-center font-bold text-[11px] ${bg.swatch}`}
                          >
                            {bg.label}
                          </div>
                          <p className="font-semibold text-slate-800 truncate">{bg.label}</p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {videoSubTab === 'filters' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        { id: 'none', label: 'Original Natural' },
                        { id: 'daylight', label: 'Crisp Daylight' },
                        { id: 'warm', label: 'Warm Study' },
                        { id: 'emerald', label: 'Alfurqan Emerald' },
                        { id: 'sepia', label: 'Classic Parchment' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onUpdatePrefs({ videoFilter: f.id })}
                        className={`p-3 rounded-xl border text-left cursor-pointer ${
                          prefs.videoFilter === f.id
                            ? 'border-[#0B3B2E] bg-[#EEF5F2] text-[#0B3B2E] font-bold'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ==================== AUDIO ==================== */}
            {tab === 'audio' && (
              <div className="space-y-5">
                {/* Speaker Panel */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Speaker</h3>
                    {testingSpeaker && (
                      <span className="text-[11px] font-semibold text-[#0B3B2E]">
                        Playing speaker chime...
                      </span>
                    )}
                  </div>

                  {audioOutputs.length > 0 && (
                    <select
                      value={prefs.selectedSpeakerId}
                      onChange={(e) => onUpdatePrefs({ selectedSpeakerId: e.target.value })}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
                    >
                      <option value="">System Default Speaker</option>
                      {audioOutputs.map((dev, idx) => (
                        <option key={dev.deviceId} value={dev.deviceId}>
                          {dev.label || `Speaker ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleTestSpeaker}
                      className="px-3.5 py-2 rounded-xl bg-[#EEF5F2] hover:bg-[#dcebe4] text-[#0B3B2E] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{testingSpeaker ? 'Testing...' : 'Test speaker'}</span>
                    </button>
                    <div className="flex items-center gap-1" aria-label="Speaker output meter">
                      {Array.from({ length: 10 }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`w-2.5 h-5 rounded-sm border ${
                            idx < speakerTestBar
                              ? 'bg-[#0B3B2E] border-[#0B3B2E]'
                              : 'bg-slate-50 border-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between font-medium text-slate-700">
                      <span>Output volume</span>
                      <span className="font-mono tabular-nums text-[#0B3B2E]">
                        {Math.round(prefs.outputVolume * 100)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-slate-400" />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={prefs.outputVolume}
                        onChange={(e) => onUpdatePrefs({ outputVolume: Number(e.target.value) })}
                        className="flex-1 accent-[#0B3B2E] cursor-pointer"
                      />
                    </div>
                  </label>

                  {isStaffOrInstructor && (
                    <label className="flex items-center justify-between pt-2 border-t border-slate-100 cursor-pointer">
                      <div>
                        <p className="font-semibold text-slate-900">Spatial audio separation</p>
                        <p className="text-[11px] text-slate-500">
                          Separates live classroom voices from translated audio stream
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={prefs.spatialAudio}
                        onChange={(e) => onUpdatePrefs({ spatialAudio: e.target.checked })}
                        className="w-4 h-4 accent-[#0B3B2E]"
                      />
                    </label>
                  )}
                </div>

                {/* Microphone Panel */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Microphone</h3>
                    {micTestPhase !== 'idle' && (
                      <span className="text-[11px] font-semibold text-[#0B3B2E]">
                        {micTestPhase === 'recording'
                          ? 'Speak now (3s sample)...'
                          : 'Playing back recording...'}
                      </span>
                    )}
                  </div>

                  <select
                    value={selectedMicId}
                    onChange={(e) => onSelectedMicIdChange(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
                  >
                    <option value="">System Default Microphone</option>
                    {audioInputs.map((dev, idx) => (
                      <option key={dev.deviceId} value={dev.deviceId}>
                        {dev.label || `Microphone ${idx + 1}`}
                      </option>
                    ))}
                  </select>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleTestMicrophone()}
                      className="px-3.5 py-2 rounded-xl bg-[#EEF5F2] hover:bg-[#dcebe4] text-[#0B3B2E] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {micTestPhase === 'idle' ? (
                        <Mic className="w-3.5 h-3.5" />
                      ) : (
                        <Square className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {micTestPhase === 'recording'
                          ? 'Recording...'
                          : micTestPhase === 'playing'
                            ? 'Playing Back...'
                            : 'Test microphone'}
                      </span>
                    </button>
                    <div className="flex items-center gap-1" aria-label="Live microphone meter">
                      {Array.from({ length: 10 }).map((_, idx) => {
                        const lit =
                          micTestPhase !== 'idle' ? idx < micTestBar : idx < activeLevelBlocks;
                        return (
                          <span
                            key={idx}
                            className={`w-2.5 h-5 rounded-sm border ${
                              lit
                                ? 'bg-[#0B3B2E] border-[#0B3B2E]'
                                : 'bg-slate-50 border-slate-300'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                  {micTestError && <p className="text-[11px] text-rose-600">{micTestError}</p>}

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between font-medium text-slate-700">
                      <span>Input volume</span>
                      <span className="font-mono tabular-nums text-[#0B3B2E]">
                        {Math.round(prefs.inputVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.05}
                      value={prefs.inputVolume}
                      onChange={(e) => onUpdatePrefs({ inputVolume: Number(e.target.value) })}
                      className="w-full accent-[#0B3B2E] cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-medium text-slate-800">
                      Automatically adjust microphone volume
                    </span>
                    <input
                      type="checkbox"
                      checked={prefs.autoAdjustMic}
                      onChange={(e) => onUpdatePrefs({ autoAdjustMic: e.target.checked })}
                      className="w-4 h-4 accent-[#0B3B2E]"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer">
                    <div>
                      <p className="font-medium text-slate-800">
                        Press &amp; hold Spacebar to temporarily unmute
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Push-to-talk convenience while your microphone is muted
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={prefs.pushToTalkSpacebar}
                      onChange={(e) => onUpdatePrefs({ pushToTalkSpacebar: e.target.checked })}
                      className="w-4 h-4 accent-[#0B3B2E]"
                    />
                  </label>
                </div>

                {/* Audio Profile & Processing */}
                <div className="space-y-2.5">
                  <p className="text-sm font-bold text-slate-900">
                    {canUseProStudioAudio ? 'Studio Audio Profile' : 'Audio Noise Filtering'}
                  </p>
                  <div className="space-y-2">
                    {[
                      ...(canUseProStudioAudio
                        ? [
                            {
                              id: 'studio_broadcast' as const,
                              label: 'Studio Broadcast HD (Recommended)',
                              desc: 'Full 64kbps Opus + Tajweed EQ + Multilingual Voice Blueprint',
                            },
                          ]
                        : []),
                      {
                        id: 'personalized_isolation' as const,
                        label: 'Personalized audio isolation',
                        desc: 'Keeps your Voice Blueprint vocal profile clear while filtering background speakers',
                      },
                      {
                        id: 'noise_removal' as const,
                        label: 'Noise removal',
                        desc: 'Suppresses fans, AC, and ambient household noise',
                      },
                      {
                        id: 'original_sound' as const,
                        label: 'Original sound for Qiraat',
                        desc: 'Uncompressed acoustic capture for authentic Quranic recitation',
                      },
                    ].map((opt) => (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${
                          audioMode === opt.id
                            ? 'border-[#0B3B2E] bg-[#EEF5F2]'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="studio-audio-mode"
                          checked={audioMode === opt.id}
                          onChange={() => onAudioModeChange(opt.id)}
                          className="mt-0.5 accent-[#0B3B2E]"
                        />
                        <div>
                          <p className="font-semibold text-slate-900">{opt.label}</p>
                          <p className="text-[11px] text-slate-500">{opt.desc}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Voice Blueprint (Teacher/Staff full card or student clarity option) */}
                {(isStaffOrInstructor || audioMode === 'personalized_isolation') && (
                  <div className="p-4 rounded-xl bg-[#0B3B2E]/5 border border-[#C28E2B]/40 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#0B3B2E] flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-[#C28E2B]" />
                          Multilingual Voice Blueprint (Includes Ayatul Kursi)
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {voiceBlueprint
                            ? `Locked ${voiceBlueprint.fundamentalHz} Hz (${voiceBlueprint.languagesCovered.join(' · ')})`
                            : 'Enroll English, Arabic, Ayatul Kursi Tilawat & Urdu to isolate your voice cleanly.'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onOpenVoiceBlueprintModal}
                          className="px-3 py-1.5 rounded-lg bg-[#0B3B2E] text-white font-semibold cursor-pointer"
                        >
                          {voiceBlueprint ? 'Update' : 'Record Voice'}
                        </button>
                        {voiceBlueprint && (
                          <>
                            <button
                              type="button"
                              onClick={() => onVoiceBlueprintToggle(!voiceBlueprintEnabled)}
                              className={`px-2.5 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                                voiceBlueprintEnabled
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-700 border-slate-300'
                              }`}
                            >
                              {voiceBlueprintEnabled ? 'ON' : 'OFF'}
                            </button>
                            <button
                              type="button"
                              onClick={onClearVoiceBlueprint}
                              className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                              aria-label="Delete Voice Blueprint"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {canUseProStudioAudio && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="p-3 rounded-xl border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between font-semibold text-slate-800">
                        <span>Voice Bass Boost</span>
                        <span className="font-mono tabular-nums text-[#0B3B2E]">
                          +{bassGainDb} dB
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={12}
                        step={1}
                        value={bassGainDb}
                        onChange={(e) => onBassGainDbChange(Number(e.target.value))}
                        className="w-full accent-[#0B3B2E] cursor-pointer"
                      />
                    </label>

                    <label className="p-3 rounded-xl border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between font-semibold text-slate-800">
                        <span>Recitation Room Echo</span>
                        <span className="font-mono tabular-nums text-[#0B3B2E]">
                          {Math.round((echoAmount / 0.6) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.6}
                        step={0.05}
                        value={echoAmount}
                        onChange={(e) => onEchoAmountChange(Number(e.target.value))}
                        className="w-full accent-[#0B3B2E] cursor-pointer"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* ==================== NOTIFICATIONS & SOUNDS (STAFF ONLY) ==================== */}
            {tab === 'notifications' && isStaffOrInstructor && (
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                <label className="p-3.5 flex items-center justify-between cursor-pointer">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Play chime when student raises hand
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Subtle bell cue when a participant raises their hand
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.chimeRaiseHand}
                    onChange={(e) => onUpdatePrefs({ chimeRaiseHand: e.target.checked })}
                    className="w-4 h-4 accent-[#0B3B2E]"
                  />
                </label>
                <label className="p-3.5 flex items-center justify-between cursor-pointer">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Play chime on mic mute / unmute
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Audible confirmation when toggling microphone state
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.chimeMuteUnmute}
                    onChange={(e) => onUpdatePrefs({ chimeMuteUnmute: e.target.checked })}
                    className="w-4 h-4 accent-[#0B3B2E]"
                  />
                </label>
                <label className="p-3.5 flex items-center justify-between cursor-pointer">
                  <div>
                    <p className="font-semibold text-slate-900">Play sound on incoming chat</p>
                    <p className="text-[11px] text-slate-500">
                      Gentle alert tone when a message arrives in classroom chat
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.chatSound}
                    onChange={(e) => onUpdatePrefs({ chatSound: e.target.checked })}
                    className="w-4 h-4 accent-[#0B3B2E]"
                  />
                </label>
                <label className="p-3.5 flex items-center justify-between cursor-pointer">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Mute all notification chimes during live Tilawat
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Do-not-disturb sound suppression for uninterrupted recitation
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.dndNotifications}
                    onChange={(e) => onUpdatePrefs({ dndNotifications: e.target.checked })}
                    className="w-4 h-4 accent-[#0B3B2E]"
                  />
                </label>
              </div>
            )}

            {/* ==================== MEETINGS & CLASSROOMS (STAFF ONLY) ==================== */}
            {tab === 'meetings' && isStaffOrInstructor && (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                  <div className="px-3.5 py-2.5 bg-slate-50 font-bold text-slate-700">
                    When joining classrooms
                  </div>
                  <label className="p-3.5 flex items-center justify-between cursor-pointer">
                    <span>Mute my microphone when joining a classroom</span>
                    <input
                      type="checkbox"
                      checked={prefs.muteOnJoin}
                      onChange={(e) => onUpdatePrefs({ muteOnJoin: e.target.checked })}
                      className="w-4 h-4 accent-[#0B3B2E]"
                    />
                  </label>
                  <label className="p-3.5 flex items-center justify-between cursor-pointer">
                    <span>Turn off my video when joining a classroom</span>
                    <input
                      type="checkbox"
                      checked={prefs.camOffOnJoin}
                      onChange={(e) => onUpdatePrefs({ camOffOnJoin: e.target.checked })}
                      className="w-4 h-4 accent-[#0B3B2E]"
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                  <div className="px-3.5 py-2.5 bg-slate-50 font-bold text-slate-700">
                    Stage Display &amp; Self-View
                  </div>
                  <label className="p-3.5 flex items-center justify-between cursor-pointer">
                    <span>Always display participant names on tiles</span>
                    <input
                      type="checkbox"
                      checked={prefs.alwaysShowNames}
                      onChange={(e) => onUpdatePrefs({ alwaysShowNames: e.target.checked })}
                      className="w-4 h-4 accent-[#0B3B2E]"
                    />
                  </label>
                  <div className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <span>Self-view camera tile</span>
                    <select
                      value={prefs.selfViewMode}
                      onChange={(e) =>
                        onUpdatePrefs({
                          selfViewMode: e.target.value as StudioPreferences['selfViewMode'],
                        })
                      }
                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                    >
                      <option value="gallery">Show in video grid</option>
                      <option value="float">Compact view</option>
                      <option value="hide">Hide my self-view</option>
                    </select>
                  </div>
                  <label className="p-3.5 flex items-center justify-between cursor-pointer">
                    <span>Animate emoji reactions</span>
                    <input
                      type="checkbox"
                      checked={prefs.animateReactions}
                      onChange={(e) => onUpdatePrefs({ animateReactions: e.target.checked })}
                      className="w-4 h-4 accent-[#0B3B2E]"
                    />
                  </label>
                </div>

                {/* Live Room Governance (when Instructor/Admin is Host inside a meeting) */}
                {inMeeting && isHostUser && hostSettings && onUpdateHostSettings && (
                  <div className="rounded-xl border border-[#C28E2B]/50 bg-[#FFFDF8] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold text-[#0B3B2E]">
                        <ShieldCheck className="w-4 h-4 text-[#C28E2B]" />
                        <span>Live Host Controls ({roomCode})</span>
                      </div>
                      {onMuteAllParticipants && (
                        <button
                          type="button"
                          onClick={onMuteAllParticipants}
                          className="px-3 py-1 rounded-lg bg-[#0B3B2E] text-white text-[11px] font-bold cursor-pointer"
                        >
                          Mute All
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(
                        [
                          { key: 'lockMeeting', label: 'Lock meeting' },
                          { key: 'allowUnmute', label: 'Allow students to unmute' },
                          { key: 'allowVideo', label: 'Allow students to start video' },
                          { key: 'allowChat', label: 'Allow classroom chat' },
                          { key: 'allowScreenShare', label: 'Allow screen sharing' },
                          { key: 'allowWhiteboardDraw', label: 'Allow whiteboard drawing' },
                          { key: 'allowRecord', label: 'Allow local recording' },
                          { key: 'allowRename', label: 'Allow rename' },
                        ] as const
                      ).map((perm) => (
                        <label
                          key={perm.key}
                          className="flex items-center justify-between p-2.5 rounded-lg bg-white border border-slate-200 cursor-pointer"
                        >
                          <span className="flex items-center gap-1.5 font-medium text-slate-800">
                            {perm.key === 'lockMeeting' && (
                              <Lock className="w-3.5 h-3.5 text-amber-600" />
                            )}
                            {perm.label}
                          </span>
                          <input
                            type="checkbox"
                            checked={hostSettings[perm.key]}
                            onChange={(e) =>
                              onUpdateHostSettings({ [perm.key]: e.target.checked })
                            }
                            className="w-4 h-4 accent-[#0B3B2E]"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== RECORDING & AI NOTES (STAFF ONLY) ==================== */}
            {tab === 'recording' && isStaffOrInstructor && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#FAF7EF] border border-amber-200 text-slate-700 space-y-1.5">
                  <p className="font-bold text-[#0B3B2E]">
                    Multi-Track Local Recording Engine
                  </p>
                  <p>
                    Captures both your full combined classroom video+audio and isolated .webm
                    voice stems per participant directly in the browser on desktop, tablet, and
                    mobile.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                  <label className="p-3.5 flex items-center justify-between cursor-pointer">
                    <span>Include participant names in recording metadata</span>
                    <input
                      type="checkbox"
                      checked={prefs.recordIncludeNames}
                      onChange={(e) => onUpdatePrefs({ recordIncludeNames: e.target.checked })}
                      className="w-4 h-4 accent-[#0B3B2E]"
                    />
                  </label>
                  <label className="p-3.5 flex items-center justify-between cursor-pointer">
                    <span>Add timestamp markers to exported session files</span>
                    <input
                      type="checkbox"
                      checked={prefs.recordTimestamps}
                      onChange={(e) => onUpdatePrefs({ recordTimestamps: e.target.checked })}
                      className="w-4 h-4 accent-[#0B3B2E]"
                    />
                  </label>
                </div>

                {isAuthorizedNotesController && onAiNotesEnabledChange && (
                  <div className="rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF8] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#0B3B2E] flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-[#C28E2B]" />
                          Automatic AI Class Notes &amp; PDF Report Agent
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Captures teaching summary and dispatches a structured PDF class report to
                          parent &amp; portal automatically after class.
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={aiNotesEnabled}
                        onChange={(e) => onAiNotesEnabledChange(e.target.checked)}
                        className="w-4 h-4 accent-[#0B3B2E] cursor-pointer"
                      />
                    </div>
                    {onAiTemplateOverrideChange && (
                      <div>
                        <label className="block font-semibold text-slate-800 mb-1">
                          Report Subject Template
                        </label>
                        <select
                          value={aiTemplateOverride}
                          onChange={(e) => onAiTemplateOverrideChange(e.target.value)}
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs"
                        >
                          <option value="">Auto-detect from Course Title</option>
                          <option value="tajweed_nazra">Tajweed &amp; Quran Tilawat</option>
                          <option value="hifz">Hifz (Sabaq / Sabqi / Manzil)</option>
                          <option value="arabic_grammar">Arabic Grammar (Nahw &amp; Sarf)</option>
                          <option value="spoken_arabic">Spoken Arabic</option>
                          <option value="islamic_studies">Islamic Studies &amp; Duas</option>
                          <option value="urdu_english">Urdu / English Bilingual</option>
                          <option value="general">General Class Review</option>
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ==================== SHARE SCREEN (STAFF ONLY) ==================== */}
            {tab === 'share' && isStaffOrInstructor && (
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                <label className="p-3.5 flex items-center justify-between cursor-pointer">
                  <div>
                    <p className="font-semibold text-slate-900">Scale-to-fit shared screen</p>
                    <p className="text-[11px] text-slate-500">
                      Fit shared Mushaf or Qaida slides cleanly inside the viewport
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.scaleShareToFit}
                    onChange={(e) => onUpdatePrefs({ scaleShareToFit: e.target.checked })}
                    className="w-4 h-4 accent-[#0B3B2E]"
                  />
                </label>
                <label className="p-3.5 flex items-center justify-between cursor-pointer">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Show emerald highlight border around active share
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Visual reminder that screen sharing is live
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.shareGreenBorder}
                    onChange={(e) => onUpdatePrefs({ shareGreenBorder: e.target.checked })}
                    className="w-4 h-4 accent-[#0B3B2E]"
                  />
                </label>
                <label className="p-3.5 flex items-center justify-between cursor-pointer">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Auto-minimize toolbar to corner on mobile screen share
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Keeps shared Qaida/Mushaf unobstructed while pinning a quick Mic On/Off
                      button on screen
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.autoMinimizeMobileShare}
                    onChange={(e) =>
                      onUpdatePrefs({ autoMinimizeMobileShare: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0B3B2E]"
                  />
                </label>
                <label className="p-3.5 flex items-center justify-between cursor-pointer">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Silence chat popups while screen sharing
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Avoid distracting toast banners during active instruction
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.hideChatDuringShare}
                    onChange={(e) => onUpdatePrefs({ hideChatDuringShare: e.target.checked })}
                    className="w-4 h-4 accent-[#0B3B2E]"
                  />
                </label>
              </div>
            )}

            {/* ==================== ACCESSIBILITY ==================== */}
            {tab === 'accessibility' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="font-bold text-slate-900">Live Translated Caption Preview</p>
                  <div
                    className={`rounded-xl p-4 space-y-1.5 border ${
                      prefs.captionTheme === 'high_contrast'
                        ? 'bg-black text-white border-white/30'
                        : prefs.captionTheme === 'emerald_cream'
                          ? 'bg-[#0B3B2E] text-[#FAF7EF] border-[#C28E2B]/50'
                          : 'bg-[#071D17] text-white border-[#C28E2B]/40'
                    }`}
                  >
                    <p
                      className={`font-medium ${
                        prefs.captionFontSize === 'lg'
                          ? 'text-base'
                          : prefs.captionFontSize === 'sm'
                            ? 'text-xs'
                            : 'text-sm'
                      }`}
                    >
                      Teacher: Focus carefully on the Madd and Ghunnah at the start of the verse.
                    </p>
                    <p
                      className={`font-bold text-[#F5D68E] ${
                        prefs.captionFontSize === 'lg'
                          ? 'text-lg'
                          : prefs.captionFontSize === 'sm'
                            ? 'text-xs'
                            : 'text-sm'
                      }`}
                    >
                      Arabic Tajweed Lock: الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                  <label className="p-3.5 flex items-center justify-between cursor-pointer">
                    <div>
                      <p className="font-semibold text-slate-900">
                        Always show live translated captions when available
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Displays real-time translated subtitles while keeping Quranic Arabic intact
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={prefs.showCaptions}
                      onChange={(e) => onUpdatePrefs({ showCaptions: e.target.checked })}
                      className="w-4 h-4 accent-[#0B3B2E]"
                    />
                  </label>

                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">Font size</span>
                    <select
                      value={prefs.captionFontSize}
                      onChange={(e) =>
                        onUpdatePrefs({
                          captionFontSize: e.target.value as StudioPreferences['captionFontSize'],
                        })
                      }
                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                    >
                      <option value="sm">Small</option>
                      <option value="md">Medium</option>
                      <option value="lg">Large</option>
                    </select>
                  </div>

                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">Caption color theme</span>
                    <select
                      value={prefs.captionTheme}
                      onChange={(e) =>
                        onUpdatePrefs({
                          captionTheme: e.target.value as StudioPreferences['captionTheme'],
                        })
                      }
                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                    >
                      <option value="dark_gold">Classic Gold on Dark</option>
                      <option value="emerald_cream">Alfurqan Emerald Cream</option>
                      <option value="high_contrast">High Contrast Black</option>
                    </select>
                  </div>

                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">Caption position</span>
                    <select
                      value={prefs.captionPosition}
                      onChange={(e) =>
                        onUpdatePrefs({
                          captionPosition: e.target.value as StudioPreferences['captionPosition'],
                        })
                      }
                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                    >
                      <option value="bottom">Bottom of stage</option>
                      <option value="top">Top of stage</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== KEYBOARD SHORTCUTS (STAFF ONLY) ==================== */}
            {tab === 'shortcuts' && isStaffOrInstructor && (
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Action</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Shortcut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[
                      { action: 'Push-to-Talk (Temporarily unmute)', key: 'Hold Spacebar' },
                      { action: 'Mute / Unmute Microphone', key: 'M or Alt + A' },
                      { action: 'Start / Stop Camera Video', key: 'V or Alt + V' },
                      { action: 'Raise / Lower Hand', key: 'H' },
                      { action: 'Open / Close Chat', key: 'C' },
                      { action: 'Toggle Screen Share', key: 'S' },
                    ].map((row) => (
                      <tr key={row.action}>
                        <td className="py-2.5 px-4 font-medium text-slate-800">{row.action}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#0B3B2E] font-semibold">
                          {row.key}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* ==================== STATISTICS (STAFF ONLY) ==================== */}
            {tab === 'statistics' && isStaffOrInstructor && (
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                {[
                  {
                    label: 'Classroom Transport Security',
                    value: 'WebRTC DTLS-SRTP (Encrypted)',
                  },
                  {
                    label: 'Current Session Room Code',
                    value: roomCode || 'Hub Lobby',
                  },
                  {
                    label: 'Connected Participants',
                    value: String(participantsCount),
                  },
                  {
                    label: 'Audio Codec & Sample Rate',
                    value: 'Opus 48 kHz (Voice Optimized)',
                  },
                  {
                    label: 'Active Audio Profile',
                    value: audioMode.replace(/_/g, ' '),
                  },
                  {
                    label: 'Live Mic Signal Level',
                    value: `${micLevel}%`,
                  },
                  {
                    label: 'Voice Blueprint Lock',
                    value: voiceBlueprint
                      ? `${voiceBlueprint.fundamentalHz} Hz (${voiceBlueprintEnabled ? 'Active' : 'Paused'})`
                      : 'Not calibrated',
                  },
                  {
                    label: 'Screen Sharing State',
                    value: screenSharingActive ? 'Active' : 'Standby',
                  },
                  {
                    label: 'Real-Time Translation',
                    value: translationActive ? 'Enabled' : 'Standby',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="px-4 py-2.5 flex items-center justify-between gap-4"
                  >
                    <span className="text-slate-600">{stat.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {stat.value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* ==================== MY ACCOUNT ==================== */}
            {tab === 'account' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#0B3B2E] text-white flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-white p-1 shrink-0 overflow-hidden">
                      {avatarUrlInput ? (
                        <img
                          src={avatarUrlInput}
                          alt={fullNameInput || ACADEMY_BRAND_NAME}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover rounded-lg"
                        />
                      ) : (
                        <div className="w-full h-full rounded-lg bg-[#0B3B2E] text-[#F5D68E] flex items-center justify-center font-bold text-base">
                          {(fullNameInput || 'A').charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#F5D68E] truncate">
                        {fullNameInput || ACADEMY_BRAND_NAME}
                      </p>
                      <p className="text-[11px] text-emerald-100/85">
                        {ACADEMY_BRAND_NAME}
                        <span aria-hidden="true"> · </span>
                        {authenticated ? `Verified ${role.toUpperCase()}` : 'Guest / Student Link'}
                      </p>
                    </div>
                  </div>
                  {voiceBlueprint && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={onOpenVoiceBlueprintModal}
                        className="px-2.5 py-1.5 rounded-lg bg-[#C28E2B] text-slate-950 font-bold text-[11px] cursor-pointer"
                      >
                        Voice Blueprint
                      </button>
                    </div>
                  )}
                </div>

                {!authenticated ? (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                    You are currently in guest/student mode. Sign in with your Academy portal
                    credentials from the classroom lobby to edit saved account fields.
                  </div>
                ) : (
                  <form onSubmit={handleProfileSubmit} className="space-y-3">
                    <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => void handleAvatarUpload(e.target.files?.[0])}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg bg-[#0B3B2E] hover:bg-[#08261E] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Photo</span>
                        </button>
                        {avatarUrlInput && (
                          <button
                            type="button"
                            onClick={() => setAvatarUrlInput('')}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-rose-600 cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="font-semibold text-slate-700">Display Name</span>
                        <input
                          type="text"
                          value={fullNameInput}
                          onChange={(e) => setFullNameInput(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-slate-300 text-slate-900"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="font-semibold text-slate-700">Phone / WhatsApp</span>
                        <input
                          type="text"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-slate-300 text-slate-900"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="font-semibold text-slate-700">Timezone</span>
                        <input
                          type="text"
                          value={timezoneInput}
                          onChange={(e) => setTimezoneInput(e.target.value)}
                          placeholder="e.g., Asia/Karachi (PKT)"
                          className="w-full h-9 px-3 rounded-lg border border-slate-300 text-slate-900"
                        />
                      </label>
                      {isStaffOrInstructor && (
                        <label className="block space-y-1">
                          <span className="font-semibold text-slate-700">
                            Course / Specialty
                          </span>
                          <input
                            type="text"
                            value={specialtyInput}
                            onChange={(e) => setSpecialtyInput(e.target.value)}
                            className="w-full h-9 px-3 rounded-lg border border-slate-300 text-slate-900"
                          />
                        </label>
                      )}
                    </div>

                    {profileSaveErr && <p className="text-rose-600 font-medium">{profileSaveErr}</p>}
                    {profileSaveMsg && (
                      <p className="text-emerald-700 font-semibold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> {profileSaveMsg}
                      </p>
                    )}

                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={isSavingProfile}
                        className="px-4 py-2 rounded-xl bg-[#0B3B2E] hover:bg-[#08261E] disabled:opacity-60 text-white font-bold cursor-pointer"
                      >
                        {isSavingProfile ? 'Saving...' : 'Save Account Profile'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
