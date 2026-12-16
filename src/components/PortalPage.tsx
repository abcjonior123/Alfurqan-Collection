import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Mail,
  MessageCircle,
  PlayCircle,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { io } from 'socket.io-client';
import type { StudentMeritProfile } from '../../server/academyModules';
import type {
  CertificateRecord,
  ClassSchedule,
  DirectMessageRecord,
  FeeMonthRecord,
  InvoiceRecord,
  MakeUpClassRecord,
  ParentMessageRecord,
  PaymentRecord,
  PortalNotification,
  PortalRole,
  ProgressReportRecord,
  PublicPortalUser,
  TeacherLeaveRequestRecord,
  TrialClassSession,
  VirtualMeetingRoom,
} from '../../server/store';
import { ACADEMY_CONTACT, TUITION_PLANS } from '../data/academyData';
import {
  ACADEMY_BRAND_NAME,
  ACADEMY_ICON_URL,
  ACADEMY_LOGO_URL,
  type SelfPacedCourse,
} from '../data/catalogData';
import type { FeaturedTeacherProfile } from '../data/featuredTeachersData';
import {
  buildCertificatePrintHtml,
  buildProgressReportPrintHtml,
  buildReceiptPrintHtml,
  printHtmlDocument,
} from '../utils/printDocument';
import {
  convertSlotBetweenTimezones,
  isClassLiveNow,
  isUserOnline,
} from '../utils/teacherMatcher';
import {
  buildShareableClassroomUrl,
  resolveClassroomHref,
} from '../utils/classroomLinks';
import {
  computeUpcomingOccurrencesForSchedules,
  formatReadableDateLabel,
} from '../utils/timezoneEngine';
import type { TuitionSettings } from './AdminPortalPage';
import type { PageRoute } from './Header';
import HomeworkMediaModal, { type HomeworkMediaTarget } from './HomeworkMediaModal';
import InvoiceDocumentModal from './InvoiceDocumentModal';
import LiveClassReportsPanel from './LiveClassReportsPanel';
import NotificationBellPanel from './NotificationBellPanel';
import PaginationBar from './PaginationBar';
import PayPalCheckoutCard from './PayPalCheckoutCard';
import PortalCatalogSection, { type PortalCatalogPayload } from './PortalCatalogSection';
import PortalWorkspaceLayout, { type PortalMenuNode } from './PortalWorkspaceLayout';
import PortalGreetingHeader from './PortalGreetingHeader';
import PWAInstallPrompt from './PWAInstallPrompt';
import { SearchableSelect } from './SearchableSelect';
import StickyHorizontalScroll from './StickyHorizontalScroll';
import TeacherWeeklyScheduleGrid from './TeacherWeeklyScheduleGrid';

export type { ClassSchedule, PortalRole, PublicPortalUser };
export type AttendanceStatus = 'Present' | 'Late' | 'Absent' | 'Make-Up';
export type TuitionBillingStatus =
  | 'Active · Paid'
  | 'Trial Active'
  | 'Payment Due'
  | 'Pending Verification';

export interface HomeworkAttachmentItem {
  url: string;
  name: string;
  type: 'image' | 'pdf';
  sizeBytes?: number;
}

export interface HomeworkVideoLinkItem {
  url: string;
  title?: string;
}

export interface LessonLog {
  id: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  teacherName: string;
  date: string;
  attendance: AttendanceStatus;
  lessonCovered: string;
  homework: string;
  dueDate?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: 'image' | 'pdf';
  attachments?: HomeworkAttachmentItem[];
  resourceLinkUrl?: string;
  resourceLinkTitle?: string;
  videoLinks?: HomeworkVideoLinkItem[];
  teacherNotes: string;
  tajweedRating: number;
  homeworkCompleted: boolean;
  homeworkCompletedAt?: string;
  homeworkStudentNote?: string;
  isUnscheduledExtra?: boolean;
  durationMinutes?: number;
  withTeacherMinutes?: number;
  liveSessionCount?: number;
  joinedAt?: string;
  leftAt?: string;
  autoRecorded?: boolean;
  createdAt: string;
}

interface PortalMeResponse {
  ok?: boolean;
  error?: string;
  user?: PublicPortalUser;
  meritSummary?: StudentMeritProfile;
  assignedStudents?: PublicPortalUser[];
  linkedParents?: {
    id: string;
    fullName: string;
    email: string;
    phone?: string;
    country?: string;
    timezone?: string;
    lastSeenAt?: string;
    linkedStudentIds: string[];
  }[];
  assignedCoordinator?: {
    id: string;
    fullName: string;
    email: string;
    lastSeenAt?: string;
  } | null;
  staffContacts?: Array<{
    id: string;
    fullName: string;
    role: 'admin' | 'manager' | 'coordinator';
    email: string;
    lastSeenAt?: string;
  }>;
  teacherLeaveRequests?: TeacherLeaveRequestRecord[];
  assignedTeacher?: {
    id: string;
    fullName: string;
    specialty?: string;
    timezone?: string;
    lastSeenAt?: string;
    defaultMeetingLink?: string;
  } | null;
  children?: PublicPortalUser[];
  teachers?: {
    id: string;
    fullName: string;
    specialty?: string;
    timezone?: string;
    lastSeenAt?: string;
  }[];
  schedules?: ClassSchedule[];
  lessonLogs?: LessonLog[];
  makeUpClasses?: MakeUpClassRecord[];
  parentMessages?: ParentMessageRecord[];
  directMessages?: DirectMessageRecord[];
  feeLedger?: FeeMonthRecord[];
  notifications?: PortalNotification[];
  tuitionSettings?: TuitionSettings;
  enrolledCourses?: SelfPacedCourse[];
  catalog?: PortalCatalogPayload;
  payments?: PaymentRecord[];
  invoices?: InvoiceRecord[];
  progressReports?: ProgressReportRecord[];
  certificates?: CertificateRecord[];
  virtualRooms?: VirtualMeetingRoom[];
  salaryHistory?: {
    id: string;
    monthKey: string;
    monthLabel: string;
    totalSalaryPkr: number;
    status: 'Paid' | 'Unpaid';
    paidAt: string | null;
  }[];
}

interface PortalPageProps {
  paypalClientId?: string;
  paypalBusinessEmail?: string;
  paypalMeHandle?: string;
  paypalSandbox?: boolean;
  initialToken?: string;
  persistedToken?: string | null;
  onTokenChange?: (token: string | null) => void;
  onAuthChange?: (loggedIn: boolean) => void;
  onBookTrial?: () => void;
  impersonatedSession?: {
    token: string;
    role: PortalRole;
    fullName?: string;
    userName?: string;
  } | null;
  onReturnToAdmin?: () => void;
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onOpenSelfPacedCourse?: (courseId: string) => void;
}

type TeacherNavTab = 'overview' | 'attendance' | 'students' | 'lessons' | 'messages' | 'timetable' | 'salary';
type StudentNavTab =
  | 'overview'
  | 'homework'
  | 'timetable'
  | 'live-classes'
  | 'courses'
  | 'learning-app'
  | 'ebooks'
  | 'messages'
  | 'progress'
  | 'billing';
type ParentNavTab =
  | 'overview'
  | 'timetable'
  | 'homework'
  | 'live-classes'
  | 'courses'
  | 'learning-app'
  | 'ebooks'
  | 'messages'
  | 'billing';

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getWeekdayFromIso(isoDate: string): string {
  const dateObj = new Date(`${isoDate}T00:00:00`);
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dateObj.getDay()] || '';
}

function PortalUserAvatar({ fullName, avatarUrl }: { fullName: string; avatarUrl?: string }) {
  const [imgErr, setImgErr] = useState(false);
  const initials = fullName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (avatarUrl && !imgErr) {
    return (
      <img
        src={avatarUrl}
        alt={fullName}
        referrerPolicy="no-referrer"
        onError={() => setImgErr(true)}
        className="w-12 h-12 rounded-2xl object-cover border-2 border-[#F5D68E]/60 shrink-0 shadow-sm"
      />
    );
  }

  return (
    <div className="w-12 h-12 rounded-2xl bg-[#08261E] border-2 border-[#F5D68E]/60 text-[#F5D68E] font-bold text-base flex items-center justify-center shrink-0 shadow-sm">
      {initials || 'AQ'}
    </div>
  );
}

function ClassroomLinkAction({
  href,
  label,
  onNavigate,
  className,
}: {
  href: string;
  label: string;
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  className: string;
}) {
  const resolved = resolveClassroomHref(href);
  const roomCodeMatch = href.match(/^#classroom\/([a-zA-Z0-9_-]+)$/);

  return (
    <button
      type="button"
      onClick={() => {
        if (roomCodeMatch) {
          onNavigate({ type: 'classroom', roomCode: roomCodeMatch[1] });
        } else if (resolved) {
          window.open(resolved, '_blank', 'noopener,noreferrer');
        }
      }}
      className={className}
    >
      <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

function safeMediaHref(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^\/api\/uploads\/[a-zA-Z0-9._-]+$/.test(trimmed)) return trimmed;
  return resolveClassroomHref(trimmed);
}

export default function PortalPage({
  paypalClientId = '',
  paypalBusinessEmail = '',
  paypalMeHandle = '',
  paypalSandbox = true,
  initialToken = '',
  persistedToken = null,
  onTokenChange,
  onAuthChange,
  impersonatedSession = null,
  onReturnToAdmin,
  onNavigate,
  onOpenSelfPacedCourse,
}: PortalPageProps) {
  const bootstrapToken = impersonatedSession?.token || persistedToken || initialToken || '';
  const [authMode, setAuthMode] = useState<'loading' | 'login' | 'dashboard'>(
    bootstrapToken ? 'dashboard' : 'login'
  );
  const [token, setTokenState] = useState<string>(bootstrapToken);
  const setToken = useCallback(
    (next: string) => {
      setTokenState(next);
      onTokenChange?.(next || null);
      onAuthChange?.(Boolean(next));
    },
    [onTokenChange, onAuthChange]
  );
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [selectedRoleTab, setSelectedRoleTab] = useState<PortalRole>('student');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [portalData, setPortalData] = useState<PortalMeResponse | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const [teacherTab, setTeacherTab] = useState<TeacherNavTab>('overview');
  const [studentTab, setStudentTab] = useState<StudentNavTab>('overview');
  const [parentTab, setParentTab] = useState<ParentNavTab>('overview');

  const [selectedChildId, setSelectedChildId] = useState<string>('all');
  const [homeworkLogFilterDate, setHomeworkLogFilterDate] = useState<string>('');
  const [homeworkLogFilterStudentId, setHomeworkLogFilterStudentId] = useState<string>('all');

  const [teacherMsgMode, setTeacherMsgMode] = useState<'chat' | 'leave'>('chat');
  const [teacherContactFilter, setTeacherContactFilter] = useState('');
  const [leaveDraftDate, setLeaveDraftDate] = useState(getLocalTodayIso());
  const [leaveDraftReason, setLeaveDraftReason] = useState('');
  const [isSubmittingLeave, setIsSubmittingLeave] = useState(false);

  const [parentMsgMode, setParentMsgMode] = useState<'teacher' | 'coordinator'>('teacher');
  const [parentMsgText, setParentMsgText] = useState('');
  const [isSendingParentMsg, setIsSendingParentMsg] = useState(false);

  const [studentMsgMode, setStudentMsgMode] = useState<'teacher' | 'coordinator'>('teacher');
  const [studentMsgText, setStudentMsgText] = useState('');
  const [isSendingStudentMsg, setIsSendingStudentMsg] = useState(false);

  const [liveJoinAlert, setLiveJoinAlert] = useState<{
    id: string;
    title: string;
    message: string;
    roomCode?: string;
    actorName?: string;
    actorRole?: string;
  } | null>(null);
  const [homeworkNoteById, setHomeworkNoteById] = useState<Record<string, string>>({});
  const [attendanceSheetMonth, setAttendanceSheetMonth] = useState(() =>
    getLocalTodayIso().slice(0, 7)
  );
  const [shiftClassModal, setShiftClassModal] = useState<{
    schedule: ClassSchedule;
    originalDate: string;
    newDate: string;
    newTimeSlot: string;
    newTimezoneLabel: string;
    reason: string;
  } | null>(null);
  const [isShiftingMakeUp, setIsShiftingMakeUp] = useState(false);
  const [makeUpReasonInput, setMakeUpReasonInput] = useState('');
  const [activeMakeUpSchedule, setActiveMakeUpSchedule] = useState<ClassSchedule | null>(null);
  const [isRequestingMakeUp, setIsRequestingMakeUp] = useState(false);

  const [inlineHwLesson, setInlineHwLesson] = useState('');
  const [inlineHwNotes, setInlineHwNotes] = useState('');
  const [inlineHwRating, setInlineHwRating] = useState<number>(5);
  const [inlineHwHomework, setInlineHwHomework] = useState('');
  const [inlineHwDueDate, setInlineHwDueDate] = useState('');
  const [inlineHwAttachments, setInlineHwAttachments] = useState<HomeworkAttachmentItem[]>([]);
  const [inlineHwVideoLinks, setInlineHwVideoLinks] = useState<HomeworkVideoLinkItem[]>([]);
  const [isSavingInlineHw, setIsSavingInlineHw] = useState(false);

  const [quickDmModal, setQuickDmModal] = useState<{
    recipientId: string;
    recipientName: string;
    recipientRole: string;
    lastSeenAt?: string;
    studentId?: string;
  } | null>(null);
  const [directChatDraft, setDirectChatDraft] = useState('');
  const [isSendingDirectChat, setIsSendingDirectChat] = useState(false);

  const [activeMediaModal, setActiveMediaModal] = useState<HomeworkMediaTarget | null>(null);
  const [activeInvoiceModal, setActiveInvoiceModal] = useState<InvoiceRecord | null>(null);
  const [activeCertificateModal, setActiveCertificateModal] = useState<CertificateRecord | null>(null);

  const user = portalData?.user;
  const schedules = portalData?.schedules || [];
  const assignedStudents = portalData?.assignedStudents || [];
  const lessonLogs = portalData?.lessonLogs || [];
  const makeUpClasses = portalData?.makeUpClasses || [];
  const parentMessages = portalData?.parentMessages || [];
  const directMessages = portalData?.directMessages || [];
  const feeLedger = portalData?.feeLedger || [];
  const payments = portalData?.payments || [];
  const invoices = portalData?.invoices || [];
  const portalProgressReports = portalData?.progressReports || [];
  const certificates = portalData?.certificates || [];
  const children = portalData?.children || [];
  const teachersList = portalData?.teachers || [];
  const enrolledCourses = portalData?.enrolledCourses || [];
  const availablePlans = portalData?.tuitionSettings?.plans || TUITION_PLANS;

  const fetchPortalMe = useCallback(async (authToken: string) => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/portal/me', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as PortalMeResponse;
      if (!res.ok || !data.ok || !data.user) {
        setLoginError(data.error || 'Session expired. Please sign in again.');
        setAuthMode('login');
        setToken('');
        setPortalData(null);
        return;
      }
      setPortalData(data);
      setAuthMode('dashboard');
    } catch {
      setStatusMessage('Network error communicating with Academy server.');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const activeToken = impersonatedSession?.token || persistedToken || initialToken;
    if (activeToken) {
      setTokenState(activeToken);
      onAuthChange?.(true);
      void fetchPortalMe(activeToken);
    }
  }, [impersonatedSession?.token, persistedToken, initialToken, fetchPortalMe, onAuthChange]);

  // Socket.io real-time alerts
  useEffect(() => {
    if (!token || !user) return;
    const socket = io({ auth: { token } });

    socket.on('classroom:joined', (payload: { roomCode?: string; actorName?: string; actorRole?: string }) => {
      if (payload.actorRole && payload.actorRole !== user.role) {
        setLiveJoinAlert({
          id: Math.random().toString(36).slice(2),
          title: 'Live Classroom Activity',
          message: `${payload.actorName || 'Participant'} (${payload.actorRole}) just entered live room #${payload.roomCode || ''}`,
          roomCode: payload.roomCode,
          actorName: payload.actorName,
          actorRole: payload.actorRole,
        });
      }
    });

    socket.on('portal:refresh', () => {
      void fetchPortalMe(token);
    });

    return () => {
      socket.disconnect();
    };
  }, [token, user, fetchPortalMe]);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!emailInput.trim() || !passwordInput.trim()) {
      setLoginError('Please enter both email and password.');
      return;
    }
    setIsLoggingIn(true);
    try {
      const res = await fetch('/api/portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput.trim(),
          password: passwordInput,
          role: selectedRoleTab,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.ok || !data.token) {
        setLoginError(data.error || 'Invalid credentials or portal role.');
        return;
      }
      setToken(data.token);
      await fetchPortalMe(data.token);
    } catch {
      setLoginError('Network error connecting to portal server.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = () => {
    setToken('');
    setPortalData(null);
    setAuthMode('login');
    setEmailInput('');
    setPasswordInput('');
    setStatusMessage('Signed out securely.');
  };

  // Quick Demo Login Fillers
  const fillDemoLogin = (role: PortalRole) => {
    setSelectedRoleTab(role);
    if (role === 'teacher') {
      setEmailInput('usman@myquranschool.com');
      setPasswordInput('teacher123');
    } else if (role === 'student') {
      setEmailInput('ahmad.student@alfurqan.academy');
      setPasswordInput('student123');
    } else {
      setEmailInput('parent.omar@alfurqan.academy');
      setPasswordInput('parent123');
    }
  };

  const uploadMultipleFilesToPortal = async (files: FileList | null): Promise<HomeworkAttachmentItem[]> => {
    if (!files || files.length === 0 || !token) return [];
    const uploaded: HomeworkAttachmentItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const fd = new FormData();
      fd.append('file', file);
      try {
        const res = await fetch('/api/uploads', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        });
        const data = (await res.json()) as { ok?: boolean; url?: string; name?: string; type?: 'image' | 'pdf' };
        if (res.ok && data.ok && data.url) {
          uploaded.push({
            url: data.url,
            name: data.name || file.name,
            type: data.type || (file.type.includes('image') ? 'image' : 'pdf'),
            sizeBytes: file.size,
          });
        }
      } catch {
        // ignore individual upload error
      }
    }
    return uploaded;
  };

  const handleUploadInlineHomeworkFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const uploaded = await uploadMultipleFilesToPortal(e.target.files);
    if (uploaded.length > 0) {
      setInlineHwAttachments((prev) => [...prev, ...uploaded].slice(0, 15));
    }
    e.target.value = '';
  };

  const handleSaveInlineHomework = async (studentId: string) => {
    if (!token) return;
    if (inlineHwLesson.trim().length < 2) {
      setStatusMessage('Please enter the Sabaq / lesson covered before sending homework.');
      return;
    }
    setIsSavingInlineHw(true);
    setStatusMessage('');
    try {
      const payload: Partial<LessonLog> = {
        studentId,
        date: getLocalTodayIso(),
        attendance: 'Present',
        lessonCovered: inlineHwLesson.trim(),
        homework: inlineHwHomework.trim() || 'Review today’s Sabaq and practice Tajweed rules.',
        dueDate: inlineHwDueDate || undefined,
        teacherNotes: inlineHwNotes.trim(),
        tajweedRating: inlineHwRating,
        homeworkCompleted: false,
        attachments: inlineHwAttachments,
        videoLinks: inlineHwVideoLinks.filter((v) => v.url.trim().length > 4),
      };

      const res = await fetch('/api/teacher/lesson-logs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusMessage(data.error || 'Could not save lesson log.');
        return;
      }
      setInlineHwLesson('');
      setInlineHwNotes('');
      setInlineHwHomework('');
      setInlineHwDueDate('');
      setInlineHwAttachments([]);
      setInlineHwVideoLinks([]);
      await fetchPortalMe(token);
      setStatusMessage('Lesson log & homework sent successfully to student and parent portals!');
    } catch {
      setStatusMessage('Network error saving lesson log.');
    } finally {
      setIsSavingInlineHw(false);
    }
  };

  const handleToggleStudentHomeworkComplete = async (logId: string, completed: boolean, studentNote?: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/student/homework/${encodeURIComponent(logId)}/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ completed, studentNote }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusMessage(data.error || 'Could not update homework status.');
        return;
      }
      await fetchPortalMe(token);
      setStatusMessage(completed ? 'Homework marked as completed!' : 'Homework status updated.');
    } catch {
      setStatusMessage('Network error updating homework status.');
    }
  };

  const handleSubmitLeaveRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !leaveDraftReason.trim()) return;
    setIsSubmittingLeave(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/teacher/leave-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          date: leaveDraftDate,
          reason: leaveDraftReason.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusMessage(data.error || 'Could not submit leave request.');
        return;
      }
      setLeaveDraftReason('');
      await fetchPortalMe(token);
      setStatusMessage('Leave / absence notice sent to Academy Coordinator successfully.');
    } catch {
      setStatusMessage('Network error submitting leave request.');
    } finally {
      setIsSubmittingLeave(false);
    }
  };

  const handleSendParentMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !parentMsgText.trim()) return;
    setIsSendingParentMsg(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/parent/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientRole: parentMsgMode,
          message: parentMsgText.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusMessage(data.error || 'Could not send message.');
        return;
      }
      setParentMsgText('');
      await fetchPortalMe(token);
      setStatusMessage(`Message sent to ${parentMsgMode === 'teacher' ? 'assigned teacher' : 'Coordinator'}!`);
    } catch {
      setStatusMessage('Network error sending message.');
    } finally {
      setIsSendingParentMsg(false);
    }
  };

  const handleSendStudentMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !studentMsgText.trim()) return;
    setIsSendingStudentMsg(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/student/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientRole: studentMsgMode,
          message: studentMsgText.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusMessage(data.error || 'Could not send message.');
        return;
      }
      setStudentMsgText('');
      await fetchPortalMe(token);
      setStatusMessage(`Message sent successfully!`);
    } catch {
      setStatusMessage('Network error sending message.');
    } finally {
      setIsSendingStudentMsg(false);
    }
  };

  const handleSendDirectMessage = async (recipientId: string, studentId?: string) => {
    if (!token || !directChatDraft.trim()) return;
    setIsSendingDirectChat(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/portal/direct-messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId,
          studentId,
          message: directChatDraft.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusMessage(data.error || 'Could not send direct message.');
        return;
      }
      setDirectChatDraft('');
      await fetchPortalMe(token);
    } catch {
      setStatusMessage('Network error sending direct message.');
    } finally {
      setIsSendingDirectChat(false);
    }
  };

  const handleRequestMakeUpClass = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !activeMakeUpSchedule) return;
    setIsRequestingMakeUp(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/portal/makeup-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          scheduleId: activeMakeUpSchedule.id,
          studentId: activeMakeUpSchedule.studentId,
          reason: makeUpReasonInput.trim() || 'Parent / Student make-up request',
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusMessage(data.error || 'Could not request make-up class.');
        return;
      }
      setActiveMakeUpSchedule(null);
      setMakeUpReasonInput('');
      await fetchPortalMe(token);
      setStatusMessage('Make-up class requested successfully! Our coordinator will assign a slot.');
    } catch {
      setStatusMessage('Network error requesting make-up.');
    } finally {
      setIsRequestingMakeUp(false);
    }
  };

  const handleShiftMakeUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !shiftClassModal) return;
    setIsShiftingMakeUp(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/portal/shift-makeup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentId: shiftClassModal.schedule.studentId,
          scheduleId: shiftClassModal.schedule.id,
          originalDate: shiftClassModal.originalDate,
          newDate: shiftClassModal.newDate,
          newTimeSlot: shiftClassModal.newTimeSlot.trim(),
          newTimezoneLabel: shiftClassModal.newTimezoneLabel.trim(),
          reason: shiftClassModal.reason.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusMessage(data.error || 'Could not shift class.');
        return;
      }
      setShiftClassModal(null);
      await fetchPortalMe(token);
      setStatusMessage('Class rescheduled successfully!');
    } catch {
      setStatusMessage('Network error shifting class to make-up.');
    } finally {
      setIsShiftingMakeUp(false);
    }
  };

  const scheduledStudentsForDate = useMemo(() => {
    const todayIso = getLocalTodayIso();
    const wk = getWeekdayFromIso(todayIso);
    return schedules.filter((s) => s.daysOfWeek.includes(wk));
  }, [schedules]);

  const pendingHomeworkLogs = useMemo(() => {
    return lessonLogs.filter((l) => l.homework && !l.homeworkCompleted);
  }, [lessonLogs]);

  const openMessagesCount = useMemo(() => {
    return parentMessages.filter((pm) => pm.status !== 'Resolved').length;
  }, [parentMessages]);

  // Build Portal Menu Nodes (with drill-down sub-menus + Back to Main Menu) for PortalWorkspaceLayout
  const portalNodes: PortalMenuNode[] = useMemo(() => {
    if (!user) return [];

    if (user.role === 'teacher') {
      const pendingLeaveAndMsgCount =
        directMessages.length +
        (portalData?.teacherLeaveRequests || []).filter((lr) => lr.status === 'Pending').length;
      const classesAndScheduleBadge = scheduledStudentsForDate.length + schedules.length;
      const studentsAndLessonsBadge = assignedStudents.length + lessonLogs.length;

      return [
        {
          id: 'overview',
          label: 'Overview',
          icon: LayoutDashboard,
          selectKey: 'overview',
          onSelect: () => setTeacherTab('overview'),
        },
        {
          id: 'classes-schedule',
          label: 'Classes & Attendance',
          icon: Calendar,
          badge: classesAndScheduleBadge || undefined,
          children: [
            {
              id: 'teacher-attendance',
              label: 'Auto Attendance & HW',
              icon: ClipboardCheck,
              badge: scheduledStudentsForDate.length || undefined,
              selectKey: 'attendance',
              onSelect: () => setTeacherTab('attendance'),
            },
            {
              id: 'teacher-timetable',
              label: 'Timetable & Links',
              icon: Calendar,
              badge: schedules.length || undefined,
              selectKey: 'timetable',
              onSelect: () => setTeacherTab('timetable'),
            },
          ],
        },
        {
          id: 'students-lessons',
          label: 'Students & Lessons',
          icon: GraduationCap,
          badge: studentsAndLessonsBadge || undefined,
          children: [
            {
              id: 'teacher-students',
              label: 'Students & Merit',
              icon: Users,
              badge: assignedStudents.length || undefined,
              selectKey: 'students',
              onSelect: () => setTeacherTab('students'),
            },
            {
              id: 'teacher-lessons',
              label: 'Homework & Sabaq',
              icon: BookOpen,
              badge: lessonLogs.length || undefined,
              selectKey: 'lessons',
              onSelect: () => setTeacherTab('lessons'),
            },
          ],
        },
        {
          id: 'messages-folder',
          label: 'Messages & Leave',
          icon: Mail,
          badge: pendingLeaveAndMsgCount || undefined,
          onSelect: () => {
            setTeacherTab('messages');
            setTeacherMsgMode('chat');
          },
          children: [
            {
              id: 'teacher-msg-chat',
              label: 'Direct Chat',
              icon: MessageCircle,
              badge: directMessages.length || undefined,
              selectKey: 'messages:chat',
              onSelect: () => {
                setTeacherTab('messages');
                setTeacherMsgMode('chat');
              },
            },
            {
              id: 'teacher-msg-leave',
              label: 'Leave & Substitute',
              icon: Calendar,
              badge:
                (portalData?.teacherLeaveRequests || []).filter(
                  (lr) => lr.status === 'Pending'
                ).length || undefined,
              selectKey: 'messages:leave',
              onSelect: () => {
                setTeacherTab('messages');
                setTeacherMsgMode('leave');
              },
            },
          ],
        },
        {
          id: 'salary',
          label: 'Salary (PKR)',
          icon: CreditCard,
          selectKey: 'salary',
          onSelect: () => setTeacherTab('salary'),
        },
      ];
    }

    if (user.role === 'student') {
      const pendingHwCount = pendingHomeworkLogs.length;
      const enrolledRecordedCount = (user.enrolledSelfPacedIds || []).length;
      const enrolledEbooksCount = (user.enrolledEbookIds || []).length;
      const studyBadge = schedules.length + pendingHwCount;
      const catalogBadge = enrolledRecordedCount + enrolledEbooksCount;

      return [
        {
          id: 'overview',
          label: 'Overview',
          icon: LayoutDashboard,
          selectKey: 'overview',
          onSelect: () => setStudentTab('overview'),
        },
        {
          id: 'study-hub',
          label: 'Classes & Progress',
          icon: Calendar,
          badge: studyBadge || undefined,
          children: [
            {
              id: 'student-timetable',
              label: 'My Timetable',
              icon: Calendar,
              badge: schedules.length || undefined,
              selectKey: 'timetable',
              onSelect: () => setStudentTab('timetable'),
            },
            {
              id: 'student-homework',
              label: 'Practice & Homework',
              icon: BookOpen,
              badge: pendingHwCount > 0 ? pendingHwCount : undefined,
              selectKey: 'homework',
              onSelect: () => setStudentTab('homework'),
            },
            {
              id: 'student-progress',
              label: 'Progress & Reports PDF',
              icon: Award,
              selectKey: 'progress',
              onSelect: () => setStudentTab('progress'),
            },
          ],
        },
        {
          id: 'programs-catalog',
          label: 'Programs & Store',
          icon: PlayCircle,
          badge: catalogBadge || undefined,
          children: [
            {
              id: 'student-live-classes',
              label: 'Live 1-on-1 Classes',
              icon: Video,
              badge: schedules.length > 0 ? schedules.length : undefined,
              selectKey: 'live-classes',
              onSelect: () => setStudentTab('live-classes'),
            },
            {
              id: 'student-courses',
              label: 'Recorded Courses',
              icon: PlayCircle,
              badge: enrolledRecordedCount || undefined,
              selectKey: 'courses',
              onSelect: () => setStudentTab('courses'),
            },
            {
              id: 'student-learning-app',
              label: 'Learning App',
              icon: Sparkles,
              selectKey: 'learning-app',
              onSelect: () => setStudentTab('learning-app'),
            },
            {
              id: 'student-ebooks',
              label: 'Digital Ebooks',
              icon: FileText,
              badge: enrolledEbooksCount || undefined,
              selectKey: 'ebooks',
              onSelect: () => setStudentTab('ebooks'),
            },
          ],
        },
        user.isAdultStudent
          ? {
              id: 'messages-folder',
              label: 'Messages & Support',
              icon: Mail,
              badge:
                directMessages.length + openMessagesCount > 0
                  ? directMessages.length + openMessagesCount
                  : undefined,
              onSelect: () => {
                setStudentTab('messages');
                setStudentMsgMode('teacher');
              },
              children: [
                {
                  id: 'student-msg-teacher',
                  label: 'Message Teacher',
                  icon: MessageCircle,
                  badge: directMessages.length || undefined,
                  selectKey: 'messages:teacher',
                  onSelect: () => {
                    setStudentTab('messages');
                    setStudentMsgMode('teacher');
                  },
                },
                {
                  id: 'student-msg-coord',
                  label: 'Coordinator Support',
                  icon: Mail,
                  badge: openMessagesCount || undefined,
                  selectKey: 'messages:coordinator',
                  onSelect: () => {
                    setStudentTab('messages');
                    setStudentMsgMode('coordinator');
                  },
                },
              ],
            }
          : {
              id: 'messages',
              label: 'Message Teacher',
              icon: Mail,
              selectKey: 'messages',
              badge: directMessages.length > 0 ? directMessages.length : undefined,
              onSelect: () => setStudentTab('messages'),
            },
        ...(user.isAdultStudent
          ? [
              {
                id: 'billing',
                label: 'Tuition & Invoices',
                icon: CreditCard,
                selectKey: 'billing',
                onSelect: () => setStudentTab('billing'),
              },
            ]
          : []),
      ];
    }

    // Parent Role
    const familyRecordedCount = new Set([
      ...(user.enrolledSelfPacedIds || []),
      ...children.flatMap((c) => c.enrolledSelfPacedIds || []),
    ]).size;
    const familyEbooksCount = new Set([
      ...(user.enrolledEbookIds || []),
      ...children.flatMap((c) => c.enrolledEbookIds || []),
    ]).size;
    const familyCatalogBadge =
      (schedules.length > 0 ? schedules.length : 0) + familyRecordedCount + familyEbooksCount;

    return [
      {
        id: 'overview',
        label: 'Family Overview',
        icon: LayoutDashboard,
        selectKey: 'overview',
        badge: children.length || undefined,
        onSelect: () => setParentTab('overview'),
      },
      {
        id: 'schedule-progress',
        label: 'Schedule & Homework',
        icon: Calendar,
        badge: schedules.length || undefined,
        children: [
          {
            id: 'parent-timetable',
            label: 'Timetable & Attendance',
            icon: Calendar,
            badge: schedules.length || undefined,
            selectKey: 'timetable',
            onSelect: () => setParentTab('timetable'),
          },
          {
            id: 'parent-homework',
            label: 'Homework & Progress',
            icon: BookOpen,
            selectKey: 'homework',
            onSelect: () => setParentTab('homework'),
          },
        ],
      },
      {
        id: 'programs-catalog',
        label: 'Programs & Store',
        icon: PlayCircle,
        badge: familyCatalogBadge || undefined,
        children: [
          {
            id: 'parent-live-classes',
            label: 'Live 1-on-1 Classes',
            icon: Video,
            badge: schedules.length > 0 ? schedules.length : undefined,
            selectKey: 'live-classes',
            onSelect: () => setParentTab('live-classes'),
          },
          {
            id: 'parent-courses',
            label: 'Recorded Courses',
            icon: PlayCircle,
            badge: familyRecordedCount || undefined,
            selectKey: 'courses',
            onSelect: () => setParentTab('courses'),
          },
          {
            id: 'parent-learning-app',
            label: 'Learning App',
            icon: Sparkles,
            selectKey: 'learning-app',
            onSelect: () => setParentTab('learning-app'),
          },
          {
            id: 'parent-ebooks',
            label: 'Digital Ebooks',
            icon: FileText,
            badge: familyEbooksCount || undefined,
            selectKey: 'ebooks',
            onSelect: () => setParentTab('ebooks'),
          },
        ],
      },
      {
        id: 'messages-folder',
        label: 'Messages & Support',
        icon: Mail,
        badge:
          openMessagesCount + directMessages.length > 0
            ? openMessagesCount + directMessages.length
            : undefined,
        onSelect: () => {
          setParentTab('messages');
          setParentMsgMode('teacher');
        },
        children: [
          {
            id: 'parent-msg-teacher',
            label: 'Message Teacher',
            icon: MessageCircle,
            badge: directMessages.length || undefined,
            selectKey: 'messages:teacher',
            onSelect: () => {
              setParentTab('messages');
              setParentMsgMode('teacher');
            },
          },
          {
            id: 'parent-msg-coord',
            label: 'Coordinator Support',
            icon: Mail,
            badge: openMessagesCount || undefined,
            selectKey: 'messages:coordinator',
            onSelect: () => {
              setParentTab('messages');
              setParentMsgMode('coordinator');
            },
          },
        ],
      },
      {
        id: 'billing',
        label: 'Pay Fees & Receipts',
        icon: CreditCard,
        selectKey: 'billing',
        onSelect: () => setParentTab('billing'),
      },
    ];
  }, [
    user,
    portalData,
    schedules,
    scheduledStudentsForDate,
    assignedStudents,
    lessonLogs,
    pendingHomeworkLogs,
    children,
    directMessages,
    openMessagesCount,
  ]);

  const activeNavKey = (() => {
    if (!user) return 'overview';
    if (user.role === 'teacher') {
      if (teacherTab === 'messages') return `messages:${teacherMsgMode}`;
      return teacherTab;
    }
    if (user.role === 'student') {
      if (studentTab === 'messages' && user.isAdultStudent) {
        return `messages:${studentMsgMode}`;
      }
      return studentTab;
    }
    if (parentTab === 'messages') return `messages:${parentMsgMode}`;
    return parentTab;
  })();

  // RENDER LOGIN SCREEN IF NOT AUTHENTICATED
  if (authMode === 'login' || !token || !user) {
    return (
      <div className="bg-[var(--background)] min-h-[85vh] py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="max-w-md w-full space-y-8 bg-white border border-[#C28E2B]/40 p-8 rounded-3xl shadow-elegant">
          <div className="text-center">
            <img
              src={ACADEMY_ICON_URL}
              alt={ACADEMY_BRAND_NAME}
              className="w-14 h-14 rounded-2xl object-contain mx-auto border border-[#C28E2B]/40 p-1"
            />
            <h2 className="mt-4 text-2xl font-bold text-[var(--foreground)] tracking-tight">
              Alfurqan Academy Portals
            </h2>
            <p className="mt-1.5 text-xs text-[var(--muted-foreground)]">
              Secure access for Teachers, Students &amp; Parents
            </p>
          </div>

          {/* Role Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Select portal role"
            className="grid grid-cols-3 gap-1 p-1 bg-[var(--secondary)] rounded-xl border border-[var(--border)]"
          >
            {(['student', 'parent', 'teacher'] as PortalRole[]).map((role) => {
              const isActive = selectedRoleTab === role;
              return (
                <button
                  key={role}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedRoleTab(role)}
                  className={`py-2 text-xs font-bold rounded-lg capitalize transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[var(--primary)] text-white shadow-xs'
                      : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {role}
                </button>
              );
            })}
          </div>

          {loginError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 font-medium text-center">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Portal Email Address
              </label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="e.g. your.email@domain.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 px-4 text-sm font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl transition-colors cursor-pointer shadow-gold disabled:opacity-65"
            >
              {isLoggingIn ? 'Signing In...' : `Sign In to ${selectedRoleTab.charAt(0).toUpperCase() + selectedRoleTab.slice(1)} Portal`}
            </button>
          </form>

          {/* Quick Demo Fill Buttons */}
          <div className="pt-4 border-t border-[var(--border)] text-center space-y-2">
            <p className="text-[11px] text-[var(--muted-foreground)] font-medium">
              Quick Test Demo Credentials:
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fillDemoLogin('student')}
                className="px-2.5 py-1 text-xs font-semibold bg-[var(--secondary)] hover:bg-[var(--border)] rounded-lg cursor-pointer"
              >
                Demo Student
              </button>
              <button
                type="button"
                onClick={() => fillDemoLogin('parent')}
                className="px-2.5 py-1 text-xs font-semibold bg-[var(--secondary)] hover:bg-[var(--border)] rounded-lg cursor-pointer"
              >
                Demo Parent
              </button>
              <button
                type="button"
                onClick={() => fillDemoLogin('teacher')}
                className="px-2.5 py-1 text-xs font-semibold bg-[var(--secondary)] hover:bg-[var(--border)] rounded-lg cursor-pointer"
              >
                Demo Teacher
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const portalLayoutTitle =
    user.role === 'teacher'
      ? 'Teacher Workspace'
      : user.role === 'parent'
        ? 'Parent Workspace'
        : 'Student Workspace';

  const footerHelpSlot = (
    <div className="px-3 space-y-2">
      <p className="text-[11px] font-semibold text-[#8C6218]">Need schedule help?</p>
      <a
        href={ACADEMY_CONTACT.whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--primary)] border border-[#C28E2B]/40 hover:bg-[#FFF9E8] rounded-xl"
      >
        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Coordinator WhatsApp</span>
      </a>
    </div>
  );

  return (
    <div className="bg-[var(--background)] min-h-screen pt-0 pb-10 xl:pt-5 xl:pb-12 overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4 sm:space-y-6">
        {impersonatedSession && impersonatedSession.token === token && onReturnToAdmin && (
          <div className="rounded-xl border border-[#C28E2B] bg-[#FFF5DF] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#08261E]">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="w-4 h-4 text-[#8C6218] shrink-0" aria-hidden="true" />
              <span>
                Admin Impersonation Active: Viewing portal as{' '}
                <strong>{user.fullName}</strong> ({user.role})
              </span>
            </div>
            <button
              type="button"
              onClick={onReturnToAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Return to Admin Portal</span>
            </button>
          </div>
        )}

        {statusMessage && (
          <div className="rounded-xl border border-[var(--primary)]/30 bg-white px-4 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm text-[var(--primary)] font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage('')}
              className="text-xs underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {liveJoinAlert && (
          <div className="rounded-2xl border-2 border-[#C28E2B] bg-gradient-to-r from-[#0B3B2E] to-[#08261E] text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#F5D68E] text-[#08261E] flex items-center justify-center shrink-0">
                <Video className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
                  {liveJoinAlert.title}
                </p>
                <p className="text-sm font-semibold text-white">{liveJoinAlert.message}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {liveJoinAlert.roomCode && (
                <ClassroomLinkAction
                  href={`#classroom/${liveJoinAlert.roomCode}`}
                  label="Join Live Classroom"
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl whitespace-nowrap"
                />
              )}
              <button
                type="button"
                onClick={() => setLiveJoinAlert(null)}
                className="px-3 py-2 text-xs font-semibold text-white/80 hover:text-white border border-white/25 rounded-xl cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <PWAInstallPrompt
          variant="portal-banner"
          authToken={token}
          contextTitle="Al-Furqan Academy Portal"
        />

        {/* Portal Workspace Layout with Collapsible Sticky Desktop Sidebar + Flush-Top Mobile/Tablet Burger Bar */}
        <PortalWorkspaceLayout
          title={portalLayoutTitle}
          nodes={portalNodes}
          activeKey={activeNavKey}
          headerNotificationSlot={
            <NotificationBellPanel
              iconOnly
              token={token}
              initialNotifications={portalData?.notifications}
              viewerId={user.id}
              onSelectTab={(tab) => {
                if (user.role === 'teacher') setTeacherTab(tab as TeacherNavTab);
                else if (user.role === 'student') setStudentTab(tab as StudentNavTab);
                else setParentTab(tab as ParentNavTab);
              }}
            />
          }
          renderSidebarNotification={(collapsed) => (
            <NotificationBellPanel
              iconOnly={collapsed}
              fullWidth={!collapsed}
              popoverPlacement="sidebar-flyout"
              token={token}
              initialNotifications={portalData?.notifications}
              viewerId={user.id}
              onSelectTab={(tab) => {
                if (user.role === 'teacher') setTeacherTab(tab as TeacherNavTab);
                else if (user.role === 'student') setStudentTab(tab as StudentNavTab);
                else setParentTab(tab as ParentNavTab);
              }}
            />
          )}
          onRefresh={() => fetchPortalMe(token)}
          isRefreshing={isRefreshing}
          onViewWebsite={() => onNavigate({ type: 'home' }, 'top')}
          onSignOut={handleSignOut}
          footerSlot={footerHelpSlot}
        >
          <PortalGreetingHeader
            fullName={user.fullName}
            role={user.role}
            roleLabel={
              user.role === 'teacher'
                ? 'Quran & Tajweed Faculty Instructor'
                : user.role === 'student'
                  ? user.isAdultStudent
                    ? 'Adult Quran & Tajweed Student'
                    : 'Enrolled Student'
                  : 'Al-Furqan Parent & Guardian'
            }
            avatarUrl={user.avatarUrl}
            secondaryInfo={
              user.role === 'teacher'
                ? `${assignedStudents.length} Students Assigned · ${scheduledStudentsForDate.length} Classes Today`
                : user.role === 'student'
                  ? `${user.courseTitle || 'Quran & Tajweed Program'} · ${schedules.length} Weekly Sessions`
                  : `${children.length} Linked Children · ${schedules.length} Family Class Slots`
            }
            badgeText="Verified Account"
            actionSlot={
              user.role === 'student' && user.permanentMeetingCode ? (
                <ClassroomLinkAction
                  href={`#classroom/${user.permanentMeetingCode}`}
                  label="Enter Live Studio"
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl whitespace-nowrap shadow-gold cursor-pointer"
                />
              ) : user.role === 'teacher' && scheduledStudentsForDate[0]?.meetingLink ? (
                <ClassroomLinkAction
                  href={scheduledStudentsForDate[0].meetingLink}
                  label="Start Next Class"
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl whitespace-nowrap shadow-gold cursor-pointer"
                />
              ) : undefined
            }
          />

          {/* ============================================================ */}
          {/* TEACHER WORKSPACE                                            */}
          {/* ============================================================ */}
          {user.role === 'teacher' && (
            <>
              {teacherTab === 'overview' && (
                <div className="space-y-6">
                  {/* Crisp Metrics Row */}
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">Assigned Students</p>
                      <p className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
                        {assignedStudents.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">Today&apos;s Scheduled Classes</p>
                      <p className="mt-1 text-2xl font-bold text-[#8C6218] tabular-nums">
                        {scheduledStudentsForDate.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">Submitted Lesson Logs</p>
                      <p className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
                        {lessonLogs.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">Direct Messages</p>
                      <p className="mt-1 text-2xl font-bold text-[#8C6218] tabular-nums">
                        {directMessages.length}
                      </p>
                    </div>
                  </div>

                  {/* Quick Actions + Next Sessions */}
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    <div className="xl:col-span-8 rounded-2xl border border-[var(--border)] bg-white p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                        <div>
                          <p className="text-xs font-semibold text-[#8C6218]">
                            Today&apos;s Active Schedule ({getLocalTodayIso()})
                          </p>
                          <h2 className="text-lg font-bold text-[var(--foreground)]">
                            Assigned Classes Today ({scheduledStudentsForDate.length})
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTeacherTab('attendance')}
                          className="px-3 py-1.5 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] hover:bg-[#E7F3EE] rounded-lg cursor-pointer"
                        >
                          Open Attendance Register →
                        </button>
                      </div>

                      {scheduledStudentsForDate.length === 0 ? (
                        <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">
                          No classes scheduled for today. Enjoy your day or review student timetables below.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {scheduledStudentsForDate.map((sch) => {
                            const isLive = isClassLiveNow(sch.timeSlot);
                            return (
                              <div
                                key={sch.id}
                                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                                  isLive
                                    ? 'border-emerald-300 bg-emerald-50/40'
                                    : 'border-[var(--border)] bg-[var(--background)]'
                                }`}
                              >
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-bold text-[var(--foreground)]">
                                      {sch.studentName}
                                    </span>
                                    {isLive && (
                                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-700 text-white animate-pulse">
                                        LIVE NOW
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-[var(--primary)] font-semibold">
                                    {sch.courseTitle} · <span className="tabular-nums">{sch.timeSlot}</span> ({sch.timezoneLabel})
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {sch.meetingLink && (
                                    <ClassroomLinkAction
                                      href={sch.meetingLink}
                                      label="Start Live Studio"
                                      onNavigate={onNavigate}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl whitespace-nowrap"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setTeacherTab('attendance')}
                                    className="px-3 py-2 text-xs font-semibold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl cursor-pointer"
                                  >
                                    Mark Attendance
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="xl:col-span-4 rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                      <h3 className="text-base font-bold text-[var(--foreground)]">
                        Quick Teacher Actions
                      </h3>
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => setTeacherTab('attendance')}
                          className="w-full text-left p-3 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] bg-[var(--background)] transition-colors cursor-pointer"
                        >
                          <p className="text-sm font-bold text-[var(--primary)]">Auto Attendance &amp; Homework</p>
                          <p className="text-xs text-[var(--muted-foreground)]">Send lesson log and attachments</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTeacherTab('students')}
                          className="w-full text-left p-3 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] bg-[var(--background)] transition-colors cursor-pointer"
                        >
                          <p className="text-sm font-bold text-[var(--primary)]">Student Merit Profiles</p>
                          <p className="text-xs text-[var(--muted-foreground)]">Review badges, Hifz milestones &amp; notes</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTeacherTab('messages');
                            setTeacherMsgMode('leave');
                          }}
                          className="w-full text-left p-3 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] bg-[var(--background)] transition-colors cursor-pointer"
                        >
                          <p className="text-sm font-bold text-[#B42318]">Request Leave / Absence</p>
                          <p className="text-xs text-[var(--muted-foreground)]">Notify coordinator for substitute cover</p>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {teacherTab === 'attendance' && (
                <div className="space-y-6">
                  {/* Highlighted Teacher Time + Date + Day Card */}
                  <div className="rounded-2xl border border-[#C28E2B]/40 bg-[#FFFDF7] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#8C6218]">
                        Auto-Attendance &amp; Sabaq / Homework Terminal
                      </p>
                      <h2 className="text-xl font-bold text-[var(--foreground)]">
                        Today&apos;s Class Session · {getLocalTodayIso()} ({getWeekdayFromIso(getLocalTodayIso())})
                      </h2>
                    </div>
                    <span className="px-3 py-1.5 text-xs font-bold rounded-xl bg-[#EEF7F3] text-[var(--primary)] border border-[var(--primary)]/30">
                      {scheduledStudentsForDate.length} Student{scheduledStudentsForDate.length === 1 ? '' : 's'} Scheduled Today
                    </span>
                  </div>

                  {assignedStudents.length === 0 ? (
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center text-sm text-[var(--muted-foreground)]">
                      No students assigned to your teacher profile yet.
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {assignedStudents.map((st) => {
                        const stSchedules = schedules.filter((s) => s.studentId === st.id);
                        const lastLog = lessonLogs.find((l) => l.studentId === st.id);
                        return (
                          <div
                            key={st.id}
                            className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                              <div>
                                <h3 className="text-base font-bold text-[var(--foreground)]">
                                  {st.fullName}
                                </h3>
                                <p className="text-xs text-[var(--muted-foreground)]">
                                  {st.courseTitle || 'Quran Program'} · {st.country || 'Global'}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                {st.permanentMeetingCode && (
                                  <ClassroomLinkAction
                                    href={`#classroom/${st.permanentMeetingCode}`}
                                    label="Join Live Studio"
                                    onNavigate={onNavigate}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[var(--primary)] rounded-lg"
                                  />
                                )}
                              </div>
                            </div>

                            {/* Inline Lesson Log & Homework Composer */}
                            <div className="rounded-xl border border-[var(--primary)]/25 bg-[var(--background)] p-5 space-y-4">
                              <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                                Dispatch Lesson Log &amp; Homework to Student &amp; Parent Portals
                              </p>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="sm:col-span-2">
                                  <label className="block text-xs font-semibold mb-1">
                                    Sabaq / Curriculum Covered *
                                  </label>
                                  <input
                                    type="text"
                                    value={inlineHwLesson}
                                    onChange={(e) => setInlineHwLesson(e.target.value)}
                                    placeholder="e.g. Noorani Qaida Page 14, Lines 1–4 with Tajweed"
                                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-white"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold mb-1">
                                    Tajweed / Fluency Rating (1–5 ★)
                                  </label>
                                  <select
                                    value={inlineHwRating}
                                    onChange={(e) => setInlineHwRating(Number(e.target.value))}
                                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-white tabular-nums"
                                  >
                                    <option value={5}>5 ★ Excellent / Fluent</option>
                                    <option value={4}>4 ★ Very Good</option>
                                    <option value={3}>3 ★ Satisfactory</option>
                                    <option value={2}>2 ★ Needs Practice</option>
                                    <option value={1}>1 ★ Needs Attention</option>
                                  </select>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-semibold mb-1">
                                    Assigned Practice / Homework
                                  </label>
                                  <input
                                    type="text"
                                    value={inlineHwHomework}
                                    onChange={(e) => setInlineHwHomework(e.target.value)}
                                    placeholder="Practice lines 3 & 4 10 times daily"
                                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-white"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold mb-1">
                                    Homework Due Date
                                  </label>
                                  <input
                                    type="date"
                                    value={inlineHwDueDate}
                                    onChange={(e) => setInlineHwDueDate(e.target.value)}
                                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-white tabular-nums"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Teacher Notes &amp; Encouragement (Visible to Parents)
                                </label>
                                <textarea
                                  rows={2}
                                  value={inlineHwNotes}
                                  onChange={(e) => setInlineHwNotes(e.target.value)}
                                  placeholder="MashaAllah great concentration today. Keep practicing Qalqalah sounds..."
                                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-white"
                                />
                              </div>

                              {/* File Attachments */}
                              <div className="space-y-2">
                                <label className="block text-xs font-semibold">
                                  Attach Worksheets, PDF Guides or Audio/Image Records (Optional)
                                </label>
                                <input
                                  type="file"
                                  multiple
                                  accept="image/*,.pdf"
                                  onChange={(e) => void handleUploadInlineHomeworkFile(e)}
                                  className="block w-full text-xs text-[var(--muted-foreground)] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[var(--primary)] file:text-white hover:file:bg-[var(--primary-deep)] cursor-pointer"
                                />
                                {inlineHwAttachments.length > 0 && (
                                  <div className="flex flex-wrap gap-2 pt-1">
                                    {inlineHwAttachments.map((att, idx) => (
                                      <span
                                        key={idx}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[var(--border)] text-xs font-medium"
                                      >
                                        <span>{att.name}</span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setInlineHwAttachments((prev) => prev.filter((_, i) => i !== idx))
                                          }
                                          className="text-red-600 hover:text-red-800 font-bold ml-1"
                                        >
                                          ×
                                        </button>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <p className="text-xs text-[var(--muted-foreground)] break-words">
                                  Last Log: {lastLog ? `${lastLog.date} — "${lastLog.lessonCovered}"` : 'None yet'}
                                </p>
                                <button
                                  type="button"
                                  disabled={isSavingInlineHw}
                                  onClick={() => void handleSaveInlineHomework(st.id)}
                                  className="px-5 py-2.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer shadow-sm"
                                >
                                  {isSavingInlineHw ? 'Sending...' : 'Send Lesson Log & Homework'}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {teacherTab === 'students' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Assigned Students &amp; Merit Records ({assignedStudents.length})
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        View active student profiles, course progress, and merit badges.
                      </p>
                    </div>

                    {assignedStudents.length === 0 ? (
                      <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">
                        No students currently assigned to your teacher account.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {assignedStudents.map((st) => (
                          <div
                            key={st.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-5 space-y-3 flex flex-col justify-between"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="text-base font-bold text-[var(--foreground)]">
                                  {st.fullName}
                                </h3>
                                <span className="px-2 py-0.5 text-xs font-semibold rounded bg-[#EEF7F3] text-[var(--primary)]">
                                  {st.tuitionStatus || 'Active'}
                                </span>
                              </div>
                              <p className="text-xs text-[#8C6218]">
                                {st.courseTitle || '1-on-1 Quran Program'} · {st.country || 'Global'}
                              </p>
                              <p className="text-xs text-[var(--muted-foreground)]">
                                Email: {st.email}
                              </p>
                            </div>
                            <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setQuickDmModal({
                                    recipientId: st.id,
                                    recipientName: st.fullName,
                                    recipientRole: 'student',
                                    studentId: st.id,
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[var(--primary)] rounded-lg cursor-pointer"
                              >
                                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Message Student</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {teacherTab === 'lessons' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Submitted Lesson Logs &amp; Homework History ({lessonLogs.length})
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Archive of all previous Sabaq notes and homework assignments sent to students.
                      </p>
                    </div>

                    {lessonLogs.length === 0 ? (
                      <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">
                        No lesson logs recorded yet. Use the Auto Attendance &amp; HW tab to log today&apos;s class.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {lessonLogs.map((log) => (
                          <div
                            key={log.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-5 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#8C6218]">
                              <span>Student: {log.studentName}</span>
                              <span className="tabular-nums text-[var(--muted-foreground)]">
                                {log.date} · Rating: {log.tajweedRating} ★
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-[var(--foreground)]">
                              {log.lessonCovered}
                            </h3>
                            {log.homework && (
                              <p className="text-xs text-[#374151]">
                                <strong>Homework:</strong> {log.homework}{' '}
                                {log.dueDate ? `(Due: ${log.dueDate})` : ''}
                              </p>
                            )}
                            {log.teacherNotes && (
                              <p className="text-xs text-[var(--muted-foreground)] italic">
                                &ldquo;{log.teacherNotes}&rdquo;
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {teacherTab === 'messages' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Teacher Support &amp; Substitute Leave Requests
                      </h2>
                      <div className="inline-flex items-center gap-1 p-1 bg-[var(--secondary)] rounded-xl border border-[var(--border)]">
                        <button
                          type="button"
                          onClick={() => setTeacherMsgMode('chat')}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                            teacherMsgMode === 'chat' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted-foreground)]'
                          }`}
                        >
                          Direct Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => setTeacherMsgMode('leave')}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                            teacherMsgMode === 'leave' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted-foreground)]'
                          }`}
                        >
                          Leave / Absence Notice
                        </button>
                      </div>
                    </div>

                    {teacherMsgMode === 'leave' ? (
                      <form onSubmit={handleSubmitLeaveRequest} className="space-y-4 max-w-xl">
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            Date of Absence / Leave
                          </label>
                          <input
                            type="date"
                            required
                            value={leaveDraftDate}
                            onChange={(e) => setLeaveDraftDate(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            Reason for Leave (Sick leave, family emergency, travel...)
                          </label>
                          <textarea
                            rows={3}
                            required
                            value={leaveDraftReason}
                            onChange={(e) => setLeaveDraftReason(e.target.value)}
                            placeholder="Describe absence reason so coordinator can arrange a substitute teacher..."
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={isSubmittingLeave}
                          className="px-5 py-2.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                        >
                          {isSubmittingLeave ? 'Submitting...' : 'Submit Leave Notice to Coordinator'}
                        </button>
                      </form>
                    ) : (
                      <div className="space-y-4">
                        <p className="text-sm text-[var(--muted-foreground)]">
                          Connect instantly with your assigned students or Academy management.
                        </p>
                        {assignedStudents.map((st) => (
                          <div
                            key={st.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[var(--foreground)] break-words">{st.fullName}</p>
                              <p className="text-xs text-[var(--muted-foreground)] break-all">Student · {st.email}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setQuickDmModal({
                                  recipientId: st.id,
                                  recipientName: st.fullName,
                                  recipientRole: 'student',
                                  studentId: st.id,
                                });
                              }}
                              className="px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] rounded-lg cursor-pointer"
                            >
                              Open Chat →
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {teacherTab === 'timetable' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Your Weekly Teaching Timetable ({schedules.length} Slots)
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Active weekly student time slots assigned to your teacher schedule.
                      </p>
                    </div>

                    {schedules.length === 0 ? (
                      <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">
                        No active class schedules assigned yet.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {schedules.map((sch) => (
                          <div
                            key={sch.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <h3 className="text-sm font-bold text-[var(--foreground)]">
                                {sch.studentName} · {sch.courseTitle}
                              </h3>
                              <p className="text-xs text-[var(--muted-foreground)]">
                                Days: <strong>{sch.daysOfWeek.join(', ')}</strong> at <span className="tabular-nums font-semibold">{sch.timeSlot}</span> ({sch.timezoneLabel})
                              </p>
                            </div>
                            {sch.meetingLink && (
                              <ClassroomLinkAction
                                href={sch.meetingLink}
                                label="Join Studio"
                                onNavigate={onNavigate}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] rounded-xl whitespace-nowrap"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {teacherTab === 'salary' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Teacher Salary History &amp; Monthly Payouts (PKR)
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Monthly payroll records and disbursement status.
                      </p>
                    </div>

                    {portalData?.salaryHistory && portalData.salaryHistory.length > 0 ? (
                      <div className="space-y-3">
                        {portalData.salaryHistory.map((sal) => (
                          <div
                            key={sal.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[var(--foreground)] tabular-nums">
                                {sal.monthLabel}
                              </p>
                              <p className="text-xs text-[var(--muted-foreground)]">
                                Status:{' '}
                                <span className={sal.status === 'Paid' ? 'text-emerald-700 font-bold' : 'text-[#8C6218] font-bold'}>
                                  {sal.status}
                                  {sal.paidAt ? ` (Paid on ${sal.paidAt})` : ''}
                                </span>
                              </p>
                            </div>
                            <span className="text-base font-bold text-[var(--primary)] tabular-nums">
                              ₨ {sal.totalSalaryPkr.toLocaleString()} PKR
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">
                        Salary statements are generated monthly by Academy finance.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ============================================================ */}
          {/* STUDENT WORKSPACE                                            */}
          {/* ============================================================ */}
          {user.role === 'student' && (
            <>
              {studentTab === 'overview' && (
                <div className="space-y-6">
                  {/* Permanent Direct-Join Virtual Classroom Card */}
                  {user.permanentMeetingCode && (
                    <div className="rounded-2xl border-2 border-[#C28E2B] bg-gradient-to-br from-[#0B3B2E] to-[#08261E] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-elegant">
                      <div className="space-y-2">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5D68E] text-[#08261E] text-xs font-bold">
                          <Video className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Live 1-on-1 Virtual Classroom Studio</span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-bold text-white">
                          Ready for Your Class with {portalData?.assignedTeacher?.fullName || 'Your Ustadha'}?
                        </h2>
                        <p className="text-xs sm:text-sm text-white/85">
                          Click below to launch your private HD video room with interactive digital whiteboards and live Uthmani script sharing.
                        </p>
                      </div>
                      <ClassroomLinkAction
                        href={`#classroom/${user.permanentMeetingCode}`}
                        label="Enter Live Studio Now"
                        onNavigate={onNavigate}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl whitespace-nowrap shadow-gold cursor-pointer"
                      />
                    </div>
                  )}

                  {/* Active 2 Free Trial Classes Card */}
                  {user.tuitionStatus === 'Trial Active' && (
                    <div className="rounded-2xl border border-[#C28E2B] bg-[#FFF5DF] p-6 space-y-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                        Free Trial Status Active
                      </p>
                      <h3 className="text-lg font-bold text-[#08261E]">
                        You are enrolled in your 2 Free 1-on-1 Trial Classes!
                      </h3>
                      <p className="text-xs sm:text-sm text-[#374151] leading-relaxed">
                        Evaluate our digital pen tablet method, meet your matched teacher, and experience our online classroom before choosing a monthly tuition plan.
                      </p>
                    </div>
                  )}

                  {/* Adult Self-Managed Quick Actions */}
                  {user.isAdultStudent && (
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                      <h3 className="text-base font-bold text-[var(--foreground)]">
                        Student Account &amp; Billing Quick Actions
                      </h3>
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setStudentTab('billing')}
                          className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                        >
                          View Tuition &amp; Invoices →
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudentTab('courses')}
                          className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[var(--primary)] border border-[var(--primary)]/30 rounded-xl cursor-pointer"
                        >
                          Explore Programs &amp; Catalog →
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Assigned Teacher Quick Direct Contact */}
                  {portalData?.assignedTeacher && (
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-[#8C6218]">
                          Your Dedicated Instructor
                        </p>
                        <h3 className="text-base font-bold text-[var(--foreground)]">
                          {portalData.assignedTeacher.fullName}
                        </h3>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          {portalData.assignedTeacher.specialty || 'Quran & Tajweed Specialist'} · Timezone: {portalData.assignedTeacher.timezone || 'UTC'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickDmModal({
                            recipientId: portalData.assignedTeacher!.id,
                            recipientName: portalData.assignedTeacher!.fullName,
                            recipientRole: 'teacher',
                          });
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[var(--primary)] rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Message Teacher</span>
                      </button>
                    </div>
                  )}

                  {/* Next Live & Upcoming Classes */}
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div>
                      <h3 className="text-lg font-bold text-[var(--foreground)]">
                        Your Class Timetable &amp; Schedule ({schedules.length})
                      </h3>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Assigned weekly class slots and meeting links.
                      </p>
                    </div>

                    {schedules.length === 0 ? (
                      <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">
                        No weekly schedule assigned yet. Your coordinator will set up your timetable soon.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {schedules.map((sch) => (
                          <div
                            key={sch.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <h4 className="text-sm font-bold text-[var(--foreground)]">
                                {sch.courseTitle} with {sch.teacherName}
                              </h4>
                              <p className="text-xs text-[var(--muted-foreground)]">
                                Days: <strong>{sch.daysOfWeek.join(', ')}</strong> at <span className="font-semibold tabular-nums">{sch.timeSlot}</span> ({sch.timezoneLabel})
                              </p>
                            </div>
                            {sch.meetingLink && (
                              <ClassroomLinkAction
                                href={sch.meetingLink}
                                label="Join Class"
                                onNavigate={onNavigate}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[var(--primary)] rounded-xl whitespace-nowrap"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {studentTab === 'homework' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Practice &amp; Homework Logs ({lessonLogs.length})
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Review Sabaq, teacher feedback, attachments, and mark homework complete.
                      </p>
                    </div>

                    {lessonLogs.length === 0 ? (
                      <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">
                        No lesson logs or homework entries recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {lessonLogs.map((log) => {
                          const isDone = log.homeworkCompleted;
                          return (
                            <div
                              key={log.id}
                              className={`rounded-xl border p-5 space-y-3 ${
                                isDone ? 'border-emerald-300 bg-[#F8FCF9]' : 'border-[var(--border)] bg-[var(--background)]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#8C6218]">
                                <span>Teacher: {log.teacherName}</span>
                                <span className="tabular-nums text-[var(--muted-foreground)]">
                                  {log.date} · Rating: {log.tajweedRating} ★
                                </span>
                              </div>
                              <h3 className="text-base font-bold text-[var(--foreground)]">
                                {log.lessonCovered}
                              </h3>
                              {log.homework && (
                                <p className="text-xs text-[#374151]">
                                  <strong>Homework:</strong> {log.homework}{' '}
                                  {log.dueDate ? `(Due: ${log.dueDate})` : ''}
                                </p>
                              )}
                              {log.teacherNotes && (
                                <p className="text-xs text-[var(--muted-foreground)] italic">
                                  &ldquo;{log.teacherNotes}&rdquo;
                                </p>
                              )}

                              {/* Attachments */}
                              {log.attachments && log.attachments.length > 0 && (
                                <div className="flex flex-wrap gap-2 pt-2">
                                  {log.attachments.map((att, idx) => {
                                    const safeUrl = safeMediaHref(att.url);
                                    if (!safeUrl) return null;
                                    return (
                                      <a
                                        key={idx}
                                        href={safeUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[var(--border)] text-xs font-semibold text-[var(--primary)] hover:underline"
                                      >
                                        <span>📎 {att.name}</span>
                                      </a>
                                    );
                                  })}
                                </div>
                              )}

                              <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-3">
                                <span className="text-xs font-semibold">
                                  {isDone ? (
                                    <span className="text-emerald-700">✓ Completed &amp; Reviewed</span>
                                  ) : (
                                    <span className="text-[#8C6218]">Pending Completion</span>
                                  )}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleStudentHomeworkComplete(log.id, !isDone)}
                                  className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer ${
                                    isDone
                                      ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                                      : 'bg-[var(--primary)] text-white hover:bg-[var(--primary-deep)]'
                                  }`}
                                >
                                  {isDone ? 'Mark as Incomplete' : 'Mark Homework Complete ✓'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {studentTab === 'timetable' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        My Timetable &amp; Schedule Slots ({schedules.length})
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Weekly schedule assigned by your coordinator.
                      </p>
                    </div>

                    {schedules.length === 0 ? (
                      <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">
                        No timetable slots configured yet.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {schedules.map((sch) => (
                          <div
                            key={sch.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <h3 className="text-sm font-bold text-[var(--foreground)]">
                                {sch.courseTitle} with {sch.teacherName}
                              </h3>
                              <p className="text-xs text-[var(--muted-foreground)]">
                                Days: <strong>{sch.daysOfWeek.join(', ')}</strong> at <span className="font-semibold tabular-nums">{sch.timeSlot}</span> ({sch.timezoneLabel})
                              </p>
                            </div>
                            {sch.meetingLink && (
                              <ClassroomLinkAction
                                href={sch.meetingLink}
                                label="Join Studio"
                                onNavigate={onNavigate}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] rounded-xl whitespace-nowrap"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* The 4 Separate Catalog Sections for Student */}
              {(studentTab === 'live-classes' ||
                studentTab === 'courses' ||
                studentTab === 'learning-app' ||
                studentTab === 'ebooks') && (
                <PortalCatalogSection
                  section={studentTab === 'courses' ? 'recorded-courses' : studentTab}
                  role="student"
                  user={user}
                  schedules={schedules}
                  availablePlans={availablePlans}
                  catalog={portalData?.catalog}
                  enrolledCourses={enrolledCourses}
                  token={token}
                  paypalClientId={paypalClientId}
                  paypalBusinessEmail={paypalBusinessEmail}
                  paypalMeHandle={paypalMeHandle}
                  paypalSandbox={paypalSandbox}
                  onNavigate={onNavigate}
                  onOpenSelfPacedCourse={onOpenSelfPacedCourse}
                  onRefreshPortal={() => fetchPortalMe(token)}
                  onStatusMessage={setStatusMessage}
                />
              )}

              {studentTab === 'messages' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Messages &amp; Support
                      </h2>
                      <div className="inline-flex items-center gap-1 p-1 bg-[var(--secondary)] rounded-xl border border-[var(--border)]">
                        <button
                          type="button"
                          onClick={() => setStudentMsgMode('teacher')}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                            studentMsgMode === 'teacher' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted-foreground)]'
                          }`}
                        >
                          Message Teacher
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudentMsgMode('coordinator')}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                            studentMsgMode === 'coordinator' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted-foreground)]'
                          }`}
                        >
                          Message Coordinator
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleSendStudentMessage} className="space-y-4 max-w-xl">
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Type your message to your {studentMsgMode === 'teacher' ? 'Teacher' : 'Coordinator'}:
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={studentMsgText}
                          onChange={(e) => setStudentMsgText(e.target.value)}
                          placeholder="Ask a question about your homework or schedule..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isSendingStudentMsg}
                        className="px-5 py-2.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                      >
                        {isSendingStudentMsg ? 'Sending...' : 'Send Message'}
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {studentTab === 'progress' && (
                <div className="space-y-6">
                  {token && <LiveClassReportsPanel token={token} viewerRole="student" />}
                </div>
              )}

              {studentTab === 'billing' && user.isAdultStudent && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Tuition &amp; Invoices
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Your account billing and payment history.
                      </p>
                    </div>

                    {invoices.length > 0 ? (
                      <div className="space-y-3">
                        {invoices.map((inv) => (
                          <div
                            key={inv.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[var(--foreground)]">
                                Invoice #{inv.invoiceNumber || inv.id.slice(0, 8)} · {inv.planOrTitle}
                              </p>
                              <p className="text-xs text-[var(--muted-foreground)]">
                                Billing: {inv.billingMonth || inv.createdAt.slice(0, 10)} · Status:{' '}
                                <strong>{inv.status}</strong>
                              </p>
                            </div>
                            <span className="text-base font-bold text-[var(--primary)] tabular-nums">
                              ${inv.finalAmountUsd ?? inv.amountUsd} USD
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">
                        No invoices generated yet.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ============================================================ */}
          {/* PARENT WORKSPACE                                             */}
          {/* ============================================================ */}
          {user.role === 'parent' && (
            <>
              {parentTab === 'overview' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div>
                      <p className="text-xs font-semibold text-[#8C6218]">Family Management</p>
                      <h2 className="text-xl font-bold text-[var(--foreground)]">
                        Linked Students ({children.length})
                      </h2>
                    </div>

                    {children.length === 0 ? (
                      <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">
                        No students linked to this parent portal account yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {children.map((child) => (
                          <div
                            key={child.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-5 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-base font-bold text-[var(--foreground)]">
                                {child.fullName}
                              </h3>
                              <span className="px-2 py-0.5 text-xs font-semibold rounded bg-[#EEF7F3] text-[var(--primary)]">
                                {child.tuitionStatus || 'Active'}
                              </span>
                            </div>
                            <p className="text-xs text-[#8C6218]">
                              {child.courseTitle || '1-on-1 Quran Program'} · {child.tuitionPlanName || 'Monthly Tuition'}
                            </p>
                            {child.permanentMeetingCode && (
                              <ClassroomLinkAction
                                href={`#classroom/${child.permanentMeetingCode}`}
                                label="Join Child's Live Studio"
                                onNavigate={onNavigate}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] rounded-lg"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {parentTab === 'timetable' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Family Timetable &amp; Attendance ({schedules.length} Slots)
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Class schedules for all linked family members.
                      </p>
                    </div>

                    {schedules.length === 0 ? (
                      <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">
                        No active class schedules found.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {schedules.map((sch) => (
                          <div
                            key={sch.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <h3 className="text-sm font-bold text-[var(--foreground)]">
                                {sch.studentName} · {sch.courseTitle} ({sch.teacherName})
                              </h3>
                              <p className="text-xs text-[var(--muted-foreground)]">
                                Days: <strong>{sch.daysOfWeek.join(', ')}</strong> at <span className="font-semibold tabular-nums">{sch.timeSlot}</span> ({sch.timezoneLabel})
                              </p>
                            </div>
                            {sch.meetingLink && (
                              <ClassroomLinkAction
                                href={sch.meetingLink}
                                label="Join Classroom"
                                onNavigate={onNavigate}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] rounded-xl whitespace-nowrap"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {parentTab === 'homework' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Family Homework &amp; Progress Archive ({lessonLogs.length})
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Review completed lessons, teacher feedback, and ratings for your children.
                      </p>
                    </div>

                    {lessonLogs.length === 0 ? (
                      <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">
                        No lesson logs recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {lessonLogs.map((log) => (
                          <div
                            key={log.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-5 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#8C6218]">
                              <span>Student: {log.studentName} (Teacher: {log.teacherName})</span>
                              <span className="tabular-nums text-[var(--muted-foreground)]">
                                {log.date} · Rating: {log.tajweedRating} ★
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-[var(--foreground)]">
                              {log.lessonCovered}
                            </h3>
                            {log.homework && (
                              <p className="text-xs text-[#374151]">
                                <strong>Homework:</strong> {log.homework}
                              </p>
                            )}
                            {log.teacherNotes && (
                              <p className="text-xs text-[var(--muted-foreground)] italic">
                                &ldquo;{log.teacherNotes}&rdquo;
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* The 4 Separate Catalog Sections for Parent */}
              {(parentTab === 'live-classes' ||
                parentTab === 'courses' ||
                parentTab === 'learning-app' ||
                parentTab === 'ebooks') && (
                <PortalCatalogSection
                  section={parentTab === 'courses' ? 'recorded-courses' : parentTab}
                  role="parent"
                  user={user}
                  childrenList={children}
                  initialChildFilterId={selectedChildId}
                  schedules={schedules}
                  availablePlans={availablePlans}
                  catalog={portalData?.catalog}
                  enrolledCourses={enrolledCourses}
                  token={token}
                  paypalClientId={paypalClientId}
                  paypalBusinessEmail={paypalBusinessEmail}
                  paypalMeHandle={paypalMeHandle}
                  paypalSandbox={paypalSandbox}
                  onNavigate={onNavigate}
                  onOpenSelfPacedCourse={onOpenSelfPacedCourse}
                  onRefreshPortal={() => fetchPortalMe(token)}
                  onStatusMessage={setStatusMessage}
                />
              )}

              {parentTab === 'messages' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Messages &amp; Parent Support
                      </h2>
                      <div className="inline-flex items-center gap-1 p-1 bg-[var(--secondary)] rounded-xl border border-[var(--border)]">
                        <button
                          type="button"
                          onClick={() => setParentMsgMode('teacher')}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                            parentMsgMode === 'teacher' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted-foreground)]'
                          }`}
                        >
                          Message Teacher
                        </button>
                        <button
                          type="button"
                          onClick={() => setParentMsgMode('coordinator')}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                            parentMsgMode === 'coordinator' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted-foreground)]'
                          }`}
                        >
                          Message Coordinator
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleSendParentMessage} className="space-y-4 max-w-xl">
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Send inquiry to {parentMsgMode === 'teacher' ? 'Assigned Teacher' : 'Academy Coordinator'}:
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={parentMsgText}
                          onChange={(e) => setParentMsgText(e.target.value)}
                          placeholder="Type your question regarding schedule, makeup classes, or tuition..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isSendingParentMsg}
                        className="px-5 py-2.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                      >
                        {isSendingParentMsg ? 'Sending...' : 'Send Message'}
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {parentTab === 'billing' && (
                <div className="space-y-6">
                  {invoices.length > 0 && (
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                      <div>
                        <h2 className="text-lg font-bold text-[var(--foreground)]">
                          Issued Family Tuition Invoices ({invoices.length})
                        </h2>
                      </div>
                      <div className="space-y-3">
                        {invoices.map((inv) => (
                          <div
                            key={inv.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[var(--foreground)]">
                                Invoice #{inv.invoiceNumber || inv.id.slice(0, 8)} · {inv.planOrTitle}
                              </p>
                              <p className="text-xs text-[var(--muted-foreground)]">
                                Billing: {inv.billingMonth || inv.createdAt.slice(0, 10)} · Status:{' '}
                                <strong>{inv.status}</strong>
                              </p>
                            </div>
                            <span className="text-base font-bold text-[var(--primary)] tabular-nums">
                              ${inv.finalAmountUsd ?? inv.amountUsd} USD
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </PortalWorkspaceLayout>
      </div>

      {/* Quick In-Place Direct Chat Modal Popup */}
      {quickDmModal && user && token && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickDmModal(null);
          }}
        >
          <div className="w-full max-w-lg my-auto rounded-2xl bg-white border border-[var(--border)] shadow-2xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
              <div>
                <p className="text-xs font-semibold text-[#8C6218]">Direct Support Chat</p>
                <h3 className="text-lg font-bold text-[var(--foreground)]">
                  Chat with {quickDmModal.recipientName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuickDmModal(null)}
                className="w-8 h-8 rounded-lg border border-[var(--border)] bg-white flex items-center justify-center cursor-pointer"
                aria-label="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {directMessages
                .filter(
                  (dm) =>
                    (dm.senderId === user.id && dm.recipientId === quickDmModal.recipientId) ||
                    (dm.senderId === quickDmModal.recipientId && dm.recipientId === user.id)
                )
                .map((msg) => {
                  const isMe = msg.senderId === user.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm ${
                          isMe
                            ? 'bg-[var(--primary)] text-white'
                            : 'bg-[var(--secondary)] text-[var(--foreground)] border border-[var(--border)]'
                        }`}
                      >
                        <p>{msg.body}</p>
                      </div>
                      <span className="text-[10px] text-[var(--muted-foreground)] mt-0.5 tabular-nums">
                        {msg.createdAt.slice(11, 16)}
                      </span>
                    </div>
                  );
                })}
              {directMessages.filter(
                (dm) =>
                  (dm.senderId === user.id && dm.recipientId === quickDmModal.recipientId) ||
                  (dm.senderId === quickDmModal.recipientId && dm.recipientId === user.id)
              ).length === 0 && (
                <p className="text-xs text-[var(--muted-foreground)] py-4 text-center">
                  Start a conversation with {quickDmModal.recipientName}.
                </p>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendDirectMessage(quickDmModal.recipientId, quickDmModal.studentId);
              }}
              className="flex gap-2 pt-2 border-t border-[var(--border)]"
            >
              <input
                type="text"
                value={directChatDraft}
                onChange={(e) => setDirectChatDraft(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
              <button
                type="submit"
                disabled={isSendingDirectChat}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isSendingDirectChat ? 'Sending...' : 'Send'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      <HomeworkMediaModal
        media={activeMediaModal}
        onClose={() => setActiveMediaModal(null)}
      />

      <InvoiceDocumentModal
        invoice={activeInvoiceModal}
        onClose={() => setActiveInvoiceModal(null)}
      />

      {shiftClassModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShiftClassModal(null);
          }}
        >
          <div className="w-full max-w-md my-auto rounded-2xl bg-white border border-[var(--border)] shadow-2xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <h3 className="text-lg font-bold text-[var(--primary)]">
                Shift Class for {shiftClassModal.schedule.studentName}
              </h3>
              <button
                type="button"
                onClick={() => setShiftClassModal(null)}
                className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleShiftMakeUpSubmit} className="space-y-4">
              <p className="text-xs text-[var(--muted-foreground)]">
                Reschedule <strong>{shiftClassModal.schedule.courseTitle}</strong> ({shiftClassModal.schedule.durationMinutes || 30} min).
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Original Date</label>
                  <input
                    type="date"
                    value={shiftClassModal.originalDate}
                    onChange={(e) =>
                      setShiftClassModal((prev) =>
                        prev ? { ...prev, originalDate: e.target.value } : null
                      )
                    }
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">New Make-Up Date</label>
                  <input
                    type="date"
                    value={shiftClassModal.newDate}
                    onChange={(e) =>
                      setShiftClassModal((prev) =>
                        prev ? { ...prev, newDate: e.target.value } : null
                      )
                    }
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">New Slot (Your Local Time)</label>
                  <input
                    type="text"
                    value={shiftClassModal.newTimeSlot}
                    onChange={(e) =>
                      setShiftClassModal((prev) =>
                        prev ? { ...prev, newTimeSlot: e.target.value } : null
                      )
                    }
                    placeholder="e.g. 5:00 PM"
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Timezone</label>
                  <input
                    type="text"
                    value={shiftClassModal.newTimezoneLabel}
                    onChange={(e) =>
                      setShiftClassModal((prev) =>
                        prev ? { ...prev, newTimezoneLabel: e.target.value } : null
                      )
                    }
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Reason / Note (Optional)</label>
                <input
                  type="text"
                  value={shiftClassModal.reason}
                  onChange={(e) =>
                    setShiftClassModal((prev) =>
                      prev ? { ...prev, reason: e.target.value } : null
                    )
                  }
                  placeholder="e.g. Rescheduled to free afternoon slot at parent request"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setShiftClassModal(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--background)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isShiftingMakeUp}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white disabled:opacity-60 cursor-pointer"
                >
                  {isShiftingMakeUp ? 'Shifting...' : 'Confirm Make-Up Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
