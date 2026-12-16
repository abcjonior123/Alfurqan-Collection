import {
  ArrowLeft,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  Eye,
  FileBarChart2,
  FileText,
  LayoutDashboard,
  Lock,
  Mail,
  Plus,
  Search,
  Send,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import type {
  ClassSchedule,
  DirectMessageRecord,
  FeeLedgerStatus,
  FeeMonthRecord,
  FeeReminderRecord,
  FeeReminderTone,
  FinanceCurrencyCode,
  FinanceFxRates,
  FinanceTransaction,
  InvoiceRecord,
  LeadRecord,
  LeadStatus,
  LessonLog,
  MakeUpClassRecord,
  ParentMessageRecord,
  PaymentRecord,
  PortalNotification,
  PortalRole,
  PublicPortalUser,
  StaffPermissionKey,
  StudentLifecycleStatus,
  SupervisionReminderRecord,
  TeacherMonthlyReportRecord,
  TeacherSalaryRecord,
  TeacherSalaryStatus,
  VirtualMeetingRoom,
} from '../../server/store';
import {
  buildShareableClassroomUrl,
  resolveClassroomHref,
} from '../utils/classroomLinks';
import { COURSES, TUITION_PLANS, type TuitionPlan } from '../data/academyData';
import {
  WORLD_CURRENCIES,
  convertUsdToCurrency,
  findCurrencyOption,
  inferCurrencyForCountry,
} from '../data/worldCurrencies';
import {
  DEFAULT_STAFF_PERMISSIONS,
  DEFAULT_TEACHER_RATE_PKR,
  adjustTimeSlotByMinutes,
  convertSlotBetweenTimezones,
  findMatchingTeachersForLead,
  isClassLiveNow,
  isUserOnline,
} from '../utils/teacherMatcher';
import {
  addDaysToIso,
  convertClassWallTimeBetweenTimezones,
  formatReadableDateLabel,
} from '../utils/timezoneEngine';
import AttendanceMatrixPanel from './AttendanceMatrixPanel';
import TeacherAttendancePanel from './TeacherAttendancePanel';
import type { PageRoute } from './Header';
import InvoiceDocumentModal from './InvoiceDocumentModal';
import LiveClassReportsPanel from './LiveClassReportsPanel';
import MonthlyTeacherReportsPanel from './MonthlyTeacherReportsPanel';
import TranslationAuditOverviewCard from './TranslationAuditOverviewCard';
import NotificationBellPanel from './NotificationBellPanel';
import { resolveCountryAndTimezone } from '../data/worldCountriesTimezones';
import PaginationBar from './PaginationBar';
import { CountryTimezoneFields, SearchableSelect } from './SearchableSelect';
import { SmartBackBar } from './SmartNavigationControls';
import StickyHorizontalScroll from './StickyHorizontalScroll';
import StaffCreateStudentModal from './StaffCreateStudentModal';
import TeacherWeeklyScheduleGrid from './TeacherWeeklyScheduleGrid';
import PortalWorkspaceLayout, {
  type PortalMenuNode,
  type PortalSubMenuItem,
} from './PortalWorkspaceLayout';
import PortalGreetingHeader from './PortalGreetingHeader';
import PWAInstallPrompt from './PWAInstallPrompt';

interface StaffPortalPageProps {
  portalMode: 'manager' | 'coordinator' | 'accountant';
  persistedToken?: string | null;
  onTokenChange?: (token: string | null) => void;
  impersonatedSession?: { token: string; userName: string; role: PortalRole } | null;
  onReturnToAdmin?: () => void;
  onAuthChange?: (loggedIn: boolean) => void;
  onNavigate: (route: PageRoute, sectionId?: string) => void;
}

interface StaffPortalMeResponse {
  ok?: boolean;
  error?: string;
  user?: PublicPortalUser;
  effectivePermissions?: Record<StaffPermissionKey, boolean>;
  teachers?: (PublicPortalUser & { hourlyRatePkr?: number })[];
  coordinators?: PublicPortalUser[];
  parents?: PublicPortalUser[];
  students?: PublicPortalUser[];
  leads?: LeadRecord[];
  schedules?: ClassSchedule[];
  lessonLogs?: LessonLog[];
  makeUpClasses?: MakeUpClassRecord[];
  parentMessages?: ParentMessageRecord[];
  directMessages?: DirectMessageRecord[];
  supervisionReminders?: SupervisionReminderRecord[];
  feeLedger?: FeeMonthRecord[];
  feeReminders?: FeeReminderRecord[];
  invoices?: InvoiceRecord[];
  payments?: PaymentRecord[];
  financeTransactions?: FinanceTransaction[];
  financeFxRates?: FinanceFxRates;
  teacherSalaries?: TeacherSalaryRecord[];
  notifications?: PortalNotification[];
  tuitionSettings?: { plans: TuitionPlan[]; familyDiscountPercent: number };
  virtualRooms?: VirtualMeetingRoom[];
  liveRooms?: { roomCode: string; participantCount: number; startedAt: string }[];
  teacherMonthlyReports?: TeacherMonthlyReportRecord[];
}

type StaffTab =
  | 'overview'
  | 'leads'
  | 'team'
  | 'students'
  | 'schedules'
  | 'virtual-classrooms'
  | 'attendance'
  | 'teacher-attendance'
  | 'monthly-reports'
  | 'reports'
  | 'messages'
  | 'fees'
  | 'invoices'
  | 'salaries'
  | 'finance'
  | 'supervision';

const DAYS_OPTIONS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getLocalTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function getWeekdayShort(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getDay()] || '';
}

function safeHttpsHref(url?: string, permanentCode?: string): string | null {
  return resolveClassroomHref(url, permanentCode);
}

function StaffCopyLinkButton({
  roomCode,
  label = 'Copy Link',
}: {
  roomCode?: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  if (!roomCode) return null;
  return (
    <button
      type="button"
      onClick={() => {
        const fullUrl = buildShareableClassroomUrl(roomCode);
        if (!fullUrl) return;
        navigator.clipboard?.writeText(fullUrl).catch(() => {});
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }}
      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] hover:bg-[#DDEEE7] border border-[var(--primary)]/20 rounded-lg cursor-pointer whitespace-nowrap"
      title={buildShareableClassroomUrl(roomCode)}
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
      ) : (
        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
      )}
      <span>{copied ? 'Copied!' : label}</span>
    </button>
  );
}

function StaffClassroomLaunchLink({
  href,
  label,
  onNavigate,
  className,
}: {
  href: string;
  label: string;
  onNavigate: (route: PageRoute) => void;
  className: string;
}) {
  if (href.startsWith('#classroom/')) {
    const roomCode = href.slice('#classroom/'.length);
    return (
      <a
        href={href}
        onClick={(e) => {
          e.preventDefault();
          onNavigate({ type: 'classroom', roomCode });
        }}
        className={className}
      >
        <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </a>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}

export default function StaffPortalPage({
  portalMode,
  persistedToken,
  onTokenChange,
  impersonatedSession,
  onReturnToAdmin,
  onAuthChange,
  onNavigate,
}: StaffPortalPageProps) {
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [token, setTokenState] = useState<string | null>(persistedToken ?? null);
  const setToken = useCallback(
    (nextToken: string | null) => {
      setTokenState(nextToken);
      if (!impersonatedSession || nextToken === null) {
        onTokenChange?.(nextToken);
      }
    },
    [onTokenChange, impersonatedSession]
  );
  const [data, setData] = useState<StaffPortalMeResponse | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const [activeTab, setActiveTab] = useState<StaffTab>('overview');
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  // Leads state
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState<string>('all');
  const [leadsPage, setLeadsPage] = useState(1);
  const [leadSlotShiftMap, setLeadSlotShiftMap] = useState<Record<string, number>>({});
  const [leadDetailModalLead, setLeadDetailModalLead] = useState<LeadRecord | null>(null);
  const [leadTrialTeacherId, setLeadTrialTeacherId] = useState('');
  const [leadTrial1Date, setLeadTrial1Date] = useState('');
  const [leadTrial1Time, setLeadTrial1Time] = useState('');
  const [leadTrial2Date, setLeadTrial2Date] = useState('');
  const [leadTrial2Time, setLeadTrial2Time] = useState('');
  const [leadTrialLink, setLeadTrialLink] = useState('');
  const [leadTrialNote, setLeadTrialNote] = useState('');
  const [isSavingLeadTrials, setIsSavingLeadTrials] = useState(false);

  // Team & Student creation/edit state
  const [showCreateStaffForm, setShowCreateStaffForm] = useState(false);
  const [createStaffRole, setCreateStaffRole] = useState<'teacher' | 'coordinator'>('teacher');
  const [staffFullName, setStaffFullName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffCountry, setStaffCountry] = useState('Pakistan');
  const [staffTimezone, setStaffTimezone] = useState('Asia/Karachi (PKT UTC+05:00)');
  const [staffSpecialty, setStaffSpecialty] = useState('Quran Reading & Tajweed');
  const [staffMeetingLink, setStaffMeetingLink] = useState('');
  const [availabilityTeacher, setAvailabilityTeacher] = useState<PublicPortalUser | null>(null);

  const [showCreateStudentForm, setShowCreateStudentForm] = useState(false);
  const [studentFullName, setStudentFullName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [studentCountry, setStudentCountry] = useState('United States');
  const [studentTimezone, setStudentTimezone] = useState('America/New_York (EST UTC-05:00)');
  const [studentCourseTitle, setStudentCourseTitle] = useState('Quran Reading with Tajweed');
  const [studentTeacherId, setStudentTeacherId] = useState('');
  const [studentCoordinatorId, setStudentCoordinatorId] = useState('');
  const [studentPlanName, setStudentPlanName] = useState(
    `${TUITION_PLANS[1]?.name || 'Standard Plan'} ($${TUITION_PLANS[1]?.baseMonthlyUsd30 || 45})`
  );
  const [studentDuration, setStudentDuration] = useState<30 | 40 | 60>(30);
  const [studentCurrency, setStudentCurrency] = useState('USD');
  const [studentFeeUsd, setStudentFeeUsd] = useState<number>(45);
  const [studentFeeLocal, setStudentFeeLocal] = useState<number>(45);
  const [studentIsAdult, setStudentIsAdult] = useState(false);
  const [studentIsFlexibleSchedule, setStudentIsFlexibleSchedule] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentDirectoryFilter, setStudentDirectoryFilter] = useState<'active' | 'alumni'>('active');
  const [studentsPage, setStudentsPage] = useState(1);

  // Schedules state
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [schedulesPage, setSchedulesPage] = useState(1);
  const [schStudentId, setSchStudentId] = useState('');
  const [schTeacherId, setSchTeacherId] = useState('');
  const [schCourseTitle, setSchCourseTitle] = useState('Quran Reading with Tajweed');
  const [schDays, setSchDays] = useState<string[]>(['Mon', 'Wed', 'Fri']);
  const [schTimeSlot, setSchTimeSlot] = useState('5:00 PM');
  const [schTimezone, setSchTimezone] = useState('USA EST');
  const [schDuration, setSchDuration] = useState<30 | 40 | 60>(30);
  const [schLink, setSchLink] = useState('');
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);

  // Virtual Classrooms Hub state
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomStudentId, setNewRoomStudentId] = useState('');
  const [newRoomTeacherId, setNewRoomTeacherId] = useState('');
  const [newRoomAllowDirectGuestJoin, setNewRoomAllowDirectGuestJoin] = useState(true);
  const [roomSearch, setRoomSearch] = useState('');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [lastGeneratedRoom, setLastGeneratedRoom] = useState<VirtualMeetingRoom | null>(null);
  const [vcSectionsOpen, setVcSectionsOpen] = useState({
    live: true,
    generator: true,
    monitor: true,
    teacherRooms: false,
    customRooms: false,
    studentLinks: false,
  });
  const [activeStaffVcKey, setActiveStaffVcKey] = useState<string>('all');

  // Monitor & Messages & Fees state
  const [monitorDate, setMonitorDate] = useState(() => getLocalTodayIso());
  const [monitorTeacherFilter, setMonitorTeacherFilter] = useState('all');
  const [monitorStatusFilter, setMonitorStatusFilter] = useState<
    'all' | 'completed' | 'pending' | 'makeup'
  >('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replySavingId, setReplySavingId] = useState<string | null>(null);
  const [staffDmSearch, setStaffDmSearch] = useState('');
  const [staffDmRecipientId, setStaffDmRecipientId] = useState('');
  const [staffDmBody, setStaffDmBody] = useState('');
  const [isSendingStaffDm, setIsSendingStaffDm] = useState(false);
  const [feeMonthKey, setFeeMonthKey] = useState(() => getLocalTodayIso().slice(0, 7));
  const [feesPage, setFeesPage] = useState(1);

  // Quick Student Profile Modal
  const [quickStudentModal, setQuickStudentModal] = useState<PublicPortalUser | null>(null);

  // Invoices & Document Modal
  const [activeInvoiceModal, setActiveInvoiceModal] = useState<InvoiceRecord | null>(null);
  const [createInvoiceModal, setCreateInvoiceModal] = useState(false);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>('all');
  const [invoicesPage, setInvoicesPage] = useState(1);
  const [invStudentId, setInvStudentId] = useState('');
  const [invBillingMonth, setInvBillingMonth] = useState(() => getLocalTodayIso().slice(0, 7));
  const [invFromMonthKey, setInvFromMonthKey] = useState(() => getLocalTodayIso().slice(0, 7));
  const [invToMonthKey, setInvToMonthKey] = useState(() => getLocalTodayIso().slice(0, 7));
  const [invTuitionMode, setInvTuitionMode] = useState<'package' | 'hourly'>('package');
  const [invHourlyRate, setInvHourlyRate] = useState(12);
  const [invHours, setInvHours] = useState(4);
  const [invPackageAmount, setInvPackageAmount] = useState(45);
  const [invCurrency, setInvCurrency] = useState('USD');
  const [invAttendanceBilled, setInvAttendanceBilled] = useState(false);
  const [invAttendanceMonthKey, setInvAttendanceMonthKey] = useState(() =>
    getLocalTodayIso().slice(0, 7)
  );
  const [invBillToSelf, setInvBillToSelf] = useState(false);
  const [invSelectedMonths, setInvSelectedMonths] = useState<string[]>([]);
  const [invDueDate, setInvDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [invCustomNote, setInvCustomNote] = useState('');
  const [invSendNow, setInvSendNow] = useState(true);
  const [isSavingInvoice, setIsSavingInvoice] = useState(false);
  const [financePage, setFinancePage] = useState(1);

  // Salaries state
  const [salaryMonthKey, setSalaryMonthKey] = useState(() => getLocalTodayIso().slice(0, 7));
  const [salaryRateDrafts, setSalaryRateDrafts] = useState<Record<string, string>>({});
  const [payoutModal, setPayoutModal] = useState<{
    teacher: PublicPortalUser;
    monthKey: string;
    attendedSessions: number;
    loggedHours: number;
    hourlyRatePkr: number;
    autoTotalPkr: number;
    bonusPkr: number;
    deductionPkr: number;
    overrideTotalPkr: string;
    status: TeacherSalaryStatus;
    paymentMethod: string;
    referenceNote: string;
    paidAt: string;
  } | null>(null);
  const [isSavingSalary, setIsSavingSalary] = useState(false);

  // Supervision duty reminder modal
  const [dutyReminderModal, setDutyReminderModal] = useState<{
    recipient: PublicPortalUser;
    category: 'attendance' | 'homework' | 'online-presence' | 'general';
    message: string;
  } | null>(null);
  const [isSendingDutyReminder, setIsSendingDutyReminder] = useState(false);

  // Messages sub-tab
  const [messagesSubTab, setMessagesSubTab] = useState<'inquiries' | 'direct'>('inquiries');

  // Finance state
  const [financeTypeFilter, setFinanceTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [recordTxnModal, setRecordTxnModal] = useState(false);
  const [txnType, setTxnType] = useState<'income' | 'expense'>('income');
  const [txnCategory, setTxnCategory] = useState('Tuition');
  const [txnAmount, setTxnAmount] = useState(45);
  const [txnCurrency, setTxnCurrency] = useState<FinanceCurrencyCode>('USD');
  const [txnDate, setTxnDate] = useState(() => getLocalTodayIso());
  const [txnDescription, setTxnDescription] = useState('');
  const [txnNotes, setTxnNotes] = useState('');
  const [isSavingTxn, setIsSavingTxn] = useState(false);

  // Fee Reminder Dispatch
  const [feeSearch, setFeeSearch] = useState('');
  const [feeStatusFilter, setFeeStatusFilter] = useState<string>('all');
  const [feeReminderModal, setFeeReminderModal] = useState<{
    student: PublicPortalUser;
    monthKey: string;
    amountUsd: number;
    tone: FeeReminderTone;
    customNote: string;
  } | null>(null);
  const [isSendingFeeReminder, setIsSendingFeeReminder] = useState(false);

  const fetchStaffMe = useCallback(async (authToken: string) => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/portal/me', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        setToken(null);
        setData(null);
        setAuthError('Your session expired. Please sign in again.');
        return;
      }
      const json = (await res.json()) as StaffPortalMeResponse;
      if (res.ok && json.ok && json.user) {
        setData(json);
      } else {
        setStatusMessage(json.error || 'Unable to load portal data.');
      }
    } catch {
      setStatusMessage('Network error while refreshing workspace.');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    onAuthChange?.(Boolean(token));
  }, [token, onAuthChange]);

  useEffect(() => {
    if (!token) return;
    const ping = () => {
      void fetch('/api/portal/heartbeat', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    };
    ping();
    const timer = window.setInterval(ping, 60000);
    return () => window.clearInterval(timer);
  }, [token]);

  useEffect(() => {
    if (
      impersonatedSession?.token &&
      (impersonatedSession.role === 'manager' ||
        impersonatedSession.role === 'coordinator' ||
        impersonatedSession.role === 'accountant')
    ) {
      setTokenState(impersonatedSession.token);
      setAuthError('');
      setStatusMessage('');
      setActiveTab('overview');
      void fetchStaffMe(impersonatedSession.token);
    } else if (persistedToken) {
      setTokenState(persistedToken);
      void fetchStaffMe(persistedToken);
    }
  }, [impersonatedSession, persistedToken, fetchStaffMe]);



  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setStatusMessage('');
    if (!emailInput.trim() || !passwordInput) {
      setAuthError('Please enter your staff email and password.');
      return;
    }
    setIsLoggingIn(true);
    try {
      const res = await fetch('/api/portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput.trim(), password: passwordInput }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        token?: string;
        user?: PublicPortalUser;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.token) {
        setAuthError(json.error || 'Invalid credentials.');
        return;
      }
      setToken(json.token);
      setPasswordInput('');
      setActiveTab('overview');
      await fetchStaffMe(json.token);
    } catch {
      setAuthError('Network error while signing in.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = () => {
    const wasImp = Boolean(impersonatedSession && impersonatedSession.token === token);
    setToken(null);
    setData(null);
    setStatusMessage('');
    setAuthError('');
    if (wasImp && onReturnToAdmin) onReturnToAdmin();
  };

  const user = data?.user;
  const perms = useMemo(
    () =>
      data?.effectivePermissions ||
      (portalMode === 'manager'
        ? DEFAULT_STAFF_PERMISSIONS.manager
        : portalMode === 'accountant'
          ? DEFAULT_STAFF_PERMISSIONS.accountant
          : DEFAULT_STAFF_PERMISSIONS.coordinator),
    [data?.effectivePermissions, portalMode]
  );

  const teachers = useMemo(() => data?.teachers || [], [data?.teachers]);
  const coordinators = useMemo(() => data?.coordinators || [], [data?.coordinators]);
  const parents = useMemo(() => data?.parents || [], [data?.parents]);
  const students = useMemo(() => data?.students || [], [data?.students]);
  const leads = useMemo(() => data?.leads || [], [data?.leads]);
  const schedules = useMemo(() => data?.schedules || [], [data?.schedules]);
  const lessonLogs = useMemo(() => data?.lessonLogs || [], [data?.lessonLogs]);
  const makeUpClasses = useMemo(() => data?.makeUpClasses || [], [data?.makeUpClasses]);
  const parentMessages = useMemo(() => data?.parentMessages || [], [data?.parentMessages]);
  const directMessages = useMemo(() => data?.directMessages || [], [data?.directMessages]);
  const supervisionReminders = useMemo(
    () => data?.supervisionReminders || [],
    [data?.supervisionReminders]
  );
  const feeLedger = useMemo(() => data?.feeLedger || [], [data?.feeLedger]);
  const feeReminders = useMemo(() => data?.feeReminders || [], [data?.feeReminders]);
  const invoices = useMemo(() => data?.invoices || [], [data?.invoices]);
  const payments = useMemo(() => data?.payments || [], [data?.payments]);
  const financeTransactions = useMemo(
    () => data?.financeTransactions || [],
    [data?.financeTransactions]
  );
  const financeFxRates = useMemo(() => data?.financeFxRates, [data?.financeFxRates]);
  const teacherSalaries = useMemo(() => data?.teacherSalaries || [], [data?.teacherSalaries]);
  const virtualRooms = useMemo(() => data?.virtualRooms || [], [data?.virtualRooms]);
  const liveRooms = useMemo(() => data?.liveRooms || [], [data?.liveRooms]);

  const handleCreateStaffClassroom = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !perms.create_meeting_links) return;
    setIsCreatingRoom(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/staff/classrooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newRoomTitle.trim() || 'Alfurqan Live Virtual Meeting',
          studentId: newRoomStudentId || undefined,
          teacherId: newRoomTeacherId || undefined,
          allowDirectGuestJoin: newRoomAllowDirectGuestJoin,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        room?: VirtualMeetingRoom;
      };
      if (!res.ok || !json.ok) {
        setStatusMessage(json.error || 'Could not create meeting room.');
        return;
      }
      if (json.room) setLastGeneratedRoom(json.room);
      setNewRoomTitle('');
      setNewRoomStudentId('');
      setNewRoomTeacherId('');
      await fetchStaffMe(token);
      setStatusMessage(
        `Virtual meeting room created! Code: ${json.room?.roomCode || 'Ready'}`
      );
    } catch {
      setStatusMessage('Network error while creating virtual meeting link.');
    } finally {
      setIsCreatingRoom(false);
    }
  };

  // Preselect first student/teacher for Schedule builder
  useEffect(() => {
    if (students.length > 0 && !schStudentId) setSchStudentId(students[0].id);
    if (teachers.length > 0 && !schTeacherId) setSchTeacherId(teachers[0].id);
  }, [students, teachers, schStudentId, schTeacherId]);

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    return leads.filter((l) => {
      if (leadStatusFilter !== 'all' && l.status !== leadStatusFilter) return false;
      if (!q) return true;
      return (
        l.fullName.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        (l.regionOrCountry || '').toLowerCase().includes(q) ||
        (l.preferredSlot || '').toLowerCase().includes(q) ||
        (l.courseTitle || '').toLowerCase().includes(q)
      );
    });
  }, [leads, leadSearch, leadStatusFilter]);

  const filteredSchedules = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    if (!q) return schedules;
    return schedules.filter(
      (s) =>
        s.timeSlot.toLowerCase().includes(q) ||
        s.studentName.toLowerCase().includes(q) ||
        s.teacherName.toLowerCase().includes(q) ||
        s.courseTitle.toLowerCase().includes(q) ||
        s.daysOfWeek.join(' ').toLowerCase().includes(q)
    );
  }, [schedules, scheduleSearch]);

  const activeStudents = useMemo(
    () => students.filter((st) => (st.studentStatus || 'active') === 'active'),
    [students]
  );
  const alumniStudents = useMemo(
    () => students.filter((st) => st.studentStatus === 'completed' || st.studentStatus === 'left'),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const base = studentDirectoryFilter === 'alumni' ? alumniStudents : activeStudents;
    const q = studentSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (st) =>
        st.fullName.toLowerCase().includes(q) ||
        st.email.toLowerCase().includes(q) ||
        (st.courseTitle || '').toLowerCase().includes(q) ||
        (st.country || '').toLowerCase().includes(q) ||
        (st.statusReason || '').toLowerCase().includes(q)
    );
  }, [activeStudents, alumniStudents, studentDirectoryFilter, studentSearch]);

  const monitorWeekday = getWeekdayShort(monitorDate);
  const monitorClassesForDate = useMemo(() => {
    const reg = schedules
      .filter(
        (s) =>
          s.active !== false &&
          s.daysOfWeek.some((d) => d.trim().slice(0, 3).toLowerCase() === monitorWeekday.toLowerCase()) &&
          (monitorTeacherFilter === 'all' || s.teacherId === monitorTeacherFilter)
      )
      .map((s) => {
        const log = lessonLogs.find(
          (l) => l.studentId === s.studentId && l.teacherId === s.teacherId && l.date === monitorDate
        );
        return {
          id: s.id,
          isMakeUp: false,
          isSubstitute: false,
          approvalStatus: undefined as 'Pending Approval' | 'Approved' | 'Declined' | undefined,
          studentId: s.studentId,
          teacherId: s.teacherId,
          studentName: s.studentName,
          teacherName: s.teacherName,
          courseTitle: s.courseTitle,
          timeSlot: s.timeSlot,
          timezoneLabel: s.timezoneLabel,
          teacherTimezoneLabel: s.teacherTimezoneLabel,
          durationMinutes: s.durationMinutes,
          loggedDurationMinutes: log?.durationMinutes,
          loggedWithTeacherMinutes: log?.withTeacherMinutes,
          meetingLink: s.meetingLink,
          attendance: log?.attendance || 'Scheduled',
          completed: Boolean(log),
          lessonCovered: log?.lessonCovered || '',
        };
      });
    const mk = makeUpClasses
      .filter(
        (m) =>
          m.makeUpDate === monitorDate &&
          m.status !== 'Cancelled' &&
          m.approvalStatus !== 'Declined' &&
          (monitorTeacherFilter === 'all' || m.teacherId === monitorTeacherFilter)
      )
      .map((m) => {
        const log = lessonLogs.find(
          (l) => l.studentId === m.studentId && l.date === monitorDate
        );
        const stObj = students.find((s) => s.id === m.studentId);
        const tchObj = teachers.find((t) => t.id === m.teacherId);
        return {
          id: m.id,
          isMakeUp: true,
          isSubstitute: Boolean(m.isSubstitute),
          approvalStatus: m.approvalStatus,
          studentId: m.studentId,
          teacherId: m.teacherId,
          studentName: m.studentName,
          teacherName: m.teacherName,
          courseTitle: m.isSubstitute
            ? `${m.courseTitle} (Sub for ${m.originalTeacherName || 'Regular Teacher'})`
            : m.courseTitle,
          timeSlot: m.timeSlot,
          timezoneLabel: m.studentTimezoneLabel || stObj?.timezone || '',
          teacherTimezoneLabel: m.teacherTimezoneLabel || tchObj?.timezone || '',
          durationMinutes: m.durationMinutes,
          loggedDurationMinutes: log?.durationMinutes,
          loggedWithTeacherMinutes: log?.withTeacherMinutes,
          meetingLink: m.meetingLink,
          attendance: log?.attendance || m.status,
          completed: Boolean(log),
          lessonCovered: m.reason || `Rescheduled from ${m.originalDate}`,
        };
      });
    return [...reg, ...mk].filter((item) => {
      if (monitorStatusFilter === 'completed') return item.completed;
      if (monitorStatusFilter === 'pending') return !item.completed;
      if (monitorStatusFilter === 'makeup') return item.isMakeUp;
      return true;
    });
  }, [lessonLogs, makeUpClasses, monitorDate, monitorStatusFilter, monitorTeacherFilter, monitorWeekday, schedules, students, teachers]);

  const teacherReports = useMemo(() => {
    return teachers.map((t) => {
      const tLogs = lessonLogs.filter((l) => l.teacherId === t.id);
      const tSchedules = schedules.filter((s) => s.teacherId === t.id && s.active !== false);
      const presentCount = tLogs.filter(
        (l) => l.attendance === 'Present' || l.attendance === 'Late'
      ).length;
      const makeUpCount = tLogs.filter((l) => l.attendance === 'Make-Up').length;
      const avgRating =
        tLogs.length > 0
          ? (tLogs.reduce((sum, l) => sum + (l.tajweedRating || 5), 0) / tLogs.length).toFixed(1)
          : '—';
      return {
        teacher: t,
        activeSlots: tSchedules.length,
        totalClassesLogged: tLogs.length,
        presentCount,
        makeUpCount,
        avgRating,
        latestLog: tLogs[0],
      };
    });
  }, [lessonLogs, schedules, teachers]);

  // Action Handlers
  const handleUpdateLead = async (
    leadId: string,
    updates: { status?: LeadStatus; adminNotes?: string; assignedCoordinatorId?: string }
  ) => {
    if (!token) return;
    const res = await fetch(`/api/staff/leads/${encodeURIComponent(leadId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(updates),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setStatusMessage(json.error || 'Could not update lead.');
      return;
    }
      await fetchStaffMe(token);
      setStatusMessage('Lead updated cleanly.');
    };

  const openLeadDetailModal = (lead: LeadRecord) => {
    const today = new Date();
    const d1 = new Date(today.getTime() + 86400000).toISOString().slice(0, 10);
    const d2 = new Date(today.getTime() + 3 * 86400000).toISOString().slice(0, 10);
    const t1 = lead.trialClasses?.find((t) => t.trialNumber === 1);
    const t2 = lead.trialClasses?.find((t) => t.trialNumber === 2);
    const fallbackTeacherId = lead.assignedTeacherId || '';
    const fallbackTeacher = teachers.find((t) => t.id === fallbackTeacherId);
    setLeadDetailModalLead(lead);
    setLeadTrialTeacherId(fallbackTeacherId);
    setLeadTrial1Date(t1?.date || d1);
    setLeadTrial1Time(t1?.timeSlot || lead.preferredSlot || '5:00 PM');
    setLeadTrial2Date(t2?.date || d2);
    setLeadTrial2Time(t2?.timeSlot || lead.preferredSlot || '5:00 PM');
    setLeadTrialLink(t1?.meetingLink || fallbackTeacher?.defaultMeetingLink || '');
    setLeadTrialNote(lead.adminNotes || '');
  };

  const handleSaveLeadTrials = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !leadDetailModalLead) return;
    if (!leadTrialTeacherId) {
      setStatusMessage('Please select a teacher for the 2 Free Trial classes.');
      return;
    }
    setIsSavingLeadTrials(true);
    setStatusMessage('');
    try {
      const trialsPayload = [
        ...(leadTrial1Date
          ? [
              {
                trialNumber: 1,
                date: leadTrial1Date,
                timeSlot: leadTrial1Time,
                meetingLink: leadTrialLink.trim() || undefined,
              },
            ]
          : []),
        ...(leadTrial2Date
          ? [
              {
                trialNumber: 2,
                date: leadTrial2Date,
                timeSlot: leadTrial2Time,
                meetingLink: leadTrialLink.trim() || undefined,
              },
            ]
          : []),
      ];
      const res = await fetch(
        `/api/staff/leads/${encodeURIComponent(leadDetailModalLead.id)}/assign-trials`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            teacherId: leadTrialTeacherId,
            timezoneLabel: leadDetailModalLead.preferredTimezone || leadDetailModalLead.regionOrCountry,
            trials: trialsPayload,
            adminNotes: leadTrialNote,
          }),
        }
      );
      const json = (await res.json()) as { ok?: boolean; lead?: LeadRecord; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMessage(json.error || 'Could not schedule 2 free trial classes.');
        return;
      }
      if (json.lead) {
        setLeadDetailModalLead(json.lead);
      }
      await fetchStaffMe(token);
      setStatusMessage('2 Free Trial classes scheduled and synced across portals.');
    } finally {
      setIsSavingLeadTrials(false);
    }
  };

  const handleCreateStaffUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/staff/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        role: createStaffRole,
        fullName: staffFullName,
        email: staffEmail,
        password: staffPassword,
        phone: staffPhone,
        country: staffCountry,
        timezone: staffTimezone,
        specialty: staffSpecialty,
        defaultMeetingLink: staffMeetingLink,
      }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setStatusMessage(json.error || 'Could not create staff account.');
      return;
    }
    setStaffFullName('');
    setStaffEmail('');
    setStaffPassword('');
    setStaffPhone('');
    setStaffMeetingLink('');
    setShowCreateStaffForm(false);
    await fetchStaffMe(token);
    setStatusMessage(`${createStaffRole === 'teacher' ? 'Teacher' : 'Coordinator'} account created.`);
  };

  const handleSaveTeacherAvailability = async (availability: Record<string, string[]>) => {
    if (!token || !availabilityTeacher) return;
    const res = await fetch(
      `/api/staff/teachers/${encodeURIComponent(availabilityTeacher.id)}/availability`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ availability }),
      }
    );
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setStatusMessage(json.error || 'Could not update teacher availability.');
      return;
    }
    await fetchStaffMe(token);
    setStatusMessage(`Updated weekly availability for ${availabilityTeacher.fullName}.`);
  };

  const handleCreateStudentUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const matchedTeacher = teachers.find((t) => t.id === studentTeacherId);
    const resolvedCoordinatorId =
      studentCoordinatorId || matchedTeacher?.assignedCoordinatorId || undefined;
    const res = await fetch('/api/staff/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        role: 'student',
        fullName: studentFullName,
        email: studentEmail,
        password: studentPassword,
        phone: studentPhone,
        country: studentCountry,
        timezone: studentTimezone,
        courseTitle: studentCourseTitle,
        assignedTeacherId: studentTeacherId || undefined,
        assignedCoordinatorId: resolvedCoordinatorId,
        tuitionPlanName: studentPlanName,
        classDurationMinutes: studentDuration,
        tuitionCurrency: studentCurrency,
        customMonthlyFeeUsd: studentFeeUsd > 0 ? studentFeeUsd : undefined,
        customMonthlyFeeLocal: studentFeeLocal > 0 ? studentFeeLocal : undefined,
        isAdultStudent: studentIsAdult,
      }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setStatusMessage(json.error || 'Could not add student.');
      return;
    }
    setStudentFullName('');
    setStudentEmail('');
    setStudentPassword('');
    setStudentPhone('');
    setStudentIsAdult(false);
    setShowCreateStudentForm(false);
    await fetchStaffMe(token);
    setStatusMessage('Student admission saved.');
  };

  const handleAssignStudentTeacherOrCoord = async (
    studentId: string,
    updates: {
      assignedTeacherId?: string;
      assignedCoordinatorId?: string;
      assignedManagerId?: string;
      active?: boolean;
      studentStatus?: StudentLifecycleStatus;
      statusReason?: string;
      statusChangedAt?: string;
    }
  ) => {
    if (!token) return;
    const res = await fetch(`/api/staff/users/${encodeURIComponent(studentId)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(updates),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setStatusMessage(json.error || 'Could not update record.');
      return;
    }
    await fetchStaffMe(token);
    setStatusMessage(
      updates.studentStatus
        ? `Student status updated to ${updates.studentStatus === 'completed' ? 'Course Completed' : updates.studentStatus === 'left' ? 'Left Academy' : 'Active Live'}.`
        : 'Assignment updated.'
    );
  };

  const handleCreateSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setIsSavingSchedule(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/staff/schedules', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentId: schStudentId,
          teacherId: schTeacherId,
          courseTitle: schCourseTitle,
          daysOfWeek: schDays,
          timeSlot: schTimeSlot,
          timezoneLabel: schTimezone,
          durationMinutes: schDuration,
          meetingLink: schLink || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMessage(json.error || 'Could not create schedule.');
        return;
      }
      await fetchStaffMe(token);
      setStatusMessage('Class schedule added and teacher/student notified.');
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const handleToggleScheduleActive = async (sch: ClassSchedule) => {
    if (!token) return;
    const res = await fetch(`/api/staff/schedules/${encodeURIComponent(sch.id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ active: !sch.active }),
    });
    if (res.ok) {
      await fetchStaffMe(token);
    }
  };

  const handleReplyParentMessage = async (msgId: string, resolve = false) => {
    if (!token) return;
    const replyText = (replyDrafts[msgId] || '').trim();
    if (!replyText && !resolve) return;
    setReplySavingId(msgId);
    try {
      const res = await fetch(`/api/staff/parent-messages/${encodeURIComponent(msgId)}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reply: replyText, resolve }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMessage(json.error || 'Could not send reply.');
        return;
      }
      setReplyDrafts((prev) => ({ ...prev, [msgId]: '' }));
      await fetchStaffMe(token);
      setStatusMessage(resolve ? 'Inquiry marked resolved.' : 'Reply sent to Parent.');
    } finally {
      setReplySavingId(null);
    }
  };

  const handleMarkFeeStatus = async (studentId: string, nextStatus: FeeLedgerStatus) => {
    if (!token) return;
    const res = await fetch('/api/staff/fee-ledger/mark', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ studentId, monthKey: feeMonthKey, status: nextStatus }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setStatusMessage(json.error || 'Could not update fee record.');
      return;
    }
    await fetchStaffMe(token);
    setStatusMessage(`Fee status updated to ${nextStatus} for ${feeMonthKey}.`);
  };

  const computeStudentMonthAttendance = useCallback(
    (studentId: string, monthKey: string) => {
      const monthLogs = lessonLogs.filter(
        (l) => l.studentId === studentId && l.date.startsWith(monthKey)
      );
      const attendedLogs = monthLogs.filter(
        (l) =>
          l.attendance === 'Present' || l.attendance === 'Late' || l.attendance === 'Make-Up'
      );
      const attendedCount = attendedLogs.length;
      const stSchs = schedules.filter(
        (s) => s.studentId === studentId && s.active !== false && !s.isTrial
      );
      const daysPerWeek = stSchs.reduce((sum, s) => sum + (s.daysOfWeek?.length || 0), 0);
      const scheduledCount = Math.max(
        attendedCount,
        daysPerWeek > 0 ? daysPerWeek * 4 : 12
      );
      return { attendedCount, scheduledCount, attendedLogs };
    },
    [lessonLogs, schedules]
  );

  const computeStudentMonthHours = useCallback(
    (studentId: string, monthKey: string) => {
      const att = computeStudentMonthAttendance(studentId, monthKey);
      const st = students.find((u) => u.id === studentId);
      const durMin = st?.classDurationMinutes || 30;
      const attendedMinutes = att.attendedLogs.reduce(
        (sum, log) =>
          sum +
          (typeof log.durationMinutes === 'number' && log.durationMinutes > 0
            ? log.durationMinutes
            : durMin),
        0
      );
      const attendedHours = Math.round((attendedMinutes / 60) * 100) / 100;
      const scheduledHours = Math.round(((att.scheduledCount * durMin) / 60) * 100) / 100;
      const ledgerRec = feeLedger.find(
        (r) => r.studentId === studentId && r.monthKey === monthKey
      );
      const isOff =
        ledgerRec?.status === 'Off' ||
        (ledgerRec?.status !== 'Paid' &&
          ledgerRec?.status !== 'Pending Verification' &&
          att.attendedCount === 0 &&
          monthKey <= getLocalTodayIso().slice(0, 7));
      return {
        ...att,
        durMin,
        attendedMinutes,
        attendedHours,
        scheduledHours,
        isOff,
        effectiveHours: isOff ? 0 : attendedHours > 0 ? Math.max(0.25, attendedHours) : 0,
      };
    },
    [computeStudentMonthAttendance, students, feeLedger]
  );

  const getMonthRangeKeys = useCallback((fromKey: string, toKey: string): string[] => {
    const fMatch = /^(\d{4})-(\d{2})$/.exec(fromKey);
    const tMatch = /^(\d{4})-(\d{2})$/.exec(toKey);
    if (!fMatch || !tMatch) return fromKey ? [fromKey] : [];
    let fy = Number(fMatch[1]);
    let fm = Number(fMatch[2]);
    let ty = Number(tMatch[1]);
    let tm = Number(tMatch[2]);
    if (fy > ty || (fy === ty && fm > tm)) {
      [fy, ty] = [ty, fy];
      [fm, tm] = [tm, fm];
    }
    const keys: string[] = [];
    let cy = fy;
    let cm = fm;
    while ((cy < ty || (cy === ty && cm <= tm)) && keys.length < 24) {
      keys.push(`${cy}-${String(cm).padStart(2, '0')}`);
      cm += 1;
      if (cm > 12) {
        cm = 1;
        cy += 1;
      }
    }
    return keys;
  }, []);

  const shiftStaffMonthKey = (anchorKey: string, deltaMonths: number): string => {
    const m = /^(\d{4})-(\d{2})$/.exec(anchorKey);
    if (!m) return anchorKey;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + deltaMonths, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  };

  const applyStaffInvoiceRange = useCallback(
    (
      fromKey: string,
      toKey: string,
      studentIdOverride?: string,
      modeOverride?: 'package' | 'hourly'
    ) => {
      const targetId = studentIdOverride ?? invStudentId;
      const mode = modeOverride ?? invTuitionMode;
      setInvFromMonthKey(fromKey);
      setInvToMonthKey(toKey);
      setInvAttendanceMonthKey(toKey);
      const rangeKeys = getMonthRangeKeys(fromKey, toKey);
      if (!targetId) {
        setInvSelectedMonths(rangeKeys);
        return;
      }
      const activeKeys = rangeKeys.filter((mk) => !computeStudentMonthHours(targetId, mk).isOff);
      setInvSelectedMonths(activeKeys);
      if (activeKeys.length > 0) {
        setInvBillingMonth(
          activeKeys.length === 1
            ? activeKeys[0]
            : `${activeKeys[0]} → ${activeKeys[activeKeys.length - 1]}`
        );
      }
      if (mode === 'hourly') {
        const totalHours = activeKeys.reduce(
          (sum, mk) => sum + computeStudentMonthHours(targetId, mk).effectiveHours,
          0
        );
        setInvHours(Math.round(totalHours * 100) / 100);
      }
    },
    [invStudentId, invTuitionMode, getMonthRangeKeys, computeStudentMonthHours]
  );

  const selectStudentForStaffInvoice = useCallback(
    (st: PublicPortalUser, preferredMonthKey?: string) => {
      setInvStudentId(st.id);
      const curCode = st.tuitionCurrency || inferCurrencyForCountry(st.country);
      setInvCurrency(curCode);
      setInvBillToSelf(Boolean(st.isAdultStudent));
      const isHourlyStudent =
        st.tuitionPlanName === 'Pay Per Hour' ||
        (typeof st.hourlyRateLocal === 'number' && st.hourlyRateLocal > 0);
      if (isHourlyStudent) {
        setInvTuitionMode('hourly');
        setInvAttendanceBilled(false);
        const hr =
          typeof st.hourlyRateLocal === 'number' && st.hourlyRateLocal > 0
            ? st.hourlyRateLocal
            : typeof st.hourlyRateUsd === 'number' && st.hourlyRateUsd > 0
              ? convertUsdToCurrency(st.hourlyRateUsd, curCode)
              : convertUsdToCurrency(12, curCode);
        setInvHourlyRate(hr);
      } else {
        setInvTuitionMode('package');
        setInvAttendanceBilled(false);
        const pkgAmt =
          typeof st.customMonthlyFeeLocal === 'number' && st.customMonthlyFeeLocal > 0
            ? st.customMonthlyFeeLocal
            : typeof st.customMonthlyFeeUsd === 'number' && st.customMonthlyFeeUsd > 0
              ? convertUsdToCurrency(st.customMonthlyFeeUsd, curCode)
              : convertUsdToCurrency(45, curCode);
        setInvPackageAmount(pkgAmt);
      }
      const thisMonth = preferredMonthKey || getLocalTodayIso().slice(0, 7);
      const unpaid = feeLedger
        .filter(
          (r) =>
            r.studentId === st.id &&
            (r.status === 'Unpaid · Due' || r.status === 'Overdue') &&
            !computeStudentMonthHours(st.id, r.monthKey).isOff
        )
        .map((r) => r.monthKey)
        .sort();
      const targetMonths =
        unpaid.length > 0
          ? unpaid
          : !computeStudentMonthHours(st.id, thisMonth).isOff
            ? [thisMonth]
            : [];
      const fromKey = targetMonths[0] || thisMonth;
      const toKey = targetMonths[targetMonths.length - 1] || thisMonth;
      setInvSelectedMonths(targetMonths);
      setInvFromMonthKey(fromKey);
      setInvToMonthKey(toKey);
      setInvAttendanceMonthKey(toKey);
      setInvBillingMonth(
        targetMonths.length <= 1 ? fromKey : `${fromKey} → ${toKey}`
      );
      if (isHourlyStudent) {
        const totalHrs = targetMonths.reduce(
          (s, mk) => s + computeStudentMonthHours(st.id, mk).effectiveHours,
          0
        );
        setInvHours(Math.round(totalHrs * 100) / 100);
      }
    },
    [feeLedger, computeStudentMonthHours]
  );

  const handleSendStaffDirectMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !staffDmRecipientId || !staffDmBody.trim()) return;
    setIsSendingStaffDm(true);
    try {
      const res = await fetch('/api/portal/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId: staffDmRecipientId,
          body: staffDmBody.trim(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMessage(json.error || 'Could not send message.');
        return;
      }
      setStaffDmBody('');
      await fetchStaffMe(token);
      setStatusMessage('Direct message sent.');
    } finally {
      setIsSendingStaffDm(false);
    }
  };

  const handleCreateInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !invStudentId) return;
    setIsSavingInvoice(true);
    try {
      const selectedStudent = students.find((s) => s.id === invStudentId);
      const curOpt = findCurrencyOption(invCurrency);
      const toUsdVal = (amtInCurrency: number) =>
        curOpt.code === 'USD'
          ? Math.round(amtInCurrency * 100) / 100
          : curOpt.ratePerUsd > 0
            ? Math.max(1, Math.round((amtInCurrency / curOpt.ratePerUsd) * 100) / 100)
            : amtInCurrency;

      const baseFeeLocal =
        invPackageAmount > 0
          ? invPackageAmount
          : typeof selectedStudent?.customMonthlyFeeLocal === 'number' &&
              selectedStudent.customMonthlyFeeLocal > 0
            ? selectedStudent.customMonthlyFeeLocal
            : typeof selectedStudent?.customMonthlyFeeUsd === 'number' &&
                selectedStudent.customMonthlyFeeUsd > 0
              ? convertUsdToCurrency(selectedStudent.customMonthlyFeeUsd, curOpt.code)
              : convertUsdToCurrency(45, curOpt.code);

      const selectedActiveKeys = invSelectedMonths.filter(
        (mk) => !computeStudentMonthHours(invStudentId, mk).isOff
      );
      const rangeKeys =
        selectedActiveKeys.length > 0
          ? selectedActiveKeys
          : invAttendanceBilled || invTuitionMode === 'hourly'
            ? getMonthRangeKeys(invFromMonthKey, invToMonthKey).filter(
                (mk) => !computeStudentMonthHours(invStudentId, mk).isOff
              )
            : [];

      if (
        (invTuitionMode === 'hourly' && invHours <= 0) ||
        (invTuitionMode === 'package' && invAttendanceBilled && rangeKeys.length === 0)
      ) {
        setStatusMessage(
          'Selected range has 0 attended classes (Off · $0). Pick active months or adjust hours.'
        );
        return;
      }

      const lineItems =
        invTuitionMode === 'hourly' && rangeKeys.length > 0
          ? rangeKeys.map((mk) => {
              const h = computeStudentMonthHours(invStudentId, mk);
              const hrs = h.effectiveHours;
              const amtLoc = Math.round(hrs * invHourlyRate * 100) / 100;
              return {
                description: `Hourly Tuition — ${mk} (${h.attendedCount} classes · ${h.attendedMinutes}m = ${hrs} hrs @ ${curOpt.symbol}${invHourlyRate}/hr)`,
                monthKey: mk,
                period: mk,
                amountLocal: amtLoc,
                amountUsd: toUsdVal(amtLoc),
                hoursBilled: hrs,
                attendedCount: h.attendedCount,
                scheduledCount: h.scheduledCount,
              };
            })
          : invTuitionMode === 'package' && invAttendanceBilled && rangeKeys.length > 0
            ? rangeKeys.map((mk) => {
                const attInfo = computeStudentMonthAttendance(invStudentId, mk);
                const prLocal =
                  attInfo.scheduledCount > 0
                    ? Math.max(
                        1,
                        Math.round(
                          (baseFeeLocal / attInfo.scheduledCount) *
                            Math.max(1, attInfo.attendedCount)
                        )
                      )
                    : baseFeeLocal;
                return {
                  description: `${selectedStudent?.tuitionPlanName || 'Monthly 1-on-1 Tuition'} — ${mk} (${attInfo.attendedCount}/${attInfo.scheduledCount} attended classes)`,
                  monthKey: mk,
                  period: mk,
                  amountLocal: prLocal,
                  amountUsd: toUsdVal(prLocal),
                  attendedCount: attInfo.attendedCount,
                  scheduledCount: attInfo.scheduledCount,
                };
              })
            : invTuitionMode === 'package' && rangeKeys.length > 0
              ? rangeKeys.map((mk) => ({
                  description: `${selectedStudent?.tuitionPlanName || 'Monthly 1-on-1 Tuition'} — ${mk}`,
                  monthKey: mk,
                  period: mk,
                  amountLocal: baseFeeLocal,
                  amountUsd: toUsdVal(baseFeeLocal),
                }))
              : undefined;

      const totalAttendedAcrossRange = rangeKeys.reduce(
        (sum, mk) => sum + computeStudentMonthAttendance(invStudentId, mk).attendedCount,
        0
      );
      const totalScheduledAcrossRange = rangeKeys.reduce(
        (sum, mk) => sum + computeStudentMonthAttendance(invStudentId, mk).scheduledCount,
        0
      );

      const computedLocal =
        lineItems && lineItems.length > 0
          ? Math.round(lineItems.reduce((sum, li) => sum + (li.amountLocal || 0), 0) * 100) / 100
          : invTuitionMode === 'hourly'
            ? Math.round(invHourlyRate * invHours * 100) / 100
            : baseFeeLocal;
      const computedUsd = toUsdVal(computedLocal);

      const res = await fetch('/api/staff/invoices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentId: invStudentId,
          billingMonth:
            rangeKeys.length > 1
              ? `${rangeKeys[0]} → ${rangeKeys[rangeKeys.length - 1]}`
              : rangeKeys.length === 1
                ? rangeKeys[0]
                : invBillingMonth,
          billingMode: invTuitionMode,
          hourlyRateUsd: invTuitionMode === 'hourly' ? toUsdVal(invHourlyRate) : undefined,
          billedHours: invTuitionMode === 'hourly' ? invHours : undefined,
          amountUsd: computedUsd,
          currency: curOpt.code,
          amountLocal: computedLocal,
          finalAmountLocal: computedLocal,
          attendanceBilled: invTuitionMode === 'package' ? invAttendanceBilled : false,
          attendedClassesCount:
            invTuitionMode === 'package' && invAttendanceBilled
              ? totalAttendedAcrossRange
              : undefined,
          scheduledClassesCount:
            invTuitionMode === 'package' && invAttendanceBilled
              ? totalScheduledAcrossRange
              : undefined,
          perClassRateUsd:
            invTuitionMode === 'package' &&
            invAttendanceBilled &&
            totalScheduledAcrossRange > 0
              ? Math.round((computedUsd / totalScheduledAcrossRange) * 100) / 100
              : undefined,
          billToSelf: invBillToSelf,
          includedMonthKeys: rangeKeys.length > 0 ? rangeKeys : undefined,
          lineItems,
          dueDate: invDueDate,
          notes: invCustomNote.trim() || undefined,
          sendNow: invSendNow,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMessage(json.error || 'Could not generate invoice.');
        return;
      }
      setCreateInvoiceModal(false);
      setInvSelectedMonths([]);
      setInvCustomNote('');
      setInvAttendanceBilled(false);
      await fetchStaffMe(token);
      setStatusMessage('Invoice generated cleanly and synced to student billing.');
    } finally {
      setIsSavingInvoice(false);
    }
  };

  const handleUpdateInvoiceStatus = async (invoiceId: string, status: InvoiceRecord['status']) => {
    if (!token) return;
    const res = await fetch(`/api/staff/invoices/${encodeURIComponent(invoiceId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setStatusMessage(json.error || 'Could not update invoice status.');
      return;
    }
    await fetchStaffMe(token);
    setStatusMessage(`Invoice status changed to ${status}.`);
  };

  const handleSendInvoiceEmail = async (invoiceId: string) => {
    if (!token) return;
    const res = await fetch(`/api/staff/invoices/${encodeURIComponent(invoiceId)}/send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; emailSent?: boolean };
    if (!res.ok || !json.ok) {
      setStatusMessage(json.error || 'Could not send invoice email.');
      return;
    }
    await fetchStaffMe(token);
    setStatusMessage(json.emailSent ? 'Invoice sent by email and marked Sent · Due.' : 'Invoice marked Sent · Due.');
  };

  const handleSaveTeacherRate = async (teacherId: string, ratePkr: number) => {
    if (!token || !Number.isFinite(ratePkr) || ratePkr < 0) return;
    const res = await fetch(`/api/staff/teachers/${encodeURIComponent(teacherId)}/salary-rate`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ hourlyRatePkr: Math.round(ratePkr) }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setStatusMessage(json.error || 'Could not update hourly rate.');
      return;
    }
    await fetchStaffMe(token);
    setStatusMessage('Teacher PKR hourly rate updated.');
  };

  const handleSaveSalaryPayout = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !payoutModal) return;
    setIsSavingSalary(true);
    try {
      const res = await fetch('/api/staff/salaries/mark', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          teacherId: payoutModal.teacher.id,
          monthKey: payoutModal.monthKey,
          status: payoutModal.status,
          bonusPkr: payoutModal.bonusPkr,
          deductionPkr: payoutModal.deductionPkr,
          overrideTotalPkr:
            payoutModal.overrideTotalPkr.trim() !== ''
              ? Number(payoutModal.overrideTotalPkr)
              : undefined,
          paymentMethod: payoutModal.paymentMethod,
          referenceNote: payoutModal.referenceNote,
          paidAt: payoutModal.status === 'Paid' ? payoutModal.paidAt : undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMessage(json.error || 'Could not record salary payout.');
        return;
      }
      const paidStatus = payoutModal.status;
      const teacherName = payoutModal.teacher.fullName;
      setPayoutModal(null);
      await fetchStaffMe(token);
      setStatusMessage(
        paidStatus === 'Paid'
          ? `Salary paid for ${teacherName} (PKR) and logged in Finance expenses.`
          : `Salary record updated for ${teacherName}.`
      );
    } finally {
      setIsSavingSalary(false);
    }
  };

  const handleSendDutyReminder = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !dutyReminderModal) return;
    setIsSendingDutyReminder(true);
    try {
      const res = await fetch('/api/supervision/remind', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId: dutyReminderModal.recipient.id,
          category: dutyReminderModal.category,
          message: dutyReminderModal.message.trim(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMessage(json.error || 'Could not send duty reminder.');
        return;
      }
      setDutyReminderModal(null);
      await fetchStaffMe(token);
      setStatusMessage('Supervision duty reminder dispatched successfully.');
    } finally {
      setIsSendingDutyReminder(false);
    }
  };

  const handleRecordTransaction = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setIsSavingTxn(true);
    try {
      const res = await fetch('/api/staff/finance/transactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          type: txnType,
          category: txnCategory,
          title: txnDescription.trim() || `${txnCategory} (${txnType})`,
          date: txnDate,
          monthKey: txnDate.slice(0, 7),
          originalCurrency: txnCurrency,
          originalAmount: txnAmount,
          notes: txnNotes.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMessage(json.error || 'Could not record transaction.');
        return;
      }
      setRecordTxnModal(false);
      setTxnDescription('');
      setTxnNotes('');
      await fetchStaffMe(token);
      setStatusMessage('Financial transaction recorded.');
    } finally {
      setIsSavingTxn(false);
    }
  };

  const handleDeleteTransaction = async (txId: string) => {
    if (!token) return;
    const res = await fetch(`/api/staff/finance/transactions/${encodeURIComponent(txId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setStatusMessage(json.error || 'Could not delete transaction.');
      return;
    }
    await fetchStaffMe(token);
    setStatusMessage('Transaction removed from P&L statement.');
  };

  const handleSendFeeReminder = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !feeReminderModal) return;
    setIsSendingFeeReminder(true);
    try {
      const res = await fetch('/api/staff/fee-reminders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          monthKey: feeReminderModal.monthKey,
          studentIds: [feeReminderModal.student.id],
          tone: feeReminderModal.tone,
          customMessage: feeReminderModal.customNote.trim() || undefined,
          overrideAmountUsd: feeReminderModal.amountUsd,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMessage(json.error || 'Could not send fee reminder.');
        return;
      }
      const stName = feeReminderModal.student.fullName;
      setFeeReminderModal(null);
      await fetchStaffMe(token);
      setStatusMessage(`Fee reminder dispatched to ${stName}.`);
    } finally {
      setIsSendingFeeReminder(false);
    }
  };

  // Sign-In Screen
  if (!token || !user) {
    const modeTitle =
      portalMode === 'manager'
        ? 'Manager Portal'
        : portalMode === 'accountant'
          ? 'Accountant & Finance Portal'
          : 'Coordinator Portal';
    const modeSubtitle =
      portalMode === 'manager'
        ? 'Manage teachers, coordinators, student admissions, trial assignments, classes monitor, and performance reports.'
        : portalMode === 'accountant'
          ? 'Manage student tuition ledger, generate PayPal invoices, process teacher PKR salaries, and audit financial accounts.'
          : 'Coordinate assigned student trials, class timetables, daily classes monitor, attendance, and parent inquiries.';
    return (
      <div className="bg-[var(--background)] min-h-[75vh] py-12 px-4">
        <div className="max-w-5xl mx-auto space-y-6">
          <SmartBackBar label="Back to Home" onBack={() => onNavigate({ type: 'home' }, 'top')} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 rounded-2xl border border-[var(--border)] bg-white p-7 shadow-elegant space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[var(--primary)] text-[#F5D68E] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                    Alfurqan Academy Staff
                  </p>
                  <h1 className="text-xl font-bold text-[var(--foreground)]">{modeTitle} Sign In</h1>
                </div>
              </div>

              {authError && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {authError}
                </p>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Staff Account Email</label>
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder={
                      portalMode === 'manager'
                        ? 'manager@myquranschool.com'
                        : portalMode === 'accountant'
                          ? 'accountant@myquranschool.com'
                          : 'coordinator@myquranschool.com'
                    }
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter staff password"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-3 px-4 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl cursor-pointer"
                >
                  {isLoggingIn ? 'Signing In...' : `Sign In to ${modeTitle}`}
                </button>
              </form>

              <div className="pt-2 flex items-center justify-between text-[11px]">
                <span className="text-[var(--muted-foreground)]">Demo access:</span>
                <button
                  type="button"
                  onClick={() => {
                    if (portalMode === 'manager') {
                      setEmailInput('manager@myquranschool.com');
                      setPasswordInput('manager123');
                    } else if (portalMode === 'accountant') {
                      setEmailInput('accountant@myquranschool.com');
                      setPasswordInput('accountant123');
                    } else {
                      setEmailInput('coordinator@myquranschool.com');
                      setPasswordInput('coordinator123');
                    }
                  }}
                  className="text-[var(--primary)] font-bold hover:underline cursor-pointer"
                >
                  Fill Demo Credentials
                </button>
              </div>

              <div className="pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]">
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'portal' })}
                  className="font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  Student / Teacher / Parent Portal
                </button>
                <div className="flex items-center gap-1.5 font-semibold text-[#8C6218]">
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'manager' })}
                    className="hover:underline cursor-pointer"
                  >
                    Manager
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'coordinator' })}
                    className="hover:underline cursor-pointer"
                  >
                    Coordinator
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'accountant' })}
                    className="hover:underline cursor-pointer"
                  >
                    Accountant
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl bg-[var(--primary)] text-white p-7 border border-[#C28E2B]/40 space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#F5D68E]">
                Role-Based Academy Operations
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold">{modeTitle}</h2>
              <p className="text-sm text-white/85 leading-relaxed">{modeSubtitle}</p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-white/90 pt-2">
                <li className="rounded-xl bg-white/10 px-3.5 py-2.5">
                  ✓ Smart Available-Teacher Trial Matcher
                </li>
                <li className="rounded-xl bg-white/10 px-3.5 py-2.5">
                  ✓ Date-by-Date Daily Classes Monitor
                </li>
                <li className="rounded-xl bg-white/10 px-3.5 py-2.5">
                  ✓ Parent Direct Messaging &amp; Alerts
                </li>
                <li className="rounded-xl bg-white/10 px-3.5 py-2.5">
                  ✓ Admin-Controlled Access Permissions
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Wrong Portal Guard (if teacher/student/parent logged in, redirect prompt)
  if (user.role !== 'manager' && user.role !== 'coordinator' && user.role !== 'accountant') {
    return (
      <div className="bg-[var(--background)] min-h-[75vh] py-12 px-4">
        <div className="max-w-lg mx-auto rounded-2xl border border-[var(--border)] bg-white p-8 text-center space-y-4 shadow-elegant">
          <h1 className="text-xl font-bold text-[var(--primary)]">
            Signed in as {user.fullName} ({user.role})
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            This area is reserved for Academy Staff (Managers, Coordinators &amp; Accountants).
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'portal' })}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] rounded-xl cursor-pointer"
            >
              Go to Classroom Portal →
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2.5 text-sm font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isAccountant = user.role === 'accountant' || portalMode === 'accountant';
  const currentMonthKey = getLocalTodayIso().slice(0, 7);

  const navItems: { id: StaffTab; label: string; badge?: number }[] = isAccountant
    ? [
        { id: 'overview', label: 'Financial Overview' },
        ...(perms.view_fees || perms.manage_fees
          ? [
              {
                id: 'fees' as StaffTab,
                label: 'Student Fee Ledger',
                badge: activeStudents.filter((st) => {
                  const rec = feeLedger.find(
                    (f) => f.studentId === st.id && f.monthKey === currentMonthKey
                  );
                  if (rec) {
                    return rec.status === 'Unpaid · Due' || rec.status === 'Overdue';
                  }
                  return !computeStudentMonthHours(st.id, currentMonthKey).isOff;
                }).length,
              },
            ]
          : []),
        ...(perms.view_invoices || perms.manage_invoices
          ? [
              {
                id: 'invoices' as StaffTab,
                label: 'Invoices & Billing',
                badge: invoices.filter((i) => i.status === 'Sent · Due' || i.status === 'Overdue')
                  .length,
              },
            ]
          : []),
        ...(perms.view_salaries || perms.manage_salaries
          ? [
              {
                id: 'salaries' as StaffTab,
                label: 'Teacher Salaries (PKR)',
                badge: teachers.length,
              },
            ]
          : []),
        ...(perms.view_finance || perms.manage_finance
          ? [{ id: 'finance' as StaffTab, label: 'P&L Statements' }]
          : []),
        ...(perms.view_students
          ? [{ id: 'students' as StaffTab, label: 'Student Billing Profiles', badge: students.length }]
          : []),
      ]
    : [
        { id: 'overview', label: 'Overview' },
        ...(perms.view_leads
          ? [
              {
                id: 'leads' as StaffTab,
                label: 'Trial Leads',
                badge: leads.filter((l) => l.status === 'new').length,
              },
            ]
          : []),
        ...(perms.manage_teachers || perms.manage_coordinators
          ? [
              {
                id: 'team' as StaffTab,
                label: user.role === 'manager' ? 'Teachers & Coordinators' : 'Teachers',
                badge: teachers.length + (user.role === 'manager' ? coordinators.length : 0),
              },
            ]
          : []),
        ...(perms.view_students
          ? [{ id: 'students' as StaffTab, label: 'Student Admissions', badge: students.length }]
          : []),
        ...(perms.manage_schedules
          ? [{ id: 'schedules' as StaffTab, label: 'Class Schedules', badge: schedules.length }]
          : []),
        ...(perms.view_virtual_classrooms || perms.view_classes_monitor || perms.monitor_attendance
          ? [
              {
                id: 'virtual-classrooms' as StaffTab,
                label: 'Virtual Classrooms & Monitor',
                badge:
                  liveRooms.length > 0
                    ? liveRooms.length
                    : monitorClassesForDate.length || undefined,
              },
            ]
          : []),
        ...(perms.view_classes_monitor || perms.monitor_attendance
          ? [
              { id: 'attendance' as StaffTab, label: 'Attendance Register' },
              { id: 'teacher-attendance' as StaffTab, label: 'Teacher Attendance' },
            ]
          : []),
        ...(perms.view_teacher_reports
          ? [
              { id: 'reports' as StaffTab, label: 'Teacher Reports', badge: teachers.length },
              {
                id: 'monthly-reports' as StaffTab,
                label: 'Monthly Performance Reports',
                badge: data?.teacherMonthlyReports?.length || undefined,
              },
            ]
          : []),
        ...(perms.handle_parent_messages || perms.view_direct_messages
          ? [
              {
                id: 'messages' as StaffTab,
                label: 'Messages & Inquiries',
                badge:
                  parentMessages.filter((pm) => pm.status !== 'Resolved').length +
                  directMessages.length,
              },
            ]
          : []),
        ...(perms.view_supervision || perms.send_duty_reminders
          ? [
              {
                id: 'supervision' as StaffTab,
                label: 'Staff Supervision',
                badge: teachers.filter((t) => !isUserOnline(t.lastSeenAt)).length,
              },
            ]
          : []),
        // Manager never sees fees
        ...(user.role !== 'manager' && perms.view_fees
          ? [{ id: 'fees' as StaffTab, label: 'Fee Status' }]
          : []),
      ];

  const portalLabel =
    user.role === 'manager'
      ? 'Manager Portal'
      : isAccountant
        ? 'Accountant & Finance Portal'
        : 'Academic Coordinator Portal';

  const compactNodes = (
    nodes: (PortalMenuNode | null | false | undefined)[]
  ): PortalMenuNode[] => nodes.filter((n): n is PortalMenuNode => Boolean(n));

  const makeCategoryNode = (
    id: string,
    label: string,
    icon: typeof LayoutDashboard,
    rawChildren: (PortalMenuNode | null | false | undefined)[]
  ): PortalMenuNode | null => {
    const children = compactNodes(rawChildren);
    if (children.length === 0) return null;
    if (children.length === 1) {
      return children[0];
    }
    const sumBadge = children.reduce(
      (acc, c) => acc + (typeof c.badge === 'number' ? c.badge : 0),
      0
    );
    return {
      id,
      label,
      icon,
      badge: sumBadge > 0 ? sumBadge : undefined,
      children,
    };
  };

  const getTabBadge = (id: StaffTab): number | undefined => {
    const val = navItems.find((n) => n.id === id)?.badge;
    return val !== undefined && val > 0 ? val : undefined;
  };

  const openStaffVcSection = (
    sec: 'live' | 'generator' | 'monitor' | 'teacherRooms' | 'customRooms' | 'studentLinks'
  ) => {
    setActiveTab('virtual-classrooms');
    setActiveStaffVcKey(sec);
    setVcSectionsOpen((prev) => ({ ...prev, [sec]: true }));
    window.setTimeout(() => {
      document
        .getElementById(`staff-vc-${sec}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const buildLeadsNode = (): PortalMenuNode | null =>
    perms.view_leads
      ? {
          id: 'leads',
          label: 'Trial Leads',
          icon: Sparkles,
          badge: getTabBadge('leads'),
          onSelect: () => {
            setActiveTab('leads');
            setLeadStatusFilter('all');
            setLeadsPage(1);
          },
          children: [
            {
              id: 'leads-all',
              label: 'All Trial Leads',
              icon: Sparkles,
              badge: leads.length || undefined,
              selectKey: 'leads:all',
              onSelect: () => {
                setActiveTab('leads');
                setLeadStatusFilter('all');
                setLeadsPage(1);
              },
            },
            {
              id: 'leads-new',
              label: 'New Requests',
              icon: Clock,
              selectKey: 'leads:new',
              onSelect: () => {
                setActiveTab('leads');
                setLeadStatusFilter('new');
                setLeadsPage(1);
              },
            },
            {
              id: 'leads-scheduled',
              label: 'Trials Scheduled',
              icon: Calendar,
              selectKey: 'leads:scheduled',
              onSelect: () => {
                setActiveTab('leads');
                setLeadStatusFilter('scheduled');
                setLeadsPage(1);
              },
            },
            {
              id: 'leads-enrolled',
              label: 'Enrolled',
              icon: CheckCircle2,
              selectKey: 'leads:enrolled',
              onSelect: () => {
                setActiveTab('leads');
                setLeadStatusFilter('enrolled');
                setLeadsPage(1);
              },
            },
            {
              id: 'leads-archived',
              label: 'Archived',
              icon: FileText,
              selectKey: 'leads:archived',
              onSelect: () => {
                setActiveTab('leads');
                setLeadStatusFilter('archived');
                setLeadsPage(1);
              },
            },
          ],
        }
      : null;

  const buildStudentsNode = (labelText: string): PortalMenuNode | null =>
    perms.view_students
      ? {
          id: 'students',
          label: labelText,
          icon: Users,
          badge: students.length || undefined,
          onSelect: () => {
            setActiveTab('students');
            setStudentDirectoryFilter('active');
            setStudentsPage(1);
          },
          children: [
            {
              id: 'students-active',
              groupLabel: 'Directory Views',
              label: 'Active Students',
              icon: Users,
              badge: activeStudents.length || undefined,
              selectKey: 'students:active',
              onSelect: () => {
                setActiveTab('students');
                setStudentDirectoryFilter('active');
                setStudentsPage(1);
              },
            },
            {
              id: 'students-alumni',
              label: 'Completed & Left',
              icon: FileText,
              badge: alumniStudents.length || undefined,
              selectKey: 'students:alumni',
              onSelect: () => {
                setActiveTab('students');
                setStudentDirectoryFilter('alumni');
                setStudentsPage(1);
              },
            },
            ...(perms.view_students && !isAccountant
              ? [
                  {
                    id: 'students-create',
                    groupLabel: 'Actions',
                    label: 'Add Student Account',
                    icon: UserPlus,
                    onSelect: () => {
                      setActiveTab('students');
                      setShowCreateStudentForm(true);
                    },
                  },
                ]
              : []),
          ],
        }
      : null;

  const buildFeesNode = (labelText: string): PortalMenuNode | null =>
    perms.view_fees || perms.manage_fees
      ? {
          id: 'fees',
          label: labelText,
          icon: CreditCard,
          badge: getTabBadge('fees'),
          onSelect: () => {
            setActiveTab('fees');
            setFeeStatusFilter('all');
            setFeesPage(1);
          },
          children: [
            {
              id: 'fees-all',
              label: 'All Fee Records',
              icon: CreditCard,
              selectKey: 'fees:all',
              onSelect: () => {
                setActiveTab('fees');
                setFeeStatusFilter('all');
                setFeesPage(1);
              },
            },
            {
              id: 'fees-paid',
              label: 'Paid',
              icon: CheckCircle2,
              selectKey: 'fees:Paid',
              onSelect: () => {
                setActiveTab('fees');
                setFeeStatusFilter('Paid');
                setFeesPage(1);
              },
            },
            {
              id: 'fees-unpaid',
              label: 'Unpaid · Due',
              icon: Clock,
              selectKey: 'fees:Unpaid · Due',
              onSelect: () => {
                setActiveTab('fees');
                setFeeStatusFilter('Unpaid · Due');
                setFeesPage(1);
              },
            },
            {
              id: 'fees-overdue',
              label: 'Overdue',
              icon: FileText,
              selectKey: 'fees:Overdue',
              onSelect: () => {
                setActiveTab('fees');
                setFeeStatusFilter('Overdue');
                setFeesPage(1);
              },
            },
            {
              id: 'fees-pending',
              label: 'Pending Verification',
              icon: Eye,
              selectKey: 'fees:Pending Verification',
              onSelect: () => {
                setActiveTab('fees');
                setFeeStatusFilter('Pending Verification');
                setFeesPage(1);
              },
            },
          ],
        }
      : null;

  const buildVirtualClassroomNode = (): PortalMenuNode | null =>
    perms.view_virtual_classrooms || perms.view_classes_monitor || perms.monitor_attendance
      ? {
          id: 'virtual-classrooms',
          label: 'Virtual Classrooms & Monitor',
          icon: Video,
          badge: getTabBadge('virtual-classrooms'),
          onSelect: () => {
            setActiveTab('virtual-classrooms');
            setActiveStaffVcKey('all');
          },
          children: [
            {
              id: 'staff-vc-all',
              groupLabel: 'Classroom Sections',
              label: 'All Classroom Sections',
              icon: Video,
              selectKey: 'virtual-classrooms',
              onSelect: () => {
                setActiveTab('virtual-classrooms');
                setActiveStaffVcKey('all');
                setVcSectionsOpen({
                  live: true,
                  generator: true,
                  monitor: true,
                  teacherRooms: true,
                  customRooms: true,
                  studentLinks: true,
                });
              },
            },
            {
              id: 'staff-vc-live',
              label: 'Live Active Rooms',
              icon: Video,
              badge: liveRooms.length || undefined,
              selectKey: 'vc:live',
              onSelect: () => openStaffVcSection('live'),
            },
            ...(perms.view_virtual_classrooms && perms.create_meeting_links
              ? [
                  {
                    id: 'staff-vc-generator',
                    label: 'Meeting Link Generator',
                    icon: Plus,
                    selectKey: 'vc:generator',
                    onSelect: () => openStaffVcSection('generator'),
                  },
                ]
              : []),
            ...(perms.view_classes_monitor || perms.monitor_attendance
              ? [
                  {
                    id: 'staff-vc-monitor',
                    label: 'Live Classes Monitor',
                    icon: ClipboardList,
                    selectKey: 'vc:monitor',
                    onSelect: () => openStaffVcSection('monitor'),
                  },
                ]
              : []),
            {
              id: 'staff-vc-teacherRooms',
              label: 'Teachers Open Rooms',
              icon: UserCheck,
              selectKey: 'vc:teacherRooms',
              onSelect: () => openStaffVcSection('teacherRooms'),
            },
            {
              id: 'staff-vc-customRooms',
              label: 'Created Meeting Rooms',
              icon: Lock,
              badge: virtualRooms.length || undefined,
              selectKey: 'vc:customRooms',
              onSelect: () => openStaffVcSection('customRooms'),
            },
            {
              id: 'staff-vc-studentLinks',
              label: 'Student Permanent Links',
              icon: Users,
              selectKey: 'vc:studentLinks',
              onSelect: () => openStaffVcSection('studentLinks'),
            },
          ],
        }
      : null;

  const activeStaffSidebarKey = (() => {
    if (activeTab === 'leads') return `leads:${leadStatusFilter}`;
    if (activeTab === 'students') return `students:${studentDirectoryFilter}`;
    if (activeTab === 'fees') return `fees:${feeStatusFilter}`;
    if (activeTab === 'invoices') return `invoices:${invoiceStatusFilter}`;
    if (activeTab === 'finance') return `finance:${financeTypeFilter}`;
    if (activeTab === 'messages') return `messages:${messagesSubTab}`;
    if (activeTab === 'virtual-classrooms' && activeStaffVcKey !== 'all') {
      return `vc:${activeStaffVcKey}`;
    }
    return activeTab;
  })();

  const leadsMenuNode = buildLeadsNode();
  const teamMenuNode: PortalMenuNode | null =
    perms.manage_teachers || perms.manage_coordinators
      ? {
          id: 'team',
          label: user.role === 'manager' ? 'Teachers & Coordinators' : 'Teachers',
          icon: UserCheck,
          badge: getTabBadge('team'),
          onSelect: () => setActiveTab('team'),
          children: [
            {
              id: 'team-directory',
              label: 'Faculty & Staff List',
              icon: UserCheck,
              badge: getTabBadge('team'),
              selectKey: 'team',
              onSelect: () => setActiveTab('team'),
            },
            {
              id: 'team-add-staff',
              groupLabel: 'Actions',
              label: 'Add Staff Account',
              icon: UserPlus,
              onSelect: () => {
                setActiveTab('team');
                setShowCreateStaffForm(true);
                setCreateStaffRole(perms.manage_teachers ? 'teacher' : 'coordinator');
              },
            },
          ],
        }
      : null;

  const studentsMenuNode = buildStudentsNode(
    isAccountant ? 'Student Billing Profiles' : 'Student Admissions'
  );
  const vcMenuNode = buildVirtualClassroomNode();
  const feesMenuNode = buildFeesNode(isAccountant ? 'Student Fee Ledger' : 'Fee Status');

  const staffNodes: PortalMenuNode[] = isAccountant
    ? compactNodes([
        {
          id: 'overview',
          label: 'Financial Overview',
          icon: LayoutDashboard,
          selectKey: 'overview',
          onSelect: () => setActiveTab('overview'),
        },
        makeCategoryNode('billing-fees', 'Fees & Invoices', CreditCard, [
          feesMenuNode,
          perms.view_invoices || perms.manage_invoices
            ? {
                id: 'invoices',
                label: 'Invoices & Billing',
                icon: FileText,
                badge: getTabBadge('invoices'),
                onSelect: () => {
                  setActiveTab('invoices');
                  setInvoiceStatusFilter('all');
                  setInvoicesPage(1);
                },
                children: [
                  {
                    id: 'inv-all',
                    groupLabel: 'Invoice Filters',
                    label: 'All Invoices',
                    icon: FileText,
                    badge: invoices.length || undefined,
                    selectKey: 'invoices:all',
                    onSelect: () => {
                      setActiveTab('invoices');
                      setInvoiceStatusFilter('all');
                      setInvoicesPage(1);
                    },
                  },
                  {
                    id: 'inv-sent',
                    label: 'Sent · Due',
                    icon: Send,
                    selectKey: 'invoices:Sent · Due',
                    onSelect: () => {
                      setActiveTab('invoices');
                      setInvoiceStatusFilter('Sent · Due');
                      setInvoicesPage(1);
                    },
                  },
                  {
                    id: 'inv-paid',
                    label: 'Paid',
                    icon: CheckCircle2,
                    selectKey: 'invoices:Paid',
                    onSelect: () => {
                      setActiveTab('invoices');
                      setInvoiceStatusFilter('Paid');
                      setInvoicesPage(1);
                    },
                  },
                  {
                    id: 'inv-overdue',
                    label: 'Overdue',
                    icon: Clock,
                    selectKey: 'invoices:Overdue',
                    onSelect: () => {
                      setActiveTab('invoices');
                      setInvoiceStatusFilter('Overdue');
                      setInvoicesPage(1);
                    },
                  },
                  {
                    id: 'inv-draft',
                    label: 'Drafts',
                    icon: FileText,
                    selectKey: 'invoices:Draft',
                    onSelect: () => {
                      setActiveTab('invoices');
                      setInvoiceStatusFilter('Draft');
                      setInvoicesPage(1);
                    },
                  },
                  ...(perms.manage_invoices
                    ? [
                        {
                          id: 'inv-generate',
                          groupLabel: 'Actions',
                          label: 'Generate Invoice',
                          icon: Plus,
                          onSelect: () => {
                            setActiveTab('invoices');
                            const target =
                              activeStudents.find((s) => s.id === invStudentId) ||
                              activeStudents[0];
                            if (target) {
                              selectStudentForStaffInvoice(target);
                            }
                            setCreateInvoiceModal(true);
                          },
                        },
                      ]
                    : []),
                ],
              }
            : null,
        ]),
        makeCategoryNode('payroll-pl', 'Payroll & P&L', Wallet, [
          perms.view_salaries || perms.manage_salaries
            ? {
                id: 'salaries',
                label: 'Teacher Salaries (PKR)',
                icon: Wallet,
                badge: getTabBadge('salaries'),
                selectKey: 'salaries',
                onSelect: () => setActiveTab('salaries'),
              }
            : null,
          perms.view_finance || perms.manage_finance
            ? {
                id: 'finance',
                label: 'P&L Statements',
                icon: TrendingUp,
                onSelect: () => {
                  setActiveTab('finance');
                  setFinanceTypeFilter('all');
                  setFinancePage(1);
                },
                children: [
                  {
                    id: 'fin-all',
                    groupLabel: 'Filter Entries',
                    label: 'All Entries',
                    icon: TrendingUp,
                    selectKey: 'finance:all',
                    onSelect: () => {
                      setActiveTab('finance');
                      setFinanceTypeFilter('all');
                      setFinancePage(1);
                    },
                  },
                  {
                    id: 'fin-income',
                    label: 'Income Entries',
                    icon: DollarSign,
                    selectKey: 'finance:income',
                    onSelect: () => {
                      setActiveTab('finance');
                      setFinanceTypeFilter('income');
                      setFinancePage(1);
                    },
                  },
                  {
                    id: 'fin-expense',
                    label: 'Expense Entries',
                    icon: CreditCard,
                    selectKey: 'finance:expense',
                    onSelect: () => {
                      setActiveTab('finance');
                      setFinanceTypeFilter('expense');
                      setFinancePage(1);
                    },
                  },
                  ...(perms.manage_finance
                    ? [
                        {
                          id: 'fin-record',
                          groupLabel: 'Actions',
                          label: 'Record Entry',
                          icon: Plus,
                          onSelect: () => {
                            setActiveTab('finance');
                            setRecordTxnModal(true);
                          },
                        },
                      ]
                    : []),
                ],
              }
            : null,
        ]),
        studentsMenuNode,
      ])
    : compactNodes([
        {
          id: 'overview',
          label: 'Overview',
          icon: LayoutDashboard,
          selectKey: 'overview',
          onSelect: () => setActiveTab('overview'),
        },
        makeCategoryNode('admissions-people', 'Admissions & Team', Users, [
          leadsMenuNode,
          teamMenuNode,
          studentsMenuNode,
        ]),
        makeCategoryNode('classes-attendance', 'Classes & Attendance', Video, [
          vcMenuNode,
          perms.manage_schedules
            ? {
                id: 'schedules',
                label: 'Class Schedules',
                icon: Calendar,
                badge: getTabBadge('schedules'),
                selectKey: 'schedules',
                onSelect: () => setActiveTab('schedules'),
              }
            : null,
          perms.view_classes_monitor || perms.monitor_attendance
            ? {
                id: 'attendance',
                label: 'Attendance Register',
                icon: CheckSquare,
                selectKey: 'attendance',
                onSelect: () => setActiveTab('attendance'),
              }
            : null,
          perms.view_classes_monitor || perms.monitor_attendance
            ? {
                id: 'teacher-attendance',
                label: 'Teacher Attendance',
                icon: CheckSquare,
                selectKey: 'teacher-attendance',
                onSelect: () => setActiveTab('teacher-attendance'),
              }
            : null,
        ]),
        makeCategoryNode('reports-supervision', 'Reports & Quality', ClipboardList, [
          perms.view_teacher_reports
            ? {
                id: 'reports',
                label: 'Teacher Reports',
                icon: ClipboardList,
                badge: getTabBadge('reports'),
                selectKey: 'reports',
                onSelect: () => setActiveTab('reports'),
              }
            : null,
          perms.view_teacher_reports
            ? {
                id: 'monthly-reports',
                label: 'Monthly Performance Reports',
                icon: FileBarChart2,
                badge: getTabBadge('monthly-reports'),
                selectKey: 'monthly-reports',
                onSelect: () => setActiveTab('monthly-reports'),
              }
            : null,
          perms.view_supervision || perms.send_duty_reminders
            ? {
                id: 'supervision',
                label: 'Staff Supervision',
                icon: Shield,
                badge: getTabBadge('supervision'),
                selectKey: 'supervision',
                onSelect: () => setActiveTab('supervision'),
              }
            : null,
        ]),
        ...(perms.handle_parent_messages || perms.view_direct_messages
          ? [
              {
                id: 'messages',
                label: 'Messages & Inquiries',
                icon: Mail,
                badge: getTabBadge('messages'),
                onSelect: () => {
                  setActiveTab('messages');
                  setMessagesSubTab(perms.handle_parent_messages ? 'inquiries' : 'direct');
                },
                children: [
                  ...(perms.handle_parent_messages
                    ? [
                        {
                          id: 'messages-inquiries',
                          label: 'Parent Inquiries',
                          icon: Mail,
                          badge: parentMessages.length || undefined,
                          selectKey: 'messages:inquiries',
                          onSelect: () => {
                            setActiveTab('messages');
                            setMessagesSubTab('inquiries');
                          },
                        },
                      ]
                    : []),
                  ...(perms.view_direct_messages
                    ? [
                        {
                          id: 'messages-direct',
                          label: 'Direct Messages',
                          icon: Send,
                          badge: directMessages.length || undefined,
                          selectKey: 'messages:direct',
                          onSelect: () => {
                            setActiveTab('messages');
                            setMessagesSubTab('direct');
                          },
                        },
                      ]
                    : []),
                ],
              },
            ]
          : []),
        ...(user.role !== 'manager' && feesMenuNode ? [feesMenuNode] : []),
      ]);

  return (
    <div className="bg-[var(--background)] min-h-screen pt-0 pb-10 xl:pt-5 xl:pb-12 overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4 sm:space-y-5">
        {impersonatedSession && impersonatedSession.token === token && onReturnToAdmin && (
          <div className="rounded-xl border border-[#C28E2B] bg-[#FFF5DF] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#08261E]">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="w-4 h-4 text-[#8C6218]" />
              <span>
                Admin Inspection Active: Viewing {portalLabel} as <strong>{user.fullName}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={onReturnToAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[var(--primary)] rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Admin Portal</span>
            </button>
          </div>
        )}

        {statusMessage && (
          <div className="rounded-xl border border-[var(--primary)]/30 bg-white px-4 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm text-[var(--primary)] font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage('')}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <PWAInstallPrompt
          variant="portal-banner"
          authToken={token}
          contextTitle="Al-Furqan Academy Portal"
        />

        {/* Collapsible Sticky Desktop Sidebar + Flush-Top Mobile/Tablet Burger Bar */}
        <PortalWorkspaceLayout
          title={portalLabel}
          nodes={staffNodes}
          activeKey={activeStaffSidebarKey}
          headerNotificationSlot={
            <NotificationBellPanel
              iconOnly
              token={token}
              initialNotifications={data?.notifications}
              viewerId={user.id}
              onSelectTab={(tab) => {
                const mapped =
                  tab === 'monitor' || tab === 'classes' ? 'virtual-classrooms' : tab;
                if (navItems.some((n) => n.id === mapped)) setActiveTab(mapped as StaffTab);
              }}
            />
          }
          renderSidebarNotification={(collapsed) => (
            <NotificationBellPanel
              iconOnly={collapsed}
              fullWidth={!collapsed}
              popoverPlacement="sidebar-flyout"
              token={token}
              initialNotifications={data?.notifications}
              viewerId={user.id}
              onSelectTab={(tab) => {
                const mapped =
                  tab === 'monitor' || tab === 'classes' ? 'virtual-classrooms' : tab;
                if (navItems.some((n) => n.id === mapped)) setActiveTab(mapped as StaffTab);
              }}
            />
          )}
          onRefresh={() => void fetchStaffMe(token)}
          isRefreshing={isRefreshing}
          onViewWebsite={() => onNavigate({ type: 'home' }, 'top')}
          onSignOut={handleSignOut}
          workspaceRef={workspaceRef}
        >
          <PortalGreetingHeader
            fullName={user.fullName}
            role={user.role}
            roleLabel={portalLabel}
            avatarUrl={user.avatarUrl}
            secondaryInfo={
              isAccountant
                ? `Billing Month: ${currentMonthKey} · Verified Ledger`
                : `${activeStudents.length} Active Students · ${teachers.length} Faculty · ${monitorClassesForDate.length} Classes Today`
            }
            badgeText="Authorized Staff"
            actionSlot={
              perms.view_virtual_classrooms ? (
                <button
                  type="button"
                  onClick={() => openStaffVcSection('live')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <Video className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Live Classrooms ({liveRooms.length})</span>
                </button>
              ) : undefined
            }
          />

          {/* OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {isAccountant ? (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Collected This Month (USD)
                      </p>
                      <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
                        $
                        {feeLedger
                          .filter((f) => f.monthKey === currentMonthKey && f.status === 'Paid')
                          .reduce((sum, f) => sum + (f.amountUsd || 0), 0)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Unpaid / Overdue Families
                      </p>
                      <p className="mt-1 text-2xl font-bold text-[#B42318] tabular-nums">
                        {
                          activeStudents.filter((st) => {
                            const rec = feeLedger.find(
                              (f) => f.studentId === st.id && f.monthKey === currentMonthKey
                            );
                            if (rec) {
                              return rec.status === 'Unpaid · Due' || rec.status === 'Overdue';
                            }
                            return !computeStudentMonthHours(st.id, currentMonthKey).isOff;
                          }).length
                        }
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Open PayPal Invoices
                      </p>
                      <p className="mt-1 text-2xl font-bold text-[#8C6218] tabular-nums">
                        {invoices.filter((i) => i.status === 'Sent · Due' || i.status === 'Overdue').length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Faculty Payroll (PKR Paid)
                      </p>
                      <p className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
                        Rs.{' '}
                        {teacherSalaries
                          .filter((s) => s.monthKey === salaryMonthKey && s.status === 'Paid')
                          .reduce((sum, s) => sum + s.totalSalaryPkr, 0)
                          .toLocaleString()}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">Active Students</p>
                      <p className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
                        {activeStudents.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">New Trial Leads</p>
                      <p className="mt-1 text-2xl font-bold text-[#8C6218] tabular-nums">
                        {leads.filter((l) => l.status === 'new').length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">Today&apos;s Classes</p>
                      <p className="mt-1 text-2xl font-bold text-[var(--foreground)] tabular-nums">
                        {monitorClassesForDate.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-white p-5">
                      <p className="text-xs text-[var(--muted-foreground)]">Open Parent Inquiries</p>
                      <p className="mt-1 text-2xl font-bold text-[#B42318] tabular-nums">
                        {parentMessages.filter((pm) => pm.status !== 'Resolved').length}
                      </p>
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                  <h2 className="text-lg font-bold text-[var(--foreground)]">
                    Quick Operations Modules
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {navItems
                      .filter((n) => n.id !== 'overview')
                      .map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveTab(item.id)}
                          className="rounded-xl border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] p-4 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[var(--primary)]">
                              {item.label}
                            </span>
                            {item.badge !== undefined && (
                              <span className="text-xs font-bold px-2 py-0.5 rounded bg-white border border-[var(--border)] tabular-nums">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--muted-foreground)] mt-1">
                            Open {item.label.toLowerCase()} workspace →
                          </p>
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            )}

            {/* TRIAL LEADS & MATCHER */}
            {activeTab === 'leads' && perms.view_leads && (
              <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                  <div>
                    <p className="text-xs font-semibold text-[#8C6218]">
                      Trial Requests &amp; 2-Trial Teacher Placement
                    </p>
                    <h2 className="text-xl font-bold text-[var(--foreground)]">
                      Trial Leads ({filteredLeads.length})
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                    <div className="relative w-full sm:w-56">
                      <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={leadSearch}
                        onChange={(e) => {
                          setLeadSearch(e.target.value);
                          setLeadsPage(1);
                        }}
                        placeholder="Search name, slot, country..."
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                    </div>
                    <div className="w-full sm:w-40">
                      <SearchableSelect
                        value={leadStatusFilter}
                        onChange={(val) => {
                          setLeadStatusFilter(val);
                          setLeadsPage(1);
                        }}
                        options={[
                          { value: 'all', label: 'All Statuses' },
                          { value: 'new', label: 'New' },
                          { value: 'scheduled', label: 'Scheduled' },
                          { value: 'enrolled', label: 'Enrolled' },
                          { value: 'archived', label: 'Archived' },
                        ]}
                        searchPlaceholder="Status..."
                      />
                    </div>
                  </div>
                </div>

                {filteredLeads.length === 0 ? (
                  <p className="text-sm text-[var(--muted-foreground)]">No trial leads match this filter.</p>
                ) : (
                  <>
                    <StickyHorizontalScroll>
                      <table className="w-full min-w-[920px] text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                            <th className="py-2.5 pr-3">Ref &amp; Date</th>
                            <th className="py-2.5 pr-3">Student</th>
                            <th className="py-2.5 pr-3">Country &amp; Slot</th>
                            <th className="py-2.5 pr-3">Course</th>
                            <th className="py-2.5 pr-3">Status</th>
                            <th className="py-2.5 pr-3">Teacher &amp; 2 Trials</th>
                            <th className="py-2.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {filteredLeads
                            .slice((leadsPage - 1) * 20, leadsPage * 20)
                            .map((lead) => {
                              const trialCount = lead.trialClasses?.length || 0;
                              return (
                                <tr key={lead.id} className="hover:bg-[var(--background)]/50">
                                  <td className="py-3 pr-3 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => openLeadDetailModal(lead)}
                                      className="font-bold text-[#8C6218] hover:underline tabular-nums cursor-pointer"
                                    >
                                      {lead.referenceId}
                                    </button>
                                    <p className="text-[11px] text-[var(--muted-foreground)]">
                                      {new Date(lead.createdAt).toLocaleDateString()}
                                    </p>
                                  </td>
                                  <td className="py-3 pr-3">
                                    <button
                                      type="button"
                                      onClick={() => openLeadDetailModal(lead)}
                                      className="font-bold text-sm text-[var(--primary)] hover:underline text-left cursor-pointer"
                                    >
                                      {lead.fullName}
                                    </button>
                                    <p className="text-[11px] text-[var(--muted-foreground)]">
                                      {lead.phone}
                                    </p>
                                  </td>
                                  <td className="py-3 pr-3">
                                    <p className="font-semibold text-[var(--foreground)]">
                                      {lead.regionOrCountry}
                                    </p>
                                    <p className="text-[11px] text-[var(--muted-foreground)] tabular-nums">
                                      {lead.preferredSlot || 'Flexible'} · {lead.tutorGender || 'Any'}
                                    </p>
                                  </td>
                                  <td className="py-3 pr-3">
                                    <span className="font-medium text-[var(--foreground)]">
                                      {lead.courseTitle || '1-on-1 Trial'}
                                    </span>
                                  </td>
                                  <td className="py-3 pr-3">
                                    <span
                                      className={`px-2 py-0.5 rounded font-bold capitalize ${
                                        lead.status === 'enrolled'
                                          ? 'bg-emerald-50 text-emerald-800'
                                          : lead.status === 'scheduled'
                                            ? 'bg-[#FFF5DF] text-[#8C6218]'
                                            : lead.status === 'new'
                                              ? 'bg-[var(--primary-tint)] text-[var(--primary)]'
                                              : 'bg-slate-100 text-slate-600'
                                      }`}
                                    >
                                      {lead.status}
                                    </span>
                                  </td>
                                  <td className="py-3 pr-3">
                                    <p className="font-semibold text-[var(--foreground)]">
                                      {lead.assignedTeacherName || 'Unassigned'}
                                    </p>
                                    <p className="text-[11px] text-[var(--muted-foreground)]">
                                      {trialCount > 0
                                        ? `${trialCount} Free Trial${trialCount > 1 ? 's' : ''} Set`
                                        : 'No trials scheduled'}
                                    </p>
                                  </td>
                                  <td className="py-3 text-right">
                                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                      {lead.permanentMeetingCode && (
                                        <StaffCopyLinkButton
                                          roomCode={lead.permanentMeetingCode}
                                          label="Copy Room"
                                        />
                                      )}
                                      {lead.permanentMeetingCode && perms.join_virtual_classrooms && (
                                        <StaffClassroomLaunchLink
                                          href={`#classroom/${lead.permanentMeetingCode}`}
                                          label="Join"
                                          onNavigate={onNavigate}
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg whitespace-nowrap"
                                        />
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => openLeadDetailModal(lead)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer whitespace-nowrap"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>View &amp; Schedule 2 Trials</span>
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </StickyHorizontalScroll>
                    <PaginationBar
                      currentPage={leadsPage}
                      totalItems={filteredLeads.length}
                      pageSize={20}
                      onPageChange={setLeadsPage}
                    />
                  </>
                )}
              </div>
            )}

            {/* TEAM (TEACHERS & COORDINATORS — ZERO SALARIES) */}
            {activeTab === 'team' && (perms.manage_teachers || perms.manage_coordinators) && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#8C6218]">Faculty &amp; Support Directory</p>
                      <h2 className="text-xl font-bold text-[var(--foreground)]">
                        {user.role === 'manager' ? 'Teachers & Coordinators' : 'Teachers Roster'}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCreateStaffForm((prev) => !prev);
                        setCreateStaffRole(perms.manage_teachers ? 'teacher' : 'coordinator');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{showCreateStaffForm ? 'Close Form' : 'Add Staff Account'}</span>
                    </button>
                  </div>

                  {showCreateStaffForm && (
                    <form
                      onSubmit={handleCreateStaffUser}
                      className="rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF7] p-5 space-y-4"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {perms.manage_teachers && perms.manage_coordinators && (
                          <div>
                            <label className="block text-xs font-semibold mb-1">Role</label>
                            <SearchableSelect
                              value={createStaffRole}
                              onChange={(v) => setCreateStaffRole(v as 'teacher' | 'coordinator')}
                              options={[
                                { value: 'teacher', label: 'Quran / Arabic Teacher' },
                                { value: 'coordinator', label: 'Academic Coordinator' },
                              ]}
                              searchPlaceholder="Role..."
                            />
                          </div>
                        )}
                        <div>
                          <label className="block text-xs font-semibold mb-1">Full Name</label>
                          <input
                            type="text"
                            required
                            value={staffFullName}
                            onChange={(e) => setStaffFullName(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Email</label>
                          <input
                            type="email"
                            required
                            value={staffEmail}
                            onChange={(e) => setStaffEmail(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Password (6+ chars)</label>
                          <input
                            type="password"
                            required
                            minLength={6}
                            value={staffPassword}
                            onChange={(e) => setStaffPassword(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Phone / WhatsApp</label>
                          <input
                            type="text"
                            value={staffPhone}
                            onChange={(e) => setStaffPhone(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                          />
                        </div>
                        {createStaffRole === 'teacher' && (
                          <div>
                            <label className="block text-xs font-semibold mb-1">Specialty</label>
                            <input
                              type="text"
                              value={staffSpecialty}
                              onChange={(e) => setStaffSpecialty(e.target.value)}
                              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                            />
                          </div>
                        )}
                      </div>

                      <CountryTimezoneFields
                        country={staffCountry}
                        timezone={staffTimezone}
                        onChange={({ country, timezone }) => {
                          setStaffCountry(country);
                          setStaffTimezone(timezone);
                        }}
                        compact
                      />

                      {createStaffRole === 'teacher' && (
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            Default Classroom Link (https://)
                          </label>
                          <input
                            type="url"
                            value={staffMeetingLink}
                            onChange={(e) => setStaffMeetingLink(e.target.value)}
                            placeholder="https://zoom.us/j/..."
                            className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                          />
                        </div>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="px-5 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                        >
                          Save {createStaffRole === 'teacher' ? 'Teacher' : 'Coordinator'}
                        </button>
                      </div>
                    </form>
                  )}

                  {perms.manage_teachers && (
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold text-[var(--primary)]">
                        Teachers ({teachers.length})
                      </h3>
                      <div className="divide-y divide-[var(--border)]">
                        {teachers.map((t) => {
                          const online = isUserOnline(t.lastSeenAt);
                          return (
                            <div
                              key={t.id}
                              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full ${
                                      online ? 'bg-emerald-500' : 'bg-slate-300'
                                    }`}
                                    title={online ? 'Online' : 'Offline'}
                                  />
                                  <p className="text-sm font-bold text-[var(--foreground)]">
                                    {t.fullName}
                                  </p>
                                  <span
                                    className={`text-[11px] px-2 py-0.5 rounded font-semibold ${
                                      t.active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                                    }`}
                                  >
                                    {t.active ? 'Active' : 'Paused'}
                                  </span>
                                </div>
                                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                                  {t.specialty || 'Quran & Tajweed'} · {t.email} ·{' '}
                                  {t.timezone || t.country || 'International'}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                {user.role === 'manager' && coordinators.length > 0 && (
                                  <div className="w-48">
                                    <SearchableSelect
                                      value={t.assignedCoordinatorId || ''}
                                      onChange={(val) =>
                                        void handleAssignStudentTeacherOrCoord(t.id, {
                                          assignedCoordinatorId: val,
                                        })
                                      }
                                      options={[
                                        { value: '', label: 'Unassigned Coordinator' },
                                        ...coordinators.map((c) => ({
                                          value: c.id,
                                          label: c.fullName,
                                        })),
                                      ]}
                                      searchPlaceholder="Assign coordinator..."
                                    />
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setAvailabilityTeacher(t)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 hover:bg-[var(--primary-tint)] rounded-xl cursor-pointer"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>24h Weekly Grid</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {user.role === 'manager' && perms.manage_coordinators && coordinators.length > 0 && (
                    <div className="space-y-3 pt-4 border-t border-[var(--border)]">
                      <h3 className="text-sm font-bold text-[#8C6218]">
                        Academic Coordinators ({coordinators.length})
                      </h3>
                      <div className="divide-y divide-[var(--border)]">
                        {coordinators.map((coord) => {
                          const coordOnline = isUserOnline(coord.lastSeenAt);
                          return (
                            <div
                              key={coord.id}
                              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full ${
                                      coordOnline ? 'bg-emerald-500' : 'bg-slate-300'
                                    }`}
                                  />
                                  <p className="text-sm font-bold text-[var(--foreground)]">
                                    {coord.fullName}
                                  </p>
                                </div>
                                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                                  {coord.email} · {coord.country || 'Pakistan'}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                {perms.send_duty_reminders && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDutyReminderModal({
                                        recipient: coord,
                                        category: 'general',
                                        message:
                                          'Please verify all assigned teachers’ daily attendance & parent follow-ups.',
                                      })
                                    }
                                    className="px-2.5 py-1 text-xs font-semibold text-[#8C6218] bg-[#FFF5DF] border border-[#C28E2B]/40 rounded-lg cursor-pointer"
                                  >
                                    Duty Reminder
                                  </button>
                                )}
                                <span
                                  className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                                    coord.active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                                  }`}
                                >
                                  {coord.active ? 'Active' : 'Paused'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STUDENTS ADMISSIONS */}
            {activeTab === 'students' && perms.view_students && (
              <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                  <div>
                    <p className="text-xs font-semibold text-[#8C6218]">Enrolled Families</p>
                    <h2 className="text-xl font-bold text-[var(--foreground)]">
                      {studentDirectoryFilter === 'alumni'
                        ? `Completed & Left Students (${alumniStudents.length})`
                        : `Active Student Admissions (${activeStudents.length})`}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStudentDirectoryFilter('active');
                        setStudentsPage(1);
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                        studentDirectoryFilter === 'active'
                          ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                          : 'bg-white text-[var(--muted-foreground)] border-[var(--border)]'
                      }`}
                    >
                      Active ({activeStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStudentDirectoryFilter('alumni');
                        setStudentsPage(1);
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                        studentDirectoryFilter === 'alumni'
                          ? 'bg-[#8C6218] text-white border-[#8C6218]'
                          : 'bg-white text-[var(--muted-foreground)] border-[var(--border)]'
                      }`}
                    >
                      Completed &amp; Left ({alumniStudents.length})
                    </button>
                    <div className="relative w-52">
                      <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={studentSearch}
                        onChange={(e) => {
                          setStudentSearch(e.target.value);
                          setStudentsPage(1);
                        }}
                        placeholder="Search students..."
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCreateStudentForm(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Enroll Student</span>
                    </button>
                  </div>
                </div>

                {false && (
                  <form
                    onSubmit={handleCreateStudentUser}
                    className="rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF7] p-5 space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Student Name</label>
                        <input
                          type="text"
                          required
                          value={studentFullName}
                          onChange={(e) => setStudentFullName(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Email</label>
                        <input
                          type="email"
                          required
                          value={studentEmail}
                          onChange={(e) => setStudentEmail(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Password (6+ chars)</label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={studentPassword}
                          onChange={(e) => setStudentPassword(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Course</label>
                        <SearchableSelect
                          value={studentCourseTitle}
                          onChange={setStudentCourseTitle}
                          options={COURSES.map((c) => ({ value: c.title, label: c.title }))}
                          searchPlaceholder="Course..."
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Assigned Teacher (Auto-fills Coordinator)
                        </label>
                        <SearchableSelect
                          value={studentTeacherId}
                          onChange={(tid) => {
                            setStudentTeacherId(tid);
                            const matched = teachers.find((t) => t.id === tid);
                            if (matched?.assignedCoordinatorId) {
                              setStudentCoordinatorId(matched.assignedCoordinatorId);
                            }
                          }}
                          options={[
                            { value: '', label: 'Assign later' },
                            ...teachers.map((t) => ({ value: t.id, label: t.fullName })),
                          ]}
                          searchPlaceholder="Teacher..."
                        />
                      </div>
                      {coordinators.length > 0 && (
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            Assigned Coordinator
                          </label>
                          <SearchableSelect
                            value={studentCoordinatorId}
                            onChange={setStudentCoordinatorId}
                            options={[
                              { value: '', label: 'Auto / Unassigned' },
                              ...coordinators.map((c) => ({ value: c.id, label: c.fullName })),
                            ]}
                            searchPlaceholder="Coordinator..."
                          />
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-semibold mb-1">Phone</label>
                        <input
                          type="text"
                          value={studentPhone}
                          onChange={(e) => setStudentPhone(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Monthly Tuition Plan</label>
                        {(() => {
                          const tsPlans = data?.tuitionSettings?.plans || [];
                          const activePlans: TuitionPlan[] =
                            tsPlans.length > 0 ? tsPlans : TUITION_PLANS;
                          return (
                            <SearchableSelect
                              value={studentPlanName}
                              onChange={(val) => {
                                setStudentPlanName(val);
                                const matchedPlan = activePlans.find(
                                  (p: TuitionPlan) => `${p.name} ($${p.baseMonthlyUsd30})` === val || p.name === val
                                );
                                if (matchedPlan) {
                                  const mult =
                                    studentDuration === 60 ? 2 : studentDuration === 40 ? 1.33 : 1;
                                  const nextUsd = Math.round(matchedPlan.baseMonthlyUsd30 * mult);
                                  setStudentFeeUsd(nextUsd);
                                  setStudentFeeLocal(convertUsdToCurrency(nextUsd, studentCurrency));
                                }
                              }}
                              searchPlaceholder="Select tuition plan..."
                              options={[
                                ...activePlans.map((p: TuitionPlan) => ({
                                  value: `${p.name} ($${p.baseMonthlyUsd30})`,
                                  label: `${p.name} — $${p.baseMonthlyUsd30}/mo (30m)`,
                                  sublabel: `${p.classesPerWeek} days/wk`,
                                })),
                                { value: 'Custom Plan', label: 'Custom Plan' },
                              ]}
                            />
                          );
                        })()}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Class Duration</label>
                        <SearchableSelect
                          value={String(studentDuration)}
                          onChange={(val) => {
                            const dur = Number(val) as 30 | 40 | 60;
                            setStudentDuration(dur);
                            const plans = data?.tuitionSettings?.plans?.length
                              ? data.tuitionSettings.plans
                              : TUITION_PLANS;
                            const matchedPlan = plans.find(
                              (p) =>
                                `${p.name} ($${p.baseMonthlyUsd30})` === studentPlanName ||
                                p.name === studentPlanName
                            );
                            if (matchedPlan) {
                              const mult = dur === 60 ? 2 : dur === 40 ? 1.33 : 1;
                              const nextUsd = Math.round(matchedPlan.baseMonthlyUsd30 * mult);
                              setStudentFeeUsd(nextUsd);
                              setStudentFeeLocal(convertUsdToCurrency(nextUsd, studentCurrency));
                            }
                          }}
                          searchPlaceholder="Duration..."
                          options={[
                            { value: '30', label: '30 Minutes per Class' },
                            { value: '40', label: '40 Minutes per Class' },
                            { value: '60', label: '60 Minutes per Class' },
                          ]}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Billing Currency</label>
                        <SearchableSelect
                          value={studentCurrency}
                          onChange={(code) => {
                            setStudentCurrency(code);
                            setStudentFeeLocal(convertUsdToCurrency(studentFeeUsd || 45, code));
                          }}
                          searchPlaceholder="Search currency..."
                          options={WORLD_CURRENCIES.map((c) => ({
                            value: c.code,
                            label: `${c.code} (${c.symbol}) — ${c.name}`,
                            sublabel: c.countryHint,
                          }))}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Monthly Fee ({studentCurrency} / USD Equiv)
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            min={1}
                            max={5000000}
                            value={studentFeeLocal}
                            onChange={(e) => {
                              const raw = Number(e.target.value) || 0;
                              setStudentFeeLocal(raw);
                              const curOpt = findCurrencyOption(studentCurrency);
                              if (curOpt.ratePerUsd > 0) {
                                setStudentFeeUsd(Math.max(1, Math.round(raw / curOpt.ratePerUsd)));
                              }
                            }}
                            className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-white tabular-nums"
                            placeholder={studentCurrency}
                          />
                          <input
                            type="number"
                            min={1}
                            max={5000}
                            value={studentFeeUsd}
                            onChange={(e) => {
                              const usd = Number(e.target.value) || 0;
                              setStudentFeeUsd(usd);
                              setStudentFeeLocal(convertUsdToCurrency(usd, studentCurrency));
                            }}
                            className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-white tabular-nums"
                            placeholder="USD"
                          />
                        </div>
                      </div>
                    </div>
                    <CountryTimezoneFields
                      country={studentCountry}
                      timezone={studentTimezone}
                      onChange={({ country, timezone }) => {
                        setStudentCountry(country);
                        setStudentTimezone(timezone);
                        const nextCur = inferCurrencyForCountry(country);
                        setStudentCurrency(nextCur);
                        setStudentFeeLocal(convertUsdToCurrency(studentFeeUsd || 45, nextCur));
                      }}
                      compact
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--foreground)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={studentIsAdult}
                          onChange={(e) => setStudentIsAdult(e.target.checked)}
                          className="accent-[var(--primary)]"
                        />
                        <span>
                          Adult Student (Self-Managed Billing, PayPal Invoices &amp; Support inside Student Portal)
                        </span>
                      </label>
                      <button
                        type="submit"
                        className="px-5 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] rounded-xl cursor-pointer"
                      >
                        Save Student Admission
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-[var(--border)]">
                  {filteredStudents.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">
                      No students in this view yet.
                    </p>
                  ) : (
                    filteredStudents
                      .slice((studentsPage - 1) * 20, studentsPage * 20)
                      .map((st) => {
                      const stStatus: StudentLifecycleStatus = st.studentStatus || 'active';
                      return (
                        <div
                          key={st.id}
                          className="py-4 space-y-3 hover:bg-[#FCFDFC] transition-colors"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setQuickStudentModal(st)}
                                className="text-sm sm:text-base font-bold text-[var(--primary)] hover:underline cursor-pointer text-left break-words"
                              >
                                {st.fullName}
                              </button>
                              <span className="text-xs font-semibold text-[#8C6218]">
                                · {st.courseTitle || '1-on-1 Quran'}
                              </span>
                              {st.isAdultStudent && (
                                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#EEF7F3] text-[var(--primary)]">
                                  Adult
                                </span>
                              )}
                              {stStatus !== 'active' && (
                                <span
                                  className={`px-2 py-0.5 text-[11px] font-bold rounded ${
                                    stStatus === 'completed'
                                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                                  }`}
                                >
                                  {stStatus === 'completed' ? 'Course Completed' : 'Left Academy'}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[var(--muted-foreground)] break-words">
                              {st.email} · {st.timezone || st.country || 'International'} ·{' '}
                              {isAccountant
                                ? `Fee: $${st.customMonthlyFeeUsd || 45}/mo${st.tuitionCurrency && st.tuitionCurrency !== 'USD' ? ` (${st.tuitionCurrency})` : ''}${st.applySiblingDiscount ? ' (Sibling Discount)' : ''} · ${st.tuitionStatus || 'Active'}`
                                : stStatus === 'active'
                                  ? `Milestone: ${st.currentMilestone || 'Assessment'}`
                                  : `${st.statusChangedAt || 'Archived'} · ${st.statusReason || 'No note'}`}
                            </p>
                          </div>

                          <div className="pt-2.5 border-t border-[var(--border)]/60 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                              {st.permanentMeetingCode && (
                                <>
                                  <StaffCopyLinkButton
                                    roomCode={st.permanentMeetingCode}
                                    label="Copy Room"
                                  />
                                  {perms.join_virtual_classrooms && (
                                    <StaffClassroomLaunchLink
                                      href={`#classroom/${st.permanentMeetingCode}`}
                                      label="Join Class"
                                      onNavigate={onNavigate}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0B5CFF] hover:bg-[#084AD1] rounded-lg whitespace-nowrap"
                                    />
                                  )}
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => setQuickStudentModal(st)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] rounded-lg cursor-pointer whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>360° Record</span>
                              </button>
                              {isAccountant && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInvStudentId(st.id);
                                    setInvPackageAmount(st.customMonthlyFeeUsd || 45);
                                    setInvCurrency(
                                      st.tuitionCurrency || inferCurrencyForCountry(st.country)
                                    );
                                    setInvBillToSelf(Boolean(st.isAdultStudent));
                                    setInvAttendanceBilled(false);
                                    setInvSelectedMonths([]);
                                    setCreateInvoiceModal(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-[#0070BA] hover:bg-[#005EA6] rounded-lg cursor-pointer whitespace-nowrap"
                                >
                                  <DollarSign className="w-3.5 h-3.5" />
                                  <span>Create Invoice</span>
                                </button>
                              )}
                            </div>

                            {!isAccountant && (
                              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:ml-auto">
                                {stStatus === 'active' ? (
                                  <>
                                    <div className="w-full sm:w-52">
                                      <SearchableSelect
                                        value={st.assignedTeacherId || ''}
                                        onChange={(val) =>
                                          void handleAssignStudentTeacherOrCoord(st.id, {
                                            assignedTeacherId: val,
                                          })
                                        }
                                        options={[
                                          { value: '', label: 'Unassigned Teacher' },
                                          ...teachers.map((t) => ({ value: t.id, label: t.fullName })),
                                        ]}
                                        searchPlaceholder="Assign teacher..."
                                      />
                                    </div>
                                    {user.role === 'manager' && coordinators.length > 0 && (
                                      <div className="w-full sm:w-48">
                                        <SearchableSelect
                                          value={st.assignedCoordinatorId || ''}
                                          onChange={(val) =>
                                            void handleAssignStudentTeacherOrCoord(st.id, {
                                              assignedCoordinatorId: val,
                                            })
                                          }
                                          options={[
                                            { value: '', label: 'No Coordinator' },
                                            ...coordinators.map((c) => ({ value: c.id, label: c.fullName })),
                                          ]}
                                          searchPlaceholder="Coordinator..."
                                        />
                                      </div>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleAssignStudentTeacherOrCoord(st.id, {
                                          studentStatus: 'completed',
                                          statusReason: 'Course completed successfully',
                                          statusChangedAt: getLocalTodayIso(),
                                        })
                                      }
                                      className="px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg cursor-pointer"
                                    >
                                      Completed
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleAssignStudentTeacherOrCoord(st.id, {
                                          studentStatus: 'left',
                                          statusReason: 'Left live classes',
                                          statusChangedAt: getLocalTodayIso(),
                                        })
                                      }
                                      className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                                    >
                                      Left
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleAssignStudentTeacherOrCoord(st.id, {
                                        studentStatus: 'active',
                                        statusReason: 'Re-activated in live classes',
                                        statusChangedAt: getLocalTodayIso(),
                                      })
                                    }
                                    className="px-3 py-1.5 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] border border-[var(--primary)]/30 rounded-lg cursor-pointer"
                                  >
                                    Re-Activate Live
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                {filteredStudents.length > 0 && (
                  <PaginationBar
                    currentPage={studentsPage}
                    totalItems={filteredStudents.length}
                    pageSize={20}
                    onPageChange={setStudentsPage}
                  />
                )}
              </div>
            )}

            {/* CLASS SCHEDULES */}
            {activeTab === 'schedules' && perms.manage_schedules && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleCreateSchedule}
                  className="xl:col-span-5 rounded-2xl border border-[#C28E2B]/40 bg-white p-6 space-y-3"
                >
                  <h2 className="text-lg font-bold text-[var(--foreground)]">Create Weekly Slot</h2>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Student</label>
                    <SearchableSelect
                      value={schStudentId}
                      onChange={setSchStudentId}
                      options={activeStudents.map((st) => ({
                        value: st.id,
                        label: st.fullName,
                        sublabel: st.courseTitle,
                      }))}
                      searchPlaceholder="Search student..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Teacher</label>
                    <SearchableSelect
                      value={schTeacherId}
                      onChange={setSchTeacherId}
                      options={teachers.map((t) => ({
                        value: t.id,
                        label: t.fullName,
                        sublabel: t.specialty,
                      }))}
                      searchPlaceholder="Search teacher..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Days</label>
                    <div className="flex flex-wrap gap-1.5">
                      {DAYS_OPTIONS.map((day) => {
                        const checked = schDays.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() =>
                              setSchDays((prev) =>
                                checked ? prev.filter((d) => d !== day) : [...prev, day]
                              )
                            }
                            className={`px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer ${
                              checked
                                ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)]'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Time Slot</label>
                      <input
                        type="text"
                        required
                        value={schTimeSlot}
                        onChange={(e) => setSchTimeSlot(e.target.value)}
                        placeholder="5:00 PM"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Duration</label>
                      <SearchableSelect
                        value={String(schDuration)}
                        onChange={(v) => setSchDuration(Number(v) as 30 | 40 | 60)}
                        options={[
                          { value: '30', label: '30 Min' },
                          { value: '40', label: '40 Min' },
                          { value: '60', label: '60 Min' },
                        ]}
                        searchPlaceholder="Duration..."
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Timezone Label</label>
                      <input
                        type="text"
                        value={schTimezone}
                        onChange={(e) => setSchTimezone(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Course</label>
                      <input
                        type="text"
                        value={schCourseTitle}
                        onChange={(e) => setSchCourseTitle(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Meeting Link (optional)</label>
                    <input
                      type="url"
                      value={schLink}
                      onChange={(e) => setSchLink(e.target.value)}
                      placeholder="https://zoom.us/j/..."
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingSchedule}
                    className="w-full py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                  >
                    {isSavingSchedule ? 'Saving...' : 'Add Schedule Slot'}
                  </button>
                </form>

                <div className="xl:col-span-7 rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-[var(--foreground)]">
                      Active Class Timetables ({filteredSchedules.length})
                    </h2>
                    <div className="relative w-full sm:w-56">
                      <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={scheduleSearch}
                        onChange={(e) => {
                          setScheduleSearch(e.target.value);
                          setSchedulesPage(1);
                        }}
                        placeholder="Search time (5:00 PM) or name..."
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                    </div>
                  </div>
                  <div className="divide-y divide-[var(--border)]">
                    {filteredSchedules
                      .slice((schedulesPage - 1) * 20, schedulesPage * 20)
                      .map((sch) => {
                      const stUser = students.find((s) => s.id === sch.studentId);
                      const tUser = teachers.find((t) => t.id === sch.teacherId);
                      const teacherOnline = isUserOnline(tUser?.lastSeenAt);
                      const liveNow =
                        sch.active !== false &&
                        isClassLiveNow(
                          sch.timeSlot,
                          sch.durationMinutes,
                          sch.daysOfWeek,
                          sch.timezoneLabel
                        );
                      const tzConv = convertSlotBetweenTimezones(
                        sch.timeSlot,
                        sch.timezoneLabel,
                        sch.teacherTimezoneLabel || tUser?.timezone
                      );
                      return (
                        <div
                          key={sch.id}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-xs font-bold text-[#8C6218] tabular-nums">
                                {sch.daysOfWeek.join(' · ')} · {sch.timeSlot} ({sch.timezoneLabel}) ·{' '}
                                {sch.durationMinutes}m
                              </p>
                              {liveNow && (
                                <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider rounded bg-emerald-600 text-white animate-pulse">
                                  LIVE NOW
                                </span>
                              )}
                            </div>
                            <p className="text-sm font-bold text-[var(--foreground)] mt-0.5 flex flex-wrap items-center gap-1.5">
                              {stUser ? (
                                <button
                                  type="button"
                                  onClick={() => setQuickStudentModal(stUser)}
                                  className="text-[var(--primary)] hover:underline cursor-pointer"
                                >
                                  {sch.studentName}
                                </button>
                              ) : (
                                <span>{sch.studentName}</span>
                              )}
                              <span>—</span>
                              <span className="inline-flex items-center gap-1">
                                <span
                                  className={`w-2 h-2 rounded-full ${
                                    teacherOnline ? 'bg-emerald-500' : 'bg-slate-300'
                                  }`}
                                  title={teacherOnline ? 'Teacher Online' : 'Teacher Offline'}
                                />
                                <span>Teacher: {sch.teacherName}</span>
                              </span>
                            </p>
                            <p className="text-xs text-[var(--muted-foreground)]">
                              {sch.courseTitle} · Teacher TZ: {tzConv.convertedSlot} ({tzConv.diffLabel})
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleToggleScheduleActive(sch)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                              sch.active
                                ? 'bg-[var(--primary-tint)] text-[var(--primary)] border-[var(--primary)]/30'
                                : 'bg-gray-100 text-gray-600 border-gray-300'
                            }`}
                          >
                            {sch.active ? 'Active' : 'Paused'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  {filteredSchedules.length > 0 && (
                    <PaginationBar
                      currentPage={schedulesPage}
                      totalItems={filteredSchedules.length}
                      pageSize={20}
                      onPageChange={setSchedulesPage}
                    />
                  )}
                </div>
              </div>
            )}

            {/* Classes Monitor merged into Virtual Classrooms & Monitor */}

            {/* ATTENDANCE REGISTER (DAILY / MONTHLY / YEARLY) */}
            {activeTab === 'attendance' &&
              (perms.view_classes_monitor || perms.monitor_attendance) &&
              token && (
                <AttendanceMatrixPanel
                  mode="staff"
                  token={token}
                  students={activeStudents}
                  teachers={teachers}
                  schedules={schedules}
                  lessonLogs={lessonLogs}
                  makeUpClasses={makeUpClasses}
                  canEdit={Boolean(perms.monitor_attendance)}
                  onRefresh={async () => {
                    await fetchStaffMe(token);
                  }}
                  onStatusMessage={(m) => setStatusMessage(m)}
                  onSelectStudent={(st) => setQuickStudentModal(st)}
                />
              )}

            {/* TEACHER ATTENDANCE MATRIX & LEAVES */}
            {activeTab === 'teacher-attendance' &&
              (perms.view_classes_monitor || perms.monitor_attendance) &&
              token && (
                <TeacherAttendancePanel
                  mode="staff"
                  token={token}
                  teachers={teachers}
                  onNavigateToRoom={(roomCode) => onNavigate({ type: 'classroom', roomCode })}
                  onRefreshParent={async () => {
                    await fetchStaffMe(token);
                  }}
                />
              )}

            {/* TEACHER PERFORMANCE REPORTS (NEVER SALARIES) */}
            {activeTab === 'reports' && perms.view_teacher_reports && (
              <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[#8C6218]">
                    Instructional Quality &amp; Attendance Summary
                  </p>
                  <h2 className="text-xl font-bold text-[var(--foreground)]">
                    Teacher Performance Reports ({teacherReports.length})
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {teacherReports.map((rep) => (
                    <div
                      key={rep.teacher.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-[var(--foreground)]">
                          {rep.teacher.fullName}
                        </h3>
                        <span className="text-xs font-bold text-[#8C6218] tabular-nums">
                          {rep.avgRating}/5 ★
                        </span>
                      </div>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {rep.teacher.specialty || 'Quran & Tajweed'}
                      </p>
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border)] text-xs tabular-nums">
                        <div>
                          <span className="text-[var(--muted-foreground)] block">Active Slots</span>
                          <strong>{rep.activeSlots}</strong>
                        </div>
                        <div>
                          <span className="text-[var(--muted-foreground)] block">Present/Late</span>
                          <strong className="text-[var(--primary)]">
                            {rep.presentCount}/{rep.totalClassesLogged}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[var(--muted-foreground)] block">Make-Ups</span>
                          <strong className="text-[#8C6218]">{rep.makeUpCount}</strong>
                        </div>
                      </div>
                      {rep.latestLog && (
                        <p className="text-[11px] text-[var(--muted-foreground)] pt-1">
                          Latest ({rep.latestLog.date}): {rep.latestLog.lessonCovered}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
                {token && (user.role === 'manager' || user.role === 'coordinator') && (
                  <LiveClassReportsPanel token={token} viewerRole={user.role} />
                )}
              </div>
            )}

            {/* MONTHLY TEACHER PERFORMANCE REPORTS */}
            {activeTab === 'monthly-reports' &&
              perms.view_teacher_reports &&
              (user.role === 'manager' || user.role === 'coordinator') &&
              token && (
                <MonthlyTeacherReportsPanel
                  mode="staff"
                  token={token}
                  initialReports={data?.teacherMonthlyReports}
                />
              )}

            {/* MESSAGES & DIRECT COMMUNICATIONS */}
            {activeTab === 'messages' &&
              (perms.handle_parent_messages || perms.view_direct_messages) && (
                <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                    <div>
                      <p className="text-xs font-semibold text-[#8C6218]">
                        Family &amp; Academic Communications
                      </p>
                      <h2 className="text-xl font-bold text-[var(--foreground)]">
                        Messages &amp; Inquiries
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      {perms.handle_parent_messages && (
                        <button
                          type="button"
                          onClick={() => setMessagesSubTab('inquiries')}
                          className={`px-3.5 py-1.5 text-xs font-bold rounded-xl border cursor-pointer ${
                            messagesSubTab === 'inquiries'
                              ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                              : 'bg-white text-[var(--foreground)] border-[var(--border)]'
                          }`}
                        >
                          Parent Inquiries ({parentMessages.length})
                        </button>
                      )}
                      {perms.view_direct_messages && (
                        <button
                          type="button"
                          onClick={() => setMessagesSubTab('direct')}
                          className={`px-3.5 py-1.5 text-xs font-bold rounded-xl border cursor-pointer ${
                            messagesSubTab === 'direct'
                              ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                              : 'bg-white text-[var(--foreground)] border-[var(--border)]'
                          }`}
                        >
                          Direct Messages ({directMessages.length})
                        </button>
                      )}
                    </div>
                  </div>

                  {messagesSubTab === 'direct' && perms.view_direct_messages ? (
                    <div className="space-y-4">
                      <form
                        onSubmit={handleSendStaffDirectMessage}
                        className="rounded-xl border border-[#C28E2B]/35 bg-[#FFFDF7] p-3.5 space-y-2.5"
                      >
                        <p className="text-xs font-bold text-[#8C6218]">
                          Send Direct Message to Teacher or Management
                        </p>
                        <SearchableSelect
                          ariaLabel="Direct Message Recipient"
                          value={staffDmRecipientId}
                          onChange={setStaffDmRecipientId}
                          searchPlaceholder="Search teacher, coordinator, manager, or admin..."
                          options={[
                            { value: '', label: '-- Select Recipient --' },
                            { value: 'admin', label: 'Academy Administrator (Admin)' },
                            ...teachers.map((t) => ({
                              value: t.id,
                              label: `${t.fullName} (Teacher)`,
                              sublabel: t.email,
                            })),
                            ...coordinators
                              .filter((c) => c.id !== user.id)
                              .map((c) => ({
                                value: c.id,
                                label: `${c.fullName} (Coordinator)`,
                                sublabel: c.email,
                              })),
                          ]}
                        />
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={staffDmBody}
                            onChange={(e) => setStaffDmBody(e.target.value)}
                            placeholder="Write direct message..."
                            className="flex-1 px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-white"
                          />
                          <button
                            type="submit"
                            disabled={
                              isSendingStaffDm || !staffDmRecipientId || !staffDmBody.trim()
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
                          >
                            <Send className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isSendingStaffDm ? 'Sending...' : 'Send Message'}</span>
                          </button>
                        </div>
                      </form>

                      <input
                        type="search"
                        value={staffDmSearch}
                        onChange={(e) => setStaffDmSearch(e.target.value)}
                        placeholder="Filter messages by teacher, student, parent, or keyword..."
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />

                      {(() => {
                        const q = staffDmSearch.trim().toLowerCase();
                        const filteredDms = directMessages.filter(
                          (dm) =>
                            !q ||
                            dm.senderName.toLowerCase().includes(q) ||
                            dm.recipientName.toLowerCase().includes(q) ||
                            (dm.studentName || '').toLowerCase().includes(q) ||
                            dm.body.toLowerCase().includes(q)
                        );
                        if (filteredDms.length === 0) {
                          return (
                            <p className="text-sm text-[var(--muted-foreground)]">
                              No direct messages match your filter.
                            </p>
                          );
                        }
                        return (
                          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                            {filteredDms.map((dm) => (
                              <div
                                key={dm.id}
                                className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5 text-xs space-y-1"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="font-bold text-[var(--foreground)]">
                                    {dm.senderName}{' '}
                                    <span className="text-[11px] text-[#8C6218]">
                                      ({dm.senderRole})
                                    </span>{' '}
                                    → {dm.recipientName}{' '}
                                    <span className="text-[11px] text-[var(--muted-foreground)]">
                                      ({dm.recipientRole})
                                    </span>
                                  </p>
                                  <span className="text-[11px] text-[var(--muted-foreground)] tabular-nums">
                                    {new Date(dm.createdAt).toLocaleString()}
                                  </span>
                                </div>
                                {dm.studentName && (
                                  <p className="text-[11px] text-[var(--primary)] font-semibold">
                                    Student Context: {dm.studentName}
                                  </p>
                                )}
                                <p className="text-xs text-[var(--foreground)] whitespace-pre-line">
                                  {dm.body}
                                </p>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <>
                      {parentMessages.length === 0 ? (
                        <p className="text-sm text-[var(--muted-foreground)]">
                          No parent inquiries submitted yet.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {parentMessages.map((pm) => (
                            <div
                              key={pm.id}
                              className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div>
                                  <span className="font-bold text-[var(--foreground)] text-sm">
                                    {pm.subject}
                                  </span>
                                  <p className="text-[var(--muted-foreground)]">
                                    From: {pm.parentName} ({pm.parentEmail})
                                    {pm.studentName ? ` · Student: ${pm.studentName}` : ''}
                                  </p>
                                </div>
                                <span
                                  className={`px-2.5 py-0.5 rounded font-semibold ${
                                    pm.status === 'Resolved'
                                      ? 'bg-[var(--primary-tint)] text-[var(--primary)]'
                                      : pm.status === 'Replied'
                                        ? 'bg-[#FFF5DF] text-[#8C6218]'
                                        : 'bg-amber-50 text-amber-800'
                                  }`}
                                >
                                  {pm.status}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--foreground)] whitespace-pre-line">
                                {pm.message}
                              </p>
                              {pm.replies.length > 0 && (
                                <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                                  {pm.replies.map((rep) => (
                                    <div
                                      key={rep.id}
                                      className="rounded-lg bg-white border border-[#BFE0D0] px-3 py-2 text-xs"
                                    >
                                      <span className="font-bold text-[var(--primary)]">
                                        {rep.senderName} ({rep.senderRole}):
                                      </span>{' '}
                                      <span>{rep.body}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                                <input
                                  type="text"
                                  value={replyDrafts[pm.id] || ''}
                                  onChange={(e) =>
                                    setReplyDrafts((prev) => ({ ...prev, [pm.id]: e.target.value }))
                                  }
                                  placeholder="Write reply to Parent..."
                                  className="flex-1 px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-white"
                                />
                                <button
                                  type="button"
                                  disabled={replySavingId === pm.id}
                                  onClick={() => void handleReplyParentMessage(pm.id, false)}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[var(--primary)] rounded-xl cursor-pointer"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Send Reply</span>
                                </button>
                                {pm.status !== 'Resolved' && (
                                  <button
                                    type="button"
                                    disabled={replySavingId === pm.id}
                                    onClick={() => void handleReplyParentMessage(pm.id, true)}
                                    className="px-3.5 py-2 text-xs font-semibold text-[#8C6218] border border-[#C28E2B]/40 bg-white rounded-xl cursor-pointer"
                                  >
                                    Mark Resolved
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

            {/* STAFF SUPERVISION & DUTY ACCOUNTABILITY */}
            {activeTab === 'supervision' &&
              (perms.view_supervision || perms.send_duty_reminders) && (() => {
                const todayIso = getLocalTodayIso();
                const todayWeekday = getWeekdayShort(todayIso);
                const supervisedTeachers =
                  user.role === 'manager'
                    ? teachers
                    : teachers.filter((t) => t.assignedCoordinatorId === user.id);
                return (
                  <div className="space-y-6">
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                        <div>
                          <p className="text-xs font-semibold text-[#8C6218]">
                            Live Accountability &amp; Duty Compliance
                          </p>
                          <h2 className="text-xl font-bold text-[var(--foreground)]">
                            Staff Supervision ({supervisedTeachers.length} Teachers)
                          </h2>
                        </div>
                        <span className="text-xs font-semibold px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700">
                          {supervisedTeachers.filter((t) => isUserOnline(t.lastSeenAt)).length} Online
                          Now
                        </span>
                      </div>

                      <div className="divide-y divide-[var(--border)]">
                        {supervisedTeachers.map((t) => {
                          const online = isUserOnline(t.lastSeenAt);
                          const todaySlots = schedules.filter(
                            (s) =>
                              s.teacherId === t.id &&
                              s.active !== false &&
                              s.daysOfWeek.some(
                                (d) =>
                                  d.trim().slice(0, 3).toLowerCase() ===
                                  todayWeekday.toLowerCase()
                              )
                          );
                          const loggedToday = todaySlots.filter((s) =>
                            lessonLogs.some(
                              (l) =>
                                l.teacherId === t.id &&
                                l.studentId === s.studentId &&
                                l.date === todayIso
                            )
                          ).length;
                          const missedToday = Math.max(0, todaySlots.length - loggedToday);
                          const pendingHomework = lessonLogs.filter(
                            (l) =>
                              l.teacherId === t.id &&
                              Boolean(l.homework && l.homework.trim()) &&
                              !l.homeworkCompleted
                          ).length;
                          return (
                            <div
                              key={t.id}
                              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full ${
                                      online ? 'bg-emerald-500' : 'bg-slate-300'
                                    }`}
                                  />
                                  <p className="text-sm font-bold text-[var(--foreground)]">
                                    {t.fullName}
                                  </p>
                                  <span
                                    className={`px-2 py-0.5 text-[11px] font-semibold rounded ${
                                      online
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {online ? 'Online Now' : 'Offline'}
                                  </span>
                                  {missedToday > 0 && (
                                    <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-red-50 text-red-700">
                                      {missedToday} Attendance Unmarked Today
                                    </span>
                                  )}
                                  {pendingHomework > 0 && (
                                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-amber-50 text-amber-800">
                                      {pendingHomework} Pending Homework
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[var(--muted-foreground)]">
                                  Today&apos;s Scheduled: {todaySlots.length} · Logged Attendance:{' '}
                                  {loggedToday} · {t.timezone || t.country || 'Pakistan'}
                                </p>
                              </div>
                              {perms.send_duty_reminders && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDutyReminderModal({
                                      recipient: t,
                                      category: missedToday > 0 ? 'attendance' : 'general',
                                      message:
                                        missedToday > 0
                                          ? `Assalamu Alaikum ${t.fullName}, please update today's unmarked class attendance log (${missedToday} pending).`
                                          : `Assalamu Alaikum ${t.fullName}, kindly review pending student homework and portal check-in.`,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#C28E2B] hover:bg-[#9E6E19] rounded-xl cursor-pointer self-start sm:self-auto"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Send Duty Reminder</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {supervisionReminders.length > 0 && (
                      <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-3">
                        <h3 className="text-base font-bold text-[var(--foreground)]">
                          Dispatched Duty Reminders ({supervisionReminders.length})
                        </h3>
                        <div className="divide-y divide-[var(--border)]">
                          {supervisionReminders.slice(0, 15).map((sr) => (
                            <div key={sr.id} className="py-2.5 text-xs flex flex-wrap justify-between gap-2">
                              <div>
                                <span className="font-bold text-[var(--primary)]">
                                  {sr.recipientName}
                                </span>{' '}
                                <span className="px-1.5 py-0.5 rounded bg-[var(--secondary)] text-[10px] font-semibold uppercase">
                                  {sr.category}
                                </span>
                                <p className="text-[var(--foreground)] mt-0.5">{sr.message}</p>
                              </div>
                              <span className="text-[11px] text-[var(--muted-foreground)] tabular-nums">
                                By {sr.senderName} · {new Date(sr.createdAt).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

            {/* FEE STATUS LEDGER (ACCOUNTANT / AUTHORIZED ONLY — NEVER MANAGER) */}
            {activeTab === 'fees' && user.role !== 'manager' && perms.view_fees && (
              <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                  <div>
                    <p className="text-xs font-semibold text-[#8C6218]">Tuition Collection Ledger</p>
                    <h2 className="text-xl font-bold text-[var(--foreground)]">
                      Monthly Student Fee Status ({feeMonthKey})
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-48">
                      <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={feeSearch}
                        onChange={(e) => {
                          setFeeSearch(e.target.value);
                          setFeesPage(1);
                        }}
                        placeholder="Filter student..."
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                    </div>
                    <div className="w-36">
                      <SearchableSelect
                        value={feeStatusFilter}
                        onChange={(v) => {
                          setFeeStatusFilter(v);
                          setFeesPage(1);
                        }}
                        options={[
                          { value: 'all', label: 'All Statuses' },
                          { value: 'Paid', label: 'Paid' },
                          { value: 'Unpaid · Due', label: 'Unpaid · Due' },
                          { value: 'Overdue', label: 'Overdue' },
                          { value: 'Pending Verification', label: 'Pending' },
                          { value: 'Waived', label: 'Waived' },
                          { value: 'Off', label: 'Off (No Classes)' },
                        ]}
                        searchPlaceholder="Status..."
                      />
                    </div>
                    <input
                      type="month"
                      value={feeMonthKey}
                      onChange={(e) => {
                        setFeeMonthKey(e.target.value);
                        setFeesPage(1);
                      }}
                      className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                    />
                  </div>
                </div>
                {(() => {
                  const filteredFeeStudents = activeStudents.filter((st) => {
                    const rec = feeLedger.find(
                      (r) => r.studentId === st.id && r.monthKey === feeMonthKey
                    );
                    const hrsInfo = computeStudentMonthHours(st.id, feeMonthKey);
                    const statusLabel: FeeLedgerStatus = rec
                      ? rec.status
                      : hrsInfo.isOff
                        ? 'Off'
                        : 'Unpaid · Due';
                    if (feeStatusFilter !== 'all' && statusLabel !== feeStatusFilter) return false;
                    const q = feeSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      st.fullName.toLowerCase().includes(q) || st.email.toLowerCase().includes(q)
                    );
                  });
                  return (
                    <>
                      <div className="divide-y divide-[var(--border)]">
                        {filteredFeeStudents
                          .slice((feesPage - 1) * 20, feesPage * 20)
                          .map((st) => {
                            const rec = feeLedger.find(
                              (r) => r.studentId === st.id && r.monthKey === feeMonthKey
                            );
                            const hrsInfo = computeStudentMonthHours(st.id, feeMonthKey);
                            const statusLabel: FeeLedgerStatus = rec
                              ? rec.status
                              : hrsInfo.isOff
                                ? 'Off'
                                : 'Unpaid · Due';
                            const expectedUsd =
                              statusLabel === 'Off'
                                ? 0
                                : rec?.amountUsd || st.customMonthlyFeeUsd || 45;
                            const curCode = st.tuitionCurrency || inferCurrencyForCountry(st.country);
                            const curOpt = findCurrencyOption(curCode);
                            const expectedLocal =
                              statusLabel === 'Off'
                                ? 0
                                : st.customMonthlyFeeLocal && st.customMonthlyFeeLocal > 0
                                  ? st.customMonthlyFeeLocal
                                  : convertUsdToCurrency(expectedUsd, curCode);
                            return (
                              <div
                                key={st.id}
                                className="py-4 space-y-2.5"
                              >
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => setQuickStudentModal(st)}
                                    className="text-sm font-bold text-[var(--primary)] hover:underline cursor-pointer text-left"
                                  >
                                    {st.fullName}
                                  </button>
                                  <p className="text-xs text-[var(--muted-foreground)] tabular-nums break-words">
                                    {statusLabel === 'Off'
                                      ? `${curOpt.symbol}0 ${curOpt.code} · Off Month (0 classes attended)`
                                      : `${curOpt.symbol}${expectedLocal.toLocaleString()} ${curOpt.code} · ${st.tuitionPlanName || st.courseTitle || 'Monthly Tuition'} (${hrsInfo.attendedCount} classes · ${hrsInfo.attendedMinutes}m)`}
                                    {st.applySiblingDiscount && statusLabel !== 'Off'
                                      ? ' · Sibling Discount'
                                      : ''}{' '}
                                    ·{' '}
                                    {rec?.paidAt
                                      ? `Submitted ${new Date(rec.paidAt).toLocaleDateString()}`
                                      : statusLabel}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <span
                                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${
                                      statusLabel === 'Paid'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : statusLabel === 'Pending Verification'
                                          ? 'bg-[#FFF5DF] text-[#8C6218]'
                                          : statusLabel === 'Off' || statusLabel === 'Waived'
                                            ? 'bg-slate-100 text-slate-600'
                                            : 'bg-red-50 text-red-700'
                                    }`}
                                  >
                                    {statusLabel}
                                  </span>
                                  {perms.send_fee_reminders &&
                                    statusLabel !== 'Paid' &&
                                    statusLabel !== 'Waived' &&
                                    statusLabel !== 'Off' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setFeeReminderModal({
                                            student: st,
                                            monthKey: feeMonthKey,
                                            amountUsd: expectedUsd,
                                            tone: statusLabel === 'Overdue' ? 'urgent' : 'friendly',
                                            customNote: '',
                                          })
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#8C6218] bg-[#FFF5DF] border border-[#C28E2B]/40 rounded-lg cursor-pointer whitespace-nowrap"
                                      >
                                        <Mail className="w-3.5 h-3.5" />
                                        <span>Remind</span>
                                      </button>
                                    )}
                                  {perms.manage_invoices && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        selectStudentForStaffInvoice(st, feeMonthKey);
                                        setCreateInvoiceModal(true);
                                      }}
                                      className="px-2.5 py-1.5 text-xs font-bold text-white bg-[#0070BA] rounded-lg cursor-pointer whitespace-nowrap"
                                    >
                                      Invoice
                                    </button>
                                  )}
                                  {perms.manage_fees && (
                                    <div className="w-full sm:w-44 sm:ml-auto">
                                      <SearchableSelect
                                        value={statusLabel}
                                        onChange={(val) =>
                                          void handleMarkFeeStatus(st.id, val as FeeLedgerStatus)
                                        }
                                        options={[
                                          { value: 'Paid', label: 'Mark Paid' },
                                          { value: 'Unpaid · Due', label: 'Mark Unpaid' },
                                          { value: 'Overdue', label: 'Mark Overdue' },
                                          { value: 'Pending Verification', label: 'Pending Verification' },
                                          { value: 'Waived', label: 'Waived' },
                                          { value: 'Off', label: 'Off (No Classes)' },
                                        ]}
                                        searchPlaceholder="Status..."
                                      />
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                      {filteredFeeStudents.length > 0 && (
                        <PaginationBar
                          currentPage={feesPage}
                          totalItems={filteredFeeStudents.length}
                          pageSize={20}
                          onPageChange={setFeesPage}
                        />
                      )}
                    </>
                  );
                })()}
              </div>
            )}

            {/* INVOICES & PAYPAL BILLING */}
            {activeTab === 'invoices' && (perms.view_invoices || perms.manage_invoices) && (() => {
              const filteredInvoices = invoices.filter((inv) => {
                if (invoiceStatusFilter !== 'all' && inv.status !== invoiceStatusFilter) return false;
                const q = invoiceSearchQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                  inv.invoiceNumber.toLowerCase().includes(q) ||
                  inv.studentName.toLowerCase().includes(q) ||
                  inv.recipientName.toLowerCase().includes(q) ||
                  inv.recipientEmail.toLowerCase().includes(q)
                );
              });
              return (
                <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                    <div>
                      <p className="text-xs font-semibold text-[#8C6218]">
                        PayPal &amp; Multi-Month Family Invoicing
                      </p>
                      <h2 className="text-xl font-bold text-[var(--foreground)]">
                        Invoices ({filteredInvoices.length})
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative w-full sm:w-48">
                        <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="search"
                          value={invoiceSearchQuery}
                          onChange={(e) => {
                            setInvoiceSearchQuery(e.target.value);
                            setInvoicesPage(1);
                          }}
                          placeholder="Invoice #, student..."
                          className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div className="w-full sm:w-36">
                        <SearchableSelect
                          value={invoiceStatusFilter}
                          onChange={(v) => {
                            setInvoiceStatusFilter(v);
                            setInvoicesPage(1);
                          }}
                          options={[
                            { value: 'all', label: 'All Statuses' },
                            { value: 'Draft', label: 'Draft' },
                            { value: 'Sent · Due', label: 'Sent · Due' },
                            { value: 'Paid', label: 'Paid' },
                            { value: 'Overdue', label: 'Overdue' },
                            { value: 'Cancelled', label: 'Cancelled' },
                          ]}
                          searchPlaceholder="Status..."
                        />
                      </div>
                      {perms.manage_invoices && (
                        <button
                          type="button"
                          onClick={() => {
                            const target =
                              activeStudents.find((s) => s.id === invStudentId) || activeStudents[0];
                            if (target) {
                              selectStudentForStaffInvoice(target);
                            }
                            setCreateInvoiceModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0070BA] hover:bg-[#005EA6] rounded-xl cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Generate Invoice</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {filteredInvoices.length === 0 ? (
                    <p className="text-sm text-[var(--muted-foreground)]">
                      No invoices match this filter.
                    </p>
                  ) : (
                    <>
                      <div className="divide-y divide-[var(--border)]">
                        {filteredInvoices
                          .slice((invoicesPage - 1) * 15, invoicesPage * 15)
                          .map((inv) => {
                            const payLinkUrl =
                              typeof window !== 'undefined'
                                ? `${window.location.origin}/#invoice/${encodeURIComponent(inv.id)}`
                                : `/#invoice/${encodeURIComponent(inv.id)}`;
                            const curOpt = findCurrencyOption(inv.currency || 'USD');
                            const primaryTotalLabel =
                              inv.currency &&
                              inv.currency !== 'USD' &&
                              inv.finalAmountLocal !== undefined
                                ? `${curOpt.symbol}${inv.finalAmountLocal.toLocaleString()} ${inv.currency}`
                                : `$${inv.finalAmountUsd} USD`;
                            const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
                              `Assalamu Alaikum ${inv.recipientName}, here is your Alfurqan Academy Tuition Invoice (${inv.invoiceNumber}) for ${inv.studentName} (${primaryTotalLabel}). View, download PDF, or pay online via PayPal / optional Sadaqah donation here: ${payLinkUrl}`
                            )}`;
                            return (
                              <div
                                key={inv.id}
                                className="py-4 space-y-2.5"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-xs font-extrabold text-[#0070BA] font-mono">
                                        {inv.invoiceNumber}
                                      </span>
                                      <span className="text-sm font-bold text-[var(--foreground)] break-words">
                                        {inv.studentName}
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 text-[11px] font-bold rounded ${
                                          inv.status === 'Paid'
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : inv.status === 'Overdue'
                                              ? 'bg-red-50 text-red-700'
                                              : 'bg-[#FFF5DF] text-[#8C6218]'
                                        }`}
                                      >
                                        {inv.status}
                                      </span>
                                    </div>
                                    <p className="text-xs text-[var(--muted-foreground)] mt-0.5 break-words">
                                      Bill To: {inv.recipientName} ({inv.recipientEmail}) · Period:{' '}
                                      {inv.billingMonth} · Due: {inv.dueDate}
                                    </p>
                                  </div>
                                  <span className="text-base font-extrabold text-[var(--primary)] tabular-nums shrink-0">
                                    {primaryTotalLabel}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(payLinkUrl).catch(() => {});
                                      setStatusMessage(
                                        `Copied payment link for ${inv.invoiceNumber}.`
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0070BA] border border-[#0070BA]/30 bg-[#F0F7FF] rounded-lg cursor-pointer whitespace-nowrap"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy Link</span>
                                  </button>
                                  <a
                                    href={whatsappShareHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 border border-emerald-300 bg-emerald-50 rounded-lg whitespace-nowrap"
                                  >
                                    <span>WhatsApp</span>
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => setActiveInvoiceModal(inv)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 bg-[var(--primary-tint)] rounded-lg cursor-pointer whitespace-nowrap"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>View / PDF</span>
                                  </button>
                                  {perms.manage_invoices && inv.status !== 'Paid' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => void handleSendInvoiceEmail(inv.id)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#8C6218] border border-[#C28E2B]/40 bg-[#FFFDF7] rounded-lg cursor-pointer whitespace-nowrap"
                                      >
                                        <Send className="w-3.5 h-3.5" />
                                        <span>Email</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleUpdateInvoiceStatus(inv.id, 'Paid')}
                                        className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer whitespace-nowrap"
                                      >
                                        Mark Paid
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                      <PaginationBar
                        currentPage={invoicesPage}
                        totalItems={filteredInvoices.length}
                        pageSize={15}
                        onPageChange={setInvoicesPage}
                      />
                    </>
                  )}
                </div>
              );
            })()}

            {/* TEACHER SALARIES (PKR PAYROLL) */}
            {activeTab === 'salaries' && (perms.view_salaries || perms.manage_salaries) && (() => {
              const rows = teachers.map((t) => {
                const ratePkr =
                  typeof t.hourlyRatePkr === 'number' ? t.hourlyRatePkr : DEFAULT_TEACHER_RATE_PKR;
                const monthLogs = lessonLogs.filter(
                  (l) =>
                    l.teacherId === t.id &&
                    l.date.startsWith(salaryMonthKey) &&
                    (l.attendance === 'Present' ||
                      l.attendance === 'Late' ||
                      l.attendance === 'Make-Up')
                );
                const totalMins = monthLogs.reduce((sum, l) => {
                  const sch = schedules.find(
                    (s) => s.teacherId === t.id && s.studentId === l.studentId
                  );
                  return sum + (sch?.durationMinutes || 30);
                }, 0);
                const loggedHours = Math.round((totalMins / 60) * 10) / 10;
                const autoTotalPkr = Math.round(loggedHours * ratePkr);
                const saved = teacherSalaries.find(
                  (sr) => sr.teacherId === t.id && sr.monthKey === salaryMonthKey
                );
                return {
                  teacher: t,
                  ratePkr,
                  attendedSessions: saved?.attendedSessions ?? monthLogs.length,
                  loggedHours: saved?.loggedHours ?? loggedHours,
                  autoTotalPkr,
                  saved,
                  finalTotalPkr: saved?.totalSalaryPkr ?? autoTotalPkr,
                  status: saved?.status || ('Unpaid' as TeacherSalaryStatus),
                };
              });
              const totalPayroll = rows.reduce((s, r) => s + r.finalTotalPkr, 0);
              const totalPaid = rows
                .filter((r) => r.status === 'Paid')
                .reduce((s, r) => s + r.finalTotalPkr, 0);
              return (
                <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                    <div>
                      <p className="text-xs font-semibold text-[#8C6218]">
                        PKR Faculty Payroll · 6 hrs/week (~24 hrs/mo) @ Rs. 1,000/hr = Rs. 24,000/mo
                      </p>
                      <h2 className="text-xl font-bold text-[var(--foreground)]">
                        Teacher Salaries ({salaryMonthKey})
                      </h2>
                    </div>
                    <input
                      type="month"
                      value={salaryMonthKey}
                      onChange={(e) => setSalaryMonthKey(e.target.value)}
                      className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4">
                      <p className="text-xs text-[var(--muted-foreground)]">Total Monthly Payroll</p>
                      <p className="text-xl font-extrabold text-[var(--foreground)] tabular-nums">
                        Rs. {totalPayroll.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                      <p className="text-xs text-emerald-800">Paid Out</p>
                      <p className="text-xl font-extrabold text-emerald-700 tabular-nums">
                        Rs. {totalPaid.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-[#FFFDF7] p-4">
                      <p className="text-xs text-[#8C6218]">Pending / Unpaid</p>
                      <p className="text-xl font-extrabold text-[#B42318] tabular-nums">
                        Rs. {Math.max(0, totalPayroll - totalPaid).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-[var(--border)]">
                    {rows.map((r) => (
                      <div
                        key={r.teacher.id}
                        className="py-4 space-y-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-[var(--foreground)]">
                              {r.teacher.fullName}
                            </p>
                            <span
                              className={`px-2 py-0.5 text-[11px] font-bold rounded ${
                                r.status === 'Paid'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--muted-foreground)] tabular-nums break-words">
                            {r.attendedSessions} sessions · {r.loggedHours} hrs @ Rs.{' '}
                            {r.ratePkr.toLocaleString()}/hr = Auto Rs.{' '}
                            {r.autoTotalPkr.toLocaleString()}
                            {r.saved?.paidAt
                              ? ` · Paid ${new Date(r.saved.paidAt).toLocaleDateString()}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {perms.manage_salaries && (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={50000}
                                value={salaryRateDrafts[r.teacher.id] ?? String(r.ratePkr)}
                                onChange={(e) =>
                                  setSalaryRateDrafts((prev) => ({
                                    ...prev,
                                    [r.teacher.id]: e.target.value,
                                  }))
                                }
                                className="w-24 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-[var(--background)] tabular-nums"
                                aria-label={`Hourly rate PKR for ${r.teacher.fullName}`}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  void handleSaveTeacherRate(
                                    r.teacher.id,
                                    Number(salaryRateDrafts[r.teacher.id] ?? r.ratePkr)
                                  )
                                }
                                className="px-2.5 py-1.5 text-xs font-semibold border border-[var(--border)] rounded-lg hover:bg-[var(--secondary)] cursor-pointer"
                              >
                                Save Rate
                              </button>
                            </div>
                          )}
                          <span className="text-sm font-extrabold text-[var(--primary)] tabular-nums mx-1">
                            Rs. {r.finalTotalPkr.toLocaleString()}
                          </span>
                          {perms.manage_salaries && (
                            <button
                              type="button"
                              onClick={() =>
                                setPayoutModal({
                                  teacher: r.teacher,
                                  monthKey: salaryMonthKey,
                                  attendedSessions: r.attendedSessions,
                                  loggedHours: r.loggedHours,
                                  hourlyRatePkr: r.ratePkr,
                                  autoTotalPkr: r.autoTotalPkr,
                                  bonusPkr: r.saved?.bonusPkr ?? 0,
                                  deductionPkr: r.saved?.deductionPkr ?? 0,
                                  overrideTotalPkr: '',
                                  status: r.status === 'Paid' ? 'Paid' : 'Paid',
                                  paymentMethod:
                                    r.saved?.paymentMethod || 'Bank Transfer / JazzCash / EasyPaisa',
                                  referenceNote: r.saved?.referenceNote || '',
                                  paidAt: getLocalTodayIso(),
                                })
                              }
                              className="px-3 py-1.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer"
                            >
                              {r.status === 'Paid' ? 'Update Payout' : 'Pay Salary'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* P&L FINANCE STATEMENTS */}
            {activeTab === 'finance' && (perms.view_finance || perms.manage_finance) && (() => {
              const filteredTxns = financeTransactions.filter((t) =>
                financeTypeFilter === 'all' ? true : t.type === financeTypeFilter
              );
              const totalIncomePkr = financeTransactions
                .filter((t) => t.type === 'income')
                .reduce((s, t) => s + t.amountPkr, 0);
              const totalExpensePkr = financeTransactions
                .filter((t) => t.type === 'expense')
                .reduce((s, t) => s + t.amountPkr, 0);
              const netPkr = totalIncomePkr - totalExpensePkr;
              const usdRate = financeFxRates?.USD || 278;
              return (
                <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                    <div>
                      <p className="text-xs font-semibold text-[#8C6218]">
                        Multi-Currency Cash Flow · 1 USD ≈ Rs. {usdRate} PKR
                      </p>
                      <h2 className="text-xl font-bold text-[var(--foreground)]">
                        Profit &amp; Loss Statements ({filteredTxns.length})
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(['all', 'income', 'expense'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setFinanceTypeFilter(t);
                            setFinancePage(1);
                          }}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border capitalize cursor-pointer ${
                            financeTypeFilter === t
                              ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                              : 'bg-white text-[var(--foreground)] border-[var(--border)]'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                      {perms.manage_finance && (
                        <button
                          type="button"
                          onClick={() => setRecordTxnModal(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Record Entry</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                      <p className="text-xs text-emerald-800">Total Revenue (PKR)</p>
                      <p className="text-xl font-extrabold text-emerald-700 tabular-nums">
                        Rs. {totalIncomePkr.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
                      <p className="text-xs text-red-800">Total Expenses (PKR)</p>
                      <p className="text-xl font-extrabold text-red-700 tabular-nums">
                        Rs. {totalExpensePkr.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4">
                      <p className="text-xs text-[var(--muted-foreground)]">Net Profit / Balance</p>
                      <p className="text-xl font-extrabold text-[var(--primary)] tabular-nums">
                        Rs. {netPkr.toLocaleString()}{' '}
                        <span className="text-xs font-semibold text-[#8C6218]">
                          (${Math.round(netPkr / usdRate).toLocaleString()} USD)
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-[var(--border)]">
                    {filteredTxns
                      .slice((financePage - 1) * 20, financePage * 20)
                      .map((tx) => (
                      <div
                        key={tx.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded ${
                                tx.type === 'income'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-red-50 text-red-700'
                              }`}
                            >
                              {tx.type}
                            </span>
                            <span className="text-sm font-bold text-[var(--foreground)]">
                              {tx.title}
                            </span>
                            <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--secondary)] text-[var(--primary)] font-semibold">
                              {tx.category}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--muted-foreground)] mt-0.5 tabular-nums">
                            {tx.date} · {tx.originalAmount} {tx.originalCurrency}
                            {tx.notes ? ` · ${tx.notes}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={`text-sm font-extrabold tabular-nums ${
                              tx.type === 'income' ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : '-'}Rs. {tx.amountPkr.toLocaleString()}
                          </span>
                          {perms.manage_finance && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteTransaction(tx.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                              aria-label="Delete transaction"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  {filteredTxns.length > 0 && (
                    <PaginationBar
                      currentPage={financePage}
                      totalItems={filteredTxns.length}
                      pageSize={20}
                      onPageChange={setFinancePage}
                    />
                  )}
                </div>
              );
            })()}

            {/* VIRTUAL CLASSROOMS & LIVE CLASSES MONITOR */}
            {activeTab === 'virtual-classrooms' &&
              (perms.view_virtual_classrooms ||
                perms.view_classes_monitor ||
                perms.monitor_attendance) &&
              (() => {
              const rq = roomSearch.trim().toLowerCase();
              const filteredRoomStudents = students.filter(
                (st) =>
                  !rq ||
                  st.fullName.toLowerCase().includes(rq) ||
                  (st.permanentMeetingCode || '').toLowerCase().includes(rq) ||
                  (st.courseTitle || '').toLowerCase().includes(rq)
              );
              const todayIso = getLocalTodayIso();
              const tomorrowIso = addDaysToIso(todayIso, 1);
              const teachersWithOpenRooms = teachers.filter(
                (t) => t.allowPersonalMeetingLink !== false && t.personalMeetingCode
              );
              const monitorDateLabel = formatReadableDateLabel(monitorDate);
              return (
                <div className="space-y-4">
                  {/* Real-time Voice Translation & AI Voice Blueprint Oversight */}
                  {token && (perms.view_virtual_classrooms || perms.view_classes_monitor) && (
                    <TranslationAuditOverviewCard authToken={token} />
                  )}

                  {/* Live Rooms Active Now */}
                  {liveRooms.length > 0 && (
                    <div id="staff-vc-live" className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/40 p-5 space-y-3 scroll-mt-16">
                      <button
                        type="button"
                        onClick={() =>
                          setVcSectionsOpen((prev) => ({ ...prev, live: !prev.live }))
                        }
                        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
                          <div>
                            <h2 className="text-base font-bold text-emerald-950">
                              Live Virtual Classrooms Active Right Now ({liveRooms.length})
                            </h2>
                            <p className="text-[11px] text-emerald-800">
                              Real-time monitoring &amp; auto-recorded attendance
                            </p>
                          </div>
                        </div>
                        <span className="p-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-900 shrink-0">
                          {vcSectionsOpen.live ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </span>
                      </button>

                      {vcSectionsOpen.live && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                          {liveRooms.map((lr) => (
                            <div
                              key={lr.roomCode}
                              className="rounded-xl border border-emerald-200 bg-white p-3.5 flex items-center justify-between gap-3"
                            >
                              <div>
                                <p className="text-sm font-bold text-[var(--foreground)] font-mono">
                                  {lr.roomCode}
                                </p>
                                <p className="text-xs text-emerald-700 font-semibold">
                                  {lr.participantCount} active participant
                                  {lr.participantCount === 1 ? '' : 's'} · Auto-recording attendance &amp; duration
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <StaffCopyLinkButton roomCode={lr.roomCode} label="Copy" />
                                {perms.join_virtual_classrooms && (
                                  <StaffClassroomLaunchLink
                                    href={`#classroom/${lr.roomCode}`}
                                    label="Monitor Live"
                                    onNavigate={onNavigate}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
                                  />
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Meeting Link Generator (Collapsible) */}
                  {perms.view_virtual_classrooms && perms.create_meeting_links ? (
                    <div id="staff-vc-generator" className="rounded-2xl border border-[#C28E2B]/40 bg-white p-5 sm:p-6 space-y-4 shadow-xs scroll-mt-16">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setVcSectionsOpen((prev) => ({
                              ...prev,
                              generator: !prev.generator,
                            }))
                          }
                          className="flex items-center gap-2.5 text-left cursor-pointer"
                        >
                          <span className="p-1.5 rounded-lg bg-[#FFF5DF] border border-[#C28E2B]/40 text-[#8C6218]">
                            {vcSectionsOpen.generator ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-[#8C6218]">
                              Instant Meeting Link Generator
                            </p>
                            <h2 className="text-lg font-bold text-[var(--foreground)]">
                              Create New Virtual Meeting Room
                            </h2>
                          </div>
                        </button>
                        <span className="text-xs px-2.5 py-1 rounded-lg bg-[var(--primary-tint)] text-[var(--primary)] font-semibold">
                          Direct-Join · Alfurqan Live Studio
                        </span>
                      </div>

                      {vcSectionsOpen.generator && (
                        <form onSubmit={handleCreateStaffClassroom} className="space-y-4 pt-2 border-t border-[var(--border)]">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-xs font-semibold mb-1">
                                Meeting / Class Title
                              </label>
                              <input
                                type="text"
                                value={newRoomTitle}
                                onChange={(e) => setNewRoomTitle(e.target.value)}
                                placeholder="e.g., Trial Assessment · Parent Meeting"
                                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold mb-1">
                                Link Student (optional)
                              </label>
                              <SearchableSelect
                                value={newRoomStudentId}
                                onChange={setNewRoomStudentId}
                                options={[
                                  { value: '', label: 'General / Any Student' },
                                  ...students.map((st) => ({ value: st.id, label: st.fullName })),
                                ]}
                                searchPlaceholder="Choose student..."
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold mb-1">
                                Assign Teacher (optional)
                              </label>
                              <SearchableSelect
                                value={newRoomTeacherId}
                                onChange={setNewRoomTeacherId}
                                options={[
                                  { value: '', label: 'Any Teacher / Staff' },
                                  ...teachers.map((t) => ({ value: t.id, label: t.fullName })),
                                ]}
                                searchPlaceholder="Choose teacher..."
                              />
                            </div>
                          </div>
                          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[var(--border)] bg-[var(--background)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={newRoomAllowDirectGuestJoin}
                              onChange={(e) => setNewRoomAllowDirectGuestJoin(e.target.checked)}
                              className="mt-0.5 w-4 h-4 accent-[#0B3B2E] cursor-pointer"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[var(--foreground)]">
                                Open Direct Link (No Academy Account Required)
                              </p>
                              <p className="text-[11px] text-[var(--muted-foreground)]">
                                Anyone receiving this link can enter their name and join directly without logging in.
                              </p>
                            </div>
                          </label>
                          <div className="flex justify-end">
                            <button
                              type="submit"
                              disabled={isCreatingRoom}
                              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="w-4 h-4" />
                              <span>
                                {isCreatingRoom ? 'Generating Link...' : 'Generate Meeting Link'}
                              </span>
                            </button>
                          </div>

                          {lastGeneratedRoom && (
                            <div className="rounded-xl border border-[#C28E2B]/50 bg-[#FFFDF7] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6218]">
                                  Meeting Link Ready · {lastGeneratedRoom.title}
                                  {lastGeneratedRoom.allowDirectGuestJoin
                                    ? ' · Open Guest Access (No Login)'
                                    : ''}
                                </p>
                                <p className="text-xs font-mono text-[var(--foreground)] truncate">
                                  {buildShareableClassroomUrl(lastGeneratedRoom.roomCode)}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <StaffCopyLinkButton roomCode={lastGeneratedRoom.roomCode} label="Copy Link" />
                                {perms.join_virtual_classrooms && (
                                  <StaffClassroomLaunchLink
                                    href={`#classroom/${lastGeneratedRoom.roomCode}`}
                                    label="Launch Meeting"
                                    onNavigate={onNavigate}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl whitespace-nowrap"
                                  />
                                )}
                              </div>
                            </div>
                          )}
                        </form>
                      )}
                    </div>
                  ) : perms.view_virtual_classrooms ? (
                    <div className="rounded-xl border border-[var(--border)] bg-white p-4 text-xs text-[var(--muted-foreground)] flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#8C6218] shrink-0" />
                      <span>
                        Creating custom ad-hoc meeting links is managed by Admin permissions. You can still view and supervise student permanent rooms below.
                      </span>
                    </div>
                  ) : null}

                  {/* Virtual Classes Monitor (Collapsible) */}
                  {(perms.view_classes_monitor || perms.monitor_attendance) && (
                    <div id="staff-vc-monitor" className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4 scroll-mt-16">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setVcSectionsOpen((prev) => ({
                              ...prev,
                              monitor: !prev.monitor,
                            }))
                          }
                          className="flex items-center gap-2.5 text-left cursor-pointer"
                        >
                          <span className="p-1.5 rounded-lg bg-[var(--primary-tint)] border border-[var(--primary)]/20 text-[var(--primary)]">
                            {vcSectionsOpen.monitor ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-[#8C6218]">
                              Live &amp; Scheduled Class Oversight ({monitorWeekday} · {monitorDateLabel})
                            </p>
                            <h2 className="text-lg sm:text-xl font-bold text-[var(--foreground)]">
                              Virtual Classes Monitor &amp; Duration Tracker ({monitorClassesForDate.length})
                            </h2>
                          </div>
                        </button>

                        {vcSectionsOpen.monitor && (
                          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                            <button
                              type="button"
                              onClick={() => setMonitorDate(todayIso)}
                              className={`px-3 py-2 text-xs font-bold rounded-xl border cursor-pointer whitespace-nowrap ${
                                monitorDate === todayIso
                                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                  : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--input)]'
                              }`}
                            >
                              Today
                            </button>
                            <button
                              type="button"
                              onClick={() => setMonitorDate(tomorrowIso)}
                              className={`px-3 py-2 text-xs font-bold rounded-xl border cursor-pointer whitespace-nowrap ${
                                monitorDate === tomorrowIso
                                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                  : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--input)]'
                              }`}
                            >
                              Tomorrow
                            </button>
                            <input
                              type="date"
                              value={monitorDate}
                              onChange={(e) => setMonitorDate(e.target.value)}
                              className="w-full sm:w-auto px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                            />
                            <div className="w-full sm:w-44">
                              <SearchableSelect
                                value={monitorTeacherFilter}
                                onChange={setMonitorTeacherFilter}
                                searchPlaceholder="Filter teacher..."
                                options={[
                                  { value: 'all', label: 'All Teachers' },
                                  ...teachers.map((t) => ({ value: t.id, label: t.fullName })),
                                ]}
                              />
                            </div>
                            <div className="w-full sm:w-36">
                              <SearchableSelect
                                value={monitorStatusFilter}
                                onChange={(v) =>
                                  setMonitorStatusFilter(
                                    v as 'all' | 'completed' | 'pending' | 'makeup'
                                  )
                                }
                                searchPlaceholder="Status..."
                                options={[
                                  { value: 'all', label: 'All Sessions' },
                                  { value: 'completed', label: 'Completed ✓' },
                                  { value: 'pending', label: 'Upcoming' },
                                  { value: 'makeup', label: 'Make-Up' },
                                ]}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {vcSectionsOpen.monitor && (
                        monitorClassesForDate.length === 0 ? (
                          <p className="text-sm text-[var(--muted-foreground)] pt-2 border-t border-[var(--border)]">
                            No classes or make-up sessions scheduled on {monitorDate}.
                          </p>
                        ) : (
                          <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-xl overflow-hidden">
                            {monitorClassesForDate.map((item) => {
                              const stUser = students.find((s) => s.id === item.studentId);
                              const safeLink = safeHttpsHref(
                                item.meetingLink,
                                stUser?.permanentMeetingCode
                              );
                              const tUser = teachers.find((t) => t.id === item.teacherId);
                              const teacherOnline = isUserOnline(tUser?.lastSeenAt);
                              const studentTz = item.timezoneLabel || stUser?.timezone || 'UTC+00:00';
                              const teacherTz =
                                item.teacherTimezoneLabel ||
                                tUser?.timezone ||
                                'Asia/Karachi (PKT UTC+05:00)';
                              const liveNow =
                                monitorDate === todayIso &&
                                isClassLiveNow(
                                  item.timeSlot,
                                  item.durationMinutes,
                                  [monitorWeekday],
                                  studentTz
                                );
                              const tzConv = convertClassWallTimeBetweenTimezones(
                                monitorDate,
                                item.timeSlot,
                                studentTz,
                                teacherTz
                              );
                              return (
                                <div
                                  key={`${item.isMakeUp ? 'mk' : 'reg'}-${item.id}`}
                                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white"
                                >
                                  <div className="space-y-2 min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      {liveNow ? (
                                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                                          LIVE
                                        </span>
                                      ) : item.completed ? (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums">
                                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                          Completed · {item.loggedDurationMinutes || item.durationMinutes}m
                                          {item.loggedWithTeacherMinutes
                                            ? ` (${item.loggedWithTeacherMinutes}m w/T)`
                                            : ''}
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded bg-orange-100 text-orange-900 border border-orange-300">
                                          Upcoming · {item.durationMinutes}m
                                        </span>
                                      )}
                                      {item.isMakeUp && (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FFF5DF] text-[#8C6218] border border-[#C28E2B]/40">
                                          {item.isSubstitute ? 'AUTO SUBSTITUTE' : 'MAKE-UP'}
                                        </span>
                                      )}
                                      {item.isSubstitute && item.approvalStatus === 'Pending Approval' && (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                          Awaiting Student/Parent Approval
                                        </span>
                                      )}
                                      {item.completed && (
                                        <span className="text-[11px] font-semibold text-emerald-800">
                                          {item.attendance}
                                        </span>
                                      )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      <div className="rounded-xl border border-[#C28E2B]/50 bg-[#FFFDF6] px-3 py-2">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C6218]">
                                          Teacher Time
                                        </p>
                                        <p className="text-sm font-extrabold text-[#08261E] tabular-nums">
                                          {tzConv.targetTimeSlot}
                                          <span className="text-xs font-semibold text-[#8C6218] ml-1.5">
                                            · {tzConv.targetWeekdayShort}, {formatReadableDateLabel(tzConv.targetDateIso)}
                                          </span>
                                        </p>
                                        <p className="text-[10px] text-[var(--muted-foreground)] break-words">
                                          {teacherTz}
                                        </p>
                                      </div>

                                      <div className="rounded-xl border border-[var(--primary)]/30 bg-[#F3FAF7] px-3 py-2">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
                                          Student Time
                                        </p>
                                        <p className="text-sm font-extrabold text-[#08261E] tabular-nums">
                                          {item.timeSlot}
                                          <span className="text-xs font-semibold text-[var(--primary)] ml-1.5">
                                            · {monitorWeekday}, {monitorDateLabel}
                                          </span>
                                        </p>
                                        <p className="text-[10px] text-[var(--muted-foreground)] break-words">
                                          {studentTz}
                                        </p>
                                      </div>
                                    </div>

                                    <p className="text-sm font-bold text-[var(--foreground)] flex flex-wrap items-center gap-1.5">
                                      {stUser ? (
                                        <button
                                          type="button"
                                          onClick={() => setQuickStudentModal(stUser)}
                                          className="text-[var(--primary)] hover:underline cursor-pointer"
                                        >
                                          {item.studentName}
                                        </button>
                                      ) : (
                                        <span>{item.studentName}</span>
                                      )}
                                      <span>·</span>
                                      <span className="inline-flex items-center gap-1">
                                        <span
                                          className={`w-2 h-2 rounded-full ${
                                            teacherOnline ? 'bg-emerald-500' : 'bg-slate-300'
                                          }`}
                                          title={teacherOnline ? 'Online' : 'Offline'}
                                        />
                                        <span>Teacher: {item.teacherName}</span>
                                      </span>
                                      <span className="text-xs font-medium text-[var(--muted-foreground)]">
                                        · {item.courseTitle}
                                      </span>
                                    </p>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
                                    {stUser?.permanentMeetingCode && (
                                      <StaffCopyLinkButton roomCode={stUser.permanentMeetingCode} />
                                    )}
                                    {safeLink && perms.join_virtual_classrooms && (
                                      <StaffClassroomLaunchLink
                                        href={safeLink}
                                        label="Monitor Classroom"
                                        onNavigate={onNavigate}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl whitespace-nowrap"
                                      />
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )
                      )}
                    </div>
                  )}

                  {/* Teachers Personal Open Rooms (Collapsible) */}
                  {teachersWithOpenRooms.length > 0 && perms.view_virtual_classrooms && (
                    <div id="staff-vc-teacherRooms" className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4 scroll-mt-16">
                      <button
                        type="button"
                        onClick={() =>
                          setVcSectionsOpen((prev) => ({
                            ...prev,
                            teacherRooms: !prev.teacherRooms,
                          }))
                        }
                        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#8C6218]">
                            Instant Open Classroom Access
                          </p>
                          <h2 className="text-lg font-bold text-[var(--foreground)]">
                            Teachers Personal Open Rooms ({teachersWithOpenRooms.length})
                          </h2>
                        </div>
                        <span className="p-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)]">
                          {vcSectionsOpen.teacherRooms ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </span>
                      </button>

                      {vcSectionsOpen.teacherRooms && (
                        <div className="divide-y divide-[var(--border)] pt-2 border-t border-[var(--border)]">
                          {teachersWithOpenRooms.map((t) => (
                            <div
                              key={t.id}
                              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-[var(--foreground)]">
                                  {t.fullName}
                                  {t.specialty ? ` · ${t.specialty}` : ''}
                                </p>
                                <p className="text-xs text-[var(--muted-foreground)] font-mono break-all">
                                  {buildShareableClassroomUrl(t.personalMeetingCode!)}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <StaffCopyLinkButton
                                  roomCode={t.personalMeetingCode!}
                                  label="Copy Link"
                                />
                                {perms.join_virtual_classrooms && (
                                  <StaffClassroomLaunchLink
                                    href={`#classroom/${t.personalMeetingCode!}`}
                                    label="Monitor Open Room"
                                    onNavigate={onNavigate}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl whitespace-nowrap"
                                  />
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Created Custom Rooms (Collapsible) */}
                  {virtualRooms.length > 0 && perms.view_virtual_classrooms && (
                    <div id="staff-vc-customRooms" className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4 scroll-mt-16">
                      <button
                        type="button"
                        onClick={() =>
                          setVcSectionsOpen((prev) => ({
                            ...prev,
                            customRooms: !prev.customRooms,
                          }))
                        }
                        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#8C6218]">
                            Custom &amp; Assessment Rooms
                          </p>
                          <h2 className="text-lg font-bold text-[var(--foreground)]">
                            Created Meeting Rooms ({virtualRooms.length})
                          </h2>
                        </div>
                        <span className="p-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)]">
                          {vcSectionsOpen.customRooms ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </span>
                      </button>

                      {vcSectionsOpen.customRooms && (
                        <div className="divide-y divide-[var(--border)] pt-2 border-t border-[var(--border)]">
                          {virtualRooms.map((room) => (
                            <div
                              key={room.id}
                              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-[var(--foreground)]">
                                  {room.title}
                                </p>
                                <p className="text-xs text-[var(--muted-foreground)]">
                                  Code: <span className="font-mono">{room.roomCode}</span> · Host:{' '}
                                  {room.hostName}
                                  {room.studentName ? ` · Student: ${room.studentName}` : ''}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <StaffCopyLinkButton roomCode={room.roomCode} label="Copy Link" />
                                {perms.join_virtual_classrooms && (
                                  <StaffClassroomLaunchLink
                                    href={`#classroom/${room.roomCode}`}
                                    label="Join & Supervise"
                                    onNavigate={onNavigate}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl whitespace-nowrap"
                                  />
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Student Permanent Links Directory (Collapsible) */}
                  {perms.view_virtual_classrooms && (
                    <div id="staff-vc-studentLinks" className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4 scroll-mt-16">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setVcSectionsOpen((prev) => ({
                              ...prev,
                              studentLinks: !prev.studentLinks,
                            }))
                          }
                          className="flex items-center gap-2.5 text-left cursor-pointer"
                        >
                          <span className="p-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)]">
                            {vcSectionsOpen.studentLinks ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-[#8C6218]">
                              Trial → Regular Continuity
                            </p>
                            <h2 className="text-lg font-bold text-[var(--foreground)]">
                              Student Permanent Classroom Links ({filteredRoomStudents.length})
                            </h2>
                          </div>
                        </button>
                        {vcSectionsOpen.studentLinks && (
                          <div className="relative w-full sm:w-64">
                            <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="search"
                              value={roomSearch}
                              onChange={(e) => setRoomSearch(e.target.value)}
                              placeholder="Search student or room code..."
                              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                            />
                          </div>
                        )}
                      </div>

                      {vcSectionsOpen.studentLinks && (
                        <div className="divide-y divide-[var(--border)] pt-2 border-t border-[var(--border)]">
                          {filteredRoomStudents.map((st) => {
                            const roomCode = st.permanentMeetingCode;
                            const stTeacher = teachers.find((t) => t.id === st.assignedTeacherId);
                            return (
                              <div
                                key={st.id}
                                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-[var(--foreground)]">
                                    {st.fullName}{' '}
                                    <span className="text-xs font-medium text-[var(--primary)]">
                                      · {st.courseTitle || 'Quran Program'}
                                    </span>
                                  </p>
                                  <p className="text-xs text-[var(--muted-foreground)] font-mono break-all">
                                    {roomCode
                                      ? buildShareableClassroomUrl(roomCode)
                                      : 'Room pending'}
                                    {stTeacher ? ` · Teacher: ${stTeacher.fullName}` : ''}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  {roomCode && (
                                    <StaffCopyLinkButton roomCode={roomCode} label="Copy Link" />
                                  )}
                                  {roomCode && perms.join_virtual_classrooms && (
                                    <StaffClassroomLaunchLink
                                      href={`#classroom/${roomCode}`}
                                      label="Join & Monitor"
                                      onNavigate={onNavigate}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl whitespace-nowrap"
                                    />
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
        </PortalWorkspaceLayout>
      </div>

      {/* Teacher 24-Hour Weekly Grid Modal */}
      {availabilityTeacher && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAvailabilityTeacher(null);
          }}
        >
          <div className="w-full max-w-5xl rounded-2xl bg-white border border-[var(--border)] shadow-2xl p-4 sm:p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <h3 className="text-lg font-bold text-[var(--primary)]">
                24-Hour Weekly Availability · {availabilityTeacher.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setAvailabilityTeacher(null)}
                className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center cursor-pointer"
                aria-label="Close availability modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <TeacherWeeklyScheduleGrid
              teacherName={availabilityTeacher.fullName}
              timezoneLabel={availabilityTeacher.timezone || availabilityTeacher.country || 'Local'}
              schedules={schedules.filter((s) => s.teacherId === availabilityTeacher.id)}
              blockedHoursByDay={availabilityTeacher.teacherWeeklyAvailability || {}}
              editable={perms.manage_teachers}
              onSaveAvailability={handleSaveTeacherAvailability}
            />
          </div>
        </div>
      )}

      {/* Global Student Admission & Enrollment Modal */}
      <StaffCreateStudentModal
        isOpen={showCreateStudentForm}
        onClose={() => setShowCreateStudentForm(false)}
        token={token}
        teachers={teachers}
        coordinators={coordinators}
        tuitionSettings={data?.tuitionSettings}
        studentFullName={studentFullName}
        setStudentFullName={setStudentFullName}
        studentEmail={studentEmail}
        setStudentEmail={setStudentEmail}
        studentPassword={studentPassword}
        setStudentPassword={setStudentPassword}
        studentPhone={studentPhone}
        setStudentPhone={setStudentPhone}
        studentCountry={studentCountry}
        setStudentCountry={setStudentCountry}
        studentTimezone={studentTimezone}
        setStudentTimezone={setStudentTimezone}
        studentCourseTitle={studentCourseTitle}
        setStudentCourseTitle={setStudentCourseTitle}
        studentTeacherId={studentTeacherId}
        setStudentTeacherId={setStudentTeacherId}
        studentCoordinatorId={studentCoordinatorId}
        setStudentCoordinatorId={setStudentCoordinatorId}
        studentPlanName={studentPlanName}
        setStudentPlanName={setStudentPlanName}
        studentDuration={studentDuration}
        setStudentDuration={setStudentDuration}
        studentCurrency={studentCurrency}
        setStudentCurrency={setStudentCurrency}
        studentFeeUsd={studentFeeUsd}
        setStudentFeeUsd={setStudentFeeUsd}
        studentFeeLocal={studentFeeLocal}
        setStudentFeeLocal={setStudentFeeLocal}
        studentIsAdult={studentIsAdult}
        setStudentIsAdult={setStudentIsAdult}
        studentIsFlexibleSchedule={studentIsFlexibleSchedule}
        setStudentIsFlexibleSchedule={setStudentIsFlexibleSchedule}
        onSuccess={async () => {
          await fetchStaffMe(token);
          setStatusMessage('Student admission saved.');
        }}
        onError={(err) => setStatusMessage(err)}
      />

      {/* Quick Student 360° Record Popup Modal */}
      {quickStudentModal && (() => {
        const st = quickStudentModal;
        const stTeacher = teachers.find((t) => t.id === st.assignedTeacherId);
        const stParent = parents.find((p) => p.linkedStudentIds?.includes(st.id));
        const stSchedules = schedules.filter((s) => s.studentId === st.id);
        const stLogs = lessonLogs.filter((l) => l.studentId === st.id);
        const stFees = feeLedger.filter((f) => f.studentId === st.id);
        const stInvoices = invoices.filter((i) => i.studentId === st.id);
        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setQuickStudentModal(null);
            }}
          >
            <div className="w-full max-w-3xl rounded-2xl bg-white border border-[var(--border)] shadow-2xl p-4 sm:p-6 space-y-5 my-auto">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6218]">
                    Student 360° Dossier
                  </p>
                  <h3 className="text-lg font-bold text-[var(--primary)]">{st.fullName}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickStudentModal(null)}
                  className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center cursor-pointer"
                  aria-label="Close student record"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-1.5">
                  <p className="font-bold text-[var(--primary)]">Academic Profile</p>
                  <p>
                    <strong>Email:</strong> {st.email}
                  </p>
                  <p>
                    <strong>Phone:</strong> {st.phone || '—'}
                  </p>
                  <p>
                    <strong>Timezone:</strong> {st.timezone || st.country || 'International'}
                  </p>
                  <p>
                    <strong>Course:</strong> {st.courseTitle || '1-on-1 Quran'}
                  </p>
                  <p>
                    <strong>Teacher:</strong> {stTeacher?.fullName || 'Unassigned'}
                  </p>
                  <p>
                    <strong>Linked Parent:</strong>{' '}
                    {stParent ? `${stParent.fullName} (${stParent.email})` : 'Self-Managed / None'}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-1.5">
                  <p className="font-bold text-[#8C6218]">Schedules &amp; Activity Summary</p>
                  <p>
                    <strong>Active Slots:</strong> {stSchedules.filter((s) => s.active).length}
                  </p>
                  <p>
                    <strong>Logged Lessons:</strong> {stLogs.length}
                  </p>
                  <p>
                    <strong>Milestone:</strong> {st.currentMilestone || 'Assessment'}
                  </p>
                  {isAccountant && (
                    <>
                      <p>
                        <strong>Monthly Rate:</strong> ${st.customMonthlyFeeUsd || 45} USD
                        {st.applySiblingDiscount ? ' (Sibling Discount)' : ''}
                      </p>
                      <p>
                        <strong>Recorded Invoices:</strong> {stInvoices.length} ·{' '}
                        <strong>Fee Months:</strong> {stFees.length}
                      </p>
                    </>
                  )}
                </div>
              </div>

              {stSchedules.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[var(--foreground)]">Weekly Timetable</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {stSchedules.map((sch) => (
                      <div
                        key={sch.id}
                        className="rounded-lg border border-[var(--border)] px-3 py-2 bg-[var(--background)]"
                      >
                        <p className="font-bold text-[var(--primary)]">
                          {sch.daysOfWeek.join(' · ')} · {sch.timeSlot} ({sch.timezoneLabel})
                        </p>
                        <p className="text-[var(--muted-foreground)]">
                          Teacher: {sch.teacherName} · {sch.durationMinutes}m
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {stLogs.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[var(--foreground)]">Recent Lesson Logs</p>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
                    {stLogs.slice(0, 6).map((l) => (
                      <div
                        key={l.id}
                        className="rounded-lg border border-[var(--border)] px-3 py-2 flex justify-between gap-2"
                      >
                        <span>
                          <strong>{l.date}</strong> ({l.attendance}): {l.lessonCovered}
                        </span>
                        <span className="text-[#8C6218] font-bold">{l.tajweedRating || 5}/5 ★</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Generate Invoice Popup Modal */}
      {createInvoiceModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateInvoiceModal(false);
          }}
        >
          <form
            onSubmit={handleCreateInvoice}
            className="w-full max-w-2xl rounded-2xl bg-white border border-[var(--border)] shadow-2xl p-4 sm:p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <h3 className="text-lg font-bold text-[#0070BA]">Generate PayPal Tuition Invoice</h3>
              <button
                type="button"
                onClick={() => setCreateInvoiceModal(false)}
                className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Student</label>
                <SearchableSelect
                  value={invStudentId}
                  onChange={(val) => {
                    const found = activeStudents.find((s) => s.id === val);
                    if (found) {
                      selectStudentForStaffInvoice(found);
                    } else {
                      setInvStudentId(val);
                    }
                  }}
                  options={activeStudents.map((s) => ({
                    value: s.id,
                    label: s.fullName,
                    sublabel: s.tuitionPlanName || `$${s.customMonthlyFeeUsd || 45}/mo`,
                  }))}
                  searchPlaceholder="Search student..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Invoice Currency</label>
                <SearchableSelect
                  value={invCurrency}
                  onChange={(code) => {
                    const prevOpt = findCurrencyOption(invCurrency);
                    const nextOpt = findCurrencyOption(code);
                    if (prevOpt.code !== nextOpt.code && prevOpt.ratePerUsd > 0) {
                      setInvPackageAmount(
                        Math.max(
                          1,
                          Math.round((invPackageAmount / prevOpt.ratePerUsd) * nextOpt.ratePerUsd)
                        )
                      );
                      setInvHourlyRate(
                        Math.max(
                          1,
                          Math.round(
                            (invHourlyRate / prevOpt.ratePerUsd) * nextOpt.ratePerUsd * 100
                          ) / 100
                        )
                      );
                    }
                    setInvCurrency(code);
                  }}
                  searchPlaceholder="Search currency (USD, GBP, AED...)"
                  options={WORLD_CURRENCIES.map((c) => ({
                    value: c.code,
                    label: `${c.code} (${c.symbol}) — ${c.name}`,
                    sublabel: c.countryHint,
                  }))}
                />
              </div>
            </div>

            {(() => {
              const selSt = activeStudents.find((s) => s.id === invStudentId);
              if (!selSt) return null;
              const hrs = computeStudentMonthHours(selSt.id, invToMonthKey);
              const curOpt = findCurrencyOption(invCurrency);
              return (
                <div className="rounded-xl border border-[var(--primary)]/20 bg-[var(--primary-tint)]/60 p-3 text-[11px] space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1 font-bold text-[var(--primary)]">
                    <span>
                      {selSt.courseTitle || '1-on-1 Quran'} ·{' '}
                      {selSt.tuitionPlanName || 'Standard Plan'} ({selSt.classDurationMinutes || 30}m)
                    </span>
                    <span className="tabular-nums">
                      {curOpt.code} · {selSt.isAdultStudent ? 'Adult Self-Pay' : 'Parent Billed'}
                    </span>
                  </div>
                  <p className="text-[var(--muted-foreground)] tabular-nums">
                    {hrs.isOff ? (
                      <strong className="text-slate-700">
                        {invToMonthKey}: Off ($0 — 0 classes attended)
                      </strong>
                    ) : (
                      <>
                        {invToMonthKey} Attendance:{' '}
                        <strong className="text-[var(--foreground)]">
                          {hrs.attendedCount} / {hrs.scheduledCount} classes · {hrs.attendedMinutes}m ({hrs.effectiveHours} hrs)
                        </strong>
                      </>
                    )}
                  </p>
                </div>
              );
            })()}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setInvTuitionMode('package')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                  invTuitionMode === 'package'
                    ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                    : 'bg-[var(--background)] border-[var(--border)]'
                }`}
              >
                Monthly / Package Rate
              </button>
              <button
                type="button"
                onClick={() => {
                  setInvAttendanceBilled(false);
                  setInvTuitionMode('hourly');
                  applyStaffInvoiceRange(
                    invFromMonthKey,
                    invToMonthKey,
                    invStudentId,
                    'hourly'
                  );
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                  invTuitionMode === 'hourly'
                    ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                    : 'bg-[var(--background)] border-[var(--border)]'
                }`}
              >
                Hourly Calculation ({findCurrencyOption(invCurrency).symbol}/hr × hrs)
              </button>
            </div>

            {invTuitionMode === 'hourly' ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--border)] bg-[#FAFCFB] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--primary)]">
                      Calculate Logged Hours by Month Range
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[
                        { label: 'This Mo', months: 0 },
                        { label: '3 Mos', months: 2 },
                        { label: '4 Mos', months: 3 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            applyStaffInvoiceRange(
                              shiftStaffMonthKey(currentMonthKey, -preset.months),
                              currentMonthKey,
                              invStudentId,
                              'hourly'
                            )
                          }
                          className="px-2 py-1 text-[10px] font-bold rounded-lg border border-[var(--border)] bg-white hover:bg-[var(--primary-tint)] cursor-pointer whitespace-nowrap"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold mb-0.5">From Month</label>
                      <input
                        type="month"
                        value={invFromMonthKey}
                        onChange={(e) =>
                          applyStaffInvoiceRange(
                            e.target.value,
                            invToMonthKey,
                            invStudentId,
                            'hourly'
                          )
                        }
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-0.5">To Month</label>
                      <input
                        type="month"
                        value={invToMonthKey}
                        onChange={(e) =>
                          applyStaffInvoiceRange(
                            invFromMonthKey,
                            e.target.value,
                            invStudentId,
                            'hourly'
                          )
                        }
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-white tabular-nums"
                      />
                    </div>
                  </div>
                  {invStudentId && (
                    <div className="flex flex-wrap gap-1.5 text-[11px] tabular-nums">
                      {getMonthRangeKeys(invFromMonthKey, invToMonthKey).map((mk) => {
                        const h = computeStudentMonthHours(invStudentId, mk);
                        return (
                          <span
                            key={mk}
                            className={`px-2 py-0.5 rounded border ${
                              h.isOff
                                ? 'bg-slate-100 border-slate-200 text-slate-600'
                                : 'bg-white border-[var(--primary)]/25 text-[var(--primary)] font-semibold'
                            }`}
                          >
                            {mk}: {h.isOff ? 'Off ($0)' : `${h.effectiveHours}h (${h.attendedCount} cls)`}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Rate ({invCurrency}/hr)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500000}
                      step="0.01"
                      value={invHourlyRate}
                      onChange={(e) => setInvHourlyRate(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Logged Hours (Auto / Editable)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.25}
                      max={500}
                      value={invHours}
                      onChange={(e) => setInvHours(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] tabular-nums"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--border)] bg-[#FAFCFB] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--foreground)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={invAttendanceBilled}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setInvAttendanceBilled(checked);
                          if (checked) {
                            applyStaffInvoiceRange(
                              invFromMonthKey,
                              invToMonthKey,
                              invStudentId,
                              'package'
                            );
                          }
                        }}
                        className="accent-[var(--primary)]"
                      />
                      <span>Bill by Actual Classes Attended (Multi-Month Range)</span>
                    </label>
                    {invAttendanceBilled && (
                      <div className="flex items-center gap-1">
                        {[
                          { label: 'This Mo', months: 0 },
                          { label: '3 Mos', months: 2 },
                          { label: '4 Mos', months: 3 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() =>
                              applyStaffInvoiceRange(
                                shiftStaffMonthKey(currentMonthKey, -preset.months),
                                currentMonthKey,
                                invStudentId,
                                'package'
                              )
                            }
                            className="px-2 py-0.5 text-[10px] font-bold rounded border border-[var(--border)] bg-white hover:bg-[var(--primary-tint)] cursor-pointer whitespace-nowrap"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {invAttendanceBilled && (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold mb-0.5">From Month</label>
                          <input
                            type="month"
                            value={invFromMonthKey}
                            onChange={(e) =>
                              applyStaffInvoiceRange(
                                e.target.value,
                                invToMonthKey,
                                invStudentId,
                                'package'
                              )
                            }
                            className="w-full px-2 py-1 text-xs rounded-lg border border-[var(--input)] bg-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-0.5">To Month</label>
                          <input
                            type="month"
                            value={invToMonthKey}
                            onChange={(e) =>
                              applyStaffInvoiceRange(
                                invFromMonthKey,
                                e.target.value,
                                invStudentId,
                                'package'
                              )
                            }
                            className="w-full px-2 py-1 text-xs rounded-lg border border-[var(--input)] bg-white tabular-nums"
                          />
                        </div>
                      </div>
                      {invStudentId && (
                        <div className="flex flex-wrap gap-1.5 text-[11px] tabular-nums">
                          {getMonthRangeKeys(invFromMonthKey, invToMonthKey).map((mk) => {
                            const h = computeStudentMonthHours(invStudentId, mk);
                            return (
                              <span
                                key={mk}
                                className={`px-2 py-0.5 rounded border ${
                                  h.isOff
                                    ? 'bg-slate-100 border-slate-200 text-slate-600'
                                    : 'bg-white border-[var(--primary)]/25 text-[var(--primary)] font-semibold'
                                }`}
                              >
                                {mk}:{' '}
                                {h.isOff
                                  ? 'Off ($0)'
                                  : `${h.attendedCount}/${h.scheduledCount} cls`}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Billing Month</label>
                    <input
                      type="month"
                      value={invBillingMonth.slice(0, 7)}
                      onChange={(e) => {
                        setInvBillingMonth(e.target.value);
                        setInvSelectedMonths([e.target.value]);
                      }}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Per-Month Amount ({invCurrency})
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5000000}
                      value={invPackageAmount}
                      onChange={(e) => setInvPackageAmount(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] tabular-nums"
                    />
                  </div>
                </div>
                {!invAttendanceBilled && (() => {
                  const unpaidMonths = feeLedger
                    .filter(
                      (r) =>
                        r.studentId === invStudentId &&
                        (r.status === 'Unpaid · Due' || r.status === 'Overdue') &&
                        !computeStudentMonthHours(invStudentId, r.monthKey).isOff
                    )
                    .map((r) => r.monthKey);
                  if (unpaidMonths.length === 0) return null;
                  return (
                    <div className="rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF7] p-3 space-y-2">
                      <p className="text-[11px] font-bold text-[#8C6218]">
                        Include Unpaid / Overdue Active Months (Off Months Excluded):
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {unpaidMonths.map((mk) => {
                          const checked = invSelectedMonths.includes(mk);
                          return (
                            <label
                              key={mk}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border border-[var(--border)] bg-white cursor-pointer tabular-nums"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setInvSelectedMonths((prev) =>
                                    checked ? prev.filter((m) => m !== mk) : [...prev, mk]
                                  )
                                }
                              />
                              <span>{mk}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {(() => {
              const curOpt = findCurrencyOption(invCurrency);
              const rangeActiveKeys = invStudentId
                ? getMonthRangeKeys(invFromMonthKey, invToMonthKey).filter(
                    (mk) => !computeStudentMonthHours(invStudentId, mk).isOff
                  )
                : [];
              const totalLocal =
                invTuitionMode === 'hourly'
                  ? Math.round(invHourlyRate * invHours * 100) / 100
                  : invAttendanceBilled && invStudentId
                    ? rangeActiveKeys.reduce((sum, mk) => {
                        const att = computeStudentMonthAttendance(invStudentId, mk);
                        return (
                          sum +
                          (att.scheduledCount > 0
                            ? Math.max(
                                1,
                                Math.round(
                                  (invPackageAmount / att.scheduledCount) *
                                    Math.max(1, att.attendedCount)
                                )
                              )
                            : invPackageAmount)
                        );
                      }, 0)
                    : invSelectedMonths.filter(
                          (mk) => !invStudentId || !computeStudentMonthHours(invStudentId, mk).isOff
                        ).length > 1
                      ? invPackageAmount *
                        invSelectedMonths.filter(
                          (mk) => !invStudentId || !computeStudentMonthHours(invStudentId, mk).isOff
                        ).length
                      : invPackageAmount;
              return (
                <div className="rounded-xl bg-[var(--primary-tint)] border border-[var(--primary)]/20 px-3.5 py-2 flex items-center justify-between text-xs font-bold text-[var(--primary)]">
                  <span>Final Invoice Total:</span>
                  <span className="text-base tabular-nums">
                    {curOpt.symbol}
                    {totalLocal.toLocaleString()} {curOpt.code}
                  </span>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-xs font-semibold mb-1">Due Date</label>
                <input
                  type="date"
                  value={invDueDate}
                  onChange={(e) => setInvDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] tabular-nums"
                />
              </div>
              <div className="space-y-1.5 pt-3 text-xs">
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={invBillToSelf}
                    onChange={(e) => setInvBillToSelf(e.target.checked)}
                  />
                  <span>Bill directly to Student (Adult / Self-Pay)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={invSendNow}
                    onChange={(e) => setInvSendNow(e.target.checked)}
                  />
                  <span>Email &amp; mark Sent · Due immediately</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Invoice Notes (optional)</label>
              <textarea
                rows={2}
                value={invCustomNote}
                onChange={(e) => setInvCustomNote(e.target.value)}
                placeholder="Includes custom schedule adjustments or notes..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateInvoiceModal(false)}
                className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingInvoice || !invStudentId}
                className="px-5 py-2 text-xs font-bold text-white bg-[#0070BA] hover:bg-[#005EA6] rounded-xl cursor-pointer"
              >
                {isSavingInvoice ? 'Generating...' : 'Generate Invoice'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Invoice Document Preview & Print Modal */}
      <InvoiceDocumentModal
        invoice={activeInvoiceModal}
        onClose={() => setActiveInvoiceModal(null)}
        onMarkPaid={
          perms.manage_invoices
            ? (id) => {
                void handleUpdateInvoiceStatus(id, 'Paid');
                setActiveInvoiceModal(null);
              }
            : undefined
        }
      />

      {/* Teacher PKR Salary Payout Modal */}
      {payoutModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPayoutModal(null);
          }}
        >
          <form
            onSubmit={handleSaveSalaryPayout}
            className="w-full max-w-lg rounded-2xl bg-white border border-[var(--border)] shadow-2xl p-4 sm:p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <h3 className="text-lg font-bold text-[var(--primary)]">
                Salary Payout · {payoutModal.teacher.fullName} ({payoutModal.monthKey})
              </h3>
              <button
                type="button"
                onClick={() => setPayoutModal(null)}
                className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">
              Auto calculated: {payoutModal.loggedHours} hrs @ Rs.{' '}
              {payoutModal.hourlyRatePkr.toLocaleString()}/hr ={' '}
              <strong>Rs. {payoutModal.autoTotalPkr.toLocaleString()} PKR</strong>
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Bonus (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={payoutModal.bonusPkr}
                  onChange={(e) =>
                    setPayoutModal({ ...payoutModal, bonusPkr: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Deduction (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={payoutModal.deductionPkr}
                  onChange={(e) =>
                    setPayoutModal({ ...payoutModal, deductionPkr: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] tabular-nums"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Payout Status</label>
                <SearchableSelect
                  value={payoutModal.status}
                  onChange={(v) =>
                    setPayoutModal({ ...payoutModal, status: v as TeacherSalaryStatus })
                  }
                  options={[
                    { value: 'Paid', label: 'Paid (Log Finance Expense)' },
                    { value: 'Unpaid', label: 'Unpaid / Revert' },
                  ]}
                  searchPlaceholder="Status..."
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Override Total (PKR, optional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={payoutModal.overrideTotalPkr}
                  onChange={(e) =>
                    setPayoutModal({ ...payoutModal, overrideTotalPkr: e.target.value })
                  }
                  placeholder={String(
                    Math.max(
                      0,
                      payoutModal.autoTotalPkr + payoutModal.bonusPkr - payoutModal.deductionPkr
                    )
                  )}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Payment Method</label>
              <input
                type="text"
                value={payoutModal.paymentMethod}
                onChange={(e) => setPayoutModal({ ...payoutModal, paymentMethod: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reference Note</label>
              <input
                type="text"
                value={payoutModal.referenceNote}
                onChange={(e) => setPayoutModal({ ...payoutModal, referenceNote: e.target.value })}
                placeholder="Bank slip / transaction ID..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayoutModal(null)}
                className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingSalary}
                className="px-5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
              >
                {isSavingSalary ? 'Saving...' : 'Save Salary Record'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Duty Reminder Modal */}
      {dutyReminderModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDutyReminderModal(null);
          }}
        >
          <form
            onSubmit={handleSendDutyReminder}
            className="w-full max-w-lg rounded-2xl bg-white border border-[var(--border)] shadow-2xl p-4 sm:p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <h3 className="text-lg font-bold text-[#8C6218]">
                Send Duty Reminder · {dutyReminderModal.recipient.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setDutyReminderModal(null)}
                className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Duty Category</label>
              <SearchableSelect
                value={dutyReminderModal.category}
                onChange={(v) =>
                  setDutyReminderModal({
                    ...dutyReminderModal,
                    category: v as 'attendance' | 'homework' | 'online-presence' | 'general',
                  })
                }
                options={[
                  { value: 'attendance', label: 'Missed Class Attendance' },
                  { value: 'homework', label: 'Pending Homework Check' },
                  { value: 'online-presence', label: 'Online Presence / Punctuality' },
                  { value: 'general', label: 'General Duty Notice' },
                ]}
                searchPlaceholder="Category..."
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Message</label>
              <textarea
                rows={4}
                required
                value={dutyReminderModal.message}
                onChange={(e) =>
                  setDutyReminderModal({ ...dutyReminderModal, message: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDutyReminderModal(null)}
                className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSendingDutyReminder}
                className="px-5 py-2 text-xs font-bold text-white bg-[#C28E2B] hover:bg-[#9E6E19] rounded-xl cursor-pointer"
              >
                {isSendingDutyReminder ? 'Sending...' : 'Dispatch Reminder'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fee Reminder Modal */}
      {feeReminderModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFeeReminderModal(null);
          }}
        >
          <form
            onSubmit={handleSendFeeReminder}
            className="w-full max-w-lg rounded-2xl bg-white border border-[var(--border)] shadow-2xl p-4 sm:p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <h3 className="text-lg font-bold text-[var(--primary)]">
                Send Tuition Reminder · {feeReminderModal.student.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setFeeReminderModal(null)}
                className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Amount Due (USD)</label>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={feeReminderModal.amountUsd}
                  onChange={(e) =>
                    setFeeReminderModal({
                      ...feeReminderModal,
                      amountUsd: Number(e.target.value) || 45,
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Reminder Tone</label>
                <SearchableSelect
                  value={feeReminderModal.tone}
                  onChange={(v) =>
                    setFeeReminderModal({ ...feeReminderModal, tone: v as FeeReminderTone })
                  }
                  options={[
                    { value: 'friendly', label: 'Friendly Courtesy' },
                    { value: 'formal', label: 'Formal Notice' },
                    { value: 'urgent', label: 'Urgent Final Notice' },
                  ]}
                  searchPlaceholder="Tone..."
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Custom Note (optional)</label>
              <textarea
                rows={3}
                value={feeReminderModal.customNote}
                onChange={(e) =>
                  setFeeReminderModal({ ...feeReminderModal, customNote: e.target.value })
                }
                placeholder="Kindly settle tuition via PayPal inside your portal..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFeeReminderModal(null)}
                className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSendingFeeReminder}
                className="px-5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
              >
                {isSendingFeeReminder ? 'Sending...' : 'Send Email Reminder'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Finance Transaction Modal */}
      {recordTxnModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRecordTxnModal(false);
          }}
        >
          <form
            onSubmit={handleRecordTransaction}
            className="w-full max-w-lg rounded-2xl bg-white border border-[var(--border)] shadow-2xl p-4 sm:p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <h3 className="text-lg font-bold text-[var(--primary)]">
                Record P&amp;L Ledger Transaction
              </h3>
              <button
                type="button"
                onClick={() => setRecordTxnModal(false)}
                className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Type</label>
                <SearchableSelect
                  value={txnType}
                  onChange={(v) => setTxnType(v as 'income' | 'expense')}
                  options={[
                    { value: 'income', label: 'Income / Revenue' },
                    { value: 'expense', label: 'Expense / Outgoing' },
                  ]}
                  searchPlaceholder="Type..."
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <input
                  type="text"
                  required
                  value={txnCategory}
                  onChange={(e) => setTxnCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)]"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Amount</label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  required
                  value={txnAmount}
                  onChange={(e) => setTxnAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Currency</label>
                <SearchableSelect
                  value={txnCurrency}
                  onChange={(v) => setTxnCurrency(v as FinanceCurrencyCode)}
                  options={[
                    { value: 'USD', label: 'USD' },
                    { value: 'PKR', label: 'PKR' },
                    { value: 'GBP', label: 'GBP' },
                    { value: 'EUR', label: 'EUR' },
                    { value: 'CAD', label: 'CAD' },
                    { value: 'AUD', label: 'AUD' },
                  ]}
                  searchPlaceholder="Currency..."
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Date</label>
                <input
                  type="date"
                  value={txnDate}
                  onChange={(e) => setTxnDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Title / Description</label>
              <input
                type="text"
                required
                minLength={2}
                value={txnDescription}
                onChange={(e) => setTxnDescription(e.target.value)}
                placeholder="Monthly Zoom License / Tuition Settlement..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Notes (optional)</label>
              <input
                type="text"
                value={txnNotes}
                onChange={(e) => setTxnNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRecordTxnModal(false)}
                className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingTxn}
                className="px-5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
              >
                {isSavingTxn ? 'Saving...' : 'Save Transaction'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LEAD DETAILS & 2 FREE TRIAL CLASSES POPUP MODAL */}
      {leadDetailModalLead && (() => {
        const lead = leadDetailModalLead;
        const shiftMins = leadSlotShiftMap[lead.id] || 0;
        const adjustedSlot =
          shiftMins !== 0 && lead.preferredSlot
            ? adjustTimeSlotByMinutes(lead.preferredSlot, shiftMins)
            : lead.preferredSlot || '5:00 PM';
        const matches = findMatchingTeachersForLead(
          { ...lead, preferredSlot: adjustedSlot },
          teachers,
          schedules
        );
        const studentTz = lead.preferredTimezone || lead.regionOrCountry;
        return (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLeadDetailModalLead(null);
            }}
          >
            <form
              onSubmit={handleSaveLeadTrials}
              className="w-full max-w-3xl rounded-2xl bg-white border border-[var(--border)] shadow-2xl p-4 sm:p-6 space-y-5 my-auto"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
                <div>
                  <p className="text-xs font-bold text-[#8C6218] tabular-nums">
                    {lead.referenceId} · {lead.type === 'trial' ? 'Free Trial Booking' : 'Inquiry'} ·{' '}
                    {new Date(lead.createdAt).toLocaleString()}
                  </p>
                  <h3 className="text-xl font-bold text-[var(--primary)]">{lead.fullName}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLeadDetailModalLead(null)}
                  className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center cursor-pointer"
                  aria-label="Close lead modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-[var(--background)] rounded-xl p-3.5 border border-[var(--border)]">
                <div>
                  <span className="text-[var(--muted-foreground)] block">Email</span>
                  <strong className="break-all">{lead.email}</strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)] block">WhatsApp / Phone</span>
                  <strong>{lead.phone}</strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)] block">Country &amp; TZ</span>
                  <strong>{studentTz}</strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)] block">Course &amp; Pref</span>
                  <strong>
                    {lead.courseTitle || '1-on-1 Trial'} · {lead.tutorGender || 'Any'} ·{' '}
                    {lead.preferredSlot || 'Flexible'}
                  </strong>
                </div>
              </div>

              {lead.notesOrMessage && (
                <p className="text-xs bg-amber-50/60 border border-amber-200 rounded-xl p-3 text-[#374151]">
                  <strong>Student Message:</strong> {lead.notesOrMessage}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Lead Status</label>
                  <SearchableSelect
                    ariaLabel="Modal Lead Status"
                    value={lead.status}
                    onChange={(val) =>
                      void handleUpdateLead(lead.id, { status: val as LeadStatus })
                    }
                    searchPlaceholder="Status..."
                    options={[
                      { value: 'new', label: 'New' },
                      { value: 'scheduled', label: 'Scheduled' },
                      { value: 'enrolled', label: 'Enrolled' },
                      { value: 'archived', label: 'Archived' },
                    ]}
                  />
                </div>
                {coordinators.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold mb-1">Assigned Coordinator</label>
                    <SearchableSelect
                      ariaLabel="Modal Assigned Coordinator"
                      value={lead.assignedCoordinatorId || ''}
                      onChange={(coordId) =>
                        void handleUpdateLead(lead.id, { assignedCoordinatorId: coordId })
                      }
                      searchPlaceholder="Search coordinator..."
                      options={[
                        { value: '', label: '-- No Coordinator Assigned --' },
                        ...coordinators.map((c) => ({
                          value: c.id,
                          label: c.fullName,
                          sublabel: c.email,
                        })),
                      ]}
                    />
                  </div>
                )}
              </div>

              {perms.assign_trials && teachers.length > 0 && (
                <>
                  <div className="rounded-xl border border-[var(--border)] bg-[#FAFCFB] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[var(--primary)]">
                        Available Teachers for {adjustedSlot} ({studentTz})
                      </p>
                      <div className="flex items-center gap-1">
                        {[-30, -15, 0, 15, 30].map((delta) => (
                          <button
                            key={delta}
                            type="button"
                            onClick={() =>
                              setLeadSlotShiftMap((prev) => ({
                                ...prev,
                                [lead.id]: delta === 0 ? 0 : (prev[lead.id] || 0) + delta,
                              }))
                            }
                            className="px-2 py-0.5 text-[10px] font-bold rounded border border-[var(--border)] bg-white cursor-pointer tabular-nums"
                          >
                            {delta === 0 ? 'Reset' : delta > 0 ? `+${delta}m` : `${delta}m`}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {matches.slice(0, 6).map((m) => {
                        const picked = leadTrialTeacherId === m.teacher.id;
                        const conv = convertSlotBetweenTimezones(
                          adjustedSlot,
                          studentTz,
                          m.teacher.timezone
                        );
                        return (
                          <button
                            key={m.teacher.id}
                            type="button"
                            onClick={() => {
                              setLeadTrialTeacherId(m.teacher.id);
                              if (!leadTrialLink && m.teacher.defaultMeetingLink) {
                                setLeadTrialLink(m.teacher.defaultMeetingLink);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-xl border text-xs text-left cursor-pointer ${
                              picked
                                ? 'bg-[#EEF7F3] border-[var(--primary)] text-[var(--primary)] font-bold'
                                : 'bg-white border-[var(--border)]'
                            }`}
                          >
                            <span>{m.teacher.fullName}</span>
                            <span className="ml-1.5 text-[10px] text-[#8C6218] tabular-nums">
                              ({conv.convertedSlot})
                            </span>
                            {m.hasScheduleConflict && (
                              <span className="ml-1 text-[10px] text-red-700 font-bold">Busy</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF7] p-4 space-y-3">
                    <p className="text-xs font-bold text-[#8C6218]">
                      2 Free Trial Classes Scheduler (30 min each · Synced to Teacher, Student &amp; Parent)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Trial Teacher</label>
                        <SearchableSelect
                          ariaLabel="Select 2-Trial Teacher"
                          value={leadTrialTeacherId}
                          onChange={(tid) => {
                            setLeadTrialTeacherId(tid);
                            const match = teachers.find((t) => t.id === tid);
                            if (!leadTrialLink && match?.defaultMeetingLink) {
                              setLeadTrialLink(match.defaultMeetingLink);
                            }
                          }}
                          searchPlaceholder="Search teacher..."
                          options={[
                            { value: '', label: '-- Select Teacher --' },
                            ...teachers.map((t) => ({
                              value: t.id,
                              label: t.fullName,
                              sublabel: t.specialty || 'Quran & Tajweed',
                            })),
                          ]}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Classroom Meeting Link (optional)
                        </label>
                        <input
                          type="url"
                          value={leadTrialLink}
                          onChange={(e) => setLeadTrialLink(e.target.value)}
                          placeholder="https://zoom.us/j/... (auto teacher link)"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[var(--border)] bg-white p-3 space-y-2">
                        <p className="text-xs font-bold text-[var(--primary)]">
                          Trial Class 1 (30 min)
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            required
                            value={leadTrial1Date}
                            onChange={(e) => setLeadTrial1Date(e.target.value)}
                            className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)] tabular-nums"
                          />
                          <input
                            type="text"
                            required
                            value={leadTrial1Time}
                            onChange={(e) => setLeadTrial1Time(e.target.value)}
                            placeholder="5:00 PM"
                            className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)] tabular-nums"
                          />
                        </div>
                      </div>
                      <div className="rounded-xl border border-[var(--border)] bg-white p-3 space-y-2">
                        <p className="text-xs font-bold text-[var(--primary)]">
                          Trial Class 2 (30 min)
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={leadTrial2Date}
                            onChange={(e) => setLeadTrial2Date(e.target.value)}
                            className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)] tabular-nums"
                          />
                          <input
                            type="text"
                            value={leadTrial2Time}
                            onChange={(e) => setLeadTrial2Time(e.target.value)}
                            placeholder="5:00 PM"
                            className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)] tabular-nums"
                          />
                        </div>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={leadTrialNote}
                      onChange={(e) => setLeadTrialNote(e.target.value)}
                      placeholder="Internal coordinator note..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-white"
                    />
                  </div>
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                {perms.view_students && (
                  <button
                    type="button"
                    onClick={() => {
                      const resolved = resolveCountryAndTimezone(
                        undefined,
                        lead.preferredTimezone,
                        lead.regionOrCountry
                      );
                      const tId = leadTrialTeacherId || lead.assignedTeacherId || teachers[0]?.id || '';
                      const matchedT = teachers.find((t) => t.id === tId);
                      const cur = inferCurrencyForCountry(resolved.country);
                      setStudentFullName(lead.fullName);
                      setStudentEmail(lead.email);
                      setStudentPhone(lead.phone || '');
                      setStudentCountry(resolved.country);
                      setStudentTimezone(resolved.timezone);
                      setStudentCourseTitle(lead.courseTitle || 'Quran Reading with Tajweed');
                      setStudentTeacherId(tId);
                      setStudentCoordinatorId(
                        lead.assignedCoordinatorId || matchedT?.assignedCoordinatorId || ''
                      );
                      setStudentCurrency(cur);
                      setStudentFeeLocal(convertUsdToCurrency(studentFeeUsd || 45, cur));
                      setLeadDetailModalLead(null);
                      setShowCreateStudentForm(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#8C6218] bg-[#FFF5DF] border border-[#C28E2B]/40 rounded-xl cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Create Student Account</span>
                  </button>
                )}
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setLeadDetailModalLead(null)}
                    className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
                  >
                    Close
                  </button>
                  {perms.assign_trials && (
                    <button
                      type="submit"
                      disabled={isSavingLeadTrials || !leadTrialTeacherId}
                      className="px-5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      {isSavingLeadTrials ? 'Scheduling...' : 'Save & Schedule 2 Trials'}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        );
      })()}
    </div>
  );
}
