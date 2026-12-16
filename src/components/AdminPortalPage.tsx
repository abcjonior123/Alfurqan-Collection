import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Copy,
  CreditCard,
  DollarSign,
  Edit3,
  Eye,
  EyeOff,
  FileBarChart2,
  FileText,
  Film,
  Globe,
  GraduationCap,
  GripVertical,
  KeyRound,
  Languages,
  LayoutDashboard,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  PlayCircle,
  Plus,
  Receipt,
  Send,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  TrendingUp,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Volume2,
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
  AdminPortalUser,
  CertificateRecord,
  ComingSoonSubscriber,
  CustomSitePage,
  DirectMessageRecord,
  FeeLedgerStatus,
  FeeMonthRecord,
  FeeReminderRecord,
  FinanceFxRates,
  FinanceTransaction,
  InvoiceRecord,
  InvoiceStatus,
  MakeUpClassRecord,
  ParentMessageRecord,
  PaymentRecord,
  PaymentRecordStatus,
  PortalNotification,
  PortalRole,
  ProgressReportRecord,
  StaffPermissionKey,
  StaffRolePermissions,
  StudentLifecycleStatus,
  SupervisionReminderRecord,
  TeacherMonthlyReportRecord,
  TeacherSalaryRecord,
  TrialClassSession,
  VirtualMeetingRoom,
} from '../../server/store';
import type { StudentMeritProfile } from '../../server/academyModules';

const INITIAL_FINANCE_FX_RATES: FinanceFxRates = {
  USD: 278,
  GBP: 355,
  EUR: 302,
  CAD: 200,
  AUD: 182,
  SGD: 208,
  PKR: 1,
};
import AdminCertificatesPanel from './AdminCertificatesPanel';
import AdminFeaturedTeachersPanel from './AdminFeaturedTeachersPanel';
import AdminFeeDetailsPanel from './AdminFeeDetailsPanel';
import AdminFinancePanel from './AdminFinancePanel';
import AdminSalariesPanel from './AdminSalariesPanel';
import AttendanceMatrixPanel from './AttendanceMatrixPanel';
import { readDevPreviewFlag, writeDevPreviewFlag } from './ComingSoonOverlay';
import {
  AdminEmailStudioPanel,
  AdminSetupIntegrationsPanel,
  type DirectoryRecipientOption,
  type SentEmailLogItem,
  type ServerSecretsStatus,
  type SetupIntegrationSettings,
} from './AdminSetupAndEmailStudio';
import LiveClassReportsPanel from './LiveClassReportsPanel';
import MonthlyTeacherReportsPanel from './MonthlyTeacherReportsPanel';
import TeacherAttendancePanel from './TeacherAttendancePanel';
import TranslationAuditOverviewCard from './TranslationAuditOverviewCard';
import AdminTranslationTrainingHub from './AdminTranslationTrainingHub';
import { COURSES, TUITION_PLANS, type TuitionPlan } from '../data/academyData';
import InvoiceDocumentModal from './InvoiceDocumentModal';
import {
  DEFAULT_BLOG_CATEGORIES,
  type BlogArticle,
  type BlogBlock,
  type BlogBlockType,
  type BlogCategory,
  type BlogCategoryOption,
  type BlogFaqItem,
} from '../data/blogData';
import type {
  AcademyVideo,
  EbookItem,
  SelfPacedCourse,
  SelfPacedLesson,
} from '../data/catalogData';
import {
  SEED_FEATURED_TEACHERS,
  type FeaturedTeacherProfile,
  type FeaturedTeacherTrialBooking,
} from '../data/featuredTeachersData';
import {
  SPOKEN_ARABIC_STAGES,
  type AppSubscriptionPlan,
  type InteractiveCourse,
  type InteractiveLesson,
  type InteractiveLevel,
  type InteractiveQuizQuestion,
  type InteractiveStepCard,
  type SceneThemeId,
} from '../data/interactiveCoursesData';
import { resolveCountryAndTimezone } from '../data/worldCountriesTimezones';
import {
  WORLD_CURRENCIES,
  convertUsdToCurrency,
  findCurrencyOption,
  inferCurrencyForCountry,
} from '../data/worldCurrencies';
import {
  DEFAULT_STAFF_PERMISSIONS,
  DEFAULT_TEACHER_RATE_PKR,
  STAFF_PERMISSION_META,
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
import {
  buildShareableClassroomUrl,
  resolveClassroomHref,
} from '../utils/classroomLinks';
import type { PageRoute } from './Header';
import NotificationBellPanel from './NotificationBellPanel';
import PaginationBar from './PaginationBar';
import type {
  ClassSchedule,
  LessonLog,
  PublicPortalUser,
  TuitionBillingStatus,
} from './PortalPage';
import { CountryTimezoneFields, SearchableSelect } from './SearchableSelect';
import { SmartBackBar } from './SmartNavigationControls';
import StickyHorizontalScroll from './StickyHorizontalScroll';
import TeacherWeeklyScheduleGrid from './TeacherWeeklyScheduleGrid';
import PortalWorkspaceLayout, { type PortalMenuNode } from './PortalWorkspaceLayout';
import PortalGreetingHeader from './PortalGreetingHeader';
import PWAInstallPrompt from './PWAInstallPrompt';

export type LeadStatus = 'new' | 'scheduled' | 'enrolled' | 'archived';

export interface AdminLead {
  id: string;
  referenceId: string;
  type: 'trial' | 'contact';
  status: LeadStatus;
  fullName: string;
  email: string;
  phone: string;
  regionOrCountry: string;
  preferredTimezone?: string;
  courseTitle?: string;
  learnerType?: string;
  tutorGender?: string;
  preferredSlot?: string;
  notesOrMessage?: string;
  adminNotes?: string;
  assignedCoordinatorId?: string;
  assignedCoordinatorName?: string;
  assignedTeacherId?: string;
  assignedTeacherName?: string;
  trialClasses?: TrialClassSession[];
  permanentMeetingCode?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TuitionSettings {
  familyDiscountPercent: number;
  plans: TuitionPlan[];
}

export interface IntegrationSettings {
  ga4MeasurementId: string;
  adsensePublisherId: string;
  googleSiteVerification: string;
  paypalClientId: string;
  paypalBusinessEmail: string;
  paypalMeHandle: string;
  paypalSandbox: boolean;
}

interface AdminPortalPageProps {
  persistedToken?: string | null;
  onTokenChange?: (token: string | null) => void;
  onAuthChange?: (loggedIn: boolean) => void;
  onImpersonateUser?: (session: {
    token: string;
    userName: string;
    role: PortalRole;
  }) => void;
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onContentUpdated: () => Promise<void>;
}

type AdminTab =
  | 'overview'
  | 'leads'
  | 'featured-teachers'
  | 'users'
  | 'schedules'
  | 'virtual-classrooms'
  | 'live-translation'
  | 'attendance'
  | 'teacher-attendance'
  | 'monthly-reports'
  | 'reports'
  | 'certificates'
  | 'fee-details'
  | 'salaries'
  | 'finance'
  | 'invoices'
  | 'payments'
  | 'learning-app'
  | 'self-paced'
  | 'ebooks'
  | 'videos'
  | 'blog'
  | 'pages'
  | 'access-control'
  | 'notifications'
  | 'tuition'
  | 'integrations'
  | 'email-studio'
  | 'setup-guide';

type PeopleSegmentFilter =
  | 'all'
  | 'live-students'
  | 'alumni-students'
  | 'recorded-students'
  | 'app-students'
  | 'teacher'
  | 'parent'
  | 'manager'
  | 'coordinator'
  | 'accountant';

interface UserDraft {
  id?: string;
  role: PortalRole;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  timezone: string;
  countryOrTimezone: string;
  password: string;
  active: boolean;
  specialty: string;
  defaultMeetingLink: string;
  allowPersonalMeetingLink: boolean;
  allowScheduleMakeUpShift: boolean;
  allowEditRegularSchedule: boolean;
  hourlyRatePkr: number;
  courseTitle: string;
  assignedTeacherId: string;
  assignedCoordinatorId: string;
  assignedManagerId: string;
  currentMilestone: string;
  tuitionPlanName: string;
  classDurationMinutes: 30 | 40 | 60;
  tuitionCurrency: string;
  customMonthlyFeeLocal?: number;
  customMonthlyFeeUsd?: number;
  hourlyRateLocal?: number;
  hourlyRateUsd?: number;
  isFlexibleSchedule: boolean;
  applySiblingDiscount: boolean;
  isAdultStudent: boolean;
  alsoEnrolledAsStudent?: boolean;
  tuitionStatus: TuitionBillingStatus;
  meritPoints: number;
  enrolledLiveClasses: boolean;
  studentStatus: StudentLifecycleStatus;
  statusReason: string;
  completedCourseTitle: string;
  enrolledSelfPacedIds: string[];
  enrolledInteractiveCourseIds: string[];
  appSubscriptionPlan: 'monthly' | 'yearly' | null;
  linkedStudentIds: string[];
  customPermissions?: Partial<Record<StaffPermissionKey, boolean>>;
}

interface ScheduleDraft {
  id?: string;
  studentId: string;
  teacherId: string;
  courseTitle: string;
  daysOfWeek: string[];
  timeSlot: string;
  timezoneLabel: string;
  durationMinutes: 30 | 40 | 60;
  meetingLink: string;
  active: boolean;
}

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function createEmptyUserDraft(role: PortalRole): UserDraft {
  return {
    role,
    fullName: '',
    email: '',
    phone: '',
    country: 'United States',
    timezone: 'America/New_York (EST UTC-05:00)',
    countryOrTimezone: 'United States · America/New_York (EST UTC-05:00)',
    password: '',
    active: true,
    specialty: 'Quran Reading & Tajweed',
    defaultMeetingLink: '',
    allowPersonalMeetingLink: true,
    allowScheduleMakeUpShift: false,
    allowEditRegularSchedule: false,
    hourlyRatePkr: DEFAULT_TEACHER_RATE_PKR,
    courseTitle: COURSES[0]?.title || 'Quran Reading with Tajweed',
    assignedTeacherId: '',
    assignedCoordinatorId: '',
    assignedManagerId: '',
    currentMilestone: 'Starting Assessment & Qaida',
    tuitionPlanName: '3 Days / Week ($45)',
    classDurationMinutes: 30,
    tuitionCurrency: 'USD',
    customMonthlyFeeLocal: undefined,
    customMonthlyFeeUsd: undefined,
    hourlyRateLocal: undefined,
    hourlyRateUsd: undefined,
    isFlexibleSchedule: false,
    applySiblingDiscount: false,
    isAdultStudent: false,
    tuitionStatus: 'Trial Active',
    meritPoints: 0,
    enrolledLiveClasses: role === 'student',
    studentStatus: 'active',
    statusReason: '',
    completedCourseTitle: '',
    enrolledSelfPacedIds: [],
    enrolledInteractiveCourseIds: [],
    appSubscriptionPlan: null,
    linkedStudentIds: [],
    customPermissions: undefined,
  };
}

function createEmptyScheduleDraft(
  defaultStudentId = '',
  defaultTeacherId = ''
): ScheduleDraft {
  return {
    studentId: defaultStudentId,
    teacherId: defaultTeacherId,
    courseTitle: COURSES[0]?.title || 'Quran Reading with Tajweed',
    daysOfWeek: ['Mon', 'Wed', 'Fri'],
    timeSlot: '5:00 PM',
    timezoneLabel: 'America/New_York (EST UTC-05:00)',
    durationMinutes: 30,
    meetingLink: '',
    active: true,
  };
}

interface BlogBlockDraft {
  id: string;
  type: BlogBlockType;
  heading: string;
  paragraphsText: string;
  bulletsText: string;
  targetId: string;
  customHeading: string;
  customNote: string;
}

interface ArticleDraft {
  id?: string;
  title: string;
  slug: string;
  arabicAccent: string;
  category: Exclude<BlogCategory, 'all'>;
  author: string;
  readTime: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  seoKeywords: string;
  canonicalUrl: string;
  ogImageUrl: string;
  relatedCourseId: string;
  featuredTeacherId?: string;
  blocks: BlogBlockDraft[];
  faqItems: BlogFaqItem[];
}

function createEmptyBlogBlock(type: BlogBlockType = 'section'): BlogBlockDraft {
  const uid = `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id: uid,
    type,
    heading: type === 'section' ? '' : '',
    paragraphsText: '',
    bulletsText: '',
    targetId: '',
    customHeading: '',
    customNote: '',
  };
}

const EMPTY_ARTICLE_DRAFT: ArticleDraft = {
  title: '',
  slug: '',
  arabicAccent: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
  category: 'fiqh-islamic',
  author: 'Muhammad Usman · Alfurqan Academy',
  readTime: '5 min read',
  excerpt: '',
  seoTitle: '',
  seoDescription: '',
  focusKeyword: '',
  seoKeywords: '',
  canonicalUrl: '',
  ogImageUrl: '',
  relatedCourseId: 'quran-reading',
  featuredTeacherId: '',
  blocks: [
    {
      id: 'blk-init-1',
      type: 'section',
      heading: 'Key Takeaways',
      paragraphsText: '',
      bulletsText: '',
      targetId: '',
      customHeading: '',
      customNote: '',
    },
  ],
  faqItems: [],
};

interface SelfPacedDraft {
  id?: string;
  title: string;
  arabicAccent: string;
  category: SelfPacedCourse['category'];
  level: string;
  priceUsd: number;
  compareAtUsd: number;
  instructor: string;
  totalDuration: string;
  shortDescription: string;
  outcomesText: string;
  lessons: SelfPacedLesson[];
  comingSoon?: boolean;
}

function createEmptySelfPacedDraft(): SelfPacedDraft {
  return {
    title: '',
    arabicAccent: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
    category: 'Qaida & Reading',
    level: 'Beginner · All Ages',
    priceUsd: 29,
    compareAtUsd: 49,
    instructor: 'Muhammad Usman · Alfurqan Academy',
    totalDuration: '4 Hours Video',
    shortDescription: '',
    outcomesText: 'Step-by-step HD lessons\nRead at your own pace',
    comingSoon: false,
    lessons: [
      {
        id: 'new-l1',
        title: 'Lesson 1 — Course Introduction & Preview',
        duration: '12:00',
        videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        summary: 'Overview and learning plan for this recorded course.',
        isFreePreview: true,
      },
    ],
  };
}

interface EbookDraft {
  id?: string;
  title: string;
  arabicAccent: string;
  category: EbookItem['category'];
  author: string;
  pagesCount: number;
  priceUsd: number;
  compareAtUsd: number;
  coverImageUrl: string;
  downloadUrl: string;
  description: string;
  highlightsText: string;
  samplePreview: string;
}

function createEmptyEbookDraft(): EbookDraft {
  return {
    title: '',
    arabicAccent: 'اقْرَأْ بِاسْمِ رَبِّكَ',
    category: 'Qaida & Reading',
    author: 'Muhammad Usman · Alfurqan Academy',
    pagesCount: 64,
    priceUsd: 12,
    compareAtUsd: 20,
    coverImageUrl: '',
    downloadUrl: 'https://myquranschool.com/',
    description: '',
    highlightsText: 'Printable high-resolution PDF\nStep-by-step practice drills',
    samplePreview: '',
  };
}

function sanitizeWhatsAppHref(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return null;
  return `https://wa.me/${digits}`;
}

export default function AdminPortalPage({
  persistedToken,
  onTokenChange,
  onAuthChange,
  onImpersonateUser,
  onNavigate,
  onContentUpdated,
}: AdminPortalPageProps) {
  const [authMode, setAuthMode] = useState<'loading' | 'unclaimed' | 'claimed' | 'env'>('loading');
  const [token, setTokenState] = useState<string | null>(persistedToken ?? null);
  const setToken = useCallback(
    (nextToken: string | null) => {
      setTokenState(nextToken);
      onTokenChange?.(nextToken);
    },
    [onTokenChange]
  );

  useEffect(() => {
    onAuthChange?.(Boolean(token));
  }, [token, onAuthChange]);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  // Pages Visibility, Coming Soon Blur Overlay, Custom Pages, Staff Access & Notifications
  const [hiddenPages, setHiddenPages] = useState<string[]>([]);
  const [comingSoonPages, setComingSoonPages] = useState<string[]>([]);
  const [comingSoonSubscribers, setComingSoonSubscribers] = useState<ComingSoonSubscriber[]>([]);
  const [devPreviewEnabled, setDevPreviewEnabled] = useState<boolean>(() => readDevPreviewFlag());
  const [customPages, setCustomPages] = useState<CustomSitePage[]>([]);
  const [customPageDraft, setCustomPageDraft] = useState({
    title: '',
    slug: '',
    arabicAccent: '',
    body: '',
    ctaLabel: 'Book 2 Free Trials',
    ctaRoute: 'book-trial' as 'home' | 'book-trial' | 'live-courses' | 'interactive',
  });
  const [isSavingPages, setIsSavingPages] = useState(false);
  const [staffPermissions, setStaffPermissions] = useState<StaffRolePermissions>(
    DEFAULT_STAFF_PERMISSIONS
  );
  const [isSavingPermissions, setIsSavingPermissions] = useState(false);
  const [makeUpClasses, setMakeUpClasses] = useState<MakeUpClassRecord[]>([]);
  const [parentMessages, setParentMessages] = useState<ParentMessageRecord[]>([]);
  const [directMessages, setDirectMessages] = useState<DirectMessageRecord[]>([]);
  const [dmSearchQuery, setDmSearchQuery] = useState('');
  const [dmRoleFilter, setDmRoleFilter] = useState<'all' | 'staff' | 'families'>('all');
  const [adminDmRecipientId, setAdminDmRecipientId] = useState('');
  const [adminDmBody, setAdminDmBody] = useState('');
  const [isSendingAdminDm, setIsSendingAdminDm] = useState(false);
  const [supervisionReminders, setSupervisionReminders] = useState<SupervisionReminderRecord[]>([]);
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [parentReplyDrafts, setParentReplyDrafts] = useState<Record<string, string>>({});
  const [isSavingReplyId, setIsSavingReplyId] = useState<string | null>(null);
  const [dutyReminderDraft, setDutyReminderDraft] = useState<{
    recipientId: string;
    category: 'attendance' | 'homework' | 'online-presence' | 'general';
    message: string;
    isSending: boolean;
  }>({
    recipientId: '',
    category: 'general',
    message: '',
    isSending: false,
  });
  const [leadSlotShiftMap, setLeadSlotShiftMap] = useState<Record<string, number>>({});
  const [monitorDate, setMonitorDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [monitorTeacherId, setMonitorTeacherId] = useState('all');
  const [monitorStatus, setMonitorStatus] = useState<'all' | 'completed' | 'pending' | 'makeup'>('all');
  const [scheduleTimeSearch, setScheduleTimeSearch] = useState('');

  // Dashboard data
  const [featuredTeachers, setFeaturedTeachers] = useState<FeaturedTeacherProfile[]>(
    SEED_FEATURED_TEACHERS
  );
  const [featuredTeacherLeads, setFeaturedTeacherLeads] = useState<
    FeaturedTeacherTrialBooking[]
  >([]);
  const [leads, setLeads] = useState<AdminLead[]>([]);
  const [leadFilter, setLeadFilter] = useState<'all' | LeadStatus>('all');
  const [leadSearch, setLeadSearch] = useState('');
  const [leadsPage, setLeadsPage] = useState(1);
  const [editingLeadNotes, setEditingLeadNotes] = useState<Record<string, string>>({});
  const [leadDetailModalLead, setLeadDetailModalLead] = useState<AdminLead | null>(null);
  const [leadTrialTeacherId, setLeadTrialTeacherId] = useState('');
  const [leadTrial1Date, setLeadTrial1Date] = useState('');
  const [leadTrial1Time, setLeadTrial1Time] = useState('5:00 PM');
  const [leadTrial2Date, setLeadTrial2Date] = useState('');
  const [leadTrial2Time, setLeadTrial2Time] = useState('5:00 PM');
  const [leadTrialLink, setLeadTrialLink] = useState('');
  const [leadTrialNote, setLeadTrialNote] = useState('');
  const [isSavingLeadTrials, setIsSavingLeadTrials] = useState(false);

  const [blogCategories, setBlogCategories] = useState<BlogCategoryOption[]>(
    DEFAULT_BLOG_CATEGORIES
  );
  const [newCategoryLabel, setNewCategoryLabel] = useState('');
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [dragBlockIndex, setDragBlockIndex] = useState<number | null>(null);
  const [dragOverBlockIndex, setDragOverBlockIndex] = useState<number | null>(null);

  const [blogArticles, setBlogArticles] = useState<BlogArticle[]>([]);
  const [editingArticle, setEditingArticle] = useState<ArticleDraft | null>(null);
  const [isSavingArticle, setIsSavingArticle] = useState(false);

  const [tuitionSettings, setTuitionSettings] = useState<TuitionSettings | null>(null);
  const [isSavingTuition, setIsSavingTuition] = useState(false);

  const [integrations, setIntegrations] = useState<SetupIntegrationSettings>({
    ga4MeasurementId: '',
    adsensePublisherId: '',
    googleSiteVerification: '',
    paypalClientId: '',
    paypalBusinessEmail: '',
    paypalMeHandle: '',
    paypalSandbox: true,
    ownerEmail: '',
    smtpHost: '',
    smtpPort: 465,
    smtpSecure: true,
    smtpUser: '',
    smtpFrom: '',
    ownerWhatsappNumber: '',
    whatsappPhoneNumberId: '',
    twilioWhatsappFrom: '',
  });
  const [secretsStatus, setSecretsStatus] = useState<ServerSecretsStatus>({
    geminiApiKey: false,
    adminPasswordEnv: false,
    smtpPass: false,
    resendApiKey: false,
    callMeBotApiKey: false,
    whatsappCloudToken: false,
    twilioAccountSid: false,
    twilioAuthToken: false,
    paypalClientSecret: false,
    dataDirEnv: false,
    effectiveEmailReady: false,
    effectiveWhatsappReady: false,
  });
  const [sentEmailLogs, setSentEmailLogs] = useState<SentEmailLogItem[]>([]);
  const [isSavingIntegrations, setIsSavingIntegrations] = useState(false);

  // Portal Users, Class Schedules & Lesson Logs
  const [portalUsers, setPortalUsers] = useState<AdminPortalUser[]>([]);
  const [schedules, setSchedules] = useState<ClassSchedule[]>([]);
  const [lessonLogs, setLessonLogs] = useState<LessonLog[]>([]);
  const [userRoleFilter, setUserRoleFilter] = useState<PeopleSegmentFilter>('all');
  const [alumniSubFilter, setAlumniSubFilter] = useState<'all' | 'completed' | 'left'>('all');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [peoplePage, setPeoplePage] = useState(1);
  const [schedulesPage, setSchedulesPage] = useState(1);
  const [lessonLogsPage, setLessonLogsPage] = useState(1);
  const [invoicesPage, setInvoicesPage] = useState(1);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [parentChildrenSearch, setParentChildrenSearch] = useState('');
  const [editingUser, setEditingUser] = useState<UserDraft | null>(null);
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [lifecycleModal, setLifecycleModal] = useState<{
    student: AdminPortalUser;
    targetStatus: 'completed' | 'left';
    reason: string;
    completedCourseTitle: string;
  } | null>(null);
  const [isSavingLifecycle, setIsSavingLifecycle] = useState(false);
  const [revealedPasswordIds, setRevealedPasswordIds] = useState<Record<string, boolean>>({});
  const [scheduleTeacherModalUser, setScheduleTeacherModalUser] =
    useState<AdminPortalUser | null>(null);
  const [studentRecordModalUser, setStudentRecordModalUser] =
    useState<AdminPortalUser | null>(null);
  const [stackedActionModal, setStackedActionModal] = useState<{
    kind: 'invoice' | 'report';
    studentId: string;
    returnToStudent?: AdminPortalUser | null;
  } | null>(null);
  const [editingSchedule, setEditingSchedule] = useState<ScheduleDraft | null>(null);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);

  // Virtual Classrooms Hub & Live Studio State
  const [virtualRooms, setVirtualRooms] = useState<VirtualMeetingRoom[]>([]);
  const [liveRooms, setLiveRooms] = useState<
    { roomCode: string; participantCount: number; startedAt: string }[]
  >([]);
  const [newVirtualRoomTitle, setNewVirtualRoomTitle] = useState('');
  const [newVirtualRoomStudentId, setNewVirtualRoomStudentId] = useState('');
  const [newVirtualRoomTeacherId, setNewVirtualRoomTeacherId] = useState('');
  const [newVirtualRoomAllowDirectGuestJoin, setNewVirtualRoomAllowDirectGuestJoin] = useState(true);
  const [virtualRoomSearch, setVirtualRoomSearch] = useState('');
  const [isCreatingVirtualRoom, setIsCreatingVirtualRoom] = useState(false);
  const [lastGeneratedVirtualRoom, setLastGeneratedVirtualRoom] =
    useState<VirtualMeetingRoom | null>(null);
  const [vcSectionsOpen, setVcSectionsOpen] = useState({
    live: true,
    generator: true,
    monitor: true,
    teacherRooms: false,
    customRooms: false,
    studentLinks: false,
  });
  const [activeVcSectionKey, setActiveVcSectionKey] = useState<string>('all');

  // Quick Enroll Recorded / Learning App Student & Inline Fee Record Modals
  const [quickEnrollModal, setQuickEnrollModal] = useState<{
    mode: 'recorded' | 'app';
    targetType: 'existing' | 'new';
    existingStudentId: string;
    courseId: string;
    appPlan: 'monthly' | 'yearly';
    fullName: string;
    email: string;
    phone: string;
    password: string;
  } | null>(null);
  const [isSavingQuickEnroll, setIsSavingQuickEnroll] = useState(false);

  const [quickFeeModal, setQuickFeeModal] = useState<{
    student: AdminPortalUser;
    monthKey: string;
    status: FeeLedgerStatus;
    amountUsd: number;
    paidAt: string;
    paymentMethod: string;
    referenceNote: string;
  } | null>(null);
  const [isSavingQuickFee, setIsSavingQuickFee] = useState(false);

  // Invoices, Fee Details, Salaries, Finance, Certificates & Progress Reports
  const [feeLedger, setFeeLedger] = useState<FeeMonthRecord[]>([]);
  const [feeReminders, setFeeReminders] = useState<FeeReminderRecord[]>([]);
  const [teacherSalaries, setTeacherSalaries] = useState<TeacherSalaryRecord[]>([]);
  const [financeTransactions, setFinanceTransactions] = useState<FinanceTransaction[]>([]);
  const [financeFxRates, setFinanceFxRates] = useState<FinanceFxRates>(INITIAL_FINANCE_FX_RATES);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [invStudentId, setInvStudentId] = useState('');
  const [invRecipientName, setInvRecipientName] = useState('');
  const [invRecipientEmail, setInvRecipientEmail] = useState('');
  const [invRecipientPhone, setInvRecipientPhone] = useState('');
  const [invPlanOrTitle, setInvPlanOrTitle] = useState('Standard Plan · 3 Days/Week ($45)');
  const [invBillingMonth, setInvBillingMonth] = useState(() =>
    new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  );
  const [invAmountUsd, setInvAmountUsd] = useState(45);
  const [invDiscountPercent, setInvDiscountPercent] = useState(0);
  const [invDueDate, setInvDueDate] = useState(() =>
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [invNotes, setInvNotes] = useState('');
  const [invBillingMode, setInvBillingMode] = useState<'package' | 'hourly'>('package');
  const [invHourlyRateUsd, setInvHourlyRateUsd] = useState(12);
  const [invBilledHours, setInvBilledHours] = useState(8);
  const [invBillToSelf, setInvBillToSelf] = useState(false);
  const [invIncludedMonthKeys, setInvIncludedMonthKeys] = useState<string[]>([]);
  const [invCurrency, setInvCurrency] = useState('USD');
  const [invAttendanceBilled, setInvAttendanceBilled] = useState(false);
  const [invAttendanceMonthKey, setInvAttendanceMonthKey] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [invFromMonthKey, setInvFromMonthKey] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [invToMonthKey, setInvToMonthKey] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [isSavingInvoice, setIsSavingInvoice] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceRecord | null>(null);

  const [progressReports, setProgressReports] = useState<ProgressReportRecord[]>([]);
  const [repStudentId, setRepStudentId] = useState('');
  const [repPeriodType, setRepPeriodType] = useState<'weekly' | 'monthly'>('weekly');
  const [repPeriodLabel, setRepPeriodLabel] = useState(() =>
    new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) + ' · Week 1'
  );
  const [repTajweedScore, setRepTajweedScore] = useState(5);
  const [repAttendanceSummary, setRepAttendanceSummary] = useState('100% Regular Attendance');
  const [repSabaqCovered, setRepSabaqCovered] = useState('');
  const [repStrengths, setRepStrengths] = useState('');
  const [repAreasToImprove, setRepAreasToImprove] = useState('');
  const [repRemarks, setRepRemarks] = useState('');
  const [isSavingReport, setIsSavingReport] = useState(false);

  // Interactive Learning App & Subscriptions (Simplified 5-Stage 100-Level Manager)
  const [interactiveCourses, setInteractiveCourses] = useState<InteractiveCourse[]>([]);
  const [appSubscriptionPlans, setAppSubscriptionPlans] = useState<AppSubscriptionPlan[]>([]);
  const [isSavingAppSubs, setIsSavingAppSubs] = useState(false);
  const [editingInteractiveCourse, setEditingInteractiveCourse] =
    useState<InteractiveCourse | null>(null);
  const [isCreatingNewInteractive, setIsCreatingNewInteractive] = useState(false);
  const [adminIntStageFilter, setAdminIntStageFilter] = useState<'all' | number>(1);
  const [adminIntSearch, setAdminIntSearch] = useState('');
  const [activeEditLevelId, setActiveEditLevelId] = useState<string | null>(null);
  const [isSavingInteractiveCourse, setIsSavingInteractiveCourse] = useState(false);

  // Self-Paced Recorded Courses, Ebooks, Videos & PayPal Payments
  const [selfPacedCourses, setSelfPacedCourses] = useState<SelfPacedCourse[]>([]);
  const [editingCourse, setEditingCourse] = useState<SelfPacedDraft | null>(null);
  const [isSavingCourse, setIsSavingCourse] = useState(false);

  const [ebooks, setEbooks] = useState<EbookItem[]>([]);
  const [editingEbook, setEditingEbook] = useState<EbookDraft | null>(null);
  const [isSavingEbook, setIsSavingEbook] = useState(false);

  const [videos, setVideos] = useState<AcademyVideo[]>([]);
  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoCategory, setNewVideoCategory] =
    useState<AcademyVideo['category']>('Tajweed & Qaida');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newVideoDuration, setNewVideoDuration] = useState('12:00');
  const [newVideoDescription, setNewVideoDescription] = useState('');
  const [isSavingVideo, setIsSavingVideo] = useState(false);

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [teacherMonthlyReports, setTeacherMonthlyReports] = useState<TeacherMonthlyReportRecord[]>([]);

  useEffect(() => {
    if (workspaceRef.current) {
      workspaceRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  // Check initial auth mode
  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth-status')
      .then((res) => res.json())
      .then((data: { ok?: boolean; mode?: 'env' | 'claimed' | 'unclaimed' }) => {
        if (!active) return;
        setAuthMode(data.mode || 'claimed');
      })
      .catch(() => {
        if (active) setAuthMode('claimed');
      });
    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = useCallback(
    async (authToken: string) => {
      setIsLoadingData(true);
      try {
        const res = await fetch('/api/admin/dashboard', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401) {
          setToken(null);
          setAuthError('Session expired. Please sign in again.');
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          featuredTeachers?: FeaturedTeacherProfile[];
          featuredTeacherLeads?: FeaturedTeacherTrialBooking[];
          leads?: AdminLead[];
          blogCategories?: BlogCategoryOption[];
          blogArticles?: BlogArticle[];
          tuitionSettings?: TuitionSettings;
          integrations?: SetupIntegrationSettings;
          portalUsers?: AdminPortalUser[];
          schedules?: ClassSchedule[];
          lessonLogs?: LessonLog[];
          selfPacedCourses?: SelfPacedCourse[];
          ebooks?: EbookItem[];
          videos?: AcademyVideo[];
          payments?: PaymentRecord[];
          invoices?: InvoiceRecord[];
          feeLedger?: FeeMonthRecord[];
          feeReminders?: FeeReminderRecord[];
          teacherSalaries?: TeacherSalaryRecord[];
          financeTransactions?: FinanceTransaction[];
          financeFxRates?: FinanceFxRates;
          certificates?: CertificateRecord[];
          progressReports?: ProgressReportRecord[];
          interactiveCourses?: InteractiveCourse[];
          appSubscriptionPlans?: AppSubscriptionPlan[];
          hiddenPages?: string[];
          comingSoonPages?: string[];
          comingSoonSubscribers?: ComingSoonSubscriber[];
          customPages?: CustomSitePage[];
          staffPermissions?: StaffRolePermissions;
          makeUpClasses?: MakeUpClassRecord[];
          parentMessages?: ParentMessageRecord[];
          directMessages?: DirectMessageRecord[];
          supervisionReminders?: SupervisionReminderRecord[];
          notifications?: PortalNotification[];
          virtualRooms?: VirtualMeetingRoom[];
          liveRooms?: { roomCode: string; participantCount: number; startedAt: string }[];
          secretsStatus?: ServerSecretsStatus;
          sentEmailLogs?: SentEmailLogItem[];
          teacherMonthlyReports?: TeacherMonthlyReportRecord[];
        };
        if (data.ok) {
          if (Array.isArray(data.featuredTeachers) && data.featuredTeachers.length > 0) {
            setFeaturedTeachers(data.featuredTeachers);
          }
          setFeaturedTeacherLeads(
            Array.isArray(data.featuredTeacherLeads) ? data.featuredTeacherLeads : []
          );
          setLeads(data.leads || []);
          if (data.blogCategories && data.blogCategories.length > 0) {
            setBlogCategories(data.blogCategories);
          }
          setBlogArticles(data.blogArticles || []);
          setTuitionSettings(data.tuitionSettings || null);
          if (data.integrations) {
            setIntegrations({
              ga4MeasurementId: data.integrations.ga4MeasurementId || '',
              adsensePublisherId: data.integrations.adsensePublisherId || '',
              googleSiteVerification: data.integrations.googleSiteVerification || '',
              paypalClientId: data.integrations.paypalClientId || '',
              paypalBusinessEmail: data.integrations.paypalBusinessEmail || '',
              paypalMeHandle: data.integrations.paypalMeHandle || '',
              paypalSandbox: data.integrations.paypalSandbox ?? true,
              ownerEmail: data.integrations.ownerEmail || '',
              smtpHost: data.integrations.smtpHost || '',
              smtpPort: data.integrations.smtpPort || 465,
              smtpSecure: data.integrations.smtpSecure ?? true,
              smtpUser: data.integrations.smtpUser || '',
              smtpFrom: data.integrations.smtpFrom || '',
              ownerWhatsappNumber: data.integrations.ownerWhatsappNumber || '',
              whatsappPhoneNumberId: data.integrations.whatsappPhoneNumberId || '',
              twilioWhatsappFrom: data.integrations.twilioWhatsappFrom || '',
            });
          }
          if (data.secretsStatus) {
            setSecretsStatus(data.secretsStatus);
          }
          setSentEmailLogs(Array.isArray(data.sentEmailLogs) ? data.sentEmailLogs : []);
          setPortalUsers(data.portalUsers || []);
          setSchedules(data.schedules || []);
          setLessonLogs(data.lessonLogs || []);
          setSelfPacedCourses(data.selfPacedCourses || []);
          setEbooks(data.ebooks || []);
          setVideos(data.videos || []);
          setPayments(data.payments || []);
          setInvoices(data.invoices || []);
          setFeeLedger(data.feeLedger || []);
          setFeeReminders(data.feeReminders || []);
          setTeacherSalaries(data.teacherSalaries || []);
          setFinanceTransactions(data.financeTransactions || []);
          if (data.financeFxRates) {
            setFinanceFxRates(data.financeFxRates);
          }
          setCertificates(data.certificates || []);
          setProgressReports(data.progressReports || []);
          setHiddenPages(Array.isArray(data.hiddenPages) ? data.hiddenPages : []);
          setComingSoonPages(Array.isArray(data.comingSoonPages) ? data.comingSoonPages : []);
          setComingSoonSubscribers(
            Array.isArray(data.comingSoonSubscribers) ? data.comingSoonSubscribers : []
          );
          setCustomPages(Array.isArray(data.customPages) ? data.customPages : []);
          if (data.staffPermissions) {
            setStaffPermissions(data.staffPermissions);
          }
          setMakeUpClasses(Array.isArray(data.makeUpClasses) ? data.makeUpClasses : []);
          setParentMessages(Array.isArray(data.parentMessages) ? data.parentMessages : []);
          setDirectMessages(Array.isArray(data.directMessages) ? data.directMessages : []);
          setSupervisionReminders(
            Array.isArray(data.supervisionReminders) ? data.supervisionReminders : []
          );
          setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
          setVirtualRooms(Array.isArray(data.virtualRooms) ? data.virtualRooms : []);
          setLiveRooms(Array.isArray(data.liveRooms) ? data.liveRooms : []);
          setTeacherMonthlyReports(
            Array.isArray(data.teacherMonthlyReports) ? data.teacherMonthlyReports : []
          );
          const loadedInt = data.interactiveCourses || [];
          setInteractiveCourses(loadedInt);
          setAppSubscriptionPlans(data.appSubscriptionPlans || []);
          if (loadedInt.length > 0 && !editingInteractiveCourse) {
            setEditingInteractiveCourse(
              JSON.parse(JSON.stringify(loadedInt[0])) as InteractiveCourse
            );
          }
        }
      } catch {
        setStatusBanner('Could not load dashboard data. Please refresh.');
      } finally {
        setIsLoadingData(false);
      }
    },
    [setToken]
  );

  const handleCreateAdminVirtualRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setIsCreatingVirtualRoom(true);
    setStatusBanner('');
    try {
      const res = await fetch('/api/admin/classrooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newVirtualRoomTitle.trim() || 'Alfurqan Live Virtual Meeting',
          studentId: newVirtualRoomStudentId || undefined,
          teacherId: newVirtualRoomTeacherId || undefined,
          allowDirectGuestJoin: newVirtualRoomAllowDirectGuestJoin,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        room?: VirtualMeetingRoom;
        virtualRooms?: VirtualMeetingRoom[];
      };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not create meeting room.');
        return;
      }
      if (data.virtualRooms) setVirtualRooms(data.virtualRooms);
      if (data.room) setLastGeneratedVirtualRoom(data.room);
      setNewVirtualRoomTitle('');
      setNewVirtualRoomStudentId('');
      setNewVirtualRoomTeacherId('');
      setStatusBanner(
        `New Virtual Classroom created: ${data.room?.roomCode || 'Ready'}`
      );
    } catch {
      setStatusBanner('Network error while creating virtual classroom.');
    } finally {
      setIsCreatingVirtualRoom(false);
    }
  };

  const handleDeleteAdminVirtualRoom = async (roomId: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/classrooms/${encodeURIComponent(roomId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        virtualRooms?: VirtualMeetingRoom[];
      };
      if (res.ok && data.ok && data.virtualRooms) {
        setVirtualRooms(data.virtualRooms);
        setStatusBanner('Virtual meeting room removed.');
      }
    } catch {
      setStatusBanner('Could not delete virtual meeting room.');
    }
  };

  useEffect(() => {
    if (persistedToken) {
      setTokenState(persistedToken);
      void loadDashboard(persistedToken);
    }
  }, [persistedToken, loadDashboard]);

  const handleBootstrap = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passwordInput.length < 8) {
      setAuthError('Password must be at least 8 characters long.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }
    setIsAuthenticating(true);
    try {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(data.error || 'Could not save admin password.');
        return;
      }
      setAuthMode('claimed');
      setToken(data.token);
      setPasswordInput('');
      setConfirmPasswordInput('');
      await loadDashboard(data.token);
    } catch {
      setAuthError('Network error while setting up admin access.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!passwordInput) {
      setAuthError('Please enter your admin password.');
      return;
    }
    setIsAuthenticating(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(data.error || 'Invalid password.');
        return;
      }
      setToken(data.token);
      setPasswordInput('');
      await loadDashboard(data.token);
    } catch {
      setAuthError('Network error while signing in.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleLeadUpdate = async (
    leadId: string,
    updates: {
      status?: LeadStatus;
      adminNotes?: string;
      assignedCoordinatorId?: string;
      assignedTeacherId?: string;
    }
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/leads/${encodeURIComponent(leadId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(updates),
    });
    const data = (await res.json()) as { ok?: boolean; lead?: AdminLead };
    if (res.ok && data.ok && data.lead) {
      setLeads((prev) => prev.map((l) => (l.id === leadId ? data.lead! : l)));
      if (leadDetailModalLead?.id === leadId) {
        setLeadDetailModalLead(data.lead);
      }
      setStatusBanner(
        updates.assignedTeacherId
          ? `Trial class assigned to ${data.lead.assignedTeacherName || 'teacher'} & scheduled.`
          : 'Lead record updated.'
      );
    }
  };

  const openLeadDetailModal = (lead: AdminLead) => {
    const today = new Date();
    const d1 = new Date(today.getTime() + 86400000).toISOString().slice(0, 10);
    const d2 = new Date(today.getTime() + 3 * 86400000).toISOString().slice(0, 10);
    const t1 = lead.trialClasses?.find((t) => t.trialNumber === 1);
    const t2 = lead.trialClasses?.find((t) => t.trialNumber === 2);
    const fallbackTeacherId = lead.assignedTeacherId || '';
    const fallbackTeacher = teachersList.find((t) => t.id === fallbackTeacherId);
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
      setStatusBanner('Please select a teacher for the 2 Free Trial classes.');
      return;
    }
    setIsSavingLeadTrials(true);
    try {
      const trialsPayload = [
        ...(leadTrial1Date
          ? [{ trialNumber: 1, date: leadTrial1Date, timeSlot: leadTrial1Time, meetingLink: leadTrialLink.trim() || undefined }]
          : []),
        ...(leadTrial2Date
          ? [{ trialNumber: 2, date: leadTrial2Date, timeSlot: leadTrial2Time, meetingLink: leadTrialLink.trim() || undefined }]
          : []),
      ];
      const res = await fetch(
        `/api/admin/leads/${encodeURIComponent(leadDetailModalLead.id)}/assign-trials`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            teacherId: leadTrialTeacherId,
            timezoneLabel:
              leadDetailModalLead.preferredTimezone || leadDetailModalLead.regionOrCountry,
            trials: trialsPayload,
            adminNotes: leadTrialNote,
          }),
        }
      );
      const data = (await res.json()) as { ok?: boolean; lead?: AdminLead; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not schedule trial classes.');
        return;
      }
      if (data.lead) {
        setLeadDetailModalLead(data.lead);
      }
      await loadDashboard(token);
      setStatusBanner('2 Free Trial classes scheduled and synced across Teacher, Student & Parent portals.');
    } finally {
      setIsSavingLeadTrials(false);
    }
  };

  const handleSetPageStatus = async (
    pageId: string,
    status: 'live' | 'coming-soon' | 'hidden'
  ) => {
    if (!token) return;
    const nextHidden =
      status === 'hidden'
        ? Array.from(new Set([...hiddenPages, pageId]))
        : hiddenPages.filter((p) => p !== pageId);
    const nextComingSoon =
      status === 'coming-soon'
        ? Array.from(new Set([...comingSoonPages, pageId]))
        : comingSoonPages.filter((p) => p !== pageId);

    setIsSavingPages(true);
    try {
      const res = await fetch('/api/admin/pages', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          hiddenPages: nextHidden,
          comingSoonPages: nextComingSoon,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        hiddenPages?: string[];
        comingSoonPages?: string[];
        error?: string;
      };
      if (res.ok && data.ok) {
        if (data.hiddenPages) setHiddenPages(data.hiddenPages);
        if (data.comingSoonPages) setComingSoonPages(data.comingSoonPages);
        await onContentUpdated();
        const label =
          status === 'coming-soon'
            ? 'Coming Soon (Blur Mode)'
            : status === 'hidden'
            ? 'Hidden'
            : 'Live';
        setStatusBanner(`Page status updated to ${label}.`);
      } else {
        setStatusBanner(data.error || 'Could not update page visibility.');
      }
    } finally {
      setIsSavingPages(false);
    }
  };

  const handleDeleteComingSoonSubscriber = async (subscriberId: string) => {
    if (!token) return;
    const res = await fetch(
      `/api/admin/coming-soon/subscribers/${encodeURIComponent(subscriberId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const data = (await res.json()) as {
      ok?: boolean;
      comingSoonSubscribers?: ComingSoonSubscriber[];
    };
    if (res.ok && data.ok && data.comingSoonSubscribers) {
      setComingSoonSubscribers(data.comingSoonSubscribers);
      setStatusBanner('Launch subscriber removed.');
    }
  };

  const handleToggleDevPreviewFlag = (enabled: boolean) => {
    writeDevPreviewFlag(enabled);
    setDevPreviewEnabled(enabled);
    setStatusBanner(
      enabled
        ? 'Local Developer Preview flag enabled — unblurred Coming Soon previews remain active in this browser.'
        : 'Local Developer Preview flag cleared.'
    );
  };

  const handleCreateCustomPage = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setIsSavingPages(true);
    try {
      const res = await fetch('/api/admin/custom-pages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(customPageDraft),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        customPages?: CustomSitePage[];
        error?: string;
      };
      if (res.ok && data.ok && data.customPages) {
        setCustomPages(data.customPages);
        setCustomPageDraft({
          title: '',
          slug: '',
          arabicAccent: '',
          body: '',
          ctaLabel: 'Book 2 Free Trials',
          ctaRoute: 'book-trial',
        });
        await onContentUpdated();
        setStatusBanner('Custom website page created and published.');
      } else {
        setStatusBanner(data.error || 'Could not create custom page.');
      }
    } finally {
      setIsSavingPages(false);
    }
  };

  const handleToggleCustomPageVisible = async (page: CustomSitePage) => {
    if (!token) return;
    const res = await fetch(`/api/admin/custom-pages/${encodeURIComponent(page.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ visible: !page.visible }),
    });
    const data = (await res.json()) as { ok?: boolean; customPages?: CustomSitePage[] };
    if (res.ok && data.ok && data.customPages) {
      setCustomPages(data.customPages);
      await onContentUpdated();
      setStatusBanner(`Page "${page.title}" ${page.visible ? 'hidden' : 'published'}.`);
    }
  };

  const handleDeleteCustomPage = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/custom-pages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json()) as { ok?: boolean; customPages?: CustomSitePage[] };
    if (res.ok && data.ok && data.customPages) {
      setCustomPages(data.customPages);
      await onContentUpdated();
      setStatusBanner('Custom page deleted.');
    }
  };

  const handleSaveStaffPermissions = async () => {
    if (!token) return;
    setIsSavingPermissions(true);
    try {
      const res = await fetch('/api/admin/permissions', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(staffPermissions),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        staffPermissions?: StaffRolePermissions;
        error?: string;
      };
      if (res.ok && data.ok && data.staffPermissions) {
        setStaffPermissions(data.staffPermissions);
        setStatusBanner('Manager & Coordinator portal permissions saved cleanly.');
      } else {
        setStatusBanner(data.error || 'Could not update staff permissions.');
      }
    } finally {
      setIsSavingPermissions(false);
    }
  };

  const handleReplyParentMessage = async (msgId: string, resolve = false) => {
    if (!token) return;
    const reply = (parentReplyDrafts[msgId] || '').trim();
    if (!reply && !resolve) return;
    setIsSavingReplyId(msgId);
    try {
      const res = await fetch(`/api/admin/parent-messages/${encodeURIComponent(msgId)}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reply, resolve }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        parentMessage?: ParentMessageRecord;
        error?: string;
      };
      if (res.ok && data.ok && data.parentMessage) {
        setParentMessages((prev) =>
          prev.map((m) => (m.id === msgId ? data.parentMessage! : m))
        );
        setParentReplyDrafts((prev) => ({ ...prev, [msgId]: '' }));
        setStatusBanner(resolve ? 'Inquiry marked resolved.' : 'Reply sent to parent portal.');
      } else {
        setStatusBanner(data.error || 'Could not send reply.');
      }
    } finally {
      setIsSavingReplyId(null);
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/leads/${encodeURIComponent(leadId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setLeads((prev) => prev.filter((l) => l.id !== leadId));
      setStatusBanner('Lead removed from database.');
    }
  };

  const handleAddBlogCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !newCategoryLabel.trim()) return;
    setIsSavingCategory(true);
    setStatusBanner('');
    try {
      const res = await fetch('/api/admin/blog-categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ label: newCategoryLabel.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        blogCategories?: BlogCategoryOption[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.blogCategories) {
        setStatusBanner(data.error || 'Could not add blog category.');
        return;
      }
      setBlogCategories(data.blogCategories);
      setNewCategoryLabel('');
      await onContentUpdated();
      setStatusBanner('New blog category added and active.');
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleDeleteBlogCategory = async (catId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/blog-categories/${encodeURIComponent(catId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json()) as {
      ok?: boolean;
      blogCategories?: BlogCategoryOption[];
      error?: string;
    };
    if (res.ok && data.ok && data.blogCategories) {
      setBlogCategories(data.blogCategories);
      await onContentUpdated();
      setStatusBanner('Blog category removed.');
    } else {
      setStatusBanner(data.error || 'Could not delete category.');
    }
  };

  const handleSaveArticle = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !editingArticle) return;
    setIsSavingArticle(true);
    setStatusBanner('');

    const mappedBlocks: BlogBlock[] = editingArticle.blocks
      .map((blk): BlogBlock | null => {
        if (blk.type === 'section') {
          const paragraphs = blk.paragraphsText
            .split(/\n+/)
            .map((p) => p.trim())
            .filter(Boolean);
          const bullets = blk.bulletsText
            .split(/\n+/)
            .map((b) => b.trim())
            .filter(Boolean);
          if (!blk.heading.trim() || paragraphs.length === 0) return null;
          return {
            id: blk.id,
            type: 'section',
            heading: blk.heading.trim(),
            paragraphs,
            bullets: bullets.length > 0 ? bullets : undefined,
          };
        }
        if (!blk.targetId.trim()) return null;
        return {
          id: blk.id,
          type: blk.type,
          targetId: blk.targetId.trim(),
          customHeading: blk.customHeading.trim() || undefined,
          customNote: blk.customNote.trim() || undefined,
        };
      })
      .filter((b): b is BlogBlock => b !== null);

    const sections = mappedBlocks
      .filter((b) => b.type === 'section')
      .map((b) => ({
        heading: b.heading || '',
        paragraphs: b.paragraphs || [],
        bullets: b.bullets,
      }));

    if (sections.length === 0) {
      setIsSavingArticle(false);
      setStatusBanner(
        'Please include at least one Content Section block with a heading and paragraph.'
      );
      return;
    }

    const payload = {
      title: editingArticle.title,
      slug: editingArticle.slug || undefined,
      arabicAccent: editingArticle.arabicAccent,
      category: editingArticle.category,
      author: editingArticle.author,
      readTime: editingArticle.readTime,
      excerpt: editingArticle.excerpt,
      seoTitle: editingArticle.seoTitle || undefined,
      seoDescription: editingArticle.seoDescription,
      focusKeyword: editingArticle.focusKeyword || undefined,
      seoKeywords: editingArticle.seoKeywords || undefined,
      canonicalUrl: editingArticle.canonicalUrl || undefined,
      ogImageUrl: editingArticle.ogImageUrl || undefined,
      relatedCourseId: editingArticle.relatedCourseId,
      featuredTeacherId: editingArticle.featuredTeacherId || undefined,
      blocks: mappedBlocks,
      sections,
      faqItems: editingArticle.faqItems.filter(
        (f) => f.question.trim().length >= 4 && f.answer.trim().length >= 6
      ),
    };

    try {
      const isEdit = Boolean(editingArticle.id);
      const url = isEdit
        ? `/api/admin/blog/${encodeURIComponent(editingArticle.id!)}`
        : '/api/admin/blog';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        article?: BlogArticle;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.article) {
        setStatusBanner(data.error || 'Could not save article.');
        return;
      }
      setEditingArticle(null);
      await loadDashboard(token);
      await onContentUpdated();
      setStatusBanner(isEdit ? 'SEO Blog article updated live.' : 'New SEO blog article published live.');
    } finally {
      setIsSavingArticle(false);
    }
  };

  const handleDeleteArticle = async (articleId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/blog/${encodeURIComponent(articleId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await loadDashboard(token);
      await onContentUpdated();
      setStatusBanner('Blog article deleted.');
    }
  };

  const handleSaveTuition = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !tuitionSettings) return;
    setIsSavingTuition(true);
    try {
      const res = await fetch('/api/admin/tuition', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(tuitionSettings),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        tuitionSettings?: TuitionSettings;
        error?: string;
      };
      if (res.ok && data.ok && data.tuitionSettings) {
        setTuitionSettings(data.tuitionSettings);
        await onContentUpdated();
        setStatusBanner('Tuition plans and family discount updated live across website.');
      } else {
        setStatusBanner(data.error || 'Failed to update tuition settings.');
      }
    } finally {
      setIsSavingTuition(false);
    }
  };

  const handleSaveIntegrations = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setIsSavingIntegrations(true);
    setStatusBanner('');
    try {
      const res = await fetch('/api/admin/integrations', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(integrations),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        integrations?: SetupIntegrationSettings;
        error?: string;
      };
      if (res.ok && data.ok && data.integrations) {
        setIntegrations(data.integrations);
        await onContentUpdated();
        setStatusBanner(
          'PayPal Gateway, Google Analytics, Search Console & AdSense settings saved live.'
        );
      } else {
        setStatusBanner(data.error || 'Could not save integration settings.');
      }
    } finally {
      setIsSavingIntegrations(false);
    }
  };

  const handleSavePortalUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !editingUser) return;
    setIsSavingUser(true);
    setStatusBanner('');

    try {
      const isEdit = Boolean(editingUser.id);
      const url = isEdit
        ? `/api/admin/users/${encodeURIComponent(editingUser.id!)}`
        : '/api/admin/users';
      const combinedRegion = `${editingUser.country} · ${editingUser.timezone}`;
      const payload = isEdit
        ? {
            fullName: editingUser.fullName,
            email: editingUser.email,
            phone: editingUser.phone,
            country: editingUser.country,
            timezone: editingUser.timezone,
            countryOrTimezone: combinedRegion,
            newPassword: editingUser.password || undefined,
            active: editingUser.active,
            specialty: editingUser.specialty,
            defaultMeetingLink: editingUser.defaultMeetingLink,
            allowPersonalMeetingLink:
              editingUser.role === 'teacher'
                ? editingUser.allowPersonalMeetingLink
                : undefined,
            allowScheduleMakeUpShift:
              editingUser.role === 'teacher'
                ? Boolean(editingUser.allowScheduleMakeUpShift)
                : undefined,
            allowEditRegularSchedule:
              editingUser.role === 'teacher'
                ? Boolean(editingUser.allowEditRegularSchedule)
                : undefined,
            hourlyRatePkr:
              editingUser.role === 'teacher' ? editingUser.hourlyRatePkr : undefined,
            courseTitle: editingUser.courseTitle,
            assignedTeacherId: editingUser.assignedTeacherId,
            assignedCoordinatorId:
              editingUser.role === 'student' || editingUser.role === 'teacher'
                ? editingUser.assignedCoordinatorId || undefined
                : undefined,
            assignedManagerId:
              editingUser.role === 'coordinator'
                ? editingUser.assignedManagerId || undefined
                : undefined,
            currentMilestone: editingUser.currentMilestone,
            tuitionPlanName: editingUser.tuitionPlanName,
            classDurationMinutes:
              editingUser.role === 'student' ? editingUser.classDurationMinutes : undefined,
            tuitionCurrency:
              editingUser.role === 'student' ? editingUser.tuitionCurrency : undefined,
            customMonthlyFeeLocal:
              editingUser.role === 'student' ? editingUser.customMonthlyFeeLocal : undefined,
            hourlyRateLocal:
              editingUser.role === 'student' ? editingUser.hourlyRateLocal : undefined,
            hourlyRateUsd:
              editingUser.role === 'student' ? editingUser.hourlyRateUsd : undefined,
            isFlexibleSchedule:
              editingUser.role === 'student'
                ? Boolean(
                    editingUser.isFlexibleSchedule ||
                      editingUser.tuitionPlanName === 'Pay Per Hour'
                  )
                : undefined,
            tuitionStatus: editingUser.tuitionStatus,
            meritPoints: editingUser.meritPoints,
            enrolledLiveClasses:
              editingUser.role === 'student' ? editingUser.enrolledLiveClasses : undefined,
            studentStatus:
              editingUser.role === 'student' ? editingUser.studentStatus : undefined,
            statusReason:
              editingUser.role === 'student' ? editingUser.statusReason : undefined,
            completedCourseTitle:
              editingUser.role === 'student' ? editingUser.completedCourseTitle : undefined,
            customMonthlyFeeUsd:
              editingUser.role === 'student' ? editingUser.customMonthlyFeeUsd : undefined,
            applySiblingDiscount:
              editingUser.role === 'student'
                ? Boolean(editingUser.applySiblingDiscount)
                : undefined,
            isAdultStudent:
              editingUser.role === 'student' ? Boolean(editingUser.isAdultStudent) : undefined,
            alsoEnrolledAsStudent:
              editingUser.role === 'parent' ? Boolean(editingUser.alsoEnrolledAsStudent) : undefined,
            enrolledSelfPacedIds: editingUser.enrolledSelfPacedIds,
            enrolledInteractiveCourseIds:
              editingUser.role === 'student'
                ? editingUser.enrolledInteractiveCourseIds
                : undefined,
            appSubscriptionPlan:
              editingUser.role === 'student' ? editingUser.appSubscriptionPlan : undefined,
            linkedStudentIds: editingUser.linkedStudentIds,
            customPermissions:
              editingUser.role === 'manager' ||
              editingUser.role === 'coordinator' ||
              editingUser.role === 'accountant'
                ? editingUser.customPermissions
                : undefined,
          }
        : {
            ...editingUser,
            countryOrTimezone: combinedRegion,
            allowPersonalMeetingLink:
              editingUser.role === 'teacher'
                ? editingUser.allowPersonalMeetingLink
                : undefined,
            allowScheduleMakeUpShift:
              editingUser.role === 'teacher'
                ? Boolean(editingUser.allowScheduleMakeUpShift)
                : undefined,
            allowEditRegularSchedule:
              editingUser.role === 'teacher'
                ? Boolean(editingUser.allowEditRegularSchedule)
                : undefined,
            assignedCoordinatorId:
              editingUser.role === 'student' || editingUser.role === 'teacher'
                ? editingUser.assignedCoordinatorId || undefined
                : undefined,
            assignedManagerId:
              editingUser.role === 'coordinator'
                ? editingUser.assignedManagerId || undefined
                : undefined,
            classDurationMinutes:
              editingUser.role === 'student' ? editingUser.classDurationMinutes : undefined,
            tuitionCurrency:
              editingUser.role === 'student' ? editingUser.tuitionCurrency : undefined,
            customMonthlyFeeLocal:
              editingUser.role === 'student' ? editingUser.customMonthlyFeeLocal : undefined,
            customMonthlyFeeUsd:
              editingUser.role === 'student' ? editingUser.customMonthlyFeeUsd : undefined,
            hourlyRateLocal:
              editingUser.role === 'student' ? editingUser.hourlyRateLocal : undefined,
            hourlyRateUsd:
              editingUser.role === 'student' ? editingUser.hourlyRateUsd : undefined,
            isFlexibleSchedule:
              editingUser.role === 'student'
                ? Boolean(
                    editingUser.isFlexibleSchedule ||
                      editingUser.tuitionPlanName === 'Pay Per Hour'
                  )
                : undefined,
            applySiblingDiscount:
              editingUser.role === 'student'
                ? Boolean(editingUser.applySiblingDiscount)
                : undefined,
            isAdultStudent:
              editingUser.role === 'student' ? Boolean(editingUser.isAdultStudent) : undefined,
            alsoEnrolledAsStudent:
              editingUser.role === 'parent' ? Boolean(editingUser.alsoEnrolledAsStudent) : undefined,
          };

      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not save portal user.');
        return;
      }
      setEditingUser(null);
      await loadDashboard(token);
      setStatusBanner(
        isEdit
          ? 'Portal account updated cleanly.'
          : 'New portal account created—email & password saved in People Directory.'
      );
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleImpersonatePortalUser = async (target: AdminPortalUser) => {
    if (!token) return;
    setStatusBanner('');
    const res = await fetch(
      `/api/admin/portal-users/${encodeURIComponent(target.id)}/impersonate`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const data = (await res.json()) as {
      ok?: boolean;
      token?: string;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.token) {
      setStatusBanner(data.error || 'Could not open user portal.');
      return;
    }
    if (onImpersonateUser) {
      onImpersonateUser({
        token: data.token,
        userName: target.fullName,
        role: target.role,
      });
    }
  };

  const handleSaveTeacherAvailabilityAdmin = async (
    teacherId: string,
    availability: Record<string, string[]>
  ) => {
    if (!token) return;
    const res = await fetch(
      `/api/admin/teachers/${encodeURIComponent(teacherId)}/availability`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ availability }),
      }
    );
    const data = (await res.json()) as { ok?: boolean; user?: AdminPortalUser; error?: string };
    if (!res.ok || !data.ok) {
      setStatusBanner(data.error || 'Could not update teacher 24-hour availability.');
      return;
    }
    if (data.user) {
      setScheduleTeacherModalUser(data.user);
    }
    await loadDashboard(token);
    setStatusBanner('Teacher 24-hour weekly schedule availability saved.');
  };

  const handleToggleUserActive = async (target: PublicPortalUser) => {
    if (!token) return;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(target.id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ active: !target.active }),
    });
    if (res.ok) {
      await loadDashboard(token);
      setStatusBanner(
        `${target.fullName} account ${target.active ? 'paused' : 'reactivated'}.`
      );
    }
  };

  const handleQuickStudentLifecycle = async (
    student: AdminPortalUser,
    targetStatus: StudentLifecycleStatus,
    reason?: string,
    completedCourseTitle?: string
  ) => {
    if (!token) return;
    setIsSavingLifecycle(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(student.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentStatus: targetStatus,
          statusReason: reason || '',
          completedCourseTitle: completedCourseTitle || student.courseTitle || '',
          statusChangedAt: new Date().toISOString().slice(0, 10),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not update student status.');
        return;
      }
      setLifecycleModal(null);
      await loadDashboard(token);
      setStatusBanner(
        targetStatus === 'active'
          ? `${student.fullName} has been re-activated in Live Classes.`
          : `${student.fullName} moved to Completed & Left Students (${targetStatus === 'completed' ? 'Course Completed' : 'Left Academy'}).`
      );
    } finally {
      setIsSavingLifecycle(false);
    }
  };

  const handleDeletePortalUser = async (userId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await loadDashboard(token);
      setStatusBanner('Portal account and linked schedules removed.');
    }
  };

  const handleSaveSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !editingSchedule) return;
    setIsSavingSchedule(true);
    setStatusBanner('');

    try {
      const isEdit = Boolean(editingSchedule.id);
      const url = isEdit
        ? `/api/admin/schedules/${encodeURIComponent(editingSchedule.id!)}`
        : '/api/admin/schedules';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editingSchedule),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not save class schedule.');
        return;
      }
      setEditingSchedule(null);
      await loadDashboard(token);
      setStatusBanner(
        isEdit
          ? 'Class schedule updated live across Teacher, Student & Parent portals.'
          : 'New 1-on-1 class schedule assigned.'
      );
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const handleDeleteSchedule = async (scheduleId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/schedules/${encodeURIComponent(scheduleId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await loadDashboard(token);
      setStatusBanner('Class schedule deleted.');
    }
  };

  const handleDeleteLessonLog = async (logId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/lesson-logs/${encodeURIComponent(logId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await loadDashboard(token);
      setStatusBanner('Lesson log deleted.');
    }
  };

  const handleSaveSelfPacedCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !editingCourse) return;
    setIsSavingCourse(true);
    setStatusBanner('');
    try {
      const isEdit = Boolean(editingCourse.id);
      const url = isEdit
        ? `/api/admin/self-paced/${encodeURIComponent(editingCourse.id!)}`
        : '/api/admin/self-paced';
      const payload = {
        ...editingCourse,
        outcomes: editingCourse.outcomesText
          .split(/\n+/)
          .map((o) => o.trim())
          .filter(Boolean),
      };
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not save recorded course.');
        return;
      }
      setEditingCourse(null);
      await loadDashboard(token);
      await onContentUpdated();
      setStatusBanner(isEdit ? 'Recorded course updated live.' : 'New recorded course published live.');
    } finally {
      setIsSavingCourse(false);
    }
  };

  const handleDeleteSelfPacedCourse = async (courseId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/self-paced/${encodeURIComponent(courseId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await loadDashboard(token);
      await onContentUpdated();
      setStatusBanner('Recorded course removed.');
    }
  };

  const handleToggleSelfPacedComingSoon = async (courseId: string, comingSoon: boolean) => {
    if (!token) return;
    const res = await fetch(
      `/api/admin/self-paced/${encodeURIComponent(courseId)}/coming-soon`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ comingSoon }),
      }
    );
    const data = (await res.json()) as {
      ok?: boolean;
      course?: SelfPacedCourse;
      error?: string;
    };
    if (res.ok && data.ok && data.course) {
      setSelfPacedCourses((prev) =>
        prev.map((c) => (c.id === courseId ? data.course! : c))
      );
      await onContentUpdated();
      setStatusBanner(
        comingSoon
          ? `"${data.course.title}" marked as Upcoming / Coming Soon (Blur Mode).`
          : `"${data.course.title}" is now Live.`
      );
    } else {
      setStatusBanner(data.error || 'Could not update recorded course status.');
    }
  };

  const handleSaveEbook = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !editingEbook) return;
    setIsSavingEbook(true);
    setStatusBanner('');
    try {
      const isEdit = Boolean(editingEbook.id);
      const url = isEdit
        ? `/api/admin/ebooks/${encodeURIComponent(editingEbook.id!)}`
        : '/api/admin/ebooks';
      const payload = {
        ...editingEbook,
        highlights: editingEbook.highlightsText
          .split(/\n+/)
          .map((h) => h.trim())
          .filter(Boolean),
      };
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not save ebook.');
        return;
      }
      setEditingEbook(null);
      await loadDashboard(token);
      await onContentUpdated();
      setStatusBanner(isEdit ? 'Ebook updated live.' : 'New ebook published to store.');
    } finally {
      setIsSavingEbook(false);
    }
  };

  const handleDeleteEbook = async (ebookId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/ebooks/${encodeURIComponent(ebookId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await loadDashboard(token);
      await onContentUpdated();
      setStatusBanner('Ebook removed from catalog.');
    }
  };

  const handleAddVideo = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setIsSavingVideo(true);
    setStatusBanner('');
    try {
      const res = await fetch('/api/admin/videos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newVideoTitle,
          category: newVideoCategory,
          youtubeUrl: newVideoUrl,
          duration: newVideoDuration,
          description: newVideoDescription,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not add video.');
        return;
      }
      setNewVideoTitle('');
      setNewVideoUrl('');
      setNewVideoDescription('');
      await loadDashboard(token);
      await onContentUpdated();
      setStatusBanner('YouTube video added to Academy Video Library.');
    } finally {
      setIsSavingVideo(false);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/videos/${encodeURIComponent(videoId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await loadDashboard(token);
      await onContentUpdated();
      setStatusBanner('Video removed from library.');
    }
  };

  const handleUpdatePaymentStatus = async (
    paymentId: string,
    status: PaymentRecordStatus
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/payments/${encodeURIComponent(paymentId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (res.ok && data.ok) {
      await loadDashboard(token);
      setStatusBanner(
        status === 'Paid · Verified'
          ? 'Payment verified! Student tuition/course access unlocked & receipt emailed.'
          : `Payment status updated to ${status}.`
      );
    } else {
      setStatusBanner(data.error || 'Could not update payment status.');
    }
  };

  const handleDeletePayment = async (paymentId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/payments/${encodeURIComponent(paymentId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await loadDashboard(token);
      setStatusBanner('Payment record deleted.');
    }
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
      const st = portalUsers.find((u) => u.id === studentId);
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
        (att.attendedCount === 0 && monthKey <= new Date().toISOString().slice(0, 7));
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
    [computeStudentMonthAttendance, portalUsers, feeLedger]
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

  const applyInvoiceRange = useCallback(
    (
      fromKey: string,
      toKey: string,
      studentIdOverride?: string,
      modeOverride?: 'package' | 'hourly'
    ) => {
      const targetId = studentIdOverride ?? invStudentId;
      const mode = modeOverride ?? invBillingMode;
      setInvFromMonthKey(fromKey);
      setInvToMonthKey(toKey);
      setInvAttendanceMonthKey(toKey);
      const rangeKeys = getMonthRangeKeys(fromKey, toKey);
      if (!targetId) {
        setInvIncludedMonthKeys(rangeKeys);
        return;
      }
      const activeKeys = rangeKeys.filter((mk) => !computeStudentMonthHours(targetId, mk).isOff);
      setInvIncludedMonthKeys(activeKeys);
      if (activeKeys.length > 0) {
        setInvBillingMonth(
          activeKeys.length === 1 ? activeKeys[0] : `${activeKeys[0]} → ${activeKeys[activeKeys.length - 1]}`
        );
      }
      if (mode === 'hourly') {
        const totalHours = activeKeys.reduce(
          (sum, mk) => sum + computeStudentMonthHours(targetId, mk).effectiveHours,
          0
        );
        setInvBilledHours(Math.round(totalHours * 100) / 100);
      }
    },
    [invStudentId, invBillingMode, getMonthRangeKeys, computeStudentMonthHours]
  );

  const shiftMonthKey = (anchorKey: string, deltaMonths: number): string => {
    const m = /^(\d{4})-(\d{2})$/.exec(anchorKey);
    if (!m) return anchorKey;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + deltaMonths, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  };

  const handleSelectInvoiceStudent = (studentId: string, billToSelfOverride?: boolean) => {
    setInvStudentId(studentId);
    const st = portalUsers.find((u) => u.id === studentId);
    if (!st) return;
    const useSelf =
      billToSelfOverride !== undefined
        ? billToSelfOverride
        : Boolean(st.isAdultStudent) || invBillToSelf;
    if (billToSelfOverride === undefined) {
      setInvBillToSelf(Boolean(st.isAdultStudent));
    }
    const linkedParent = useSelf
      ? undefined
      : portalUsers.find((u) => u.role === 'parent' && u.linkedStudentIds?.includes(st.id));
    setInvRecipientName(useSelf ? st.fullName : linkedParent?.fullName || st.fullName);
    setInvRecipientEmail(useSelf ? st.email : linkedParent?.email || st.email);
    setInvRecipientPhone(useSelf ? st.phone || '' : linkedParent?.phone || st.phone || '');
    setInvPlanOrTitle(st.tuitionPlanName || st.courseTitle || 'Monthly 1-on-1 Quran Tuition');
    const studentCurrency =
      st.tuitionCurrency || inferCurrencyForCountry(st.country || st.countryOrTimezone);
    setInvCurrency(studentCurrency);
    const isHourlyStudent =
      st.tuitionPlanName === 'Pay Per Hour' ||
      (typeof st.hourlyRateLocal === 'number' && st.hourlyRateLocal > 0);
    if (isHourlyStudent) {
      setInvBillingMode('hourly');
      setInvAttendanceBilled(false);
      const hr =
        typeof st.hourlyRateLocal === 'number' && st.hourlyRateLocal > 0
          ? st.hourlyRateLocal
          : typeof st.hourlyRateUsd === 'number' && st.hourlyRateUsd > 0
            ? convertUsdToCurrency(st.hourlyRateUsd, studentCurrency)
            : convertUsdToCurrency(12, studentCurrency);
      setInvHourlyRateUsd(hr);
    } else {
      setInvBillingMode('package');
      const customFee =
        typeof st.customMonthlyFeeLocal === 'number' && st.customMonthlyFeeLocal > 0
          ? st.customMonthlyFeeLocal
          : typeof st.customMonthlyFeeUsd === 'number' && st.customMonthlyFeeUsd > 0
            ? convertUsdToCurrency(st.customMonthlyFeeUsd, studentCurrency)
            : (() => {
                const m = /\$([0-9]{2,4})/.exec(st.tuitionPlanName || '');
                return convertUsdToCurrency(m ? Number(m[1]) : 45, studentCurrency);
              })();
      setInvAmountUsd(customFee);
    }
    setInvAttendanceBilled(false);
    setInvDiscountPercent(
      st.applySiblingDiscount ? (tuitionSettings?.familyDiscountPercent ?? 10) : 0
    );
    const unpaidMonths = feeLedger
      .filter(
        (r) =>
          r.studentId === st.id &&
          (r.status === 'Unpaid · Due' || r.status === 'Overdue') &&
          !computeStudentMonthHours(st.id, r.monthKey).isOff
      )
      .map((r) => r.monthKey);
    const currentIsOff = computeStudentMonthHours(st.id, currentMonthKey).isOff;
    const selectedMonths =
      unpaidMonths.length > 0 ? unpaidMonths : currentIsOff ? [] : [currentMonthKey];
    const sorted = [...selectedMonths].sort();
    setInvIncludedMonthKeys(sorted);
    setInvFromMonthKey(sorted[0] || currentMonthKey);
    setInvToMonthKey(sorted[sorted.length - 1] || currentMonthKey);
    if (isHourlyStudent || invBillingMode === 'hourly') {
      const totalHours = sorted.reduce(
        (sum, mk) => sum + computeStudentMonthHours(st.id, mk).effectiveHours,
        0
      );
      setInvBilledHours(Math.round(totalHours * 100) / 100);
    }
  };

  const handleSendAdminDirectMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !adminDmRecipientId || !adminDmBody.trim()) return;
    setIsSendingAdminDm(true);
    try {
      const res = await fetch('/api/admin/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId: adminDmRecipientId,
          body: adminDmBody.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        directMessage?: DirectMessageRecord;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not send direct message.');
        return;
      }
      setAdminDmBody('');
      await loadDashboard(token);
      setStatusBanner('Direct message sent & notification dispatched.');
    } finally {
      setIsSendingAdminDm(false);
    }
  };

  const handleSendAdminSupervisionReminder = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !dutyReminderDraft.recipientId || !dutyReminderDraft.message.trim()) return;
    setDutyReminderDraft((prev) => ({ ...prev, isSending: true }));
    try {
      const res = await fetch('/api/admin/supervision/remind', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId: dutyReminderDraft.recipientId,
          category: dutyReminderDraft.category,
          message: dutyReminderDraft.message.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not send duty reminder.');
        return;
      }
      setDutyReminderDraft((prev) => ({ ...prev, message: '' }));
      await loadDashboard(token);
      setStatusBanner('Supervision duty reminder dispatched and posted to staff portal.');
    } finally {
      setDutyReminderDraft((prev) => ({ ...prev, isSending: false }));
    }
  };

  const handleCreateInvoice = async (sendNow: boolean) => {
    if (!token || !invStudentId) {
      setStatusBanner('Please select a student for the invoice.');
      return;
    }
    const baseStudent = portalUsers.find((u) => u.id === invStudentId);
    const curOpt = findCurrencyOption(invCurrency);
    const baseFeeLocal =
      invAmountUsd > 0
        ? invAmountUsd
        : typeof baseStudent?.customMonthlyFeeLocal === 'number' &&
            baseStudent.customMonthlyFeeLocal > 0
          ? baseStudent.customMonthlyFeeLocal
          : typeof baseStudent?.customMonthlyFeeUsd === 'number' &&
              baseStudent.customMonthlyFeeUsd > 0
            ? convertUsdToCurrency(baseStudent.customMonthlyFeeUsd, curOpt.code)
            : convertUsdToCurrency(45, curOpt.code);

    const activeMonthKeys = invIncludedMonthKeys.filter(
      (mk) => !computeStudentMonthHours(invStudentId, mk).isOff
    );
    const rangeKeys =
      activeMonthKeys.length > 0
        ? activeMonthKeys
        : invAttendanceBilled
          ? getMonthRangeKeys(invFromMonthKey, invToMonthKey).filter(
              (mk) => !computeStudentMonthHours(invStudentId, mk).isOff
            )
          : [];

    if (
      (invBillingMode === 'hourly' && invBilledHours <= 0) ||
      (invBillingMode === 'package' && invAttendanceBilled && rangeKeys.length === 0)
    ) {
      setStatusBanner(
        'Selected billing range has 0 attended classes (Off · $0). Select an active month or enter hours manually.'
      );
      return;
    }

    const toUsdValue = (valInInvCurrency: number) =>
      curOpt.code === 'USD'
        ? Math.round(valInInvCurrency * 100) / 100
        : curOpt.ratePerUsd > 0
          ? Math.max(1, Math.round((valInInvCurrency / curOpt.ratePerUsd) * 100) / 100)
          : valInInvCurrency;

    const lineItemsLocal =
      invBillingMode === 'hourly' && rangeKeys.length > 0
        ? rangeKeys.map((mk) => {
            const h = computeStudentMonthHours(invStudentId, mk);
            const hrs = h.effectiveHours;
            const lineAmtLocal = Math.round(hrs * invHourlyRateUsd * 100) / 100;
            return {
              description: `Hourly Tuition — ${mk} (${h.attendedCount} classes · ${h.attendedMinutes}m = ${hrs} hrs @ ${curOpt.symbol}${invHourlyRateUsd}/hr)`,
              period: mk,
              monthKey: mk,
              amountLocal: lineAmtLocal,
              amountUsd: toUsdValue(lineAmtLocal),
              hoursBilled: hrs,
              attendedCount: h.attendedCount,
              scheduledCount: h.scheduledCount,
            };
          })
        : invBillingMode === 'package' && invAttendanceBilled && rangeKeys.length > 0
          ? rangeKeys.map((mk) => {
              const att = computeStudentMonthAttendance(invStudentId, mk);
              const prLocal =
                att.scheduledCount > 0
                  ? Math.max(
                      1,
                      Math.round((baseFeeLocal / att.scheduledCount) * Math.max(1, att.attendedCount))
                    )
                  : baseFeeLocal;
              return {
                description: `${invPlanOrTitle || 'Monthly Tuition'} — ${mk} (${att.attendedCount}/${att.scheduledCount} classes attended, Prorated)`,
                period: mk,
                monthKey: mk,
                amountLocal: prLocal,
                amountUsd: toUsdValue(prLocal),
                attendedCount: att.attendedCount,
                scheduledCount: att.scheduledCount,
              };
            })
          : invBillingMode === 'package' && rangeKeys.length > 0
            ? rangeKeys.map((mk) => {
                const matchRow = feeLedger.find(
                  (r) => r.studentId === invStudentId && r.monthKey === mk
                );
                const rowAmtLocal =
                  matchRow?.amountUsd && matchRow.amountUsd > 0
                    ? curOpt.code === 'USD'
                      ? matchRow.amountUsd
                      : convertUsdToCurrency(matchRow.amountUsd, curOpt.code)
                    : baseFeeLocal;
                return {
                  description: `${invPlanOrTitle || 'Monthly Tuition'} — ${mk}`,
                  period: mk,
                  monthKey: mk,
                  amountLocal: rowAmtLocal,
                  amountUsd: toUsdValue(rowAmtLocal),
                };
              })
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
      lineItemsLocal && lineItemsLocal.length > 0
        ? Math.round(lineItemsLocal.reduce((s, l) => s + l.amountLocal, 0) * 100) / 100
        : invBillingMode === 'hourly'
          ? Math.max(1, Math.round(invHourlyRateUsd * invBilledHours * 100) / 100)
          : invAmountUsd;

    const computedUsd = toUsdValue(computedLocal);
    const finalLocal = Math.max(
      1,
      Math.round(computedLocal * (1 - invDiscountPercent / 100) * 100) / 100
    );
    const perClassRateUsd =
      totalScheduledAcrossRange > 0
        ? Math.round((toUsdValue(baseFeeLocal) / Math.max(1, totalScheduledAcrossRange / Math.max(1, rangeKeys.length))) * 100) / 100
        : undefined;

    setIsSavingInvoice(true);
    setStatusBanner('');
    try {
      const res = await fetch('/api/admin/invoices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentId: invStudentId,
          recipientName: invRecipientName,
          recipientEmail: invRecipientEmail,
          recipientPhone: invRecipientPhone,
          planOrTitle:
            invBillingMode === 'hourly'
              ? `Hourly Tuition (${invBilledHours} hrs @ ${curOpt.symbol}${invHourlyRateUsd}/hr)`
              : invPlanOrTitle,
          billingMonth:
            rangeKeys.length > 1
              ? `${rangeKeys[0]} to ${rangeKeys[rangeKeys.length - 1]}${invAttendanceBilled ? ' (Attendance)' : ''}`
              : rangeKeys.length === 1
                ? `${rangeKeys[0]}${invAttendanceBilled ? ' (Attendance Prorated)' : ''}`
                : invBillingMonth,
          amountUsd: computedUsd,
          discountPercent: invDiscountPercent,
          currency: curOpt.code,
          amountLocal: curOpt.code !== 'USD' ? computedLocal : undefined,
          finalAmountLocal: curOpt.code !== 'USD' ? finalLocal : undefined,
          attendanceBilled: invBillingMode === 'package' && invAttendanceBilled,
          attendedClassesCount:
            invBillingMode === 'package' && invAttendanceBilled
              ? totalAttendedAcrossRange
              : undefined,
          scheduledClassesCount:
            invBillingMode === 'package' && invAttendanceBilled
              ? totalScheduledAcrossRange
              : undefined,
          perClassRateUsd:
            invBillingMode === 'package' && invAttendanceBilled ? perClassRateUsd : undefined,
          dueDate: invDueDate,
          notes: invNotes,
          billingMode: invBillingMode,
          hourlyRateUsd: invBillingMode === 'hourly' ? toUsdValue(invHourlyRateUsd) : undefined,
          billedHours: invBillingMode === 'hourly' ? invBilledHours : undefined,
          billToSelf: invBillToSelf,
          includedMonthKeys: rangeKeys.length > 0 ? rangeKeys : undefined,
          lineItems: lineItemsLocal?.map(({ amountLocal: _al, ...rest }) => rest),
          sendNow,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        invoice?: InvoiceRecord;
        emailSent?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.invoice) {
        setStatusBanner(data.error || 'Could not generate invoice.');
        return;
      }
      setInvNotes('');
      await loadDashboard(token);
      setStatusBanner(
        sendNow
          ? `Invoice ${data.invoice.invoiceNumber} created & shareable Pay Link ready (${data.emailSent ? 'emailed cleanly' : 'ready for WhatsApp / Copy Link dispatch'}).`
          : `Draft invoice ${data.invoice.invoiceNumber} saved with Pay Link.`
      );
    } finally {
      setIsSavingInvoice(false);
    }
  };

  const handleSendInvoiceEmail = async (invoiceId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/invoices/${encodeURIComponent(invoiceId)}/send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json()) as {
      ok?: boolean;
      invoice?: InvoiceRecord;
      emailSent?: boolean;
      error?: string;
    };
    if (res.ok && data.ok) {
      await loadDashboard(token);
      setStatusBanner(
        data.emailSent
          ? `Invoice ${data.invoice?.invoiceNumber} sent via email & marked Due in Portal.`
          : `Invoice ${data.invoice?.invoiceNumber} marked Sent · Due in Portal.`
      );
    } else {
      setStatusBanner(data.error || 'Could not send invoice.');
    }
  };

  const handleUpdateInvoiceStatus = async (invoiceId: string, status: InvoiceStatus) => {
    if (!token) return;
    const res = await fetch(`/api/admin/invoices/${encodeURIComponent(invoiceId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadDashboard(token);
      setStatusBanner(`Invoice marked as ${status}.`);
    }
  };

  const handleDeleteInvoice = async (invoiceId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/invoices/${encodeURIComponent(invoiceId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await loadDashboard(token);
      setStatusBanner('Invoice deleted.');
    }
  };

  const handleSelectReportStudent = (studentId: string) => {
    setRepStudentId(studentId);
    const logs = lessonLogs.filter((l) => l.studentId === studentId);
    if (logs.length > 0) {
      const present = logs.filter((l) => l.attendance === 'Present' || l.attendance === 'Late').length;
      const pct = Math.round((present / logs.length) * 100);
      setRepAttendanceSummary(`${present}/${logs.length} sessions attended (${pct}%)`);
      setRepSabaqCovered(logs[0].lessonCovered || '');
      const avg = Math.round(
        logs.reduce((s, l) => s + (l.tajweedRating || 5), 0) / logs.length
      );
      setRepTajweedScore(Math.max(1, Math.min(5, avg)));
    } else {
      const st = portalUsers.find((u) => u.id === studentId);
      setRepAttendanceSummary('100% Regular Attendance');
      setRepSabaqCovered(st?.currentMilestone || '');
    }
  };

  const handleCreateProgressReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !repStudentId) {
      setStatusBanner('Please select a student first.');
      return;
    }
    setIsSavingReport(true);
    setStatusBanner('');
    try {
      const res = await fetch('/api/admin/progress-reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentId: repStudentId,
          periodType: repPeriodType,
          periodLabel: repPeriodLabel,
          tajweedScore: repTajweedScore,
          attendanceSummary: repAttendanceSummary,
          sabaqCovered: repSabaqCovered,
          strengths: repStrengths,
          areasToImprove: repAreasToImprove,
          remarks: repRemarks,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not send progress report.');
        return;
      }
      setRepStrengths('');
      setRepAreasToImprove('');
      setRepRemarks('');
      await loadDashboard(token);
      setStatusBanner(
        'Progress report saved to Parent & Student portals and emailed to linked parent.'
      );
    } finally {
      setIsSavingReport(false);
    }
  };

  const handleDeleteProgressReport = async (reportId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/progress-reports/${encodeURIComponent(reportId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await loadDashboard(token);
      setStatusBanner('Progress report removed.');
    }
  };

  const handleSaveAppSubscriptions = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setIsSavingAppSubs(true);
    setStatusBanner('');
    try {
      const res = await fetch('/api/admin/app-subscriptions', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ plans: appSubscriptionPlans }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        await loadDashboard(token);
        await onContentUpdated();
        setStatusBanner('Interactive Learning App monthly & yearly pricing updated live.');
      } else {
        setStatusBanner(data.error || 'Could not save subscription pricing.');
      }
    } finally {
      setIsSavingAppSubs(false);
    }
  };

  const openInteractiveCourseEditor = (course: InteractiveCourse) => {
    const cloned = JSON.parse(JSON.stringify(course)) as InteractiveCourse;
    setEditingInteractiveCourse(cloned);
    setIsCreatingNewInteractive(false);
    setActiveEditLevelId(null);
  };

  const startNewInteractiveCourse = () => {
    const stamp = Date.now().toString(36);
    const starterLevelId = `lvl-${stamp}-1`;
    const starterLessonId = `int-l-${stamp}-1`;
    const draft: InteractiveCourse = {
      id: `new-${stamp}`,
      slug: '',
      title: '',
      arabicTitle: 'إِتْقَانُ الْمُحَادَثَةِ الْعَرَبِيَّةِ',
      category: 'Spoken Arabic',
      badgeText: 'Interactive Roadmap',
      summary: '',
      targetAudience: 'Beginners to Advanced Speakers',
      levels: [
        {
          id: starterLevelId,
          levelNumber: 1,
          title: 'Level 1 — Starter Conversation',
          subtitle: 'السَّلَامُ وَالتَّرْحِيبُ',
          stageNumber: 1,
          stageTitle: SPOKEN_ARABIC_STAGES[0].title,
          sceneTheme: 'greetings',
          lessons: [
            {
              id: starterLessonId,
              title: 'Level 1 · Peace & Warm Welcomes',
              subtitle: 'Interactive Pictures, Voice & Dialogue',
              durationMinutes: 6,
              xpReward: 40,
              isFree: true,
              cards: [
                {
                  id: `c-${stamp}-1`,
                  title: 'Key Expression 1',
                  pageType: 'vocab',
                  sceneTheme: 'greetings',
                  arabicScript: 'السَّلَامُ عَلَيْكُمْ',
                  transliteration: 'As-salāmu ʿalaykum',
                  translation: 'Peace be upon you (Hello)',
                  phoneticTip: 'Always begin warmly with clear pronunciation.',
                  speechText: 'السَّلَامُ عَلَيْكُمْ',
                },
              ],
              quiz: [
                {
                  id: `q-${stamp}-1`,
                  exerciseType: 'listen-pick',
                  prompt: 'Listen & choose the meaning:',
                  arabicPrompt: 'السَّلَامُ عَلَيْكُمْ',
                  speechPrompt: 'السَّلَامُ عَلَيْكُمْ',
                  options: [
                    'Peace be upon you (Hello)',
                    'Where is the hotel?',
                    'How much is this?',
                    'See you tomorrow',
                  ],
                  correctIndex: 0,
                  explanation: 'As-salāmu ʿalaykum means Peace be upon you.',
                },
              ],
            },
          ],
        },
      ],
    };
    setEditingInteractiveCourse(draft);
    setIsCreatingNewInteractive(true);
    setActiveEditLevelId(starterLevelId);
  };

  const updateEditingLevels = (updater: (levels: InteractiveLevel[]) => InteractiveLevel[]) => {
    setEditingInteractiveCourse((prev) => {
      if (!prev) return prev;
      const nextLevels = updater(prev.levels).map((lvl, idx) => ({
        ...lvl,
        levelNumber: idx + 1,
      }));
      return { ...prev, levels: nextLevels };
    });
  };

  const handleSaveInteractiveCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !editingInteractiveCourse) return;
    setIsSavingInteractiveCourse(true);
    setStatusBanner('');
    try {
      const url = isCreatingNewInteractive
        ? '/api/admin/interactive-courses'
        : `/api/admin/interactive-courses/${encodeURIComponent(
            editingInteractiveCourse.id
          )}`;
      const method = isCreatingNewInteractive ? 'POST' : 'PUT';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editingInteractiveCourse),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        course?: InteractiveCourse;
      };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not save interactive course.');
        return;
      }
      await loadDashboard(token);
      await onContentUpdated();
      if (data.course) {
        openInteractiveCourseEditor(data.course);
      } else {
        setEditingInteractiveCourse(null);
      }
      setIsCreatingNewInteractive(false);
      setStatusBanner(
        isCreatingNewInteractive
          ? 'New Interactive Level-Based Course published to Learning App.'
          : 'Complete interactive course structure, levels, flashcards & quizzes updated live.'
      );
    } finally {
      setIsSavingInteractiveCourse(false);
    }
  };

  const handleDeleteInteractiveCourse = async (courseId: string) => {
    if (!token) return;
    const res = await fetch(
      `/api/admin/interactive-courses/${encodeURIComponent(courseId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (res.ok) {
      if (editingInteractiveCourse?.id === courseId) {
        setEditingInteractiveCourse(null);
        setIsCreatingNewInteractive(false);
      }
      await loadDashboard(token);
      await onContentUpdated();
      setStatusBanner('Interactive course removed.');
    }
  };

  const handleToggleInteractiveComingSoon = async (courseId: string, comingSoon: boolean) => {
    if (!token) return;
    const res = await fetch(
      `/api/admin/interactive-courses/${encodeURIComponent(courseId)}/coming-soon`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ comingSoon }),
      }
    );
    const data = (await res.json()) as {
      ok?: boolean;
      course?: InteractiveCourse;
      error?: string;
    };
    if (res.ok && data.ok && data.course) {
      setInteractiveCourses((prev) =>
        prev.map((c) => (c.id === courseId ? data.course! : c))
      );
      if (editingInteractiveCourse?.id === courseId) {
        setEditingInteractiveCourse((prev) =>
          prev ? { ...prev, comingSoon } : prev
        );
      }
      await onContentUpdated();
      setStatusBanner(
        comingSoon
          ? `"${data.course.title}" marked as Upcoming / Coming Soon (Blur Mode).`
          : `"${data.course.title}" is now Live in Learning App.`
      );
    } else {
      setStatusBanner(data.error || 'Could not update Learning App visibility.');
    }
  };

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    return leads.filter((lead) => {
      if (leadFilter !== 'all' && lead.status !== leadFilter) return false;
      if (!q) return true;
      return (
        lead.fullName.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        lead.referenceId.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        (lead.courseTitle || '').toLowerCase().includes(q)
      );
    });
  }, [leads, leadFilter, leadSearch]);

  const leadStats = useMemo(
    () => ({
      total: leads.length,
      newCount: leads.filter((l) => l.status === 'new').length,
      scheduledCount: leads.filter((l) => l.status === 'scheduled').length,
      enrolledCount: leads.filter((l) => l.status === 'enrolled').length,
    }),
    [leads]
  );

  const teachersList = useMemo(
    () => portalUsers.filter((u) => u.role === 'teacher'),
    [portalUsers]
  );
  const studentsList = useMemo(
    () => portalUsers.filter((u) => u.role === 'student'),
    [portalUsers]
  );
  const liveStudentsList = useMemo(
    () =>
      studentsList.filter(
        (u) => (u.studentStatus || 'active') === 'active' && u.enrolledLiveClasses !== false
      ),
    [studentsList]
  );
  const alumniStudentsList = useMemo(
    () =>
      studentsList.filter(
        (u) => u.studentStatus === 'completed' || u.studentStatus === 'left'
      ),
    [studentsList]
  );
  const completedAlumniCount = useMemo(
    () => studentsList.filter((u) => u.studentStatus === 'completed').length,
    [studentsList]
  );
  const leftStudentsCount = useMemo(
    () => studentsList.filter((u) => u.studentStatus === 'left').length,
    [studentsList]
  );
  const recordedStudentsList = useMemo(
    () => studentsList.filter((u) => (u.enrolledSelfPacedIds || []).length > 0),
    [studentsList]
  );
  const appStudentsList = useMemo(
    () =>
      studentsList.filter(
        (u) =>
          u.enrolledLiveClasses === false &&
          (Boolean(u.appSubscriptionPlan) ||
            (u.enrolledInteractiveCourseIds || []).length > 0)
      ),
    [studentsList]
  );
  const parentsList = useMemo(
    () => portalUsers.filter((u) => u.role === 'parent'),
    [portalUsers]
  );
  const managersList = useMemo(
    () => portalUsers.filter((u) => u.role === 'manager'),
    [portalUsers]
  );
  const coordinatorsList = useMemo(
    () => portalUsers.filter((u) => u.role === 'coordinator'),
    [portalUsers]
  );
  const accountantsList = useMemo(
    () => portalUsers.filter((u) => u.role === 'accountant'),
    [portalUsers]
  );

  const [quickStudentModal, setQuickStudentModal] = useState<AdminPortalUser | null>(null);

  const currentMonthKey = useMemo(() => new Date().toISOString().slice(0, 7), []);

  const resolveQuickFeeRow = useCallback(
    (student: AdminPortalUser, monthKey: string) => {
      const ledger = feeLedger.find(
        (r) => r.studentId === student.id && r.monthKey === monthKey
      );
      if (ledger) {
        return {
          status: ledger.status,
          amountUsd:
            ledger.status === 'Off' || ledger.status === 'Waived'
              ? 0
              : ledger.amountUsd || 45,
          paidAt: ledger.paidAt,
          paymentMethod: ledger.paymentMethod || 'PayPal / Card',
          referenceNote: ledger.referenceNote || '',
        };
      }
      const paidPay = payments.find(
        (p) =>
          p.studentId === student.id &&
          (p.itemType === 'tuition' || p.itemType === 'invoice') &&
          p.createdAt.startsWith(monthKey) &&
          p.status === 'Paid · Verified'
      );
      if (paidPay) {
        return {
          status: 'Paid' as FeeLedgerStatus,
          amountUsd: paidPay.amountUsd,
          paidAt: paidPay.createdAt,
          paymentMethod: paidPay.paymentMethod || paidPay.method,
          referenceNote: paidPay.referenceId,
        };
      }
      const matchInv = invoices.find(
        (inv) =>
          inv.studentId === student.id &&
          inv.status !== 'Cancelled' &&
          inv.createdAt.startsWith(monthKey)
      );
      if (matchInv) {
        return {
          status: (matchInv.status === 'Paid'
            ? 'Paid'
            : matchInv.status === 'Overdue'
              ? 'Overdue'
              : 'Unpaid · Due') as FeeLedgerStatus,
          amountUsd: matchInv.finalAmountUsd,
          paidAt: matchInv.paidAt,
          paymentMethod: 'Invoice',
          referenceNote: matchInv.invoiceNumber,
        };
      }
      const attCount = lessonLogs.filter(
        (l) =>
          l.studentId === student.id &&
          l.date.startsWith(monthKey) &&
          (l.attendance === 'Present' || l.attendance === 'Late' || l.attendance === 'Make-Up')
      ).length;
      if (monthKey <= currentMonthKey && attCount === 0) {
        return {
          status: 'Off' as FeeLedgerStatus,
          amountUsd: 0,
          paidAt: undefined,
          paymentMethod: '—',
          referenceNote: '0 classes taken',
        };
      }
      const priceMatch = /\$([0-9]{2,4})/.exec(student.tuitionPlanName || '');
      const inferred = priceMatch ? Number(priceMatch[1]) : 45;
      return {
        status: (monthKey === currentMonthKey && student.tuitionStatus === 'Active · Paid'
          ? 'Paid'
          : 'Unpaid · Due') as FeeLedgerStatus,
        amountUsd: inferred,
        paidAt: undefined,
        paymentMethod: 'PayPal / Card',
        referenceNote: '',
      };
    },
    [feeLedger, payments, invoices, lessonLogs, currentMonthKey]
  );

  const handleSaveQuickFee = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !quickFeeModal) return;
    setIsSavingQuickFee(true);
    try {
      const res = await fetch('/api/admin/fee-ledger/mark', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentId: quickFeeModal.student.id,
          monthKey: quickFeeModal.monthKey,
          status: quickFeeModal.status,
          amountUsd: quickFeeModal.amountUsd,
          paymentMethod: quickFeeModal.paymentMethod,
          referenceNote: quickFeeModal.referenceNote,
          paidAt:
            quickFeeModal.status === 'Paid' && quickFeeModal.paidAt
              ? `${quickFeeModal.paidAt}T12:00:00.000Z`
              : undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatusBanner(data.error || 'Could not update student fee record.');
        return;
      }
      setQuickFeeModal(null);
      await loadDashboard(token);
      setStatusBanner(
        `Fee record updated for ${quickFeeModal.student.fullName} (${quickFeeModal.monthKey}).`
      );
    } finally {
      setIsSavingQuickFee(false);
    }
  };

  const handleQuickEnrollStudent = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !quickEnrollModal) return;
    setIsSavingQuickEnroll(true);
    try {
      if (quickEnrollModal.targetType === 'existing') {
        const target = studentsList.find((s) => s.id === quickEnrollModal.existingStudentId);
        if (!target) {
          setStatusBanner('Please choose a student first.');
          return;
        }
        const nextRecorded =
          quickEnrollModal.mode === 'recorded'
            ? Array.from(
                new Set([...(target.enrolledSelfPacedIds || []), quickEnrollModal.courseId])
              ).filter(Boolean)
            : target.enrolledSelfPacedIds || [];
        const nextAppCourses =
          quickEnrollModal.mode === 'app'
            ? Array.from(
                new Set([
                  ...(target.enrolledInteractiveCourseIds || []),
                  quickEnrollModal.courseId,
                ])
              ).filter(Boolean)
            : target.enrolledInteractiveCourseIds || [];

        const res = await fetch(`/api/admin/users/${encodeURIComponent(target.id)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            enrolledSelfPacedIds: nextRecorded,
            enrolledInteractiveCourseIds: nextAppCourses,
            appSubscriptionPlan:
              quickEnrollModal.mode === 'app'
                ? quickEnrollModal.appPlan
                : target.appSubscriptionPlan,
          }),
        });
        if (!res.ok) {
          setStatusBanner('Could not enroll existing student.');
          return;
        }
        setQuickEnrollModal(null);
        await loadDashboard(token);
        setStatusBanner(`${target.fullName} enrolled successfully.`);
      } else {
        const res = await fetch('/api/admin/users', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            role: 'student',
            fullName: quickEnrollModal.fullName.trim(),
            email: quickEnrollModal.email.trim(),
            phone: quickEnrollModal.phone.trim(),
            password: quickEnrollModal.password,
            country: 'United States',
            timezone: 'America/New_York (EST UTC-05:00)',
            active: true,
            enrolledLiveClasses: false,
            courseTitle:
              quickEnrollModal.mode === 'recorded'
                ? selfPacedCourses.find((c) => c.id === quickEnrollModal.courseId)?.title ||
                  'Recorded Course Student'
                : interactiveCourses.find((c) => c.id === quickEnrollModal.courseId)?.title ||
                  'Learning App Student',
            enrolledSelfPacedIds:
              quickEnrollModal.mode === 'recorded' && quickEnrollModal.courseId
                ? [quickEnrollModal.courseId]
                : [],
            enrolledInteractiveCourseIds:
              quickEnrollModal.mode === 'app' && quickEnrollModal.courseId
                ? [quickEnrollModal.courseId]
                : [],
            appSubscriptionPlan:
              quickEnrollModal.mode === 'app' ? quickEnrollModal.appPlan : null,
            tuitionStatus: 'Active · Paid',
          }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          setStatusBanner(data.error || 'Could not create student account.');
          return;
        }
        setQuickEnrollModal(null);
        await loadDashboard(token);
        setStatusBanner(`Created and enrolled ${quickEnrollModal.fullName.trim()}.`);
      }
    } finally {
      setIsSavingQuickEnroll(false);
    }
  };

  const filteredPortalUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    return portalUsers.filter((u) => {
      if (userRoleFilter === 'teacher' && u.role !== 'teacher') return false;
      if (userRoleFilter === 'parent' && u.role !== 'parent') return false;
      if (userRoleFilter === 'manager' && u.role !== 'manager') return false;
      if (userRoleFilter === 'coordinator' && u.role !== 'coordinator') return false;
      if (userRoleFilter === 'accountant' && u.role !== 'accountant') return false;
      if (
        userRoleFilter === 'live-students' &&
        !(
          u.role === 'student' &&
          (u.studentStatus || 'active') === 'active' &&
          u.enrolledLiveClasses !== false
        )
      ) {
        return false;
      }
      if (userRoleFilter === 'alumni-students') {
        if (u.role !== 'student') return false;
        if (u.studentStatus !== 'completed' && u.studentStatus !== 'left') return false;
        if (alumniSubFilter !== 'all' && u.studentStatus !== alumniSubFilter) return false;
      }
      if (
        userRoleFilter === 'recorded-students' &&
        !(u.role === 'student' && (u.enrolledSelfPacedIds || []).length > 0)
      ) {
        return false;
      }
      if (
        userRoleFilter === 'app-students' &&
        !(
          u.role === 'student' &&
          u.enrolledLiveClasses === false &&
          (Boolean(u.appSubscriptionPlan) ||
            (u.enrolledInteractiveCourseIds || []).length > 0)
        )
      ) {
        return false;
      }
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.courseTitle || '').toLowerCase().includes(q) ||
        (u.country || '').toLowerCase().includes(q) ||
        (u.timezone || '').toLowerCase().includes(q) ||
        (u.countryOrTimezone || '').toLowerCase().includes(q) ||
        (u.statusReason || '').toLowerCase().includes(q)
      );
    });
  }, [portalUsers, userRoleFilter, alumniSubFilter, userSearchQuery]);

  const PEOPLE_PAGE_SIZE = 50;
  const totalPeoplePages = Math.max(1, Math.ceil(filteredPortalUsers.length / PEOPLE_PAGE_SIZE));
  const safePeoplePage = Math.min(peoplePage, totalPeoplePages);
  const paginatedPortalUsers = useMemo(
    () =>
      filteredPortalUsers.slice(
        (safePeoplePage - 1) * PEOPLE_PAGE_SIZE,
        safePeoplePage * PEOPLE_PAGE_SIZE
      ),
    [filteredPortalUsers, safePeoplePage]
  );

  const filteredSchedules = useMemo(() => {
    const q = scheduleTimeSearch.trim().toLowerCase();
    if (!q) return schedules;
    return schedules.filter(
      (sch) =>
        sch.timeSlot.toLowerCase().includes(q) ||
        sch.timezoneLabel.toLowerCase().includes(q) ||
        sch.studentName.toLowerCase().includes(q) ||
        sch.teacherName.toLowerCase().includes(q) ||
        sch.courseTitle.toLowerCase().includes(q) ||
        sch.daysOfWeek.some((d) => d.toLowerCase().includes(q))
    );
  }, [schedules, scheduleTimeSearch]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (invoiceStatusFilter !== 'all' && inv.status !== invoiceStatusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.studentName.toLowerCase().includes(q) ||
        inv.recipientName.toLowerCase().includes(q) ||
        inv.recipientEmail.toLowerCase().includes(q) ||
        inv.billingMonth.toLowerCase().includes(q)
      );
    });
  }, [invoices, invoiceStatusFilter, invoiceSearchQuery]);

  useEffect(() => {
    if (studentsList.length > 0 && !invStudentId) {
      handleSelectInvoiceStudent(studentsList[0].id);
    }
  }, [studentsList]);

  useEffect(() => {
    if (studentsList.length > 0 && !repStudentId) {
      handleSelectReportStudent(studentsList[0].id);
    }
  }, [studentsList]);

  // Unauthenticated / First-Run Setup View
  if (!token) {
    return (
      <div className="bg-[var(--background)] py-14 lg:py-20 min-h-[70vh]">
        <SmartBackBar
          label="Back to Home"
          onBack={() => onNavigate({ type: 'home' }, 'top')}
        />
        <div className="max-w-md mx-auto px-4">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'home' }, 'top')}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--primary)] hover:text-[var(--primary-deep)] mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Alfurqan Academy</span>
          </button>

          <div className="rounded-2xl border border-[var(--border)] bg-white p-7 sm:p-8 shadow-elegant">
            <div className="w-11 h-11 rounded-xl bg-[var(--primary)] text-[#F5D68E] flex items-center justify-center mb-4">
              {authMode === 'unclaimed' ? (
                <KeyRound className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Shield className="w-5 h-5" aria-hidden="true" />
              )}
            </div>

            {authMode === 'loading' ? (
              <div className="py-8 flex items-center gap-2 text-sm text-[var(--muted-foreground)]">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Checking admin security status...</span>
              </div>
            ) : authMode === 'unclaimed' ? (
              <form onSubmit={handleBootstrap} className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[#8C6218]">
                    First-Run Admin Setup
                  </p>
                  <h1 className="mt-1 text-2xl font-bold text-[var(--foreground)]">
                    Claim Your Admin Password
                  </h1>
                  <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
                    Create a strong admin password (8+ characters) to secure your Student
                    Leads, Blog Publisher, and Tuition Manager.
                  </p>
                </div>

                {authError && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {authError}
                  </p>
                )}

                <div>
                  <label
                    htmlFor="bootstrap-pass"
                    className="block text-sm font-medium text-[var(--foreground)] mb-1"
                  >
                    New Admin Password
                  </label>
                  <input
                    id="bootstrap-pass"
                    type="password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bootstrap-confirm"
                    className="block text-sm font-medium text-[var(--foreground)] mb-1"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="bootstrap-confirm"
                    type="password"
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl transition-colors cursor-pointer"
                >
                  {isAuthenticating ? 'Saving Password...' : 'Activate Admin Portal'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[#8C6218]">
                    Protected Dashboard
                  </p>
                  <h1 className="mt-1 text-2xl font-bold text-[var(--foreground)]">
                    Alfurqan Admin Portal
                  </h1>
                  <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
                    Sign in to manage Free Trial &amp; Contact leads, publish SEO blog
                    articles, and adjust monthly tuition plans.
                  </p>
                </div>

                {authError && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {authError}
                  </p>
                )}

                <div>
                  <label
                    htmlFor="admin-login-pass"
                    className="block text-sm font-medium text-[var(--foreground)] mb-1"
                  >
                    Admin Password
                  </label>
                  <input
                    id="admin-login-pass"
                    type="password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl transition-colors cursor-pointer"
                >
                  {isAuthenticating ? 'Signing In...' : 'Sign In to Admin Portal'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Management Console
  const unreadNotificationCount = notifications.filter(
    (n) => !n.readByUserIds.includes('admin')
  ).length;
  const openParentMessagesCount = parentMessages.filter((m) => m.status === 'Open').length;

  return (
    <div className="bg-[var(--background)] min-h-screen pt-0 pb-10 xl:pt-5 xl:pb-12 overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4 sm:space-y-6">
        {statusBanner && (
          <div className="rounded-xl border border-[var(--primary)]/30 bg-white px-4 py-3 flex items-center justify-between gap-4 text-sm text-[var(--primary)] font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{statusBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner('')}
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
        {(() => {
          const pendingFeaturedCount =
            featuredTeacherLeads.filter((l) => l.status === 'Pending').length ||
            featuredTeacherLeads.length;
          const unpaidFeesCount = studentsList.filter(
            (s) => s.tuitionStatus !== 'Active · Paid'
          ).length;
          const unpaidInvoicesCount = invoices.filter(
            (i) => i.status !== 'Paid' && i.status !== 'Cancelled'
          ).length;
          const alertsInboxCount = unreadNotificationCount + openParentMessagesCount;

          const openPeopleFilter = (segment: PeopleSegmentFilter) => {
            setActiveTab('users');
            setUserRoleFilter(segment);
            setPeoplePage(1);
          };

          const openLeadStatus = (status: 'all' | LeadStatus) => {
            setActiveTab('leads');
            setLeadFilter(status);
            setLeadsPage(1);
          };

          const openInvoiceStatus = (status: 'all' | InvoiceStatus) => {
            setActiveTab('invoices');
            setInvoiceStatusFilter(status);
            setInvoicesPage(1);
          };

          const openVcSection = (
            sec: 'live' | 'generator' | 'monitor' | 'teacherRooms' | 'customRooms' | 'studentLinks'
          ) => {
            setActiveTab('virtual-classrooms');
            setActiveVcSectionKey(sec);
            setVcSectionsOpen((prev) => ({
              ...prev,
              [sec]: true,
            }));
            window.setTimeout(() => {
              document
                .getElementById(`admin-vc-${sec}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 60);
          };

          const activeAdminSidebarKey = (() => {
            if (activeTab === 'users') {
              if (userRoleFilter === 'alumni-students') {
                return `users:alumni-students:${alumniSubFilter}`;
              }
              return `users:${userRoleFilter}`;
            }
            if (activeTab === 'leads') return `leads:${leadFilter}`;
            if (activeTab === 'invoices') return `invoices:${invoiceStatusFilter}`;
            if (activeTab === 'notifications') return `notifications:${dmRoleFilter}`;
            if (activeTab === 'learning-app') return `learning-app:${adminIntStageFilter}`;
            if (activeTab === 'virtual-classrooms' && activeVcSectionKey !== 'all') {
              return `vc:${activeVcSectionKey}`;
            }
            return activeTab;
          })();

          const adminNodes: PortalMenuNode[] = [
            {
              id: 'overview',
              label: 'Admin Overview',
              icon: LayoutDashboard,
              selectKey: 'overview',
              onSelect: () => setActiveTab('overview'),
            },
            {
              id: 'admissions-people',
              label: 'Admissions & People',
              icon: Users,
              badge: leads.length + pendingFeaturedCount || undefined,
              children: [
                {
                  id: 'leads-folder',
                  label: 'Trial & Contact Leads',
                  icon: Users,
                  badge: leads.length || undefined,
                  onSelect: () => openLeadStatus('all'),
                  children: [
                    {
                      id: 'leads-all',
                      label: 'All Inquiries',
                      icon: Users,
                      badge: leadStats.total || undefined,
                      selectKey: 'leads:all',
                      onSelect: () => openLeadStatus('all'),
                    },
                    {
                      id: 'leads-new',
                      label: 'New Leads',
                      icon: Sparkles,
                      badge: leadStats.newCount || undefined,
                      selectKey: 'leads:new',
                      onSelect: () => openLeadStatus('new'),
                    },
                    {
                      id: 'leads-scheduled',
                      label: 'Trials Scheduled',
                      icon: Calendar,
                      badge: leadStats.scheduledCount || undefined,
                      selectKey: 'leads:scheduled',
                      onSelect: () => openLeadStatus('scheduled'),
                    },
                    {
                      id: 'leads-enrolled',
                      label: 'Enrolled Students',
                      icon: CheckCircle2,
                      badge: leadStats.enrolledCount || undefined,
                      selectKey: 'leads:enrolled',
                      onSelect: () => openLeadStatus('enrolled'),
                    },
                    {
                      id: 'leads-archived',
                      label: 'Archived Leads',
                      icon: FileText,
                      selectKey: 'leads:archived',
                      onSelect: () => openLeadStatus('archived'),
                    },
                  ],
                },
                {
                  id: 'featured-teachers',
                  label: 'Featured Teachers & Leads',
                  icon: UserCheck,
                  badge: pendingFeaturedCount || undefined,
                  selectKey: 'featured-teachers',
                  onSelect: () => setActiveTab('featured-teachers'),
                },
                {
                  id: 'users-folder',
                  label: 'People Directory',
                  icon: GraduationCap,
                  badge: portalUsers.length || undefined,
                  onSelect: () => openPeopleFilter('all'),
                  children: [
                    {
                      id: 'users-all',
                      groupLabel: 'Filter Directory',
                      label: 'All People',
                      icon: Users,
                      badge: portalUsers.length || undefined,
                      selectKey: 'users:all',
                      onSelect: () => openPeopleFilter('all'),
                    },
                    {
                      id: 'users-live-students',
                      label: 'Live Classes Students',
                      icon: Video,
                      badge: liveStudentsList.length || undefined,
                      selectKey: 'users:live-students',
                      onSelect: () => openPeopleFilter('live-students'),
                    },
                    {
                      id: 'users-alumni-folder',
                      label: 'Completed & Left',
                      icon: GraduationCap,
                      badge: alumniStudentsList.length || undefined,
                      onSelect: () => {
                        openPeopleFilter('alumni-students');
                        setAlumniSubFilter('all');
                      },
                      children: [
                        {
                          id: 'users-alumni-all',
                          label: 'All Archive',
                          icon: Users,
                          badge: alumniStudentsList.length || undefined,
                          selectKey: 'users:alumni-students:all',
                          onSelect: () => {
                            openPeopleFilter('alumni-students');
                            setAlumniSubFilter('all');
                          },
                        },
                        {
                          id: 'users-alumni-completed',
                          label: 'Course Completed',
                          icon: Award,
                          badge: completedAlumniCount || undefined,
                          selectKey: 'users:alumni-students:completed',
                          onSelect: () => {
                            openPeopleFilter('alumni-students');
                            setAlumniSubFilter('completed');
                          },
                        },
                        {
                          id: 'users-alumni-left',
                          label: 'Left Academy',
                          icon: FileText,
                          badge: leftStudentsCount || undefined,
                          selectKey: 'users:alumni-students:left',
                          onSelect: () => {
                            openPeopleFilter('alumni-students');
                            setAlumniSubFilter('left');
                          },
                        },
                      ],
                    },
                    {
                      id: 'users-recorded-students',
                      label: 'Recorded Courses',
                      icon: PlayCircle,
                      badge: recordedStudentsList.length || undefined,
                      selectKey: 'users:recorded-students',
                      onSelect: () => openPeopleFilter('recorded-students'),
                    },
                    {
                      id: 'users-app-students',
                      label: 'Learning App',
                      icon: Sparkles,
                      badge: appStudentsList.length || undefined,
                      selectKey: 'users:app-students',
                      onSelect: () => openPeopleFilter('app-students'),
                    },
                    {
                      id: 'users-teachers',
                      label: 'Teachers',
                      icon: UserCheck,
                      badge: teachersList.length || undefined,
                      selectKey: 'users:teacher',
                      onSelect: () => openPeopleFilter('teacher'),
                    },
                    {
                      id: 'users-parents',
                      label: 'Parents',
                      icon: Users,
                      badge: parentsList.length || undefined,
                      selectKey: 'users:parent',
                      onSelect: () => openPeopleFilter('parent'),
                    },
                    {
                      id: 'users-managers',
                      label: 'Managers',
                      icon: Shield,
                      badge: managersList.length || undefined,
                      selectKey: 'users:manager',
                      onSelect: () => openPeopleFilter('manager'),
                    },
                    {
                      id: 'users-coordinators',
                      label: 'Coordinators',
                      icon: Sliders,
                      badge: coordinatorsList.length || undefined,
                      selectKey: 'users:coordinator',
                      onSelect: () => openPeopleFilter('coordinator'),
                    },
                    {
                      id: 'users-accountants',
                      label: 'Accountants',
                      icon: Wallet,
                      badge: accountantsList.length || undefined,
                      selectKey: 'users:accountant',
                      onSelect: () => openPeopleFilter('accountant'),
                    },
                    {
                      id: 'users-add-teacher',
                      groupLabel: 'Add & Enroll Actions',
                      label: 'Add Teacher',
                      icon: Plus,
                      onSelect: () => {
                        setActiveTab('users');
                        setEditingUser(createEmptyUserDraft('teacher'));
                      },
                    },
                    {
                      id: 'users-add-student',
                      label: 'Add Live Student',
                      icon: Plus,
                      onSelect: () => {
                        setActiveTab('users');
                        setEditingUser(createEmptyUserDraft('student'));
                      },
                    },
                    {
                      id: 'users-add-coordinator',
                      label: 'Add Coordinator',
                      icon: Plus,
                      onSelect: () => {
                        setActiveTab('users');
                        setEditingUser(createEmptyUserDraft('coordinator'));
                      },
                    },
                    {
                      id: 'users-add-manager',
                      label: 'Add Manager',
                      icon: Plus,
                      onSelect: () => {
                        setActiveTab('users');
                        setEditingUser(createEmptyUserDraft('manager'));
                      },
                    },
                    {
                      id: 'users-add-accountant',
                      label: 'Add Accountant',
                      icon: Plus,
                      onSelect: () => {
                        setActiveTab('users');
                        setEditingUser(createEmptyUserDraft('accountant'));
                      },
                    },
                    {
                      id: 'users-add-parent',
                      label: 'Add Parent',
                      icon: Plus,
                      onSelect: () => {
                        setActiveTab('users');
                        setEditingUser(createEmptyUserDraft('parent'));
                      },
                    },
                    {
                      id: 'users-enroll-recorded',
                      label: 'Enroll Recorded',
                      icon: PlayCircle,
                      onSelect: () => {
                        setActiveTab('users');
                        setQuickEnrollModal({
                          mode: 'recorded',
                          targetType: studentsList.length > 0 ? 'existing' : 'new',
                          existingStudentId: studentsList[0]?.id || '',
                          courseId: selfPacedCourses[0]?.id || '',
                          appPlan: 'monthly',
                          fullName: '',
                          email: '',
                          phone: '',
                          password: '',
                        });
                      },
                    },
                    {
                      id: 'users-enroll-app',
                      label: 'Enroll Learning App',
                      icon: Sparkles,
                      onSelect: () => {
                        setActiveTab('users');
                        setQuickEnrollModal({
                          mode: 'app',
                          targetType: studentsList.length > 0 ? 'existing' : 'new',
                          existingStudentId: studentsList[0]?.id || '',
                          courseId: interactiveCourses[0]?.id || '',
                          appPlan: 'monthly',
                          fullName: '',
                          email: '',
                          phone: '',
                          password: '',
                        });
                      },
                    },
                  ],
                },
                {
                  id: 'access-control',
                  label: 'Manager & Coordinator',
                  icon: Sliders,
                  selectKey: 'access-control',
                  onSelect: () => setActiveTab('access-control'),
                },
              ],
            },
            {
              id: 'classes-attendance',
              label: 'Classes & Attendance',
              icon: Video,
              badge: liveRooms.length || virtualRooms.length || undefined,
              children: [
                {
                  id: 'vc-folder',
                  label: 'Virtual Classrooms & Monitor',
                  icon: Video,
                  badge: liveRooms.length || virtualRooms.length || undefined,
                  onSelect: () => {
                    setActiveTab('virtual-classrooms');
                    setActiveVcSectionKey('all');
                  },
                  children: [
                    {
                      id: 'vc-all',
                      groupLabel: 'Classroom Sections',
                      label: 'All Classroom Sections',
                      icon: Video,
                      selectKey: 'virtual-classrooms',
                      onSelect: () => {
                        setActiveTab('virtual-classrooms');
                        setActiveVcSectionKey('all');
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
                      id: 'vc-live',
                      label: 'Live Active Rooms',
                      icon: Video,
                      badge: liveRooms.length || undefined,
                      selectKey: 'vc:live',
                      onSelect: () => openVcSection('live'),
                    },
                    {
                      id: 'vc-generator',
                      label: 'Meeting Link Generator',
                      icon: Plus,
                      selectKey: 'vc:generator',
                      onSelect: () => openVcSection('generator'),
                    },
                    {
                      id: 'vc-monitor',
                      label: 'Live Classes Monitor',
                      icon: ClipboardList,
                      selectKey: 'vc:monitor',
                      onSelect: () => openVcSection('monitor'),
                    },
                    {
                      id: 'vc-teacher-rooms',
                      label: 'Teachers Open Rooms',
                      icon: UserCheck,
                      selectKey: 'vc:teacherRooms',
                      onSelect: () => openVcSection('teacherRooms'),
                    },
                    {
                      id: 'vc-custom-rooms',
                      label: 'Custom Meeting Rooms',
                      icon: KeyRound,
                      badge: virtualRooms.length || undefined,
                      selectKey: 'vc:customRooms',
                      onSelect: () => openVcSection('customRooms'),
                    },
                    {
                      id: 'vc-student-links',
                      label: 'Student Permanent Links',
                      icon: GraduationCap,
                      selectKey: 'vc:studentLinks',
                      onSelect: () => openVcSection('studentLinks'),
                    },
                    {
                      id: 'vc-monitor-today',
                      groupLabel: 'Quick Monitor Actions',
                      label: 'Monitor Today',
                      icon: Calendar,
                      onSelect: () => {
                        setMonitorDate(new Date().toISOString().slice(0, 10));
                        openVcSection('monitor');
                      },
                    },
                    {
                      id: 'vc-monitor-tomorrow',
                      label: 'Monitor Tomorrow',
                      icon: Calendar,
                      onSelect: () => {
                        setMonitorDate(
                          addDaysToIso(new Date().toISOString().slice(0, 10), 1)
                        );
                        openVcSection('monitor');
                      },
                    },
                  ],
                },
                {
                  id: 'schedules-folder',
                  label: 'Timetables & Logs',
                  icon: Calendar,
                  badge: schedules.length || undefined,
                  onSelect: () => setActiveTab('schedules'),
                  children: [
                    {
                      id: 'schedules-all',
                      label: 'All Schedules & Logs',
                      icon: Calendar,
                      badge: schedules.length || undefined,
                      selectKey: 'schedules',
                      onSelect: () => setActiveTab('schedules'),
                    },
                    {
                      id: 'schedules-assign',
                      groupLabel: 'Actions',
                      label: 'Assign Class Schedule',
                      icon: Plus,
                      onSelect: () => {
                        setActiveTab('schedules');
                        if (studentsList.length > 0 && teachersList.length > 0) {
                          setEditingSchedule(
                            createEmptyScheduleDraft(
                              studentsList[0]?.id || '',
                              teachersList[0]?.id || ''
                            )
                          );
                        }
                      },
                    },
                  ],
                },
                {
                  id: 'live-translation',
                  label: 'AI Translation & Training',
                  icon: Languages,
                  selectKey: 'live-translation',
                  onSelect: () => setActiveTab('live-translation'),
                },
                {
                  id: 'attendance',
                  label: 'Attendance Register',
                  icon: CheckSquare,
                  badge: liveStudentsList.length || undefined,
                  selectKey: 'attendance',
                  onSelect: () => setActiveTab('attendance'),
                },
                {
                  id: 'teacher-attendance',
                  label: 'Teacher Attendance',
                  icon: UserCheck,
                  badge: teachersList.length || undefined,
                  selectKey: 'teacher-attendance',
                  onSelect: () => setActiveTab('teacher-attendance'),
                },
              ],
            },
            {
              id: 'reports-inbox',
              label: 'Reports & Alerts',
              icon: ClipboardList,
              badge: alertsInboxCount || undefined,
              children: [
                {
                  id: 'reports',
                  label: 'Progress Reports',
                  icon: ClipboardList,
                  badge: progressReports.length || undefined,
                  selectKey: 'reports',
                  onSelect: () => setActiveTab('reports'),
                },
                {
                  id: 'monthly-reports',
                  label: 'Monthly Faculty Reports',
                  icon: FileBarChart2,
                  badge: teacherMonthlyReports.length || undefined,
                  selectKey: 'monthly-reports',
                  onSelect: () => setActiveTab('monthly-reports'),
                },
                {
                  id: 'certificates',
                  label: 'Certificates',
                  icon: Award,
                  badge: certificates.length || undefined,
                  selectKey: 'certificates',
                  onSelect: () => setActiveTab('certificates'),
                },
                {
                  id: 'notifications-folder',
                  label: 'Alerts & Parent Inbox',
                  icon: Bell,
                  badge: alertsInboxCount || undefined,
                  onSelect: () => {
                    setActiveTab('notifications');
                    setDmRoleFilter('all');
                  },
                  children: [
                    {
                      id: 'notifications-all',
                      label: 'All Messages & Alerts',
                      icon: Bell,
                      badge: alertsInboxCount || undefined,
                      selectKey: 'notifications:all',
                      onSelect: () => {
                        setActiveTab('notifications');
                        setDmRoleFilter('all');
                      },
                    },
                    {
                      id: 'notifications-staff',
                      label: 'Teachers ↔ Staff Chat',
                      icon: Users,
                      selectKey: 'notifications:staff',
                      onSelect: () => {
                        setActiveTab('notifications');
                        setDmRoleFilter('staff');
                      },
                    },
                    {
                      id: 'notifications-families',
                      label: 'Teachers ↔ Families Chat',
                      icon: MessageCircle,
                      selectKey: 'notifications:families',
                      onSelect: () => {
                        setActiveTab('notifications');
                        setDmRoleFilter('families');
                      },
                    },
                  ],
                },
              ],
            },
            {
              id: 'billing-finance',
              label: 'Fees, Payroll & Finance',
              icon: Wallet,
              badge: unpaidFeesCount + unpaidInvoicesCount || undefined,
              children: [
                {
                  id: 'fee-details',
                  label: 'Fee Details',
                  icon: Wallet,
                  badge: unpaidFeesCount || undefined,
                  selectKey: 'fee-details',
                  onSelect: () => setActiveTab('fee-details'),
                },
                {
                  id: 'invoices-folder',
                  label: 'Invoice Generator',
                  icon: Receipt,
                  badge: unpaidInvoicesCount || undefined,
                  onSelect: () => openInvoiceStatus('all'),
                  children: [
                    {
                      id: 'invoices-all',
                      label: 'All Invoices',
                      icon: Receipt,
                      badge: invoices.length || undefined,
                      selectKey: 'invoices:all',
                      onSelect: () => openInvoiceStatus('all'),
                    },
                    {
                      id: 'invoices-sent',
                      label: 'Sent · Due',
                      icon: Send,
                      selectKey: 'invoices:Sent · Due',
                      onSelect: () => openInvoiceStatus('Sent · Due'),
                    },
                    {
                      id: 'invoices-paid',
                      label: 'Paid Invoices',
                      icon: CheckCircle2,
                      selectKey: 'invoices:Paid',
                      onSelect: () => openInvoiceStatus('Paid'),
                    },
                    {
                      id: 'invoices-overdue',
                      label: 'Overdue Invoices',
                      icon: FileText,
                      selectKey: 'invoices:Overdue',
                      onSelect: () => openInvoiceStatus('Overdue'),
                    },
                    {
                      id: 'invoices-draft',
                      label: 'Draft Invoices',
                      icon: Edit3,
                      selectKey: 'invoices:Draft',
                      onSelect: () => openInvoiceStatus('Draft'),
                    },
                  ],
                },
                {
                  id: 'payments',
                  label: 'PayPal & Cards',
                  icon: CreditCard,
                  badge: payments.length || undefined,
                  selectKey: 'payments',
                  onSelect: () => setActiveTab('payments'),
                },
                {
                  id: 'salaries',
                  label: 'Teacher Salaries (PKR)',
                  icon: Users,
                  badge: teachersList.length || undefined,
                  selectKey: 'salaries',
                  onSelect: () => setActiveTab('salaries'),
                },
                {
                  id: 'finance',
                  label: 'Finance & Sadaqah',
                  icon: TrendingUp,
                  selectKey: 'finance',
                  onSelect: () => setActiveTab('finance'),
                },
              ],
            },
            {
              id: 'programs-catalog',
              label: 'Programs & Store',
              icon: Sparkles,
              children: [
                {
                  id: 'learning-app-folder',
                  label: 'Learning App',
                  icon: Sparkles,
                  badge: interactiveCourses.length || undefined,
                  onSelect: () => {
                    setActiveTab('learning-app');
                    setAdminIntStageFilter('all');
                  },
                  children: [
                    {
                      id: 'learning-app-all',
                      label: 'All App Levels',
                      icon: Sparkles,
                      selectKey: 'learning-app:all',
                      onSelect: () => {
                        setActiveTab('learning-app');
                        setAdminIntStageFilter('all');
                      },
                    },
                    ...SPOKEN_ARABIC_STAGES.map((st) => ({
                      id: `learning-app-stage-${st.stageNumber}`,
                      label: `Stage ${st.stageNumber} (${st.rangeLabel.replace('Levels ', 'L')})`,
                      icon: BookOpen,
                      selectKey: `learning-app:${st.stageNumber}`,
                      onSelect: () => {
                        setActiveTab('learning-app');
                        setAdminIntStageFilter(st.stageNumber);
                      },
                    })),
                  ],
                },
                {
                  id: 'self-paced',
                  label: 'Recorded Courses',
                  icon: PlayCircle,
                  badge: selfPacedCourses.length || undefined,
                  selectKey: 'self-paced',
                  onSelect: () => setActiveTab('self-paced'),
                },
                {
                  id: 'ebooks',
                  label: 'Ebooks Store',
                  icon: FileText,
                  badge: ebooks.length || undefined,
                  selectKey: 'ebooks',
                  onSelect: () => setActiveTab('ebooks'),
                },
                {
                  id: 'videos',
                  label: 'Videos Library',
                  icon: Film,
                  badge: videos.length || undefined,
                  selectKey: 'videos',
                  onSelect: () => setActiveTab('videos'),
                },
              ],
            },
            {
              id: 'website-setup',
              label: 'Website, Email & Setup',
              icon: Globe,
              children: [
                {
                  id: 'pages',
                  label: 'Pages Management',
                  icon: Globe,
                  badge: customPages.length || undefined,
                  selectKey: 'pages',
                  onSelect: () => setActiveTab('pages'),
                },
                {
                  id: 'blog',
                  label: 'SEO Blog Publisher',
                  icon: BookOpen,
                  badge: blogArticles.length || undefined,
                  selectKey: 'blog',
                  onSelect: () => setActiveTab('blog'),
                },
                {
                  id: 'tuition',
                  label: 'Tuition Plans',
                  icon: DollarSign,
                  selectKey: 'tuition',
                  onSelect: () => setActiveTab('tuition'),
                },
                {
                  id: 'integrations',
                  label: 'PayPal & Analytics',
                  icon: BarChart3,
                  selectKey: 'integrations',
                  onSelect: () => setActiveTab('integrations'),
                },
                {
                  id: 'email-studio',
                  label: 'Email Templates',
                  icon: Mail,
                  badge: sentEmailLogs.length || undefined,
                  selectKey: 'email-studio',
                  onSelect: () => setActiveTab('email-studio'),
                },
                {
                  id: 'setup-guide',
                  label: 'Setup, SMTP & Secrets',
                  icon: KeyRound,
                  selectKey: 'setup-guide',
                  onSelect: () => setActiveTab('setup-guide'),
                },
              ],
            },
          ];

          return (
            <PortalWorkspaceLayout
              title="Admin Workspace"
              nodes={adminNodes}
              activeKey={activeAdminSidebarKey}
              headerNotificationSlot={
                token ? (
                  <NotificationBellPanel
                    iconOnly
                    token={token}
                    initialNotifications={notifications}
                    viewerId="admin"
                    onSelectTab={(tab) =>
                      setActiveTab(
                        ((tab === 'classes' ? 'virtual-classrooms' : tab) as AdminTab) ||
                          'notifications'
                      )
                    }
                    onOpenNotificationsCenter={() => setActiveTab('notifications')}
                  />
                ) : undefined
              }
              renderSidebarNotification={(collapsed) =>
                token ? (
                  <NotificationBellPanel
                    iconOnly={collapsed}
                    fullWidth={!collapsed}
                    popoverPlacement="fixed-top"
                    token={token}
                    initialNotifications={notifications}
                    viewerId="admin"
                    onSelectTab={(tab) =>
                      setActiveTab(
                        ((tab === 'classes' ? 'virtual-classrooms' : tab) as AdminTab) ||
                          'notifications'
                      )
                    }
                    onOpenNotificationsCenter={() => setActiveTab('notifications')}
                  />
                ) : null
              }
              onRefresh={token ? () => void loadDashboard(token) : undefined}
              isRefreshing={isLoadingData}
              onViewWebsite={() => onNavigate({ type: 'home' }, 'top')}
              onSignOut={() => {
                setToken(null);
                setStatusBanner('');
              }}
              workspaceRef={workspaceRef}
            >

        {isLoadingData ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-[var(--muted-foreground)]">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--primary)]" aria-hidden="true" />
            <span>Loading academy database...</span>
          </div>
        ) : (
          <>
            <PortalGreetingHeader
              fullName="Administrator"
              role="admin"
              roleLabel="Head of Academy & Executive Admin"
              secondaryInfo={`${liveStudentsList.length} Live Students · ${teachersList.length} Faculty · ${schedules.filter((s) => s.active).length} Active Schedules`}
              badgeText="Master Console Verified"
              actionSlot={
                <button
                  type="button"
                  onClick={() => setActiveTab('virtual-classrooms')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <Video className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Classrooms Monitor ({liveRooms.length})</span>
                </button>
              }
            />

            {/* TAB 0: ADMIN PANEL OVERVIEW HUB */}
            {activeTab === 'overview' && (() => {
              const todayIso = new Date().toISOString().slice(0, 10);
              const todayShortDay = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][
                new Date().getDay()
              ];
              const todayClasses = schedules.filter(
                (s) => s.active && s.daysOfWeek.includes(todayShortDay)
              );
              const todayMakeups = makeUpClasses.filter(
                (m) => m.makeUpDate === todayIso && m.status !== 'Cancelled'
              );
              const unpaidFeesCount = liveStudentsList.filter((s) => {
                const st = resolveQuickFeeRow(s, currentMonthKey).status;
                return st !== 'Paid' && st !== 'Waived' && st !== 'Off';
              }).length;

              const quickModules: {
                id: AdminTab;
                title: string;
                desc: string;
                badge: string;
              }[] = [
                {
                  id: 'leads',
                  title: 'Trial & Contact Leads',
                  desc: 'Match free teachers & assign trial classes',
                  badge: `${leadStats.newCount} new`,
                },
                {
                  id: 'featured-teachers',
                  title: 'Featured Teachers & Leads',
                  desc: 'Hourly 1-on-1 Founder & scholar rates, slots & trial leads',
                  badge: `${featuredTeacherLeads.length} leads`,
                },
                {
                  id: 'users',
                  title: 'People Directory',
                  desc: `${liveStudentsList.length} Live · ${alumniStudentsList.length} Completed/Left · ${parentsList.length} Parents`,
                  badge: `${portalUsers.length} total`,
                },
                {
                  id: 'virtual-classrooms',
                  title: 'Virtual Classrooms & Monitor',
                  desc: 'Live rooms, Today/Tomorrow schedule monitor, personal rooms & links',
                  badge: `${liveRooms.length} live · ${todayClasses.length + todayMakeups.length} today`,
                },
                {
                  id: 'attendance',
                  title: 'Attendance Register',
                  desc: 'Daily, Monthly (1–31) & Yearly attendance matrix',
                  badge: `${liveStudentsList.length} live`,
                },
                {
                  id: 'teacher-attendance',
                  title: 'Faculty Attendance & Leaves',
                  desc: 'Daily, Weekly, Monthly & Yearly teacher matrix, substitute assignments & leave notices',
                  badge: `${teachersList.length} faculty`,
                },
                {
                  id: 'schedules',
                  title: 'Timetables & Logs',
                  desc: 'Search slots by time & manage 1-on-1 schedules',
                  badge: `${schedules.filter((s) => s.active).length} active`,
                },
                {
                  id: 'fee-details',
                  title: 'Fee Details & Reminders',
                  desc: 'Monthly fee ledger, paid dates & WhatsApp/email reminders',
                  badge: `${unpaidFeesCount} due`,
                },
                {
                  id: 'salaries',
                  title: 'Teacher Salaries (PKR)',
                  desc: 'Automatic hourly calculation & salary slips',
                  badge: `${teachersList.length} tutors`,
                },
                {
                  id: 'pages',
                  title: 'Pages Management',
                  desc: 'Show/hide website pages & publish custom pages',
                  badge: `${customPages.length} custom`,
                },
                {
                  id: 'access-control',
                  title: 'Manager & Coordinator Access',
                  desc: 'Configure role permissions dynamically',
                  badge: `${managersList.length + coordinatorsList.length} staff`,
                },
                {
                  id: 'notifications',
                  title: 'Alerts & Parent Inbox',
                  desc: 'Reply to parent inquiries & system notifications',
                  badge: `${openParentMessagesCount} open`,
                },
              ];

              return (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-4">
                      <p className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                        Active Live Students
                      </p>
                      <p className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
                        {liveStudentsList.length}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-4">
                      <p className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                        Teachers ({teachersList.length}) · Staff ({managersList.length + coordinatorsList.length + accountantsList.length})
                      </p>
                      <p className="mt-1 text-2xl font-bold text-[#8C6218] tabular-nums">
                        {teachersList.length}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUserRoleFilter('alumni-students');
                        setAlumniSubFilter('all');
                        setPeoplePage(1);
                        setActiveTab('users');
                      }}
                      className="text-left rounded-2xl border border-[var(--border)] bg-white hover:border-[var(--primary)]/40 p-4 cursor-pointer"
                    >
                      <p className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                        Completed ({completedAlumniCount}) · Left ({leftStudentsCount})
                      </p>
                      <p className="mt-1 text-2xl font-bold text-[var(--foreground)] tabular-nums">
                        {alumniStudentsList.length}
                      </p>
                    </button>
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-4">
                      <p className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                        Due Fees ({currentMonthKey})
                      </p>
                      <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
                        {unpaidFeesCount}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-4">
                      <p className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                        Today&apos;s Classes
                      </p>
                      <p className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
                        {todayClasses.length + todayMakeups.length}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-4">
                      <p className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                        Parent Accounts ({parentsList.length})
                      </p>
                      <p className="mt-1 text-2xl font-bold text-[#8C6218] tabular-nums">
                        {openParentMessagesCount} <span className="text-xs font-normal text-[var(--muted-foreground)]">open</span>
                      </p>
                    </div>
                  </div>

                  {/* Quick Module Navigation Cards */}
                  <div className="space-y-3">
                    <h2 className="text-base font-bold text-[var(--foreground)]">
                      Academy Control Modules
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                      {quickModules.map((mod) => (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => setActiveTab(mod.id)}
                          className="text-left rounded-2xl border border-[var(--border)] bg-white hover:border-[var(--primary)]/50 hover:shadow-sm p-5 transition-all cursor-pointer space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[var(--foreground)]">
                              {mod.title}
                            </span>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[var(--secondary)] text-[var(--primary)] tabular-nums whitespace-nowrap">
                              {mod.badge}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--muted-foreground)]">{mod.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Today's Classes Snapshot */}
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-[var(--foreground)]">
                        Today&apos;s Classes Snapshot ({todayShortDay} · {todayIso})
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('virtual-classrooms')}
                        className="text-xs font-bold text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        Open Virtual Classrooms &amp; Monitor →
                      </button>
                    </div>
                    {todayClasses.length === 0 && todayMakeups.length === 0 ? (
                      <p className="text-xs text-[var(--muted-foreground)]">
                        No live or make-up classes scheduled for {todayShortDay}.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--border)]">
                        {todayClasses.slice(0, 6).map((sch) => {
                          const completedToday = lessonLogs.some(
                            (l) => l.studentId === sch.studentId && l.date === todayIso
                          );
                          return (
                            <div
                              key={sch.id}
                              className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <span className="font-bold text-[var(--foreground)]">
                                  {sch.studentName}
                                </span>{' '}
                                with <span className="font-semibold">{sch.teacherName}</span> ·{' '}
                                <span className="text-[#8C6218] font-semibold tabular-nums">
                                  {sch.timeSlot} ({sch.timezoneLabel})
                                </span>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded font-bold ${
                                  completedToday
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {completedToday ? 'Completed ✓' : 'Scheduled'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* TAB 1: LEADS */}
            {activeTab === 'leads' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
                    <div className="text-xs text-[var(--muted-foreground)]">Total Inquiries</div>
                    <div className="mt-1 text-2xl font-bold text-[var(--foreground)] tabular-nums">
                      {leadStats.total}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary)]/5 p-5">
                    <div className="text-xs text-[var(--primary)] font-semibold">New Leads</div>
                    <div className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
                      {leadStats.newCount}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
                    <div className="text-xs text-[#8C6218] font-semibold">Trials Scheduled</div>
                    <div className="mt-1 text-2xl font-bold text-[#8C6218] tabular-nums">
                      {leadStats.scheduledCount}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
                    <div className="text-xs text-[var(--primary)] font-semibold">Enrolled</div>
                    <div className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
                      {leadStats.enrolledCount}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(['all', 'new', 'scheduled', 'enrolled', 'archived'] as const).map(
                      (statusKey) => (
                        <button
                          key={statusKey}
                          type="button"
                          onClick={() => {
                            setLeadFilter(statusKey);
                            setLeadsPage(1);
                          }}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border capitalize cursor-pointer ${
                            leadFilter === statusKey
                              ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                              : 'bg-white text-[var(--muted-foreground)] border-[var(--border)]'
                          }`}
                        >
                          {statusKey}
                        </button>
                      )
                    )}
                  </div>
                  <input
                    type="search"
                    value={leadSearch}
                    onChange={(e) => {
                      setLeadSearch(e.target.value);
                      setLeadsPage(1);
                    }}
                    placeholder="Search name, email, phone, Ref ID..."
                    className="w-full sm:w-72 px-3.5 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                  />
                </div>

                {filteredLeads.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-10 text-center text-sm text-[var(--muted-foreground)]">
                    No student inquiries or trial bookings match this view yet. Whenever a
                    visitor submits the Free Trial or Contact form, it automatically saves here.
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 space-y-4">
                    <StickyHorizontalScroll>
                      <table className="w-full min-w-[980px] text-left border-collapse text-xs">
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
                              const waHref = sanitizeWhatsAppHref(lead.phone);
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
                                      {lead.courseTitle || (lead.type === 'trial' ? '1-on-1 Trial' : 'General Inquiry')}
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
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const url = buildShareableClassroomUrl(
                                                lead.permanentMeetingCode
                                              );
                                              navigator.clipboard?.writeText(url).catch(() => {});
                                              setStatusBanner(
                                                `Copied permanent classroom link for ${lead.fullName}.`
                                              );
                                            }}
                                            className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-[var(--primary)] bg-[var(--primary-tint)] hover:bg-[#DDEEE7] rounded-lg cursor-pointer whitespace-nowrap"
                                            title={buildShareableClassroomUrl(
                                              lead.permanentMeetingCode
                                            )}
                                          >
                                            <Copy className="w-3 h-3" aria-hidden="true" />
                                            <span>Link</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onNavigate({
                                                type: 'classroom',
                                                roomCode: lead.permanentMeetingCode,
                                              })
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-white bg-[#0B5CFF] hover:bg-[#084AD1] rounded-lg cursor-pointer whitespace-nowrap"
                                          >
                                            <Video className="w-3 h-3" aria-hidden="true" />
                                            <span>Join</span>
                                          </button>
                                        </>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => openLeadDetailModal(lead)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer whitespace-nowrap"
                                      >
                                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Details &amp; 2 Trials</span>
                                      </button>
                                      {waHref && (
                                        <a
                                          href={waHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--primary)] border border-[var(--primary)]/30 rounded-lg"
                                        >
                                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>WA</span>
                                        </a>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const resolved = resolveCountryAndTimezone(
                                            undefined,
                                            lead.preferredTimezone,
                                            lead.regionOrCountry
                                          );
                                          const tId = lead.assignedTeacherId || teachersList[0]?.id || '';
                                          const matchedT = teachersList.find((t) => t.id === tId);
                                          setEditingUser({
                                            ...createEmptyUserDraft('student'),
                                            fullName: lead.fullName,
                                            email: lead.email,
                                            phone: lead.phone,
                                            country: resolved.country,
                                            timezone: resolved.timezone,
                                            countryOrTimezone: `${resolved.country} · ${resolved.timezone}`,
                                            tuitionCurrency: inferCurrencyForCountry(resolved.country),
                                            courseTitle:
                                              lead.courseTitle || 'Quran Reading with Tajweed',
                                            assignedTeacherId: tId,
                                            assignedCoordinatorId:
                                              lead.assignedCoordinatorId ||
                                              matchedT?.assignedCoordinatorId ||
                                              '',
                                          });
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#8C6218] bg-[#C28E2B]/15 hover:bg-[#C28E2B]/25 rounded-lg cursor-pointer whitespace-nowrap"
                                      >
                                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>+ Student</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteLead(lead.id)}
                                        className="p-1.5 text-red-700 hover:bg-red-50 rounded-lg border border-red-200 cursor-pointer"
                                        aria-label={`Delete ${lead.fullName}`}
                                      >
                                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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
                      itemLabel="leads"
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB 1B: FEATURED TEACHERS, FOUNDER & TRIAL BOOKINGS */}
            {activeTab === 'featured-teachers' && token && (
              <AdminFeaturedTeachersPanel
                token={token}
                featuredTeachers={featuredTeachers}
                featuredTeacherLeads={featuredTeacherLeads}
                teachersList={teachersList}
                onRefreshDashboard={async () => {
                  await loadDashboard(token);
                  await onContentUpdated();
                }}
                onStatusBanner={setStatusBanner}
                onPreviewTeacherSlug={(slug) => onNavigate({ type: 'tutor', slug })}
                onNavigateToStudentDirectory={() => {
                  setUserRoleFilter('live-students');
                  setActiveTab('users');
                }}
              />
            )}

            {/* TAB 2: SEO DRAG-AND-DROP BLOG PUBLISHER & CUSTOM CATEGORIES */}
            {activeTab === 'blog' && (
              <div className="space-y-6">
                {/* Dynamic Blog Category Manager */}
                <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#8C6218]">
                        Custom Blog Taxonomy
                      </p>
                      <h2 className="text-base font-bold text-[var(--foreground)]">
                        Manage Blog Categories ({blogCategories.length})
                      </h2>
                    </div>
                    <form onSubmit={handleAddBlogCategory} className="flex items-center gap-2">
                      <input
                        type="text"
                        required
                        value={newCategoryLabel}
                        onChange={(e) => setNewCategoryLabel(e.target.value)}
                        placeholder="e.g., Ramadan & Duas"
                        className="px-3 py-1.5 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                      <button
                        type="submit"
                        disabled={isSavingCategory}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add Category</span>
                      </button>
                    </form>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {blogCategories.map((cat) => (
                      <span
                        key={cat.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"
                      >
                        <span>{cat.label}</span>
                        {blogCategories.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteBlogCategory(cat.id)}
                            className="text-red-700 hover:text-red-900 cursor-pointer"
                            aria-label={`Remove category ${cat.label}`}
                          >
                            <X className="w-3 h-3" aria-hidden="true" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                {editingArticle ? (
                  <form
                    onSubmit={handleSaveArticle}
                    className="rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8 space-y-6"
                  >
                    <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
                      <div>
                        <p className="text-xs font-semibold text-[#8C6218]">
                          Drag-and-Drop Content &amp; SEO Studio
                        </p>
                        <h2 className="text-xl font-bold text-[var(--foreground)]">
                          {editingArticle.id ? 'Edit SEO Blog Article' : 'Publish New SEO Blog Article'}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingArticle(null)}
                        className="text-sm font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>

                    {/* Core Metadata */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                          Article Title (H1)
                        </label>
                        <input
                          type="text"
                          required
                          value={editingArticle.title}
                          onChange={(e) =>
                            setEditingArticle({ ...editingArticle, title: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                          Category
                        </label>
                        <SearchableSelect
                          ariaLabel="Blog Article Category"
                          value={editingArticle.category}
                          onChange={(val) =>
                            setEditingArticle({
                              ...editingArticle,
                              category: val,
                            })
                          }
                          searchPlaceholder="Search blog category..."
                          options={blogCategories.map((cat) => ({
                            value: cat.id,
                            label: cat.label,
                          }))}
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                          Primary Live Course Link (Bottom CTA)
                        </label>
                        <SearchableSelect
                          ariaLabel="Primary Live Course Link"
                          value={editingArticle.relatedCourseId}
                          onChange={(val) =>
                            setEditingArticle({
                              ...editingArticle,
                              relatedCourseId: val,
                            })
                          }
                          searchPlaceholder="Search course..."
                          options={COURSES.map((c) => ({
                            value: c.id,
                            label: c.title,
                          }))}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                          Pinned Featured Teacher Spotlight Card (Optional — links directly to #tutor profile)
                        </label>
                        <SearchableSelect
                          ariaLabel="Pinned Featured Teacher Spotlight Card"
                          value={editingArticle.featuredTeacherId || ''}
                          onChange={(val) =>
                            setEditingArticle({
                              ...editingArticle,
                              featuredTeacherId: val,
                            })
                          }
                          searchPlaceholder="Select Founder or Featured Teacher..."
                          options={[
                            { value: '', label: '-- No Pinned Teacher Spotlight --' },
                            ...featuredTeachers.map((ft) => ({
                              value: ft.id,
                              label: `${ft.name} — ${ft.title}${ft.isFounder ? ' (Founder)' : ''}`,
                            })),
                          ]}
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                          Author
                        </label>
                        <input
                          type="text"
                          value={editingArticle.author}
                          onChange={(e) =>
                            setEditingArticle({ ...editingArticle, author: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                          Reading Time
                        </label>
                        <input
                          type="text"
                          value={editingArticle.readTime}
                          onChange={(e) =>
                            setEditingArticle({ ...editingArticle, readTime: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                          Uthmani Arabic Verse / Hadith Accent (Optional)
                        </label>
                        <input
                          type="text"
                          dir="rtl"
                          value={editingArticle.arabicAccent}
                          onChange={(e) =>
                            setEditingArticle({
                              ...editingArticle,
                              arabicAccent: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2.5 text-lg font-uthmani rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                          Summary Excerpt
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={editingArticle.excerpt}
                          onChange={(e) =>
                            setEditingArticle({ ...editingArticle, excerpt: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                    </div>

                    {/* Full SEO Optimization Panel */}
                    <div className="rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF7] p-4 space-y-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                        Full SEO &amp; Search Ranking Optimization
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            SEO Browser Title (60 chars optimal)
                          </label>
                          <input
                            type="text"
                            value={editingArticle.seoTitle}
                            onChange={(e) =>
                              setEditingArticle({ ...editingArticle, seoTitle: e.target.value })
                            }
                            placeholder="Leave blank to use article H1 title"
                            className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            URL Slug (e.g., best-tajweed-tips-kids)
                          </label>
                          <input
                            type="text"
                            value={editingArticle.slug}
                            onChange={(e) =>
                              setEditingArticle({ ...editingArticle, slug: e.target.value })
                            }
                            placeholder="auto-generated-from-title"
                            className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            Focus Keyword
                          </label>
                          <input
                            type="text"
                            value={editingArticle.focusKeyword}
                            onChange={(e) =>
                              setEditingArticle({
                                ...editingArticle,
                                focusKeyword: e.target.value,
                              })
                            }
                            placeholder="e.g., online quran classes with tajweed"
                            className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            Secondary Keywords (comma-separated)
                          </label>
                          <input
                            type="text"
                            value={editingArticle.seoKeywords}
                            onChange={(e) =>
                              setEditingArticle({
                                ...editingArticle,
                                seoKeywords: e.target.value,
                              })
                            }
                            placeholder="noorani qaida, quran reading, kids hifz"
                            className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            Canonical URL (optional https://)
                          </label>
                          <input
                            type="url"
                            value={editingArticle.canonicalUrl}
                            onChange={(e) =>
                              setEditingArticle({
                                ...editingArticle,
                                canonicalUrl: e.target.value,
                              })
                            }
                            placeholder="https://myquranschool.com/..."
                            className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            Social OG Image URL (optional https://)
                          </label>
                          <input
                            type="url"
                            value={editingArticle.ogImageUrl}
                            onChange={(e) =>
                              setEditingArticle({
                                ...editingArticle,
                                ogImageUrl: e.target.value,
                              })
                            }
                            placeholder="https://..."
                            className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-semibold">
                              Meta Description (140–160 characters recommended)
                            </label>
                            <span
                              className={`text-[11px] font-bold tabular-nums ${
                                editingArticle.seoDescription.length > 165
                                  ? 'text-red-700'
                                  : 'text-[var(--primary)]'
                              }`}
                            >
                              {editingArticle.seoDescription.length} chars
                            </span>
                          </div>
                          <input
                            type="text"
                            value={editingArticle.seoDescription}
                            onChange={(e) =>
                              setEditingArticle({
                                ...editingArticle,
                                seoDescription: e.target.value,
                              })
                            }
                            placeholder="Compelling search snippet for Google..."
                            className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Drag-and-Drop Article Sections + Inline Course / Recorded / Ebook Cards */}
                    <div className="space-y-4 pt-2 border-t border-[var(--border)]">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-bold text-[var(--foreground)]">
                            Drag-and-Drop Article Layout Builder ({editingArticle.blocks.length} blocks)
                          </h3>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            Drag blocks or use arrows to insert Live Courses, Recorded Courses, Ebooks, or Interactive Paths anywhere between your sections.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            { type: 'section' as BlogBlockType, label: '+ Content Section' },
                            { type: 'live-course' as BlogBlockType, label: '+ Live Course Link' },
                            {
                              type: 'recorded-course' as BlogBlockType,
                              label: '+ Recorded Course Link',
                            },
                            { type: 'ebook' as BlogBlockType, label: '+ Ebook Store Link' },
                            {
                              type: 'interactive-course' as BlogBlockType,
                              label: '+ Learning App Link',
                            },
                            {
                              type: 'teacher-card' as BlogBlockType,
                              label: '+ Featured Teacher Card',
                            },
                          ]
                        ).map((btn) => (
                          <button
                            key={btn.type}
                            type="button"
                            onClick={() => {
                              const blk = createEmptyBlogBlock(btn.type);
                              if (btn.type === 'live-course') blk.targetId = COURSES[0]?.id || '';
                              if (btn.type === 'recorded-course')
                                blk.targetId = selfPacedCourses[0]?.id || '';
                              if (btn.type === 'ebook') blk.targetId = ebooks[0]?.id || '';
                              if (btn.type === 'interactive-course')
                                blk.targetId = interactiveCourses[0]?.id || '';
                              if (btn.type === 'teacher-card')
                                blk.targetId = featuredTeachers[0]?.id || '';
                              setEditingArticle({
                                ...editingArticle,
                                blocks: [...editingArticle.blocks, blk],
                              });
                            }}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                              btn.type === 'section'
                                ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                : 'bg-[#FFF5DF] text-[#8C6218] border-[#C28E2B]/40 hover:bg-[#F5E7C3]'
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-3">
                        {editingArticle.blocks.map((blk, idx) => {
                          const moveBlock = (from: number, to: number) => {
                            if (to < 0 || to >= editingArticle.blocks.length || from === to) return;
                            const next = [...editingArticle.blocks];
                            const [moved] = next.splice(from, 1);
                            next.splice(to, 0, moved);
                            setEditingArticle({ ...editingArticle, blocks: next });
                          };
                          const isCTA = blk.type !== 'section';
                          return (
                            <div
                              key={blk.id}
                              draggable
                              onDragStart={() => setDragBlockIndex(idx)}
                              onDragOver={(e) => {
                                e.preventDefault();
                                setDragOverBlockIndex(idx);
                              }}
                              onDragLeave={() => setDragOverBlockIndex(null)}
                              onDrop={(e) => {
                                e.preventDefault();
                                if (dragBlockIndex !== null) {
                                  moveBlock(dragBlockIndex, idx);
                                }
                                setDragBlockIndex(null);
                                setDragOverBlockIndex(null);
                              }}
                              className={`rounded-xl border p-4 space-y-3 transition-colors ${
                                dragOverBlockIndex === idx
                                  ? 'border-[var(--primary)] bg-[var(--primary-tint)]'
                                  : isCTA
                                    ? 'border-[#C28E2B]/50 bg-[#FFFDF7]'
                                    : 'border-[var(--border)] bg-[var(--background)]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8C6218] cursor-grab">
                                  <GripVertical className="w-4 h-4" aria-hidden="true" />
                                  <span>
                                    Block {idx + 1} ·{' '}
                                    {blk.type === 'section'
                                      ? 'Content Section'
                                      : blk.type === 'live-course'
                                        ? 'Embedded Live 1-on-1 Course CTA'
                                        : blk.type === 'recorded-course'
                                          ? 'Embedded Recorded Course CTA'
                                          : blk.type === 'ebook'
                                            ? 'Embedded Ebook Download CTA'
                                            : blk.type === 'teacher-card'
                                              ? 'Embedded Featured Teacher Card'
                                              : 'Embedded Interactive Learning App CTA'}
                                  </span>
                                </span>

                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => moveBlock(idx, idx - 1)}
                                    className="p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)] disabled:opacity-30 cursor-pointer"
                                    title="Move up"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === editingArticle.blocks.length - 1}
                                    onClick={() => moveBlock(idx, idx + 1)}
                                    className="p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)] disabled:opacity-30 cursor-pointer"
                                    title="Move down"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingArticle({
                                        ...editingArticle,
                                        blocks: editingArticle.blocks.filter((_, i) => i !== idx),
                                      })
                                    }
                                    className="text-xs font-semibold text-red-700 hover:underline ml-1 cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>

                              {blk.type === 'section' ? (
                                <>
                                  <input
                                    type="text"
                                    required
                                    placeholder="Section Heading (H2)"
                                    value={blk.heading}
                                    onChange={(e) => {
                                      const next = [...editingArticle.blocks];
                                      next[idx] = { ...next[idx], heading: e.target.value };
                                      setEditingArticle({ ...editingArticle, blocks: next });
                                    }}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
                                  />
                                  <textarea
                                    rows={3}
                                    required
                                    placeholder="Paragraphs (press Enter for a new paragraph)"
                                    value={blk.paragraphsText}
                                    onChange={(e) => {
                                      const next = [...editingArticle.blocks];
                                      next[idx] = {
                                        ...next[idx],
                                        paragraphsText: e.target.value,
                                      };
                                      setEditingArticle({ ...editingArticle, blocks: next });
                                    }}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
                                  />
                                  <textarea
                                    rows={2}
                                    placeholder="Optional bullet points (one bullet per line)"
                                    value={blk.bulletsText}
                                    onChange={(e) => {
                                      const next = [...editingArticle.blocks];
                                      next[idx] = { ...next[idx], bulletsText: e.target.value };
                                      setEditingArticle({ ...editingArticle, blocks: next });
                                    }}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
                                  />
                                </>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div className="sm:col-span-2">
                                    <label className="block text-xs font-semibold mb-1">
                                      Select Target Item to Feature Inside Article
                                    </label>
                                    <SearchableSelect
                                      ariaLabel="Select Target Item to Feature Inside Article"
                                      value={blk.targetId}
                                      onChange={(val) => {
                                        const next = [...editingArticle.blocks];
                                        next[idx] = { ...next[idx], targetId: val };
                                        setEditingArticle({ ...editingArticle, blocks: next });
                                      }}
                                      searchPlaceholder="Search featured item..."
                                      options={
                                        blk.type === 'live-course'
                                          ? COURSES.map((c) => ({ value: c.id, label: c.title }))
                                          : blk.type === 'recorded-course'
                                            ? selfPacedCourses.map((c) => ({
                                                value: c.id,
                                                label: `${c.title} ($${c.priceUsd})`,
                                              }))
                                            : blk.type === 'ebook'
                                              ? ebooks.map((eb) => ({
                                                  value: eb.id,
                                                  label: `${eb.title} ($${eb.priceUsd})`,
                                                }))
                                              : blk.type === 'teacher-card'
                                                ? featuredTeachers.map((ft) => ({
                                                    value: ft.id,
                                                    label: `${ft.name} — ${ft.title}${ft.isFounder ? ' (Founder)' : ''}`,
                                                  }))
                                                : interactiveCourses.map((ic) => ({
                                                    value: ic.id,
                                                    label: ic.title,
                                                  }))
                                      }
                                    />
                                  </div>
                                  <input
                                    type="text"
                                    value={blk.customHeading}
                                    onChange={(e) => {
                                      const next = [...editingArticle.blocks];
                                      next[idx] = { ...next[idx], customHeading: e.target.value };
                                      setEditingArticle({ ...editingArticle, blocks: next });
                                    }}
                                    placeholder="Optional custom banner heading..."
                                    className="px-3 py-2 text-xs rounded-lg border border-[var(--input)] bg-white"
                                  />
                                  <input
                                    type="text"
                                    value={blk.customNote}
                                    onChange={(e) => {
                                      const next = [...editingArticle.blocks];
                                      next[idx] = { ...next[idx], customNote: e.target.value };
                                      setEditingArticle({ ...editingArticle, blocks: next });
                                    }}
                                    placeholder="Optional quick promo note..."
                                    className="px-3 py-2 text-xs rounded-lg border border-[var(--input)] bg-white"
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Google FAQ Schema Builder */}
                    <div className="space-y-3 pt-2 border-t border-[var(--border)]">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-bold text-[var(--foreground)]">
                            SEO FAQ Schema Items ({editingArticle.faqItems.length})
                          </h3>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            Adds rich FAQ accordion &amp; structured JSON-LD markup to boost Google click-through.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingArticle({
                              ...editingArticle,
                              faqItems: [
                                ...editingArticle.faqItems,
                                { question: '', answer: '' },
                              ],
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add FAQ</span>
                        </button>
                      </div>
                      {editingArticle.faqItems.map((faq, fIdx) => (
                        <div
                          key={fIdx}
                          className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              placeholder="Question (e.g., How many classes per week are recommended?)"
                              value={faq.question}
                              onChange={(e) => {
                                const next = [...editingArticle.faqItems];
                                next[fIdx] = { ...next[fIdx], question: e.target.value };
                                setEditingArticle({ ...editingArticle, faqItems: next });
                              }}
                              className="flex-1 px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setEditingArticle({
                                  ...editingArticle,
                                  faqItems: editingArticle.faqItems.filter((_, i) => i !== fIdx),
                                })
                              }
                              className="text-xs text-red-700 cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            placeholder="Clear concise answer..."
                            value={faq.answer}
                            onChange={(e) => {
                              const next = [...editingArticle.faqItems];
                              next[fIdx] = { ...next[fIdx], answer: e.target.value };
                              setEditingArticle({ ...editingArticle, faqItems: next });
                            }}
                            className="w-full px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={isSavingArticle}
                        className="px-6 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl cursor-pointer"
                      >
                        {isSavingArticle
                          ? 'Saving...'
                          : editingArticle.id
                            ? 'Save SEO Article Changes'
                            : 'Publish SEO Article Now'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingArticle(null)}
                        className="px-5 py-2.5 text-sm font-semibold text-[var(--foreground)] border border-[var(--border)] rounded-xl cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-sm text-[var(--muted-foreground)]">
                        Manage SEO articles, embedded courses/ebooks, and FAQ rich snippets on your live Blog.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingArticle({
                            ...EMPTY_ARTICLE_DRAFT,
                            category: blogCategories[0]?.id || 'fiqh-islamic',
                          })
                        }
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Write New SEO Article</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {blogArticles.map((art) => (
                        <div
                          key={art.id}
                          className="rounded-2xl border border-[var(--border)] bg-white p-5 flex flex-col justify-between gap-4"
                        >
                          <div>
                            <div className="text-xs font-semibold text-[#8C6218]">
                              {art.categoryLabel} · {art.publishedAt}
                              {art.focusKeyword ? ` · SEO: ${art.focusKeyword}` : ''}
                            </div>
                            <h3 className="mt-1.5 text-base font-bold text-[var(--foreground)]">
                              {art.title}
                            </h3>
                            <p className="mt-1.5 text-xs sm:text-sm text-[var(--muted-foreground)] line-clamp-2">
                              {art.excerpt}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--border)]">
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({ type: 'blog', articleId: art.id })
                              }
                              className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                            >
                              Preview Live
                            </button>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const initialBlocks: BlogBlockDraft[] =
                                    art.blocks && art.blocks.length > 0
                                      ? art.blocks.map((b, i) => ({
                                          id: b.id || `blk-${i}`,
                                          type: b.type,
                                          heading: b.heading || '',
                                          paragraphsText: (b.paragraphs || []).join('\n'),
                                          bulletsText: (b.bullets || []).join('\n'),
                                          targetId: b.targetId || '',
                                          customHeading: b.customHeading || '',
                                          customNote: b.customNote || '',
                                        }))
                                      : art.sections.map((s, i) => ({
                                          id: `blk-sec-${i}`,
                                          type: 'section',
                                          heading: s.heading,
                                          paragraphsText: s.paragraphs.join('\n'),
                                          bulletsText: (s.bullets || []).join('\n'),
                                          targetId: '',
                                          customHeading: '',
                                          customNote: '',
                                        }));
                                  setEditingArticle({
                                    id: art.id,
                                    title: art.title,
                                    slug: art.slug,
                                    arabicAccent: art.arabicAccent,
                                    category: art.category,
                                    author: art.author,
                                    readTime: art.readTime,
                                    excerpt: art.excerpt,
                                    seoTitle: art.seoTitle || '',
                                    seoDescription: art.seoDescription,
                                    focusKeyword: art.focusKeyword || '',
                                    seoKeywords: art.seoKeywords || '',
                                    canonicalUrl: art.canonicalUrl || '',
                                    ogImageUrl: art.ogImageUrl || '',
                                    relatedCourseId: art.relatedCourseId,
                                    featuredTeacherId: art.featuredTeacherId || '',
                                    blocks: initialBlocks,
                                    faqItems: art.faqItems ? [...art.faqItems] : [],
                                  });
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 rounded-lg cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteArticle(art.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 border border-red-200 rounded-lg cursor-pointer"
                                aria-label={`Delete ${art.title}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 3: TUITION SETTINGS */}
            {activeTab === 'tuition' && tuitionSettings && (
              <form
                onSubmit={handleSaveTuition}
                className="rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8 space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
                  <div>
                    <h2 className="text-xl font-bold text-[var(--foreground)]">
                      Monthly Fee Plans &amp; Family Discount
                    </h2>
                    <p className="text-sm text-[var(--muted-foreground)]">
                      Update base 30-minute USD rates; 40-min, 60-min, and GBP/CAD/AUD
                      currencies automatically adjust proportionally.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label
                      htmlFor="family-discount"
                      className="text-xs sm:text-sm font-semibold text-[var(--foreground)]"
                    >
                      Family Discount (%):
                    </label>
                    <input
                      id="family-discount"
                      type="number"
                      min={0}
                      max={50}
                      value={tuitionSettings.familyDiscountPercent}
                      onChange={(e) =>
                        setTuitionSettings({
                          ...tuitionSettings,
                          familyDiscountPercent: Number(e.target.value),
                        })
                      }
                      className="w-20 px-3 py-1.5 text-sm font-bold rounded-lg border border-[var(--input)] bg-[var(--background)] tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {tuitionSettings.plans.map((plan, idx) => (
                    <div
                      key={plan.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--primary)]">
                          {plan.classesPerWeek} Days/Week · {plan.classesPerMonth} Classes/Mo
                        </span>
                        {plan.featured && (
                          <span className="text-xs font-semibold text-[#8C6218]">
                            Featured Emerald Plan
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
                            Plan Title
                          </label>
                          <input
                            type="text"
                            value={plan.name}
                            onChange={(e) => {
                              const nextPlans = [...tuitionSettings.plans];
                              nextPlans[idx] = { ...plan, name: e.target.value };
                              setTuitionSettings({ ...tuitionSettings, plans: nextPlans });
                            }}
                            className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
                            Badge Text (Optional)
                          </label>
                          <input
                            type="text"
                            value={plan.badgeText || ''}
                            onChange={(e) => {
                              const nextPlans = [...tuitionSettings.plans];
                              nextPlans[idx] = { ...plan, badgeText: e.target.value };
                              setTuitionSettings({ ...tuitionSettings, plans: nextPlans });
                            }}
                            className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
                            30-Min Monthly (USD $)
                          </label>
                          <input
                            type="number"
                            min={10}
                            max={500}
                            value={plan.baseMonthlyUsd30}
                            onChange={(e) => {
                              const nextPlans = [...tuitionSettings.plans];
                              nextPlans[idx] = {
                                ...plan,
                                baseMonthlyUsd30: Number(e.target.value),
                              };
                              setTuitionSettings({ ...tuitionSettings, plans: nextPlans });
                            }}
                            className="w-full px-3 py-2 text-sm font-bold rounded-lg border border-[var(--input)] bg-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
                            Compare-At Strike Price ($)
                          </label>
                          <input
                            type="number"
                            min={10}
                            max={600}
                            value={plan.compareAtUsd30}
                            onChange={(e) => {
                              const nextPlans = [...tuitionSettings.plans];
                              nextPlans[idx] = {
                                ...plan,
                                compareAtUsd30: Number(e.target.value),
                              };
                              setTuitionSettings({ ...tuitionSettings, plans: nextPlans });
                            }}
                            className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white tabular-nums"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
                          Short Subtitle
                        </label>
                        <input
                          type="text"
                          value={plan.bestFor}
                          onChange={(e) => {
                            const nextPlans = [...tuitionSettings.plans];
                            nextPlans[idx] = { ...plan, bestFor: e.target.value };
                            setTuitionSettings({ ...tuitionSettings, plans: nextPlans });
                          }}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSavingTuition}
                    className="px-6 py-3 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl cursor-pointer"
                  >
                    {isSavingTuition ? 'Saving Fee Plans...' : 'Save Tuition Changes Live'}
                  </button>
                </div>
              </form>
            )}

            {/* TAB 4: PAYPAL GATEWAY, GOOGLE ANALYTICS & ADSENSE */}
            {activeTab === 'integrations' && (
              <form
                onSubmit={handleSaveIntegrations}
                className="rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8 space-y-6"
              >
                <div className="pb-4 border-b border-[var(--border)]">
                  <h2 className="text-xl font-bold text-[var(--foreground)]">
                    PayPal Gateway, Google Analytics, Search Console &amp; AdSense
                  </h2>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                    Configure your PayPal merchant settings for Parent Tuition, Recorded Courses
                    &amp; Ebooks, plus your verified Google Analytics &amp; AdSense IDs.
                  </p>
                </div>

                {/* PayPal Checkout Settings */}
                <div className="rounded-2xl border border-[#C28E2B]/35 bg-[#FFFDF7] p-5 space-y-4">
                  <h3 className="text-base font-bold text-[var(--primary)]">
                    PayPal Payment Gateway Configuration
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                        PayPal Business / Receiver Email
                      </label>
                      <input
                        type="email"
                        value={integrations.paypalBusinessEmail}
                        onChange={(e) =>
                          setIntegrations({
                            ...integrations,
                            paypalBusinessEmail: e.target.value.trim(),
                          })
                        }
                        placeholder="payments@myquranschool.com"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                        PayPal.Me Handle (Optional, without @ or URL)
                      </label>
                      <input
                        type="text"
                        value={integrations.paypalMeHandle}
                        onChange={(e) =>
                          setIntegrations({
                            ...integrations,
                            paypalMeHandle: e.target.value.trim().replace(/^@+/, ''),
                          })
                        }
                        placeholder="e.g., AlfurqanAcademy"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                        PayPal REST App Client ID (Optional for automated Orders API)
                      </label>
                      <input
                        type="text"
                        value={integrations.paypalClientId}
                        onChange={(e) =>
                          setIntegrations({
                            ...integrations,
                            paypalClientId: e.target.value.trim(),
                          })
                        }
                        placeholder="Paste PayPal Client ID (add secret in .env)"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-2.5 pt-5">
                      <input
                        id="paypal-sandbox-toggle"
                        type="checkbox"
                        checked={integrations.paypalSandbox}
                        onChange={(e) =>
                          setIntegrations({
                            ...integrations,
                            paypalSandbox: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[var(--primary)]"
                      />
                      <label
                        htmlFor="paypal-sandbox-toggle"
                        className="text-xs sm:text-sm font-medium text-[var(--foreground)]"
                      >
                        Use PayPal Sandbox Mode (uncheck for Live real payments)
                      </label>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="ga4-id"
                      className="block text-sm font-semibold text-[var(--foreground)] mb-1"
                    >
                      Google Analytics 4 Measurement ID
                    </label>
                    <input
                      id="ga4-id"
                      type="text"
                      value={integrations.ga4MeasurementId}
                      onChange={(e) =>
                        setIntegrations({
                          ...integrations,
                          ga4MeasurementId: e.target.value.trim(),
                        })
                      }
                      placeholder="e.g., G-XXXXXXXXXX"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="adsense-id"
                      className="block text-sm font-semibold text-[var(--foreground)] mb-1"
                    >
                      Google AdSense Publisher ID
                    </label>
                    <input
                      id="adsense-id"
                      type="text"
                      value={integrations.adsensePublisherId}
                      onChange={(e) =>
                        setIntegrations({
                          ...integrations,
                          adsensePublisherId: e.target.value.trim(),
                        })
                      }
                      placeholder="e.g., ca-pub-1234567890123456"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor="gsc-token"
                      className="block text-sm font-semibold text-[var(--foreground)] mb-1"
                    >
                      Google Search Console HTML Tag Verification Token
                    </label>
                    <input
                      id="gsc-token"
                      type="text"
                      value={integrations.googleSiteVerification}
                      onChange={(e) =>
                        setIntegrations({
                          ...integrations,
                          googleSiteVerification: e.target.value.trim(),
                        })
                      }
                      placeholder="Paste only the content token from google-site-verification meta tag"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={isSavingIntegrations}
                    className="px-6 py-3 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl cursor-pointer"
                  >
                    {isSavingIntegrations
                      ? 'Saving Settings...'
                      : 'Save PayPal, Analytics & AdSense Settings'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('setup-guide')}
                    className="px-4 py-2.5 text-xs font-semibold text-[#8C6218] border border-[#C28E2B]/40 bg-[#FFFDF7] hover:bg-[#FFF9E8] rounded-xl cursor-pointer"
                  >
                    Configure Email (SMTP), WhatsApp &amp; View Secrets Guide →
                  </button>
                </div>
              </form>
            )}

            {/* TAB: PROFESSIONAL EMAIL TEMPLATES & DISPATCH */}
            {activeTab === 'email-studio' && token && (() => {
              const directoryOptions: DirectoryRecipientOption[] = [
                ...portalUsers
                  .filter((u) => u.email)
                  .map((u) => {
                    const linkedStudent =
                      u.role === 'parent' && u.linkedStudentIds?.length
                        ? portalUsers.find((s) => s.id === u.linkedStudentIds![0])
                        : u.role === 'student'
                          ? u
                          : undefined;
                    return {
                      id: `user-${u.id}`,
                      group: u.role.charAt(0).toUpperCase() + u.role.slice(1),
                      name: u.fullName,
                      email: u.email,
                      studentName: linkedStudent?.fullName,
                      courseTitle: linkedStudent?.courseTitle || u.courseTitle,
                    };
                  }),
                ...leads
                  .filter((l) => l.email)
                  .map((l) => ({
                    id: `lead-${l.id}`,
                    group: l.type === 'trial' ? 'Trial Lead' : 'Contact Lead',
                    name: l.fullName,
                    email: l.email,
                    studentName: l.fullName,
                    courseTitle: l.courseTitle,
                  })),
                ...comingSoonSubscribers
                  .filter((s) => s.email)
                  .map((s) => ({
                    id: `sub-${s.id}`,
                    group: 'Waitlist',
                    name: 'Subscriber',
                    email: s.email,
                    courseTitle: s.targetLabel,
                  })),
              ];
              return (
                <AdminEmailStudioPanel
                  token={token}
                  recipientsDirectory={directoryOptions}
                  sentEmailLogs={sentEmailLogs}
                  ownerEmail={integrations.ownerEmail}
                  emailReady={secretsStatus.effectiveEmailReady}
                  onSentLogsUpdated={(logs) => setSentEmailLogs(logs)}
                  onStatusMessage={(msg) => setStatusBanner(msg)}
                  onOpenSetupGuide={() => setActiveTab('setup-guide')}
                />
              );
            })()}

            {/* TAB: SETUP GUIDE, NON-SECRET SMTP/WHATSAPP & SERVER SECRETS STATUS */}
            {activeTab === 'setup-guide' && token && (
              <AdminSetupIntegrationsPanel
                token={token}
                integrations={integrations}
                secretsStatus={secretsStatus}
                contentSummary={{
                  blogs: blogArticles.map((b) => ({ id: b.id, label: b.title })),
                  selfPacedCourses: selfPacedCourses.map((c) => ({ id: c.id, label: c.title })),
                  ebooks: ebooks.map((e) => ({ id: e.id, label: e.title })),
                  interactiveCourses: interactiveCourses.map((ic) => ({ id: ic.id, label: ic.title })),
                  videos: videos.map((v) => ({ id: v.id, label: v.title })),
                  featuredTeachers: featuredTeachers.map((ft) => ({ id: ft.id, label: ft.name })),
                  customPages: customPages.map((cp) => ({ id: cp.id, label: cp.title })),
                }}
                onContentSynced={() => {
                  void loadDashboard(token);
                }}
                onIntegrationsUpdated={(next) => {
                  setIntegrations(next);
                  void loadDashboard(token);
                }}
                onStatusMessage={(msg) => setStatusBanner(msg)}
                onOpenPayPalAnalytics={() => setActiveTab('integrations')}
              />
            )}

            {/* TAB: TEACHER SALARIES (PKR PAYROLL) */}
            {activeTab === 'salaries' && token && (
              <AdminSalariesPanel
                token={token}
                teachers={teachersList}
                schedules={schedules}
                lessonLogs={lessonLogs}
                teacherSalaries={teacherSalaries}
                onRefreshDashboard={() => loadDashboard(token)}
                onStatusMessage={(msg) => setStatusBanner(msg)}
              />
            )}

            {/* TAB: FINANCE, PKR CONVERSION & 10% MONTHLY SADAQAH */}
            {activeTab === 'finance' && token && (
              <AdminFinancePanel
                token={token}
                students={studentsList}
                feeLedger={feeLedger}
                invoices={invoices}
                payments={payments}
                teacherSalaries={teacherSalaries}
                financeTransactions={financeTransactions}
                financeFxRates={financeFxRates}
                onRefreshDashboard={() => loadDashboard(token)}
                onStatusMessage={(msg) => setStatusBanner(msg)}
              />
            )}

            {/* TAB: CERTIFICATES GENERATOR */}
            {activeTab === 'certificates' && token && (
              <AdminCertificatesPanel
                token={token}
                students={studentsList}
                certificates={certificates}
                selfPacedCourses={selfPacedCourses}
                interactiveCourses={interactiveCourses}
                onRefreshDashboard={() => loadDashboard(token)}
                onStatusMessage={(msg) => setStatusBanner(msg)}
              />
            )}

            {/* TAB: RECORDED SELF-PACED COURSES */}
            {activeTab === 'self-paced' && (
              <div className="space-y-6">
                {editingCourse ? (
                  <form
                    onSubmit={handleSaveSelfPacedCourse}
                    className="rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8 space-y-5"
                  >
                    <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
                      <h2 className="text-xl font-bold text-[var(--foreground)]">
                        {editingCourse.id
                          ? 'Edit Recorded Self-Paced Course'
                          : 'Create New Recorded Course'}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setEditingCourse(null)}
                        className="text-sm text-[var(--muted-foreground)] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Course Title</label>
                        <input
                          type="text"
                          required
                          value={editingCourse.title}
                          onChange={(e) =>
                            setEditingCourse({ ...editingCourse, title: e.target.value })
                          }
                          placeholder="e.g., Noorani Qaida Complete Self-Paced Course"
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Category</label>
                        <select
                          value={editingCourse.category}
                          onChange={(e) =>
                            setEditingCourse({
                              ...editingCourse,
                              category: e.target.value as SelfPacedCourse['category'],
                            })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        >
                          <option value="Qaida & Reading">Qaida &amp; Reading</option>
                          <option value="Tajweed">Tajweed</option>
                          <option value="Iqra Series">Iqra Series</option>
                          <option value="Arabic Grammar">Arabic Grammar</option>
                          <option value="Spoken Arabic">Spoken Arabic</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Price (USD $) — Set 0 for Free
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={2000}
                          value={editingCourse.priceUsd}
                          onChange={(e) =>
                            setEditingCourse({
                              ...editingCourse,
                              priceUsd: Number(e.target.value),
                            })
                          }
                          className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Total Duration</label>
                        <input
                          type="text"
                          value={editingCourse.totalDuration}
                          onChange={(e) =>
                            setEditingCourse({
                              ...editingCourse,
                              totalDuration: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold mb-1">
                          Short Description
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={editingCourse.shortDescription}
                          onChange={(e) =>
                            setEditingCourse({
                              ...editingCourse,
                              shortDescription: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold mb-1">
                          Learning Outcomes (one per line)
                        </label>
                        <textarea
                          rows={3}
                          value={editingCourse.outcomesText}
                          onChange={(e) =>
                            setEditingCourse({
                              ...editingCourse,
                              outcomesText: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div className="md:col-span-2 rounded-xl border border-[#EBD7A7] bg-[#FFFDF7] p-3.5 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-xs font-bold text-[#0F241E]">
                            Visibility Mode: Upcoming / Coming Soon (Blur Overlay)
                          </p>
                          <p className="text-[11px] text-[#4A6B62]">
                            When enabled, public visitors see this course blurred with a Coming Soon modal; Admins see it unblurred.
                          </p>
                        </div>
                        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={Boolean(editingCourse.comingSoon)}
                            onChange={(e) =>
                              setEditingCourse({
                                ...editingCourse,
                                comingSoon: e.target.checked,
                              })
                            }
                            className="w-4 h-4 accent-[#0B3B2E]"
                          />
                          <span>{editingCourse.comingSoon ? 'Upcoming (Blur)' : 'Live'}</span>
                        </label>
                      </div>
                    </div>

                    <div className="space-y-3 pt-2 border-t border-[var(--border)]">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[var(--primary)]">
                          Course Video Lessons ({editingCourse.lessons.length})
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingCourse({
                              ...editingCourse,
                              lessons: [
                                ...editingCourse.lessons,
                                {
                                  id: `l-${Date.now().toString(36)}`,
                                  title: `Lesson ${editingCourse.lessons.length + 1}`,
                                  duration: '15:00',
                                  videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                                  summary: '',
                                  isFreePreview: false,
                                },
                              ],
                            })
                          }
                          className="px-3 py-1.5 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/35 rounded-lg cursor-pointer"
                        >
                          + Add Lesson
                        </button>
                      </div>

                      {editingCourse.lessons.map((lesson, idx) => (
                        <div
                          key={lesson.id || idx}
                          className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-2.5"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <input
                              type="text"
                              required
                              placeholder="Lesson Title"
                              value={lesson.title}
                              onChange={(e) => {
                                const next = [...editingCourse.lessons];
                                next[idx] = { ...lesson, title: e.target.value };
                                setEditingCourse({ ...editingCourse, lessons: next });
                              }}
                              className="sm:col-span-2 px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                            />
                            <input
                              type="text"
                              placeholder="Duration (14:20)"
                              value={lesson.duration}
                              onChange={(e) => {
                                const next = [...editingCourse.lessons];
                                next[idx] = { ...lesson, duration: e.target.value };
                                setEditingCourse({ ...editingCourse, lessons: next });
                              }}
                              className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                            />
                          </div>
                          <input
                            type="url"
                            required
                            placeholder="https://www.youtube.com/watch?v=..."
                            value={lesson.videoUrl}
                            onChange={(e) => {
                              const next = [...editingCourse.lessons];
                              next[idx] = { ...lesson, videoUrl: e.target.value };
                              setEditingCourse({ ...editingCourse, lessons: next });
                            }}
                            className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                              <input
                                type="checkbox"
                                checked={lesson.isFreePreview}
                                onChange={(e) => {
                                  const next = [...editingCourse.lessons];
                                  next[idx] = { ...lesson, isFreePreview: e.target.checked };
                                  setEditingCourse({ ...editingCourse, lessons: next });
                                }}
                                className="accent-[var(--primary)]"
                              />
                              <span>Free Preview Lesson</span>
                            </label>
                            {editingCourse.lessons.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingCourse({
                                    ...editingCourse,
                                    lessons: editingCourse.lessons.filter((_, i) => i !== idx),
                                  })
                                }
                                className="text-xs text-red-700 hover:underline cursor-pointer"
                              >
                                Remove Lesson
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="submit"
                      disabled={isSavingCourse}
                      className="px-6 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl cursor-pointer"
                    >
                      {isSavingCourse ? 'Saving Course...' : 'Publish Recorded Course'}
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-sm text-[var(--muted-foreground)]">
                        Create &amp; sell complete recorded video courses (Qaida, Tajweed, Iqra
                        Books 1–6, Arabic Grammar, Spoken Arabic) via PayPal.
                      </p>
                      <button
                        type="button"
                        onClick={() => setEditingCourse(createEmptySelfPacedDraft())}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl shrink-0 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Add Recorded Course</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {selfPacedCourses.map((c) => (
                        <div
                          key={c.id}
                          className={`rounded-2xl border p-5 space-y-2.5 ${
                            c.comingSoon
                              ? 'border-amber-300 bg-[#FFFDF7]'
                              : 'border-[var(--border)] bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                            <span className="text-[#8C6218]">{c.category}</span>
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                  c.comingSoon
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-emerald-50 text-emerald-800'
                                }`}
                              >
                                {c.comingSoon ? 'Upcoming (Blur)' : 'Live'}
                              </span>
                              <span className="text-[var(--primary)] font-bold">
                                ${c.priceUsd} USD · {c.lessons.length} Lessons
                              </span>
                            </div>
                          </div>
                          <h3 className="text-lg font-bold text-[var(--foreground)]">{c.title}</h3>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            {c.shortDescription}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleSelfPacedComingSoon(c.id, !c.comingSoon)
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer ${
                                c.comingSoon
                                  ? 'bg-[#0B3B2E] text-white border-[#0B3B2E]'
                                  : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                              }`}
                            >
                              {c.comingSoon ? (
                                <>
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Set Live</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Set Upcoming (Blur)</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({ type: 'self-paced', courseId: c.id })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#8C6218] border border-[#C28E2B]/40 rounded-lg hover:bg-[#FFFDF7] cursor-pointer"
                            >
                              <span>Preview ↗</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingCourse({
                                  id: c.id,
                                  title: c.title,
                                  arabicAccent: c.arabicAccent,
                                  category: c.category,
                                  level: c.level,
                                  priceUsd: c.priceUsd,
                                  compareAtUsd: c.compareAtUsd || c.priceUsd + 20,
                                  instructor: c.instructor,
                                  totalDuration: c.totalDuration,
                                  shortDescription: c.shortDescription,
                                  outcomesText: c.outcomes.join('\n'),
                                  lessons: c.lessons,
                                  comingSoon: Boolean(c.comingSoon),
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 rounded-lg cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Edit Course &amp; Lessons</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSelfPacedCourse(c.id)}
                              className="px-2.5 py-1.5 text-xs text-red-700 border border-red-200 rounded-lg cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB: DIGITAL EBOOKS STORE */}
            {activeTab === 'ebooks' && (
              <div className="space-y-6">
                {editingEbook ? (
                  <form
                    onSubmit={handleSaveEbook}
                    className="rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--border)]">
                      <h2 className="text-xl font-bold text-[var(--foreground)]">
                        {editingEbook.id ? 'Edit Digital Ebook' : 'Publish New Digital Ebook'}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setEditingEbook(null)}
                        className="text-sm text-[var(--muted-foreground)] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Ebook Title</label>
                        <input
                          type="text"
                          required
                          value={editingEbook.title}
                          onChange={(e) =>
                            setEditingEbook({ ...editingEbook, title: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Category</label>
                        <select
                          value={editingEbook.category}
                          onChange={(e) =>
                            setEditingEbook({
                              ...editingEbook,
                              category: e.target.value as EbookItem['category'],
                            })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        >
                          <option value="Qaida & Reading">Qaida &amp; Reading</option>
                          <option value="Tajweed">Tajweed</option>
                          <option value="Iqra Series">Iqra Series</option>
                          <option value="Arabic Grammar">Arabic Grammar</option>
                          <option value="Islamic Studies">Islamic Studies</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Price (USD $) — Set 0 for Free Gift Ebook
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={editingEbook.priceUsd}
                          onChange={(e) =>
                            setEditingEbook({
                              ...editingEbook,
                              priceUsd: Number(e.target.value),
                            })
                          }
                          className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Pages Count</label>
                        <input
                          type="number"
                          min={4}
                          max={1200}
                          value={editingEbook.pagesCount}
                          onChange={(e) =>
                            setEditingEbook({
                              ...editingEbook,
                              pagesCount: Number(e.target.value),
                            })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold mb-1">
                          PDF Download Link (https:// Google Drive / CDN — Protected until Paid)
                        </label>
                        <input
                          type="url"
                          required
                          value={editingEbook.downloadUrl}
                          onChange={(e) =>
                            setEditingEbook({ ...editingEbook, downloadUrl: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold mb-1">Description</label>
                        <textarea
                          rows={2}
                          required
                          value={editingEbook.description}
                          onChange={(e) =>
                            setEditingEbook({ ...editingEbook, description: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold mb-1">
                          Inside Sample Preview Excerpt
                        </label>
                        <textarea
                          rows={2}
                          value={editingEbook.samplePreview}
                          onChange={(e) =>
                            setEditingEbook({ ...editingEbook, samplePreview: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSavingEbook}
                      className="px-6 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl cursor-pointer"
                    >
                      {isSavingEbook ? 'Saving Ebook...' : 'Publish Digital Ebook'}
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-sm text-[var(--muted-foreground)]">
                        Sell downloadable PDF books (Qaida workbooks, Tajweed guides, Arabic
                        grammar books) via PayPal or offer $0 lead-magnet free PDFs.
                      </p>
                      <button
                        type="button"
                        onClick={() => setEditingEbook(createEmptyEbookDraft())}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl shrink-0 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Add Ebook</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {ebooks.map((eb) => (
                        <div
                          key={eb.id}
                          className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                            <span className="text-[#8C6218]">
                              {eb.category} · {eb.pagesCount} Pages
                            </span>
                            <span className="text-[var(--primary)] font-bold">
                              {eb.priceUsd === 0 ? 'FREE PDF' : `$${eb.priceUsd} USD`}
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-[var(--foreground)]">
                            {eb.title}
                          </h3>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            {eb.description}
                          </p>
                          <div className="flex items-center gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingEbook({
                                  id: eb.id,
                                  title: eb.title,
                                  arabicAccent: eb.arabicAccent,
                                  category: eb.category,
                                  author: eb.author,
                                  pagesCount: eb.pagesCount,
                                  priceUsd: eb.priceUsd,
                                  compareAtUsd: eb.compareAtUsd || eb.priceUsd + 8,
                                  coverImageUrl: eb.coverImageUrl || '',
                                  downloadUrl: eb.downloadUrl,
                                  description: eb.description,
                                  highlightsText: eb.highlights.join('\n'),
                                  samplePreview: eb.samplePreview,
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 rounded-lg cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Edit Ebook</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEbook(eb.id)}
                              className="px-2.5 py-1.5 text-xs text-red-700 border border-red-200 rounded-lg cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB: YOUTUBE VIDEO LIBRARY */}
            {activeTab === 'videos' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                <form
                  onSubmit={handleAddVideo}
                  className="xl:col-span-5 rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4"
                >
                  <h2 className="text-lg font-bold text-[var(--primary)]">
                    Add Channel Video to Website
                  </h2>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Paste any public YouTube video link from your channel to embed it directly on
                    the Videos page.
                  </p>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Video Title</label>
                    <input
                      type="text"
                      required
                      value={newVideoTitle}
                      onChange={(e) => setNewVideoTitle(e.target.value)}
                      placeholder="e.g., Noorani Qaida Lesson 4 Practice"
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Category</label>
                      <select
                        value={newVideoCategory}
                        onChange={(e) =>
                          setNewVideoCategory(e.target.value as AcademyVideo['category'])
                        }
                        className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      >
                        <option value="Tajweed & Qaida">Tajweed &amp; Qaida</option>
                        <option value="Quran Recitation">Quran Recitation</option>
                        <option value="Arabic & Grammar">Arabic &amp; Grammar</option>
                        <option value="Islamic Studies & Duas">
                          Islamic Studies &amp; Duas
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Duration</label>
                      <input
                        type="text"
                        value={newVideoDuration}
                        onChange={(e) => setNewVideoDuration(e.target.value)}
                        placeholder="12:30"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">YouTube Video URL</label>
                    <input
                      type="url"
                      required
                      value={newVideoUrl}
                      onChange={(e) => setNewVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Short Description</label>
                    <textarea
                      rows={2}
                      value={newVideoDescription}
                      onChange={(e) => setNewVideoDescription(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingVideo}
                    className="w-full py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl cursor-pointer"
                  >
                    {isSavingVideo ? 'Adding Video...' : 'Publish to Videos Page'}
                  </button>
                </form>

                <div className="xl:col-span-7 space-y-3">
                  <h2 className="text-lg font-bold text-[var(--foreground)]">
                    Published Videos ({videos.length})
                  </h2>
                  {videos.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-2xl border border-[var(--border)] bg-white p-4 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#8C6218]">
                          {v.category} · {v.duration}
                        </div>
                        <div className="text-sm font-bold text-[var(--foreground)] truncate">
                          {v.title}
                        </div>
                        <div className="text-xs text-[var(--muted-foreground)] truncate">
                          {v.youtubeUrl}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteVideo(v.id)}
                        className="px-2.5 py-1.5 text-xs text-red-700 border border-red-200 rounded-lg shrink-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: PAYPAL PAYMENTS & RECEIPTS VERIFICATION */}
            {activeTab === 'payments' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[var(--primary-tint)] border border-[var(--primary)]/20 p-5 text-sm text-[var(--foreground)]">
                  Review incoming PayPal transactions for <strong>Monthly Tuition</strong>,{' '}
                  <strong>Recorded Courses</strong>, and <strong>Digital Ebooks</strong>. Clicking{' '}
                  <strong>Approve &amp; Mark Paid</strong> automatically updates Student billing
                  status to <em>Active · Paid</em>, unlocks course access, and emails a PayPal
                  receipt.
                </div>

                {payments.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-10 text-center text-sm text-[var(--muted-foreground)]">
                    No PayPal payments submitted yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {payments
                      .slice((paymentsPage - 1) * 20, paymentsPage * 20)
                      .map((pay) => (
                      <div
                        key={pay.id}
                        className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-5 space-y-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                            <span className="text-[#8C6218] tabular-nums">{pay.referenceId}</span>
                            <span>·</span>
                            <span className="uppercase text-[var(--primary)]">{pay.itemType}</span>
                            <span>·</span>
                            <span className="text-[#374151]">
                              {pay.paymentMethod || 'PayPal Wallet'}
                            </span>
                            <span>·</span>
                            <span
                              className={`px-2 py-0.5 rounded ${
                                pay.status === 'Paid · Verified'
                                  ? 'bg-[var(--primary-tint)] text-[var(--primary)]'
                                  : pay.status === 'Pending Verification'
                                    ? 'bg-[#C28E2B]/15 text-[#8C6218]'
                                    : 'bg-red-50 text-red-700'
                              }`}
                            >
                              {pay.status}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-[var(--foreground)] break-words">
                            {pay.itemTitle} — ${pay.amountUsd} USD
                          </h3>
                          <p className="text-xs text-[var(--muted-foreground)] break-words">
                            Payer: <strong>{pay.payerName}</strong> ({pay.payerEmail})
                            {pay.paypalTransactionRef
                              ? ` · PayPal Txn ID: ${pay.paypalTransactionRef}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-[var(--border)]/70">
                          {pay.status !== 'Paid · Verified' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdatePaymentStatus(pay.id, 'Paid · Verified')
                              }
                              className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                            >
                              Approve &amp; Mark Paid
                            </button>
                          )}
                          {pay.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleUpdatePaymentStatus(pay.id, 'Cancelled')}
                              className="px-3 py-2 text-xs font-semibold text-[#8C6218] border border-[#C28E2B]/40 rounded-xl cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeletePayment(pay.id)}
                            className="px-2.5 py-2 text-xs text-red-700 border border-red-200 rounded-xl cursor-pointer sm:ml-auto"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                    <PaginationBar
                      currentPage={paymentsPage}
                      totalItems={payments.length}
                      pageSize={20}
                      onPageChange={setPaymentsPage}
                      itemLabel="payments"
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: TEACHERS, STUDENTS & PARENTS MASTER CONTROL */}
            {activeTab === 'users' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  <div className="rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary)]/5 p-3.5 sm:p-4">
                    <div className="text-xs text-[var(--primary)] font-semibold">Live Classes Students</div>
                    <div className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
                      {liveStudentsList.length}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-3.5 sm:p-4">
                    <div className="text-xs text-[#8C6218] font-semibold">Recorded Courses</div>
                    <div className="mt-1 text-2xl font-bold text-[#8C6218] tabular-nums">
                      {recordedStudentsList.length}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-3.5 sm:p-4">
                    <div className="text-xs text-[var(--primary)] font-semibold">Learning App</div>
                    <div className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
                      {appStudentsList.length}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-3.5 sm:p-4">
                    <div className="text-xs text-[var(--muted-foreground)]">Teachers</div>
                    <div className="mt-1 text-2xl font-bold text-[#8C6218] tabular-nums">
                      {teachersList.length}
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-1 rounded-2xl border border-[var(--border)] bg-white p-3.5 sm:p-4">
                    <div className="text-xs text-[var(--muted-foreground)]">Parents</div>
                    <div className="mt-1 text-2xl font-bold text-[var(--foreground)] tabular-nums">
                      {parentsList.length}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 gold-scrollbar">
                          {(
                            [
                              { id: 'all', label: `All (${portalUsers.length})` },
                              { id: 'live-students', label: `Live Classes (${liveStudentsList.length})` },
                              { id: 'alumni-students', label: `Completed & Left (${alumniStudentsList.length})` },
                              { id: 'recorded-students', label: `Recorded Courses (${recordedStudentsList.length})` },
                              { id: 'app-students', label: `Learning App (${appStudentsList.length})` },
                              { id: 'teacher', label: `Teachers (${teachersList.length})` },
                              { id: 'parent', label: `Parents (${parentsList.length})` },
                              { id: 'manager', label: `Managers (${managersList.length})` },
                              { id: 'coordinator', label: `Coordinators (${coordinatorsList.length})` },
                              { id: 'accountant', label: `Accountants (${accountantsList.length})` },
                            ] as { id: PeopleSegmentFilter; label: string }[]
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => {
                                setUserRoleFilter(tab.id);
                                setPeoplePage(1);
                              }}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap shrink-0 ${
                                userRoleFilter === tab.id
                                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                  : 'bg-white text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex flex-col xl:flex-row xl:items-center gap-2.5 min-w-0">
                          <input
                            type="search"
                            value={userSearchQuery}
                            onChange={(e) => {
                              setUserSearchQuery(e.target.value);
                              setPeoplePage(1);
                            }}
                            placeholder="Search name, email, course..."
                            className="px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-white w-full xl:w-64 shrink-0"
                          />

                          <div className="flex items-center gap-2 overflow-x-auto flex-nowrap min-w-0 flex-1 pb-1.5 gold-scrollbar">
                            <button
                              type="button"
                              onClick={() => setEditingUser(createEmptyUserDraft('teacher'))}
                              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Add Teacher</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingUser(createEmptyUserDraft('student'))}
                              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Add Live Student</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingUser(createEmptyUserDraft('coordinator'))}
                              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-[#08261E] bg-[#EEF7F3] border border-[#CFE3D9] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Add Coordinator</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingUser(createEmptyUserDraft('manager'))}
                              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-[#08261E] bg-[#FFF5DF] border border-[#C28E2B]/40 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Add Manager</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingUser(createEmptyUserDraft('accountant'))}
                              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-[#08261E] bg-emerald-50 border border-emerald-200 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Add Accountant</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setQuickEnrollModal({
                                  mode: 'recorded',
                                  targetType: studentsList.length > 0 ? 'existing' : 'new',
                                  existingStudentId: studentsList[0]?.id || '',
                                  courseId: selfPacedCourses[0]?.id || '',
                                  appPlan: 'monthly',
                                  fullName: '',
                                  email: '',
                                  phone: '',
                                  password: '',
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-[#8C6218] bg-[#FFF5DF] border border-[#C28E2B]/40 hover:bg-[#F5E7C3] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Enroll Recorded</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setQuickEnrollModal({
                                  mode: 'app',
                                  targetType: studentsList.length > 0 ? 'existing' : 'new',
                                  existingStudentId: studentsList[0]?.id || '',
                                  courseId: interactiveCourses[0]?.id || '',
                                  appPlan: 'monthly',
                                  fullName: '',
                                  email: '',
                                  phone: '',
                                  password: '',
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] border border-[var(--primary)]/30 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Enroll Learning App</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingUser(createEmptyUserDraft('parent'))}
                              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-[var(--foreground)] border border-[var(--border)] bg-white hover:bg-[var(--secondary)] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Add Parent</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Quick Enroll Recorded Course / Learning App Student Modal */}
                    {quickEnrollModal && (
                      <div
                        className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
                        role="dialog"
                        aria-modal="true"
                      >
                        <form
                          onSubmit={handleQuickEnrollStudent}
                          className="w-full max-w-lg rounded-2xl bg-white border border-[var(--border)] shadow-2xl overflow-hidden"
                        >
                          <div className="bg-[var(--primary)] text-white px-6 py-4 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-semibold text-[#F5D68E]">
                                {quickEnrollModal.mode === 'recorded'
                                  ? 'Recorded Courses Directory'
                                  : 'Interactive Learning App Directory'}
                              </p>
                              <h3 className="text-lg font-bold">
                                {quickEnrollModal.mode === 'recorded'
                                  ? 'Enroll Student in Recorded Course'
                                  : 'Enroll Student in Learning App'}
                              </h3>
                            </div>
                            <button
                              type="button"
                              onClick={() => setQuickEnrollModal(null)}
                              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="p-6 space-y-4">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setQuickEnrollModal({
                                    ...quickEnrollModal,
                                    targetType: 'existing',
                                  })
                                }
                                className={`flex-1 py-2 text-xs font-semibold rounded-xl border cursor-pointer ${
                                  quickEnrollModal.targetType === 'existing'
                                    ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                    : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)]'
                                }`}
                              >
                                Existing Student
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setQuickEnrollModal({
                                    ...quickEnrollModal,
                                    targetType: 'new',
                                  })
                                }
                                className={`flex-1 py-2 text-xs font-semibold rounded-xl border cursor-pointer ${
                                  quickEnrollModal.targetType === 'new'
                                    ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                    : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)]'
                                }`}
                              >
                                New Student Account
                              </button>
                            </div>

                            {quickEnrollModal.targetType === 'existing' ? (
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Select Student
                                </label>
                                <SearchableSelect
                                  ariaLabel="Select Student"
                                  value={quickEnrollModal.existingStudentId}
                                  onChange={(val) =>
                                    setQuickEnrollModal({
                                      ...quickEnrollModal,
                                      existingStudentId: val,
                                    })
                                  }
                                  searchPlaceholder="Search student by name or email..."
                                  options={studentsList.map((st) => ({
                                    value: st.id,
                                    label: st.fullName,
                                    sublabel: st.email,
                                  }))}
                                />
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-semibold mb-1">
                                    Student Name *
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={quickEnrollModal.fullName}
                                    onChange={(e) =>
                                      setQuickEnrollModal({
                                        ...quickEnrollModal,
                                        fullName: e.target.value,
                                      })
                                    }
                                    className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold mb-1">
                                    Login Email *
                                  </label>
                                  <input
                                    type="email"
                                    required
                                    value={quickEnrollModal.email}
                                    onChange={(e) =>
                                      setQuickEnrollModal({
                                        ...quickEnrollModal,
                                        email: e.target.value,
                                      })
                                    }
                                    className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold mb-1">
                                    WhatsApp / Phone
                                  </label>
                                  <input
                                    type="text"
                                    value={quickEnrollModal.phone}
                                    onChange={(e) =>
                                      setQuickEnrollModal({
                                        ...quickEnrollModal,
                                        phone: e.target.value,
                                      })
                                    }
                                    className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold mb-1">
                                    Portal Password (min 6 chars) *
                                  </label>
                                  <input
                                    type="password"
                                    required
                                    minLength={6}
                                    value={quickEnrollModal.password}
                                    onChange={(e) =>
                                      setQuickEnrollModal({
                                        ...quickEnrollModal,
                                        password: e.target.value,
                                      })
                                    }
                                    className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                                  />
                                </div>
                              </div>
                            )}

                            {quickEnrollModal.mode === 'recorded' ? (
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Select Recorded Course
                                </label>
                                <SearchableSelect
                                  ariaLabel="Select Recorded Course"
                                  value={quickEnrollModal.courseId}
                                  onChange={(val) =>
                                    setQuickEnrollModal({
                                      ...quickEnrollModal,
                                      courseId: val,
                                    })
                                  }
                                  searchPlaceholder="Search recorded course..."
                                  options={selfPacedCourses.map((c) => ({
                                    value: c.id,
                                    label: c.title,
                                    badge: `$${c.priceUsd}`,
                                  }))}
                                />
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-semibold mb-1">
                                    Interactive Learning App
                                  </label>
                                  <SearchableSelect
                                    ariaLabel="Interactive Learning App"
                                    value={quickEnrollModal.courseId}
                                    onChange={(val) =>
                                      setQuickEnrollModal({
                                        ...quickEnrollModal,
                                        courseId: val,
                                      })
                                    }
                                    searchPlaceholder="Search app..."
                                    options={interactiveCourses.map((ic) => ({
                                      value: ic.id,
                                      label: ic.title,
                                    }))}
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold mb-1">
                                    App Subscription Pass
                                  </label>
                                  <SearchableSelect
                                    ariaLabel="App Subscription Pass"
                                    value={quickEnrollModal.appPlan}
                                    onChange={(val) =>
                                      setQuickEnrollModal({
                                        ...quickEnrollModal,
                                        appPlan: val as 'monthly' | 'yearly',
                                      })
                                    }
                                    searchPlaceholder="Select pass..."
                                    options={[
                                      { value: 'monthly', label: 'Monthly All-Access Pass' },
                                      { value: 'yearly', label: 'Yearly All-Access Pass' },
                                    ]}
                                  />
                                </div>
                              </div>
                            )}

                            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
                              <button
                                type="button"
                                onClick={() => setQuickEnrollModal(null)}
                                className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={isSavingQuickEnroll}
                                className="px-5 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                              >
                                {isSavingQuickEnroll ? 'Saving...' : 'Confirm Enrollment'}
                              </button>
                            </div>
                          </div>
                        </form>
                      </div>
                    )}

                    {/* Inline Live Student Fee Record & History Update Modal */}
                    {quickFeeModal && (
                      <div
                        className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
                        role="dialog"
                        aria-modal="true"
                      >
                        <form
                          onSubmit={handleSaveQuickFee}
                          className="w-full max-w-lg rounded-2xl bg-white border border-[var(--border)] shadow-2xl overflow-hidden"
                        >
                          <div className="bg-[var(--primary)] text-white px-6 py-4 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-semibold text-[#F5D68E]">
                                Student Monthly Fee Record &amp; Update
                              </p>
                              <h3 className="text-lg font-bold">
                                {quickFeeModal.student.fullName}
                              </h3>
                            </div>
                            <button
                              type="button"
                              onClick={() => setQuickFeeModal(null)}
                              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Billing Month
                                </label>
                                <input
                                  type="month"
                                  value={quickFeeModal.monthKey}
                                  onChange={(e) => {
                                    const mk = e.target.value;
                                    const resolved = resolveQuickFeeRow(quickFeeModal.student, mk);
                                    setQuickFeeModal({
                                      ...quickFeeModal,
                                      monthKey: mk,
                                      status: resolved.status,
                                      amountUsd: resolved.amountUsd,
                                      paidAt: resolved.paidAt
                                        ? resolved.paidAt.slice(0, 10)
                                        : new Date().toISOString().slice(0, 10),
                                      paymentMethod: resolved.paymentMethod,
                                      referenceNote: resolved.referenceNote,
                                    });
                                  }}
                                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Fee Status
                                </label>
                                <select
                                  value={quickFeeModal.status}
                                  onChange={(e) =>
                                    setQuickFeeModal({
                                      ...quickFeeModal,
                                      status: e.target.value as FeeLedgerStatus,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                                >
                                  <option value="Paid">Paid</option>
                                  <option value="Unpaid · Due">Unpaid · Due</option>
                                  <option value="Overdue">Overdue</option>
                                  <option value="Pending Verification">Pending Verification</option>
                                  <option value="Waived">Waived</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Amount (USD $)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={quickFeeModal.amountUsd}
                                  onChange={(e) =>
                                    setQuickFeeModal({
                                      ...quickFeeModal,
                                      amountUsd: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Submission / Paid Date
                                </label>
                                <input
                                  type="date"
                                  value={quickFeeModal.paidAt}
                                  onChange={(e) =>
                                    setQuickFeeModal({
                                      ...quickFeeModal,
                                      paidAt: e.target.value,
                                    })
                                  }
                                  disabled={quickFeeModal.status !== 'Paid'}
                                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums disabled:opacity-50"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Payment Method
                                </label>
                                <input
                                  type="text"
                                  value={quickFeeModal.paymentMethod}
                                  onChange={(e) =>
                                    setQuickFeeModal({
                                      ...quickFeeModal,
                                      paymentMethod: e.target.value,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Reference / Receipt Note
                                </label>
                                <input
                                  type="text"
                                  value={quickFeeModal.referenceNote}
                                  onChange={(e) =>
                                    setQuickFeeModal({
                                      ...quickFeeModal,
                                      referenceNote: e.target.value,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                                />
                              </div>
                            </div>

                            {/* Recent Recorded Fee Months for this Student */}
                            {feeLedger.filter((f) => f.studentId === quickFeeModal.student.id).length >
                              0 && (
                              <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 space-y-1.5 max-h-36 overflow-y-auto">
                                <p className="text-[11px] font-bold uppercase text-[var(--muted-foreground)]">
                                  Recorded Monthly Fee History
                                </p>
                                {feeLedger
                                  .filter((f) => f.studentId === quickFeeModal.student.id)
                                  .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
                                  .map((entry) => (
                                    <div
                                      key={entry.id}
                                      className="flex items-center justify-between text-xs"
                                    >
                                      <span className="font-semibold tabular-nums">
                                        {/^\d{4}-\d{2}$/.test(entry.monthKey)
                                          ? new Date(`${entry.monthKey}-01T12:00:00Z`).toLocaleDateString(
                                              'en-US',
                                              { month: 'short', year: 'numeric', timeZone: 'UTC' }
                                            )
                                          : entry.monthKey}{' '}
                                        (${entry.amountUsd})
                                      </span>
                                      <span className="tabular-nums text-[var(--muted-foreground)]">
                                        <strong
                                          className={
                                            entry.status === 'Paid'
                                              ? 'text-emerald-700'
                                              : 'text-amber-700'
                                          }
                                        >
                                          {entry.status}
                                        </strong>
                                        {entry.paidAt
                                          ? ` · Submitted ${new Date(entry.paidAt).toLocaleDateString()}`
                                          : ''}
                                      </span>
                                    </div>
                                  ))}
                              </div>
                            )}

                            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
                              <button
                                type="button"
                                onClick={() => setQuickFeeModal(null)}
                                className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={isSavingQuickFee}
                                className="px-5 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                              >
                                {isSavingQuickFee ? 'Saving...' : 'Save Fee Record'}
                              </button>
                            </div>
                          </div>
                        </form>
                      </div>
                    )}

                    {/* Completed & Left Alumni Sub-Filter Strip */}
                    {userRoleFilter === 'alumni-students' && (
                      <div className="rounded-2xl border border-[#C28E2B]/35 bg-[#FFFDF7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold text-[#8C6218]">
                            Completed Course &amp; Left Academy Archive ({alumniStudentsList.length})
                          </p>
                          <p className="text-[11px] text-[var(--muted-foreground)]">
                            Students who graduate or leave are automatically moved out of active Live Classes &amp; Fee Due rosters while keeping all lesson &amp; payment history.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {(
                            [
                              { id: 'all', label: `All (${alumniStudentsList.length})` },
                              { id: 'completed', label: `Course Completed (${completedAlumniCount})` },
                              { id: 'left', label: `Left Academy (${leftStudentsCount})` },
                            ] as { id: 'all' | 'completed' | 'left'; label: string }[]
                          ).map((sub) => (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => {
                                setAlumniSubFilter(sub.id);
                                setPeoplePage(1);
                              }}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                                alumniSubFilter === sub.id
                                  ? 'bg-[#8C6218] text-white border-[#8C6218]'
                                  : 'bg-white text-[var(--foreground)] border-[var(--border)]'
                              }`}
                            >
                              {sub.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Student Lifecycle Transition Modal (Mark Completed / Mark Left) */}
                    {lifecycleModal && (
                      <div
                        className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
                        role="dialog"
                        aria-modal="true"
                      >
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleQuickStudentLifecycle(
                              lifecycleModal.student,
                              lifecycleModal.targetStatus,
                              lifecycleModal.reason,
                              lifecycleModal.completedCourseTitle
                            );
                          }}
                          className="w-full max-w-md my-auto rounded-2xl bg-white border border-[var(--border)] shadow-2xl overflow-hidden"
                        >
                          <div className="bg-[var(--primary)] text-white px-6 py-4 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-semibold text-[#F5D68E]">
                                Move Student to Completed &amp; Left Section
                              </p>
                              <h3 className="text-lg font-bold">{lifecycleModal.student.fullName}</h3>
                            </div>
                            <button
                              type="button"
                              onClick={() => setLifecycleModal(null)}
                              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="p-6 space-y-4">
                            <div>
                              <label className="block text-xs font-semibold mb-1">
                                New Status
                              </label>
                              <select
                                value={lifecycleModal.targetStatus}
                                onChange={(e) =>
                                  setLifecycleModal({
                                    ...lifecycleModal,
                                    targetStatus: e.target.value as 'completed' | 'left',
                                  })
                                }
                                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                              >
                                <option value="completed">Course Completed (Alumni)</option>
                                <option value="left">Left Academy</option>
                              </select>
                            </div>
                            {lifecycleModal.targetStatus === 'completed' && (
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Completed Course Title
                                </label>
                                <input
                                  type="text"
                                  value={lifecycleModal.completedCourseTitle}
                                  onChange={(e) =>
                                    setLifecycleModal({
                                      ...lifecycleModal,
                                      completedCourseTitle: e.target.value,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                                />
                              </div>
                            )}
                            <div>
                              <label className="block text-xs font-semibold mb-1">
                                Note / Reason
                              </label>
                              <input
                                type="text"
                                value={lifecycleModal.reason}
                                onChange={(e) =>
                                  setLifecycleModal({
                                    ...lifecycleModal,
                                    reason: e.target.value,
                                  })
                                }
                                placeholder={
                                  lifecycleModal.targetStatus === 'completed'
                                    ? 'e.g., Completed full Tajweed & Recitation curriculum'
                                    : 'e.g., Relocated / schedule paused by family'
                                }
                                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                              />
                            </div>
                            <p className="text-xs text-[var(--muted-foreground)]">
                              Their active 1-on-1 schedules will be paused automatically and they will appear under Completed &amp; Left Students (reversible anytime).
                            </p>
                            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
                              <button
                                type="button"
                                onClick={() => setLifecycleModal(null)}
                                className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={isSavingLifecycle}
                                className="px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                              >
                                {isSavingLifecycle ? 'Updating...' : 'Confirm Status Change'}
                              </button>
                            </div>
                          </div>
                        </form>
                      </div>
                    )}

                    {filteredPortalUsers.length === 0 ? (
                      <div className="rounded-2xl border border-[var(--border)] bg-white p-10 text-center text-sm text-[var(--muted-foreground)]">
                        No portal accounts match this filter yet. Add your Teachers, Students, and
                        Parents above.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]">
                          <span>
                            Showing {(safePeoplePage - 1) * PEOPLE_PAGE_SIZE + 1}–
                            {Math.min(safePeoplePage * PEOPLE_PAGE_SIZE, filteredPortalUsers.length)} of{' '}
                            <strong className="text-[var(--foreground)]">
                              {filteredPortalUsers.length}
                            </strong>{' '}
                            accounts
                          </span>
                          {totalPeoplePages > 1 && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={safePeoplePage <= 1}
                                onClick={() => setPeoplePage((p) => Math.max(1, p - 1))}
                                className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-white disabled:opacity-40 cursor-pointer"
                              >
                                Prev
                              </button>
                              <span className="px-2 font-semibold text-[var(--foreground)] tabular-nums">
                                Page {safePeoplePage} / {totalPeoplePages}
                              </span>
                              <button
                                type="button"
                                disabled={safePeoplePage >= totalPeoplePages}
                                onClick={() =>
                                  setPeoplePage((p) => Math.min(totalPeoplePages, p + 1))
                                }
                                className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-white disabled:opacity-40 cursor-pointer"
                              >
                                Next
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="rounded-2xl border border-[var(--border)] bg-white divide-y divide-[var(--border)]">
                          {paginatedPortalUsers.map((u) => {
                            const assignedTeacher = teachersList.find(
                              (t) => t.id === u.assignedTeacherId
                            );
                            const linkedParent =
                              u.role === 'student'
                                ? parentsList.find((p) =>
                                    (p.linkedStudentIds || []).includes(u.id)
                                  )
                                : undefined;
                            const studentLifecycle: StudentLifecycleStatus =
                              u.studentStatus || 'active';
                            const isRevealed = Boolean(revealedPasswordIds[u.id]);
                            const resolvedLoc = resolveCountryAndTimezone(
                              u.country,
                              u.timezone,
                              u.countryOrTimezone
                            );
                            return (
                              <div
                                key={u.id}
                                className="p-4 sm:p-5 space-y-3 hover:bg-[#FCFDFC] transition-colors"
                              >
                                <div className="space-y-2 min-w-0">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold">
                                    <span className="uppercase text-[#8C6218]">{u.role}</span>
                                    <span aria-hidden="true">·</span>
                                    {u.role === 'student' && studentLifecycle !== 'active' ? (
                                      <span
                                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                          studentLifecycle === 'completed'
                                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                                        }`}
                                      >
                                        {studentLifecycle === 'completed'
                                          ? 'Course Completed'
                                          : 'Left Academy'}
                                      </span>
                                    ) : (
                                      <span
                                        className={
                                          u.active ? 'text-[var(--primary)]' : 'text-red-700'
                                        }
                                      >
                                        {u.active ? 'Active' : 'Paused'}
                                      </span>
                                    )}
                                    {u.role === 'student' && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="text-[#8C6218] tabular-nums">
                                          {(
                                            u as AdminPortalUser & {
                                              meritSummary?: StudentMeritProfile;
                                            }
                                          ).meritSummary?.totalPoints ??
                                            u.meritPoints ??
                                            0}{' '}
                                          Merits
                                        </span>
                                      </>
                                    )}
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[var(--muted-foreground)] break-words">
                                      {resolvedLoc.country} ({resolvedLoc.timezone})
                                    </span>
                                  </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  {isUserOnline(u.lastSeenAt) && (
                                    <span
                                      title="Currently Online"
                                      className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-200 shrink-0"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleImpersonatePortalUser(u)}
                                    title={`Click to open ${u.fullName}'s ${u.role} portal`}
                                    className="text-base font-bold text-[var(--primary)] hover:text-[var(--primary-deep)] hover:underline text-left cursor-pointer break-words"
                                  >
                                    {u.fullName}
                                  </button>
                                  <span className="text-[11px] font-semibold text-[#8C6218]">
                                    (Open portal ↗)
                                  </span>
                                </div>

                                {/* Created Email & Visible Password Row */}
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs bg-[var(--background)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 w-full sm:w-fit max-w-full">
                                  <span className="font-medium text-[var(--foreground)] break-all">
                                    Email: <strong>{u.email}</strong>
                                  </span>
                                  <span className="hidden sm:inline text-[var(--border)]">|</span>
                                  <span className="font-medium text-[var(--foreground)] break-all">
                                    Password:{' '}
                                    <strong className="font-mono">
                                      {u.visiblePassword
                                        ? isRevealed
                                          ? u.visiblePassword
                                          : '••••••••'
                                        : 'Set before update (edit to reset)'}
                                    </strong>
                                  </span>
                                  {u.visiblePassword && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setRevealedPasswordIds((prev) => ({
                                            ...prev,
                                            [u.id]: !isRevealed,
                                          }))
                                        }
                                        className="text-[var(--primary)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                                        aria-label={isRevealed ? 'Hide password' : 'Show password'}
                                      >
                                        {isRevealed ? (
                                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                        ) : (
                                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          void navigator.clipboard?.writeText(
                                            `Email: ${u.email}\nPassword: ${u.visiblePassword}`
                                          );
                                          setStatusBanner(
                                            `Copied login credentials for ${u.fullName}.`
                                          );
                                        }}
                                        className="text-[#8C6218] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                                        title="Copy Email & Password"
                                      >
                                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                      </button>
                                    </>
                                  )}
                                </div>

                                <div className="text-xs text-[#374151] pt-0.5 space-y-1">
                                  {u.role === 'teacher' && (
                                    <span>
                                      Specialty: {u.specialty || 'Quran & Tajweed'} · Rate:{' '}
                                      <strong className="tabular-nums text-[var(--primary)]">
                                        Rs. {(u.hourlyRatePkr ?? DEFAULT_TEACHER_RATE_PKR).toLocaleString('en-PK')}/hr
                                      </strong>{' '}
                                      · Personal Open Room:{' '}
                                      <strong
                                        className={
                                          u.allowPersonalMeetingLink !== false
                                            ? 'text-emerald-700'
                                            : 'text-slate-500'
                                        }
                                      >
                                        {u.allowPersonalMeetingLink !== false
                                          ? u.personalMeetingCode || 'Enabled'
                                          : 'Disabled by Admin'}
                                      </strong>
                                    </span>
                                  )}
                                  {u.role === 'student' && (() => {
                                    const feeInfo = resolveQuickFeeRow(u, currentMonthKey);
                                    const isLive =
                                      studentLifecycle === 'active' &&
                                      u.enrolledLiveClasses !== false;
                                    return (
                                      <div className="space-y-1">
                                        <div>
                                          {studentLifecycle !== 'active' ? (
                                            <span>
                                              {studentLifecycle === 'completed'
                                                ? `Completed: ${u.completedCourseTitle || u.courseTitle || 'Course'}`
                                                : `Former Course: ${u.courseTitle || 'Quran'}`}
                                              {u.statusChangedAt ? ` · ${u.statusChangedAt}` : ''}
                                              {u.statusReason ? ` · ${u.statusReason}` : ''}
                                            </span>
                                          ) : isLive ? (
                                            <span>
                                              Live 1-on-1: <strong>{u.courseTitle || 'Quran'}</strong> · Teacher:{' '}
                                              {assignedTeacher ? assignedTeacher.fullName : 'Unassigned'}
                                            </span>
                                          ) : (
                                            <span>Catalog / Self-Study Student</span>
                                          )}
                                          {linkedParent
                                            ? ` · Parent: ${linkedParent.fullName}`
                                            : ''}
                                          {u.enrolledSelfPacedIds?.length
                                            ? ` · ${u.enrolledSelfPacedIds.length} Recorded Course(s)`
                                            : ''}
                                          {(u.appSubscriptionPlan ||
                                            (u.enrolledInteractiveCourseIds || []).length > 0) &&
                                            ` · Learning App (${u.appSubscriptionPlan || `${(u.enrolledInteractiveCourseIds || []).length} App(s)`})`}
                                        </div>
                                        {isLive && (
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span
                                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold tabular-nums ${
                                                feeInfo.status === 'Paid'
                                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                                              }`}
                                            >
                                              {currentMonthKey} Fee: {feeInfo.status} ($
                                              {feeInfo.amountUsd})
                                              {feeInfo.paidAt
                                                ? ` · Paid ${new Date(feeInfo.paidAt).toLocaleDateString()}`
                                                : ''}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setQuickFeeModal({
                                                  student: u,
                                                  monthKey: currentMonthKey,
                                                  status: feeInfo.status,
                                                  amountUsd: feeInfo.amountUsd,
                                                  paidAt: feeInfo.paidAt
                                                    ? feeInfo.paidAt.slice(0, 10)
                                                    : new Date().toISOString().slice(0, 10),
                                                  paymentMethod: feeInfo.paymentMethod,
                                                  referenceNote: feeInfo.referenceNote,
                                                })
                                              }
                                              className="px-2 py-0.5 text-[11px] font-semibold text-[var(--primary)] bg-[var(--primary-tint)] hover:bg-[var(--primary)] hover:text-white rounded cursor-pointer"
                                            >
                                              Update / View Fee
                                            </button>
                                          </div>
                                        )}
                                        {u.permanentMeetingCode && (
                                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--primary-tint)] text-[var(--primary)]">
                                              Room: {u.permanentMeetingCode}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const url = buildShareableClassroomUrl(
                                                  u.permanentMeetingCode
                                                );
                                                navigator.clipboard?.writeText(url).catch(() => {});
                                                setStatusBanner(
                                                  `Copied permanent classroom link for ${u.fullName}.`
                                                );
                                              }}
                                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-[var(--primary)] border border-[var(--primary)]/25 hover:bg-[var(--primary-tint)] rounded cursor-pointer"
                                            >
                                              <Copy className="w-3 h-3" aria-hidden="true" />
                                              <span>Copy Link</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onNavigate({
                                                  type: 'classroom',
                                                  roomCode: u.permanentMeetingCode,
                                                })
                                              }
                                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold text-white bg-[#0B5CFF] hover:bg-[#084AD1] rounded cursor-pointer"
                                            >
                                              <Video className="w-3 h-3" aria-hidden="true" />
                                              <span>Join Classroom</span>
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })()}
                                  {u.role === 'parent' && (
                                    <span>
                                      Linked Children:{' '}
                                      {(u.linkedStudentIds || []).length > 0
                                        ? (u.linkedStudentIds || [])
                                            .map(
                                              (sid) =>
                                                studentsList.find((st) => st.id === sid)?.fullName ||
                                                sid
                                            )
                                            .join(', ')
                                        : '0 student(s)'}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="pt-3 border-t border-[var(--border)]/70 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                {u.role === 'teacher' && (
                                  <button
                                    type="button"
                                    onClick={() => setScheduleTeacherModalUser(u)}
                                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer whitespace-nowrap"
                                  >
                                    24h Schedule
                                  </button>
                                )}
                                {u.role === 'student' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setStudentRecordModalUser(u)}
                                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer whitespace-nowrap"
                                    >
                                      Full Record
                                    </button>
                                    {studentLifecycle === 'active' ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingSchedule({
                                              ...createEmptyScheduleDraft(
                                                u.id,
                                                u.assignedTeacherId || teachersList[0]?.id || ''
                                              ),
                                              timezoneLabel: resolvedLoc.timezone,
                                              courseTitle: u.courseTitle || 'Quran Reading with Tajweed',
                                            });
                                          }}
                                          className="px-3 py-1.5 text-xs font-semibold text-[#8C6218] bg-[#FFF5DF] hover:bg-[#F5E7C3] rounded-lg cursor-pointer whitespace-nowrap"
                                        >
                                          + Schedule
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setLifecycleModal({
                                              student: u,
                                              targetStatus: 'completed',
                                              reason: '',
                                              completedCourseTitle: u.courseTitle || '',
                                            })
                                          }
                                          className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg cursor-pointer whitespace-nowrap"
                                        >
                                          Completed
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setLifecycleModal({
                                              student: u,
                                              targetStatus: 'left',
                                              reason: '',
                                              completedCourseTitle: u.courseTitle || '',
                                            })
                                          }
                                          className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
                                        >
                                          Left
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleQuickStudentLifecycle(
                                            u,
                                            'active',
                                            'Re-activated in live classes'
                                          )
                                        }
                                        className="px-3 py-1.5 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] border border-[var(--primary)]/30 hover:bg-[var(--primary)] hover:text-white rounded-lg cursor-pointer whitespace-nowrap"
                                      >
                                        Re-Activate Live
                                      </button>
                                    )}
                                  </>
                                )}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingUser({
                                      id: u.id,
                                      role: u.role,
                                      fullName: u.fullName,
                                      email: u.email,
                                      phone: u.phone || '',
                                      country: resolvedLoc.country,
                                      timezone: resolvedLoc.timezone,
                                      countryOrTimezone:
                                        u.countryOrTimezone ||
                                        `${resolvedLoc.country} · ${resolvedLoc.timezone}`,
                                      password: '',
                                      active: u.active,
                                      specialty: u.specialty || '',
                                      defaultMeetingLink: u.defaultMeetingLink || '',
                                      allowPersonalMeetingLink:
                                        u.allowPersonalMeetingLink !== false,
                                      allowScheduleMakeUpShift: Boolean(u.allowScheduleMakeUpShift),
                                      allowEditRegularSchedule: Boolean(u.allowEditRegularSchedule),
                                      hourlyRatePkr: u.hourlyRatePkr ?? DEFAULT_TEACHER_RATE_PKR,
                                      courseTitle: u.courseTitle || '',
                                      assignedTeacherId: u.assignedTeacherId || '',
                                      assignedCoordinatorId: u.assignedCoordinatorId || '',
                                      assignedManagerId: u.assignedManagerId || '',
                                      currentMilestone: u.currentMilestone || '',
                                      tuitionPlanName: u.tuitionPlanName || '3 Days / Week ($45)',
                                      classDurationMinutes: u.classDurationMinutes || 30,
                                      tuitionCurrency:
                                        u.tuitionCurrency ||
                                        inferCurrencyForCountry(resolvedLoc.country),
                                      customMonthlyFeeLocal: u.customMonthlyFeeLocal,
                                      customMonthlyFeeUsd: u.customMonthlyFeeUsd,
                                      hourlyRateLocal: u.hourlyRateLocal,
                                      hourlyRateUsd: u.hourlyRateUsd,
                                      isFlexibleSchedule: Boolean(u.isFlexibleSchedule),
                                      applySiblingDiscount: Boolean(u.applySiblingDiscount),
                                      isAdultStudent: Boolean(u.isAdultStudent),
                                      alsoEnrolledAsStudent: Boolean(u.alsoEnrolledAsStudent),
                                      tuitionStatus: u.tuitionStatus || 'Trial Active',
                                      meritPoints: u.meritPoints || 0,
                                      enrolledLiveClasses: u.enrolledLiveClasses !== false,
                                      studentStatus: u.studentStatus || 'active',
                                      statusReason: u.statusReason || '',
                                      completedCourseTitle: u.completedCourseTitle || '',
                                      enrolledSelfPacedIds: u.enrolledSelfPacedIds || [],
                                      enrolledInteractiveCourseIds:
                                        u.enrolledInteractiveCourseIds || [],
                                      appSubscriptionPlan:
                                        u.appSubscriptionPlan === 'monthly' ||
                                        u.appSubscriptionPlan === 'yearly'
                                          ? u.appSubscriptionPlan
                                          : null,
                                      linkedStudentIds: u.linkedStudentIds || [],
                                      customPermissions: u.customPermissions,
                                    })
                                  }
                                  className="px-3 py-1.5 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 hover:bg-[var(--primary-tint)] rounded-lg cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleUserActive(u)}
                                  className="px-3 py-1.5 text-xs font-medium text-[var(--foreground)] border border-[var(--border)] hover:bg-[var(--secondary)] rounded-lg cursor-pointer"
                                >
                                  {u.active ? 'Pause' : 'Activate'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePortalUser(u.id)}
                                  className="px-2.5 py-1.5 text-xs text-red-700 border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                                  aria-label={`Delete ${u.fullName}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                        </div>
                        <PaginationBar
                          currentPage={safePeoplePage}
                          totalItems={filteredPortalUsers.length}
                          pageSize={PEOPLE_PAGE_SIZE}
                          onPageChange={setPeoplePage}
                          itemLabel="accounts"
                        />
                      </div>
                    )}
              </div>
            )}

            {/* TAB 6: CLASS SCHEDULES & ACADEMY LESSON LOGS */}
            {activeTab === 'schedules' && (
              <div className="space-y-8">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <p className="text-sm text-[var(--muted-foreground)]">
                        Assign weekly 1-on-1 schedules visible immediately inside Student,
                        Teacher, and Parent dashboards.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <input
                          type="search"
                          value={scheduleTimeSearch}
                          onChange={(e) => setScheduleTimeSearch(e.target.value)}
                          placeholder="Search time (e.g. 5:00 PM), teacher, or student..."
                          className="w-full sm:w-64 px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditingSchedule(
                              createEmptyScheduleDraft(
                                studentsList[0]?.id || '',
                                teachersList[0]?.id || ''
                              )
                            )
                          }
                          disabled={studentsList.length === 0 || teachersList.length === 0}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-50 rounded-xl cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          <span>Assign Class Schedule</span>
                        </button>
                      </div>
                    </div>

                    {filteredSchedules.length === 0 ? (
                      <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center text-sm text-[var(--muted-foreground)]">
                        {schedules.length === 0
                          ? 'No schedules assigned yet. Make sure you have at least 1 Teacher and 1 Student account in the People Directory first.'
                          : 'No schedules match your time/teacher search.'}
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {filteredSchedules
                            .slice((schedulesPage - 1) * 20, schedulesPage * 20)
                            .map((sch) => {
                            const schStudent = studentsList.find((s) => s.id === sch.studentId);
                            const schTeacher = teachersList.find((t) => t.id === sch.teacherId);
                            const teacherTz = sch.teacherTimezoneLabel || schTeacher?.timezone || 'Asia/Karachi (PKT UTC+05:00)';
                            const teacherTimeConv = convertSlotBetweenTimezones(
                              sch.timeSlot,
                              sch.timezoneLabel,
                              teacherTz
                            );
                            const liveNow =
                              sch.active &&
                              isClassLiveNow(
                                sch.timeSlot,
                                sch.durationMinutes,
                                sch.daysOfWeek,
                                sch.timezoneLabel
                              );
                            return (
                              <div
                                key={sch.id}
                                className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-2.5"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#8C6218]">
                                      <span>
                                        {sch.daysOfWeek.join(' · ')} · {sch.timeSlot} ({sch.timezoneLabel})
                                      </span>
                                      {sch.isTrial && (
                                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                          TRIAL
                                        </span>
                                      )}
                                      {liveNow && (
                                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                          LIVE NOW
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-[var(--primary)] font-semibold mt-0.5">
                                      Teacher Time: {teacherTimeConv.convertedSlot} ({teacherTz})
                                    </p>
                                    <h3 className="mt-1 text-base font-bold text-[var(--foreground)] flex flex-wrap items-center gap-1.5">
                                      {schStudent ? (
                                        <button
                                          type="button"
                                          onClick={() => setStudentRecordModalUser(schStudent)}
                                          className="text-[var(--primary)] hover:underline cursor-pointer text-left"
                                        >
                                          {sch.studentName}
                                        </button>
                                      ) : (
                                        <span>{sch.studentName}</span>
                                      )}
                                      <span>↔</span>
                                      {schTeacher && isUserOnline(schTeacher.lastSeenAt) && (
                                        <span
                                          title="Teacher Online"
                                          className="inline-block w-2 h-2 rounded-full bg-emerald-500"
                                        />
                                      )}
                                      <span>{sch.teacherName}</span>
                                    </h3>
                                    <p className="text-xs text-[var(--muted-foreground)]">
                                      {sch.courseTitle} · {sch.durationMinutes} min
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingSchedule({
                                          id: sch.id,
                                          studentId: sch.studentId,
                                          teacherId: sch.teacherId,
                                          courseTitle: sch.courseTitle,
                                          daysOfWeek: sch.daysOfWeek,
                                          timeSlot: sch.timeSlot,
                                          timezoneLabel: sch.timezoneLabel,
                                          durationMinutes: sch.durationMinutes,
                                          meetingLink: sch.meetingLink,
                                          active: sch.active,
                                        })
                                      }
                                      className="px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 rounded-lg cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSchedule(sch.id)}
                                      className="px-2 py-1.5 text-xs text-red-700 border border-red-200 rounded-lg cursor-pointer"
                                      aria-label={`Delete schedule for ${sch.studentName}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                                {(() => {
                                  const resolvedSchLink = resolveClassroomHref(
                                    sch.meetingLink,
                                    schStudent?.permanentMeetingCode
                                  );
                                  if (!resolvedSchLink) return null;
                                  if (resolvedSchLink.startsWith('#classroom/')) {
                                    const rc = resolvedSchLink.slice('#classroom/'.length);
                                    return (
                                      <div className="flex items-center justify-between gap-2 text-xs text-[var(--primary)]">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onNavigate({ type: 'classroom', roomCode: rc })
                                          }
                                          className="inline-flex items-center gap-1.5 font-semibold hover:underline cursor-pointer truncate"
                                        >
                                          <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                          <span className="truncate">
                                            Join Virtual Classroom ({rc})
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            navigator.clipboard
                                              ?.writeText(buildShareableClassroomUrl(rc))
                                              .catch(() => {});
                                            setStatusBanner(`Copied classroom link (${rc}).`);
                                          }}
                                          className="px-2 py-0.5 text-[11px] font-semibold bg-[var(--primary-tint)] rounded cursor-pointer shrink-0"
                                        >
                                          Copy
                                        </button>
                                      </div>
                                    );
                                  }
                                  return (
                                    <a
                                      href={resolvedSchLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center gap-1.5 text-xs text-[var(--primary)] hover:underline truncate"
                                    >
                                      <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                      <span className="truncate">{resolvedSchLink}</span>
                                    </a>
                                  );
                                })()}
                              </div>
                            );
                          })}
                        </div>
                        <PaginationBar
                          currentPage={schedulesPage}
                          totalItems={filteredSchedules.length}
                          pageSize={20}
                          onPageChange={setSchedulesPage}
                          itemLabel="schedules"
                        />
                      </>
                    )}

                    {/* Academy-Wide Teacher Lesson Logs */}
                    <div className="pt-4 border-t border-[var(--border)] space-y-3">
                      <h3 className="text-lg font-bold text-[var(--foreground)]">
                        Academy-Wide Teacher Lesson &amp; Attendance Logs ({lessonLogs.length})
                      </h3>
                      {lessonLogs.length === 0 ? (
                        <p className="text-sm text-[var(--muted-foreground)]">
                          No teacher lesson logs recorded yet.
                        </p>
                      ) : (
                        <>
                          <div className="space-y-2.5">
                            {lessonLogs
                              .slice((lessonLogsPage - 1) * 20, lessonLogsPage * 20)
                              .map((log) => (
                              <div
                                key={log.id}
                                className="rounded-xl border border-[var(--border)] bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                              >
                                <div>
                                  <span className="font-semibold text-[#8C6218]">
                                    {log.date} · {log.studentName}
                                  </span>{' '}
                                  (Teacher: {log.teacherName}) —{' '}
                                  <strong className="text-[var(--foreground)]">
                                    {log.lessonCovered}
                                  </strong>{' '}
                                  · {log.attendance} · {log.tajweedRating}/5 ★
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLessonLog(log.id)}
                                  className="text-red-700 hover:underline self-start sm:self-auto cursor-pointer"
                                >
                                  Remove Log
                                </button>
                              </div>
                            ))}
                          </div>
                          <PaginationBar
                            currentPage={lessonLogsPage}
                            totalItems={lessonLogs.length}
                            pageSize={20}
                            onPageChange={setLessonLogsPage}
                            itemLabel="lesson logs"
                          />
                        </>
                      )}
                    </div>
              </div>
            )}

            {/* TAB 6B: DEDICATED MONTHLY FEE DETAILS & REMINDERS */}
            {activeTab === 'fee-details' && token && (
              <AdminFeeDetailsPanel
                token={token}
                students={liveStudentsList}
                parents={parentsList}
                invoices={invoices}
                payments={payments}
                lessonLogs={lessonLogs}
                feeLedger={feeLedger}
                feeReminders={feeReminders}
                tuitionSettings={tuitionSettings}
                onRefreshDashboard={() => loadDashboard(token)}
                onStatusMessage={(msg) => setStatusBanner(msg)}
                onOpenInvoiceForStudent={(studentId, billingMonthLabel, amountUsd) => {
                  handleSelectInvoiceStudent(studentId);
                  setInvBillingMonth(billingMonthLabel);
                  setInvAmountUsd(amountUsd);
                  setStackedActionModal({
                    kind: 'invoice',
                    studentId,
                    returnToStudent: null,
                  });
                }}
              />
            )}

            {/* TAB 7: INVOICE GENERATOR & FEE REMINDERS */}
            {activeTab === 'invoices' && (
              <div className="space-y-6">
                <InvoiceDocumentModal
                  invoice={previewInvoice}
                  onClose={() => setPreviewInvoice(null)}
                  onMarkPaid={(id) => {
                    void handleUpdateInvoiceStatus(id, 'Paid');
                    setPreviewInvoice(null);
                  }}
                />

                <div className="space-y-8">
                  {/* Invoice Composer (Full-Width Top Section) */}
                  <div className="w-full rounded-2xl border border-[#C28E2B]/40 bg-white p-6 sm:p-8 space-y-5 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                      <div>
                        <p className="text-xs font-semibold text-[#8C6218]">
                          Billing &amp; Due Fee Notices
                        </p>
                        <h2 className="text-xl font-bold text-[var(--foreground)]">
                          Create &amp; Dispatch Student Invoice
                        </h2>
                      </div>
                      <span className="text-xs text-[var(--muted-foreground)] font-medium">
                        Single-currency PayPal, card checkout &amp; automated fee tracking
                      </span>
                    </div>

                    {studentsList.length === 0 ? (
                      <p className="text-sm text-[var(--muted-foreground)]">
                        Add at least one Student in People Directory to generate invoices.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {/* Student Selector & Quick Meta */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                          <div className="md:col-span-8">
                            <label className="block text-xs font-semibold mb-1">
                              Select Enrolled Student
                            </label>
                            <SearchableSelect
                              ariaLabel="Invoice Student"
                              value={invStudentId}
                              onChange={(val) => handleSelectInvoiceStudent(val)}
                              searchPlaceholder="Search student by name..."
                              options={studentsList.map((st) => ({
                                value: st.id,
                                label: st.fullName,
                                badge: st.tuitionStatus || 'Active',
                              }))}
                            />
                          </div>
                          <div className="md:col-span-4 pb-2">
                            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--foreground)] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={invBillToSelf}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setInvBillToSelf(checked);
                                  if (invStudentId) handleSelectInvoiceStudent(invStudentId, checked);
                                }}
                                className="accent-[var(--primary)]"
                              />
                              <span>Bill Directly to Student (Adult / Self)</span>
                            </label>
                          </div>
                        </div>

                        {(() => {
                          const selSt = studentsList.find((s) => s.id === invStudentId);
                          if (!selSt) return null;
                          const selCoord = coordinatorsList.find(
                            (c) => c.id === selSt.assignedCoordinatorId
                          );
                          const att = computeStudentMonthAttendance(
                            selSt.id,
                            invAttendanceMonthKey
                          );
                          const curOpt = findCurrencyOption(invCurrency);
                          return (
                            <div className="rounded-xl border border-[var(--primary)]/20 bg-[var(--primary-tint)]/60 p-3.5 text-xs space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-1 font-bold text-[var(--primary)]">
                                <span>
                                  {selSt.courseTitle || '1-on-1 Quran'} ·{' '}
                                  {selSt.tuitionPlanName || 'Standard Plan'} ({selSt.classDurationMinutes || 30}m classes)
                                </span>
                                <span className="tabular-nums">
                                  Fee Currency: <strong>{curOpt.code} ({curOpt.symbol})</strong> · {selSt.isAdultStudent ? 'Adult Self-Managed' : 'Parent Billed'}
                                </span>
                              </div>
                              <p className="text-[var(--muted-foreground)] text-[11px]">
                                Academic Coordinator: <strong>{selCoord?.fullName || 'Unassigned'}</strong> ·{' '}
                                Attendance for {invAttendanceMonthKey}:{' '}
                                <strong className="text-[var(--foreground)] tabular-nums">
                                  {att.attendedCount} attended / {att.scheduledCount} scheduled classes
                                </strong>
                              </p>
                            </div>
                          );
                        })()}

                        {/* Recipient Details (3 columns) */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              Parent / Recipient Name
                            </label>
                            <input
                              type="text"
                              value={invRecipientName}
                              onChange={(e) => setInvRecipientName(e.target.value)}
                              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              Billing Email
                            </label>
                            <input
                              type="email"
                              value={invRecipientEmail}
                              onChange={(e) => setInvRecipientEmail(e.target.value)}
                              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              WhatsApp Phone (for 1-click sharing)
                            </label>
                            <input
                              type="text"
                              value={invRecipientPhone}
                              onChange={(e) => setInvRecipientPhone(e.target.value)}
                              placeholder="+1..."
                              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                            />
                          </div>
                        </div>

                        {/* Billing Mode & Core Terms (4 columns) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              Billing Mode
                            </label>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => setInvBillingMode('package')}
                                className={`py-2 text-xs font-bold rounded-lg border cursor-pointer ${
                                  invBillingMode === 'package'
                                    ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                    : 'bg-white text-[var(--muted-foreground)] border-[var(--border)]'
                                }`}
                              >
                                Monthly Package
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setInvAttendanceBilled(false);
                                  setInvBillingMode('hourly');
                                  if (invStudentId) {
                                    applyInvoiceRange(invFromMonthKey, invToMonthKey, invStudentId, 'hourly');
                                  }
                                }}
                                className={`py-2 text-xs font-bold rounded-lg border cursor-pointer ${
                                  invBillingMode === 'hourly'
                                    ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                    : 'bg-white text-[var(--muted-foreground)] border-[var(--border)]'
                                }`}
                              >
                                Hourly Tuition
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              Billing Month / Period
                            </label>
                            <input
                              type="text"
                              value={invBillingMonth}
                              onChange={(e) => setInvBillingMonth(e.target.value)}
                              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              Plan / Fee Description
                            </label>
                            <input
                              type="text"
                              value={invPlanOrTitle}
                              onChange={(e) => setInvPlanOrTitle(e.target.value)}
                              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              Invoice Billing Currency
                            </label>
                            <SearchableSelect
                              ariaLabel="Invoice Currency"
                              value={invCurrency}
                              onChange={setInvCurrency}
                              searchPlaceholder="Search currency (USD, GBP, AED, PKR...)"
                              options={WORLD_CURRENCIES.map((c) => ({
                                value: c.code,
                                label: `${c.code} (${c.symbol}) — ${c.name}`,
                                sublabel: c.countryHint,
                              }))}
                            />
                          </div>
                        </div>

                        {/* Mode Details: Hourly vs Package */}
                        {invBillingMode === 'hourly' ? (
                          <div className="rounded-xl border border-[var(--border)] bg-[#FAFCFB] p-4 space-y-3">
                            {/* Multi-Month Range Picker for Hourly Calculation */}
                            <div className="rounded-xl border border-[var(--primary)]/20 bg-white p-3 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[var(--primary)]">
                                  Calculate Hours Over Month Range (Auto-Logs Virtual Classroom Time)
                                </span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {[
                                    { label: 'This Month', span: 0 },
                                    { label: 'Last 3 Mos', span: -2 },
                                    { label: 'Last 4 Mos', span: -3 },
                                  ].map((preset) => (
                                    <button
                                      key={preset.label}
                                      type="button"
                                      onClick={() =>
                                        applyInvoiceRange(
                                          shiftMonthKey(currentMonthKey, preset.span),
                                          currentMonthKey,
                                          invStudentId,
                                          'hourly'
                                        )
                                      }
                                      className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] cursor-pointer"
                                    >
                                      {preset.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
                                    From Month
                                  </label>
                                  <input
                                    type="month"
                                    value={invFromMonthKey}
                                    onChange={(e) => {
                                      if (e.target.value) {
                                        applyInvoiceRange(e.target.value, invToMonthKey, invStudentId, 'hourly');
                                      }
                                    }}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-white tabular-nums"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
                                    To Month
                                  </label>
                                  <input
                                    type="month"
                                    value={invToMonthKey}
                                    onChange={(e) => {
                                      if (e.target.value) {
                                        applyInvoiceRange(invFromMonthKey, e.target.value, invStudentId, 'hourly');
                                      }
                                    }}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-white tabular-nums"
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Hourly Rate ({findCurrencyOption(invCurrency).symbol}/hr)
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={500000}
                                  value={invHourlyRateUsd}
                                  onChange={(e) =>
                                    setInvHourlyRateUsd(Math.max(1, Number(e.target.value) || 12))
                                  }
                                  className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-white tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Total Attended Hours (hrs)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step={0.25}
                                  max={500}
                                  value={invBilledHours}
                                  onChange={(e) =>
                                    setInvBilledHours(Math.max(0, Number(e.target.value) || 0))
                                  }
                                  className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-white tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold mb-1">Due Date</label>
                                <input
                                  type="date"
                                  value={invDueDate}
                                  onChange={(e) => setInvDueDate(e.target.value)}
                                  className="w-full px-2.5 py-2 text-xs rounded-xl border border-[var(--input)] bg-white"
                                />
                              </div>
                            </div>

                            {/* Range & Unpaid Months with Real Duration Hours */}
                            {invStudentId && (() => {
                              const rangeKeys = getMonthRangeKeys(invFromMonthKey, invToMonthKey);
                              const unpaidKeys = feeLedger
                                .filter(
                                  (r) =>
                                    r.studentId === invStudentId &&
                                    (r.status === 'Unpaid · Due' || r.status === 'Overdue')
                                )
                                .map((r) => r.monthKey);
                              const allKeys = Array.from(new Set([...unpaidKeys, ...rangeKeys])).sort();
                              if (allKeys.length === 0) return null;
                              const curOpt = findCurrencyOption(invCurrency);
                              return (
                                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-xs font-bold text-amber-950">
                                      Month Breakdown from Classroom Attendance Logs (0-Class Months = Off · $0):
                                    </p>
                                    <span className="text-[11px] text-amber-800">
                                      Tick months to sum hours
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                    {allKeys.map((mk) => {
                                      const hInfo = computeStudentMonthHours(invStudentId, mk);
                                      const checked = !hInfo.isOff && invIncludedMonthKeys.includes(mk);
                                      const monthHrs = hInfo.effectiveHours;
                                      const monthTotal = Math.round(monthHrs * invHourlyRateUsd * 100) / 100;
                                      return (
                                        <label
                                          key={mk}
                                          className={`flex items-start gap-2 p-2.5 text-xs font-medium rounded-xl border ${
                                            hInfo.isOff
                                              ? 'bg-slate-100/80 border-slate-200 text-slate-500 cursor-not-allowed'
                                              : checked
                                                ? 'bg-white border-[var(--primary)] text-[var(--primary)] shadow-xs cursor-pointer'
                                                : 'bg-white/60 border-[var(--border)] text-[var(--muted-foreground)] cursor-pointer'
                                          }`}
                                        >
                                          <input
                                            type="checkbox"
                                            disabled={hInfo.isOff}
                                            checked={checked}
                                            onChange={() => {
                                              if (hInfo.isOff) return;
                                              const nextKeys = checked
                                                ? invIncludedMonthKeys.filter((k) => k !== mk)
                                                : [...invIncludedMonthKeys, mk];
                                              setInvIncludedMonthKeys(nextKeys);
                                              const sumHours = nextKeys.reduce((sum, k) => {
                                                const h = computeStudentMonthHours(invStudentId, k);
                                                return sum + h.effectiveHours;
                                              }, 0);
                                              setInvBilledHours(Math.round(sumHours * 100) / 100);
                                            }}
                                            className="mt-0.5 accent-[var(--primary)]"
                                          />
                                          <div>
                                            <span className="font-bold block text-[var(--foreground)] tabular-nums">
                                              {mk}
                                            </span>
                                            {hInfo.isOff ? (
                                              <span className="text-[11px] font-semibold text-slate-500 block">
                                                Off · 0 classes ({curOpt.symbol}0)
                                              </span>
                                            ) : (
                                              <span className="text-[11px] text-[var(--muted-foreground)] block tabular-nums">
                                                {hInfo.attendedCount} cls · {hInfo.attendedMinutes}m ({monthHrs}h) ={' '}
                                                <strong>{curOpt.symbol}{monthTotal}</strong>
                                              </span>
                                            )}
                                          </div>
                                        </label>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-[var(--border)] bg-[#FAFCFB] p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
                              <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--foreground)] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={invAttendanceBilled}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setInvAttendanceBilled(checked);
                                    if (checked) {
                                      applyInvoiceRange(invFromMonthKey, invToMonthKey, invStudentId, 'package');
                                    }
                                  }}
                                  className="accent-[var(--primary)]"
                                />
                                <span>Pay by Actual Classes Attended (Multi-Month Range Supported)</span>
                              </label>
                              {invAttendanceBilled && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {[
                                    { label: 'This Mo', span: 0 },
                                    { label: '3 Mos', span: -2 },
                                    { label: '4 Mos', span: -3 },
                                  ].map((preset) => (
                                    <button
                                      key={preset.label}
                                      type="button"
                                      onClick={() =>
                                        applyInvoiceRange(
                                          shiftMonthKey(currentMonthKey, preset.span),
                                          currentMonthKey,
                                          invStudentId,
                                          'package'
                                        )
                                      }
                                      className="px-2 py-1 text-[11px] font-semibold rounded-lg border border-[var(--border)] bg-white hover:border-[var(--primary)] cursor-pointer"
                                    >
                                      {preset.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>

                            {invAttendanceBilled && invStudentId && (() => {
                              const rangeKeys = getMonthRangeKeys(invFromMonthKey, invToMonthKey);
                              const curOpt = findCurrencyOption(invCurrency);
                              let rangeSum = 0;
                              return (
                                <div className="space-y-2.5">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div>
                                      <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
                                        From Month
                                      </label>
                                      <input
                                        type="month"
                                        value={invFromMonthKey}
                                        onChange={(e) => {
                                          if (e.target.value) {
                                            applyInvoiceRange(e.target.value, invToMonthKey, invStudentId, 'package');
                                          }
                                        }}
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-white tabular-nums"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
                                        To Month
                                      </label>
                                      <input
                                        type="month"
                                        value={invToMonthKey}
                                        onChange={(e) => {
                                          if (e.target.value) {
                                            applyInvoiceRange(invFromMonthKey, e.target.value, invStudentId, 'package');
                                          }
                                        }}
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-white tabular-nums"
                                      />
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                    {rangeKeys.map((mk) => {
                                      const hInfo = computeStudentMonthHours(invStudentId, mk);
                                      const ratePerClass =
                                        hInfo.scheduledCount > 0 ? invAmountUsd / hInfo.scheduledCount : 0;
                                      const prorated = hInfo.isOff
                                        ? 0
                                        : Math.max(
                                            1,
                                            Math.round(ratePerClass * Math.max(1, hInfo.attendedCount))
                                          );
                                      if (!hInfo.isOff && invIncludedMonthKeys.includes(mk)) {
                                        rangeSum += prorated;
                                      }
                                      return (
                                        <div
                                          key={mk}
                                          className={`rounded-xl border p-2.5 text-xs tabular-nums ${
                                            hInfo.isOff
                                              ? 'bg-slate-100 border-slate-200 text-slate-500'
                                              : 'bg-white border-[var(--primary)]/30 text-[var(--foreground)]'
                                          }`}
                                        >
                                          <p className="font-bold">{mk}</p>
                                          {hInfo.isOff ? (
                                            <p className="text-[11px] font-semibold">
                                              Off · 0 classes ({curOpt.symbol}0)
                                            </p>
                                          ) : (
                                            <p className="text-[11px] text-[var(--primary)] font-semibold">
                                              {hInfo.attendedCount}/{hInfo.scheduledCount} classes ·{' '}
                                              <strong>{curOpt.symbol}{prorated} {curOpt.code}</strong>
                                            </p>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                  <p className="text-xs text-[var(--primary)] font-semibold tabular-nums">
                                    Multi-Month Prorated Subtotal: <strong>{curOpt.symbol}{rangeSum} {curOpt.code}</strong>
                                  </p>
                                </div>
                              );
                            })()}

                            {!invAttendanceBilled && (() => {
                              const stLedgerUnpaid = feeLedger.filter(
                                (r) =>
                                  r.studentId === invStudentId &&
                                  (r.status === 'Unpaid · Due' || r.status === 'Overdue')
                              );
                              if (stLedgerUnpaid.length === 0) return null;
                              const curOpt = findCurrencyOption(invCurrency);
                              return (
                                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <p className="text-xs font-bold text-amber-950">
                                      Unpaid / Overdue Months to Include in Invoice (0-Class Months Shown as Off):
                                    </p>
                                    <span className="text-[11px] text-amber-800">
                                      Select active months to bundle
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    {stLedgerUnpaid.map((row) => {
                                      const hInfo = invStudentId
                                        ? computeStudentMonthHours(invStudentId, row.monthKey)
                                        : null;
                                      const isOff = Boolean(hInfo?.isOff);
                                      const checked = !isOff && invIncludedMonthKeys.includes(row.monthKey);
                                      return (
                                        <label
                                          key={row.id}
                                          className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-xl border ${
                                            isOff
                                              ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                                              : checked
                                                ? 'bg-white border-[var(--primary)] text-[var(--primary)] shadow-xs cursor-pointer'
                                                : 'bg-white/60 border-[var(--border)] text-[var(--muted-foreground)] cursor-pointer'
                                          }`}
                                        >
                                          <input
                                            type="checkbox"
                                            disabled={isOff}
                                            checked={checked}
                                            onChange={() => {
                                              if (isOff) return;
                                              setInvIncludedMonthKeys((prev) =>
                                                checked
                                                  ? prev.filter((k) => k !== row.monthKey)
                                                  : [...prev, row.monthKey]
                                              );
                                            }}
                                            className="accent-[var(--primary)]"
                                          />
                                          <span>
                                            {row.monthKey}{' '}
                                            {isOff ? '(Off · $0)' : `(${curOpt.symbol}${row.amountUsd})`}
                                          </span>
                                        </label>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })()}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Monthly Base Amount ({findCurrencyOption(invCurrency).symbol})
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={5000000}
                                  value={invAmountUsd}
                                  onChange={(e) => setInvAmountUsd(Number(e.target.value) || 45)}
                                  className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-white tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold mb-1">
                                  Discount %
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={80}
                                  value={invDiscountPercent}
                                  onChange={(e) => setInvDiscountPercent(Number(e.target.value) || 0)}
                                  className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-white tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold mb-1">Due Date</label>
                                <input
                                  type="date"
                                  value={invDueDate}
                                  onChange={(e) => setInvDueDate(e.target.value)}
                                  className="w-full px-2.5 py-2 text-xs rounded-xl border border-[var(--input)] bg-white"
                                />
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Final Invoice Total Banner (Single Currency Only) */}
                        {(() => {
                          const curOpt = findCurrencyOption(invCurrency);
                          const activeKeys = invIncludedMonthKeys.filter(
                            (mk) => !invStudentId || !computeStudentMonthHours(invStudentId, mk).isOff
                          );
                          const baseSubtotal =
                            invBillingMode === 'hourly'
                              ? Math.round(invHourlyRateUsd * invBilledHours)
                              : invAttendanceBilled && invStudentId
                                ? activeKeys.reduce((sum, mk) => {
                                    const att = computeStudentMonthAttendance(invStudentId, mk);
                                    const rate =
                                      att.scheduledCount > 0 ? invAmountUsd / att.scheduledCount : 0;
                                    return (
                                      sum +
                                      Math.max(
                                        1,
                                        Math.round(rate * Math.max(1, att.attendedCount))
                                      )
                                    );
                                  }, 0)
                                : activeKeys.length > 1
                                  ? activeKeys.reduce((sum, mk) => {
                                      const row = feeLedger.find(
                                        (r) => r.studentId === invStudentId && r.monthKey === mk
                                      );
                                      return sum + (row?.amountUsd || invAmountUsd);
                                    }, 0)
                                  : invAmountUsd;
                          const finalTotal = Math.max(
                            0,
                            Math.round(baseSubtotal * (1 - invDiscountPercent / 100))
                          );
                          return (
                            <div className="rounded-2xl bg-[var(--primary-tint)] border border-[var(--primary)]/30 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm font-bold text-[var(--primary)]">
                              <span>
                                Final Invoice Total
                                {invBillingMode === 'hourly'
                                  ? ` (${invBilledHours} hours @ ${curOpt.symbol}${invHourlyRateUsd}/hr)`
                                  : activeKeys.length > 1
                                    ? ` (${activeKeys.length} active months)`
                                    : ''}
                                :
                              </span>
                              <span className="text-xl tabular-nums font-black text-[#08261E]">
                                {curOpt.symbol} {finalTotal.toLocaleString()} {curOpt.code}
                              </span>
                            </div>
                          );
                        })()}

                        <textarea
                          rows={2}
                          value={invNotes}
                          onChange={(e) => setInvNotes(e.target.value)}
                          placeholder="Optional internal/parent notes (e.g., Quran teacher recommendation)..."
                          className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                          <button
                            type="button"
                            disabled={isSavingInvoice}
                            onClick={() => handleCreateInvoice(true)}
                            className="inline-flex items-center justify-center gap-2 py-3 px-6 text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer shadow-xs transition-colors"
                          >
                            <Send className="w-4 h-4" aria-hidden="true" />
                            <span>Create &amp; Send Invoice Link &amp; Email</span>
                          </button>
                          <button
                            type="button"
                            disabled={isSavingInvoice}
                            onClick={() => handleCreateInvoice(false)}
                            className="py-3 px-5 text-sm font-bold text-[#8C6218] bg-[#FFF5DF] hover:bg-[#F5E7C3] disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                          >
                            Save Draft Only
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Issued Invoices List (Full-Width Bottom Section) */}
                  <div className="w-full rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8 space-y-4 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Issued Invoices ({invoices.length})
                      </h2>
                      <input
                        type="search"
                        value={invoiceSearchQuery}
                        onChange={(e) => {
                          setInvoiceSearchQuery(e.target.value);
                          setInvoicesPage(1);
                        }}
                        placeholder="Search student, invoice #..."
                        className="px-3 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-[var(--background)] sm:w-52"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(['all', 'Sent · Due', 'Paid', 'Overdue', 'Draft'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            setInvoiceStatusFilter(st);
                            setInvoicesPage(1);
                          }}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer ${
                            invoiceStatusFilter === st
                              ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                              : 'bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)]'
                          }`}
                        >
                          {st === 'all' ? 'All' : st}
                        </button>
                      ))}
                    </div>

                    {filteredInvoices.length === 0 ? (
                      <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">
                        No invoices match this filter yet.
                      </p>
                    ) : (
                      <>
                        <div className="divide-y divide-[var(--border)]">
                          {filteredInvoices
                            .slice((invoicesPage - 1) * 15, invoicesPage * 15)
                            .map((inv) => {
                            const invCur = inv.currency || 'USD';
                            const curOpt = findCurrencyOption(invCur);
                            const displayAmount =
                              invCur !== 'USD' && typeof inv.finalAmountLocal === 'number'
                                ? `${curOpt.symbol}${inv.finalAmountLocal.toLocaleString()} ${invCur}`
                                : `$${inv.finalAmountUsd} USD`;
                            const invoicePayLink =
                              typeof window !== 'undefined'
                                ? `${window.location.origin}/#invoice/${encodeURIComponent(inv.id)}`
                                : `/#invoice/${encodeURIComponent(inv.id)}`;
                            const waPhone = (inv.recipientPhone || '').replace(/\D/g, '');
                            const waInvoiceHref =
                              waPhone.length >= 7
                                ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
                                    `Assalamu Alaikum ${inv.recipientName}, here is your Alfurqan Academy tuition invoice ${inv.invoiceNumber} for ${inv.studentName} (${inv.billingMonth}): ${displayAmount} due on ${inv.dueDate}.\n\nPay online (or add optional Donation/Sadqa) here:\n${invoicePayLink}`
                                  )}`
                                : null;
                            return (
                              <div key={inv.id} className="py-4 space-y-2.5">
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                      <span className="font-bold text-[#8C6218] tabular-nums">
                                        {inv.invoiceNumber}
                                      </span>
                                      <span className="text-[var(--muted-foreground)]">
                                        {inv.billingMonth} · Due {inv.dueDate}
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 rounded font-semibold ${
                                          inv.status === 'Paid'
                                            ? 'bg-[var(--primary-tint)] text-[var(--primary)]'
                                            : inv.status === 'Overdue'
                                              ? 'bg-red-50 text-red-700'
                                              : 'bg-[#FFF5DF] text-[#8C6218]'
                                        }`}
                                      >
                                        {inv.status}
                                      </span>
                                    </div>
                                    <p className="text-sm font-bold text-[var(--foreground)] mt-0.5 tabular-nums break-words">
                                      {inv.studentName} — {displayAmount}
                                    </p>
                                    <p className="text-xs text-[var(--muted-foreground)] break-words">
                                      To: {inv.recipientName} ({inv.recipientEmail})
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5 pt-1 sm:pt-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard?.writeText(invoicePayLink).catch(() => {});
                                        setStatusBanner(
                                          `Copied PayPal & Donation payment link for ${inv.invoiceNumber}.`
                                        );
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] border border-[var(--primary)]/25 rounded-lg cursor-pointer whitespace-nowrap"
                                      title={invoicePayLink}
                                    >
                                      <Copy className="w-3 h-3" aria-hidden="true" />
                                      <span>Copy Pay Link</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleSendInvoiceEmail(inv.id)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[var(--primary)] rounded-lg cursor-pointer whitespace-nowrap"
                                      title="Send email & mark Due"
                                    >
                                      <Mail className="w-3 h-3" aria-hidden="true" />
                                      <span>Email</span>
                                    </button>
                                    {waInvoiceHref && (
                                      <a
                                        href={waInvoiceHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#08261E] bg-[#F5D68E] rounded-lg whitespace-nowrap"
                                      >
                                        <MessageCircle className="w-3 h-3" aria-hidden="true" />
                                        <span>WhatsApp</span>
                                      </a>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setPreviewInvoice(inv)}
                                      className="px-2.5 py-1 text-xs font-semibold border border-[var(--border)] rounded-lg cursor-pointer whitespace-nowrap"
                                    >
                                      Print
                                    </button>
                                    {inv.status !== 'Paid' && (
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateInvoiceStatus(inv.id, 'Paid')}
                                        className="px-2.5 py-1 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 rounded-lg cursor-pointer whitespace-nowrap"
                                      >
                                        Mark Paid
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteInvoice(inv.id)}
                                      className="p-1 text-red-700 border border-red-200 rounded-lg cursor-pointer"
                                      aria-label={`Delete ${inv.invoiceNumber}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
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
                          itemLabel="invoices"
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 7B: ATTENDANCE REGISTER MATRIX (DAILY / MONTHLY 1-31 / YEARLY) */}
            {activeTab === 'attendance' && token && (
              <AttendanceMatrixPanel
                mode="admin"
                token={token}
                students={liveStudentsList}
                teachers={teachersList}
                schedules={schedules}
                lessonLogs={lessonLogs}
                makeUpClasses={makeUpClasses}
                canEdit={true}
                onRefresh={async () => {
                  await loadDashboard(token);
                }}
                onStatusMessage={(msg) => setStatusBanner(msg)}
                onSelectStudent={(st) => {
                  const full = portalUsers.find((u) => u.id === st.id);
                  if (full) setStudentRecordModalUser(full);
                }}
              />
            )}

            {/* TAB 7C: FACULTY ATTENDANCE & LEAVES (DAILY / WEEKLY / MONTHLY / YEARLY) */}
            {activeTab === 'teacher-attendance' && token && (
              <TeacherAttendancePanel
                mode="admin"
                token={token}
                teachers={teachersList}
                onNavigateToRoom={(roomCode) => onNavigate({ type: 'classroom', roomCode })}
                onRefreshParent={async () => {
                  await loadDashboard(token);
                }}
              />
            )}

            {/* TAB 7D: AUTOMATED MONTHLY TEACHER PERFORMANCE REPORTS */}
            {activeTab === 'monthly-reports' && token && (
              <MonthlyTeacherReportsPanel
                mode="admin"
                token={token}
                initialReports={teacherMonthlyReports}
              />
            )}

            {/* TAB 8: WEEKLY & MONTHLY PROGRESS REPORTS -> PARENT PORTAL */}
            {activeTab === 'reports' && (
              <>
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleCreateProgressReport}
                  className="xl:col-span-5 rounded-2xl border border-[#C28E2B]/40 bg-white p-6 space-y-4"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#8C6218]">
                      Parent &amp; Student Report Card
                    </p>
                    <h2 className="text-lg font-bold text-[var(--foreground)]">
                      Send Weekly / Monthly Progress Report
                    </h2>
                  </div>

                  {studentsList.length === 0 ? (
                    <p className="text-sm text-[var(--muted-foreground)]">
                      Add a Student account in People Directory first.
                    </p>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Student</label>
                        <SearchableSelect
                          ariaLabel="Progress Report Student"
                          value={repStudentId}
                          onChange={(val) => handleSelectReportStudent(val)}
                          searchPlaceholder="Search student..."
                          options={studentsList.map((st) => ({
                            value: st.id,
                            label: st.fullName,
                            sublabel: st.courseTitle || 'Quran',
                          }))}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            Report Frequency
                          </label>
                          <SearchableSelect
                            ariaLabel="Report Frequency"
                            value={repPeriodType}
                            onChange={(val) =>
                              setRepPeriodType(val as 'weekly' | 'monthly')
                            }
                            searchPlaceholder="Select frequency..."
                            options={[
                              { value: 'weekly', label: 'Weekly Report' },
                              { value: 'monthly', label: 'Monthly Report' },
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            Period Label
                          </label>
                          <input
                            type="text"
                            required
                            value={repPeriodLabel}
                            onChange={(e) => setRepPeriodLabel(e.target.value)}
                            placeholder="Dec 2026 · Week 1"
                            className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Tajweed &amp; Recitation Score (1–5 ★)
                        </label>
                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setRepTajweedScore(n)}
                              className={`px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer ${
                                repTajweedScore === n
                                  ? 'bg-[#C28E2B] text-white border-[#C28E2B]'
                                  : 'bg-[var(--background)] border-[var(--border)]'
                              }`}
                            >
                              {n} ★
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Attendance Summary
                        </label>
                        <input
                          type="text"
                          value={repAttendanceSummary}
                          onChange={(e) => setRepAttendanceSummary(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Sabaq / Curriculum Covered
                        </label>
                        <input
                          type="text"
                          required
                          value={repSabaqCovered}
                          onChange={(e) => setRepSabaqCovered(e.target.value)}
                          placeholder="e.g., Completed Qaida Lesson 9 & Surah Al-Mulk Ayah 1–10"
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Key Strengths
                        </label>
                        <input
                          type="text"
                          value={repStrengths}
                          onChange={(e) => setRepStrengths(e.target.value)}
                          placeholder="Consistent Ghunnah & confident fluency"
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Areas to Practice Next
                        </label>
                        <input
                          type="text"
                          value={repAreasToImprove}
                          onChange={(e) => setRepAreasToImprove(e.target.value)}
                          placeholder="10 minutes daily revision of Madd rules"
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Principal / Coordinator Remarks
                        </label>
                        <textarea
                          rows={2}
                          value={repRemarks}
                          onChange={(e) => setRepRemarks(e.target.value)}
                          placeholder="MashaAllah steady progress this month..."
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isSavingReport}
                        className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                      >
                        {isSavingReport
                          ? 'Posting to Parent Portal...'
                          : 'Send to Parent Portal & Email'}
                      </button>
                    </>
                  )}
                </form>

                <div className="xl:col-span-7 rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                  <h2 className="text-lg font-bold text-[var(--foreground)]">
                    Sent Progress Reports Archive ({progressReports.length})
                  </h2>
                  {progressReports.length === 0 ? (
                    <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">
                      No weekly or monthly progress reports dispatched yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--border)]">
                      {progressReports.map((rep) => (
                        <div key={rep.id} className="py-3.5 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#8C6218]">
                              {rep.studentName} · {rep.periodType.toUpperCase()} ({rep.periodLabel})
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[var(--primary)] tabular-nums">
                                {rep.tajweedScore}/5 ★
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteProgressReport(rep.id)}
                                className="text-red-700 hover:underline cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                          <p className="text-sm font-semibold text-[var(--foreground)]">
                            {rep.sabaqCovered}
                          </p>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            Attendance: {rep.attendanceSummary}
                            {rep.strengths ? ` · Strengths: ${rep.strengths}` : ''}
                          </p>
                          {rep.remarks && (
                            <p className="text-xs text-[#374151] italic">“{rep.remarks}”</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {token && (
                <div className="mt-6">
                  <LiveClassReportsPanel token={token} viewerRole="admin" isAdmin />
                </div>
              )}
              </>
            )}

            {/* TAB 9: INTERACTIVE LEARNING APP COURSES & MONTHLY/YEARLY SUBSCRIPTIONS */}
            {activeTab === 'learning-app' && (
              <div className="space-y-6">
                {/* Monthly & Yearly Subscription Pricing */}
                <form
                  onSubmit={handleSaveAppSubscriptions}
                  className="rounded-2xl border border-[#C28E2B]/40 bg-white p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                    <div>
                      <p className="text-xs font-semibold text-[#8C6218]">
                        Interactive Learning App Pass Pricing
                      </p>
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Monthly &amp; Yearly Subscription Plans
                      </h2>
                    </div>
                    <button
                      type="submit"
                      disabled={isSavingAppSubs}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      {isSavingAppSubs ? 'Saving Plans...' : 'Save Subscription Pricing'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {appSubscriptionPlans.map((plan, pIdx) => (
                      <div
                        key={plan.id}
                        className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-[#8C6218]">
                          <span className="uppercase">{plan.billingCycle} Subscription</span>
                          <span>{plan.id}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="col-span-2">
                            <label className="block text-xs font-semibold mb-1">Plan Name</label>
                            <input
                              type="text"
                              value={plan.name}
                              onChange={(e) => {
                                const next = [...appSubscriptionPlans];
                                next[pIdx] = { ...plan, name: e.target.value };
                                setAppSubscriptionPlans(next);
                              }}
                              className="w-full px-3 py-1.5 text-sm rounded-lg border border-[var(--input)] bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              Price (USD)
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={999}
                              value={plan.priceUsd}
                              onChange={(e) => {
                                const next = [...appSubscriptionPlans];
                                next[pIdx] = {
                                  ...plan,
                                  priceUsd: Number(e.target.value) || 12,
                                };
                                setAppSubscriptionPlans(next);
                              }}
                              className="w-full px-3 py-1.5 text-sm font-bold rounded-lg border border-[var(--input)] bg-white tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              Badge Label
                            </label>
                            <input
                              type="text"
                              value={plan.badgeText || ''}
                              onChange={(e) => {
                                const next = [...appSubscriptionPlans];
                                next[pIdx] = { ...plan, badgeText: e.target.value };
                                setAppSubscriptionPlans(next);
                              }}
                              className="w-full px-3 py-1.5 text-sm rounded-lg border border-[var(--input)] bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </form>

                {/* Spoken Arabic 100-Level Roadmap Manager (Clean Stage-Filtered UI) */}
                <div className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
                    <div>
                      <p className="text-xs font-semibold text-[#8C6218]">
                        Flagship Mobile Learning App
                      </p>
                      <h2 className="text-lg font-bold text-[var(--foreground)]">
                        Spoken Arabic 100-Level Roadmap Manager
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Browse by Stage (Levels 1–100), toggle Free vs Subscription-Locked levels in 1 click, or edit phrases, dialogues &amp; quizzes.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({
                            type: 'interactive',
                            courseId: interactiveCourses[0]?.id,
                          })
                        }
                        className="px-3.5 py-2 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        Preview 100-Level App ↗
                      </button>
                      <button
                        type="button"
                        onClick={startNewInteractiveCourse}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#8C6218] border border-[#C28E2B]/50 bg-[#FFFDF7] rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>New App Course</span>
                      </button>
                    </div>
                  </div>

                  {/* Learning App Courses List & Per-App Upcoming / Live Controls */}
                  {interactiveCourses.length > 0 && (
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                        Learning App Modules — Live vs Upcoming (Blur Mode)
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {interactiveCourses.map((ic) => {
                          const selected =
                            !isCreatingNewInteractive && editingInteractiveCourse?.id === ic.id;
                          return (
                            <div
                              key={ic.id}
                              className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2.5 ${
                                ic.comingSoon
                                  ? 'border-amber-300 bg-[#FFFDF7]'
                                  : selected
                                  ? 'border-[var(--primary)] bg-[#F5FAF7]'
                                  : 'border-[var(--border)] bg-[#FAF9F5]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => openInteractiveCourseEditor(ic)}
                                className="text-left min-w-0 flex-1 cursor-pointer"
                              >
                                <p className="text-xs font-bold text-[var(--foreground)] truncate">
                                  {ic.title}
                                </p>
                                <p className="text-[11px] text-[var(--muted-foreground)]">
                                  {ic.levels.length} Levels ·{' '}
                                  <span
                                    className={
                                      ic.comingSoon
                                        ? 'font-bold text-amber-800'
                                        : 'font-bold text-emerald-700'
                                    }
                                  >
                                    {ic.comingSoon ? 'Upcoming (Blur Mode)' : 'Live'}
                                  </span>
                                </p>
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleInteractiveComingSoon(ic.id, !ic.comingSoon)
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg border cursor-pointer ${
                                    ic.comingSoon
                                      ? 'bg-[#0B3B2E] text-white border-[#0B3B2E]'
                                      : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                                  }`}
                                >
                                  {ic.comingSoon ? (
                                    <>
                                      <Eye className="w-3 h-3" />
                                      <span>Set Live</span>
                                    </>
                                  ) : (
                                    <>
                                      <EyeOff className="w-3 h-3" />
                                      <span>Set Upcoming (Blur)</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onNavigate({ type: 'interactive', courseId: ic.id })
                                  }
                                  className="px-2 py-1.5 text-[11px] font-semibold text-[#8C6218] border border-[#C28E2B]/40 rounded-lg bg-white cursor-pointer"
                                >
                                  Preview ↗
                                </button>
                                {interactiveCourses.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteInteractiveCourse(ic.id)}
                                    title="Remove course"
                                    className="p-1.5 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {editingInteractiveCourse && (
                    <form onSubmit={handleSaveInteractiveCourse} className="space-y-5">
                      {/* Top Course Summary & Save Bar */}
                      <div className="rounded-xl border border-[#EBD7A7] bg-[#FFFDF8] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 flex-1">
                            <input
                              type="text"
                              required
                              value={editingInteractiveCourse.title}
                              onChange={(e) =>
                                setEditingInteractiveCourse((prev) =>
                                  prev ? { ...prev, title: e.target.value } : prev
                                )
                              }
                              placeholder="Course Title"
                              className="sm:col-span-2 px-3 py-1.5 text-sm font-bold rounded-lg border border-[var(--input)] bg-white"
                            />
                            <input
                              type="text"
                              dir="rtl"
                              value={editingInteractiveCourse.arabicTitle}
                              onChange={(e) =>
                                setEditingInteractiveCourse((prev) =>
                                  prev ? { ...prev, arabicTitle: e.target.value } : prev
                                )
                              }
                              placeholder="Arabic Header Title"
                              className="px-3 py-1.5 text-sm font-uthmani rounded-lg border border-[var(--input)] bg-white"
                            />
                            <input
                              type="text"
                              value={editingInteractiveCourse.targetAudience}
                              onChange={(e) =>
                                setEditingInteractiveCourse((prev) =>
                                  prev ? { ...prev, targetAudience: e.target.value } : prev
                                )
                              }
                              placeholder="Target Audience"
                              className="px-3 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-white"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={isSavingInteractiveCourse}
                            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer disabled:opacity-60 shrink-0"
                          >
                            {isSavingInteractiveCourse && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            )}
                            <span>
                              {isSavingInteractiveCourse
                                ? 'Saving...'
                                : isCreatingNewInteractive
                                ? 'Publish Course'
                                : 'Save All Changes'}
                            </span>
                          </button>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <textarea
                            rows={2}
                            required
                            value={editingInteractiveCourse.summary}
                            onChange={(e) =>
                              setEditingInteractiveCourse((prev) =>
                                prev ? { ...prev, summary: e.target.value } : prev
                              )
                            }
                            placeholder="Course summary shown on Learning App"
                            className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-white"
                          />
                          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#C28E2B]/40 bg-white text-xs font-bold text-[#0F241E] cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              checked={Boolean(editingInteractiveCourse.comingSoon)}
                              onChange={(e) =>
                                setEditingInteractiveCourse((prev) =>
                                  prev ? { ...prev, comingSoon: e.target.checked } : prev
                                )
                              }
                              className="w-4 h-4 accent-[#0B3B2E]"
                            />
                            <span>Upcoming (Coming Soon Blur)</span>
                          </label>
                        </div>
                      </div>

                      {/* Stage Filter Bar + Search + Add New Level */}
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {SPOKEN_ARABIC_STAGES.map((st) => (
                            <button
                              key={st.stageNumber}
                              type="button"
                              onClick={() => setAdminIntStageFilter(st.stageNumber)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                                adminIntStageFilter === st.stageNumber
                                  ? 'bg-[var(--primary)] text-white'
                                  : 'bg-[#FAF9F5] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]'
                              }`}
                            >
                              Stage {st.stageNumber} ({st.rangeLabel.replace('Levels ', 'L')})
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setAdminIntStageFilter('all')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                              adminIntStageFilter === 'all'
                                ? 'bg-[var(--primary)] text-white'
                                : 'bg-[#FAF9F5] text-[var(--muted-foreground)] border border-[var(--border)]'
                            }`}
                          >
                            All ({editingInteractiveCourse.levels.length})
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={adminIntSearch}
                            onChange={(e) => setAdminIntSearch(e.target.value)}
                            placeholder="Search level # or topic..."
                            className="px-3 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-white w-48"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const nextNum = editingInteractiveCourse.levels.length + 1;
                              const nextStage = Math.min(5, Math.floor((nextNum - 1) / 20) + 1);
                              const newLvlId = `lvl-${Date.now().toString(36)}`;
                              const newLsnId = `int-l-${Date.now().toString(36)}`;
                              updateEditingLevels((levels) => [
                                ...levels,
                                {
                                  id: newLvlId,
                                  levelNumber: nextNum,
                                  title: `New Spoken Arabic Level ${nextNum}`,
                                  subtitle: 'مُسْتَوًى جَدِيدٌ',
                                  stageNumber: nextStage,
                                  stageTitle:
                                    SPOKEN_ARABIC_STAGES[nextStage - 1]?.title ||
                                    SPOKEN_ARABIC_STAGES[4].title,
                                  sceneTheme: 'greetings',
                                  lessons: [
                                    {
                                      id: newLsnId,
                                      title: `Level ${nextNum} · New Conversation`,
                                      subtitle: 'Interactive Pictures, Voice & Dialogue',
                                      durationMinutes: 6,
                                      xpReward: 50,
                                      isFree: false,
                                      cards: [
                                        {
                                          id: `${newLsnId}-p1`,
                                          title: 'Key Expression 1',
                                          pageType: 'vocab',
                                          sceneTheme: 'greetings',
                                          arabicScript: 'أَهْلاً وَسَهْلاً',
                                          transliteration: 'Ahlan wa sahlan',
                                          translation: 'Welcome warmly!',
                                          phoneticTip: 'Speak clearly and warmly.',
                                          speechText: 'أَهْلاً وَسَهْلاً',
                                        },
                                      ],
                                      quiz: [],
                                    },
                                  ],
                                },
                              ]);
                              setAdminIntStageFilter(nextStage);
                              setActiveEditLevelId(newLvlId);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#8C6218] bg-[#FFF6DB] border border-[#C28E2B]/50 rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Level</span>
                          </button>
                        </div>
                      </div>

                      {/* Filtered Compact Levels Table / List */}
                      <div className="space-y-2.5">
                        {editingInteractiveCourse.levels
                          .map((lvl, lvlIdx) => ({ lvl, lvlIdx }))
                          .filter(({ lvl }) => {
                            const stageNum =
                              lvl.stageNumber ??
                              Math.min(5, Math.floor((lvl.levelNumber - 1) / 20) + 1);
                            if (
                              adminIntStageFilter !== 'all' &&
                              !adminIntSearch.trim() &&
                              stageNum !== adminIntStageFilter
                            ) {
                              return false;
                            }
                            const q = adminIntSearch.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              String(lvl.levelNumber).includes(q) ||
                              lvl.title.toLowerCase().includes(q) ||
                              lvl.subtitle.toLowerCase().includes(q)
                            );
                          })
                          .map(({ lvl, lvlIdx }) => {
                            const primaryLesson = lvl.lessons[0];
                            const isRowOpen = activeEditLevelId === lvl.id;
                            const isFreeLevel = Boolean(primaryLesson?.isFree);
                            const updatePrimaryLesson = (
                              fn: (ls: InteractiveLesson) => InteractiveLesson
                            ) =>
                              updateEditingLevels((levels) =>
                                levels.map((lv, i) =>
                                  i === lvlIdx
                                    ? {
                                        ...lv,
                                        lessons: lv.lessons.map((ls, j) =>
                                          j === 0 ? fn(ls) : ls
                                        ),
                                      }
                                    : lv
                                )
                              );

                            return (
                              <div
                                key={lvl.id}
                                className={`rounded-xl border transition-colors ${
                                  isRowOpen
                                    ? 'border-[#C28E2B] bg-[#FFFDF8]'
                                    : 'border-[var(--border)] bg-[#FAF9F5]'
                                }`}
                              >
                                {/* Compact Single-Row Level Header */}
                                <div className="p-3 flex flex-wrap items-center justify-between gap-2.5">
                                  <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                                    <span className="w-10 h-8 rounded-lg bg-[var(--primary)] text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                                      L{lvl.levelNumber}
                                    </span>
                                    <input
                                      type="text"
                                      value={lvl.title}
                                      onChange={(e) =>
                                        updateEditingLevels((levels) =>
                                          levels.map((lv, i) =>
                                            i === lvlIdx ? { ...lv, title: e.target.value } : lv
                                          )
                                        )
                                      }
                                      className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs sm:text-sm font-bold rounded-lg border border-[var(--input)] bg-white"
                                    />
                                    <input
                                      type="text"
                                      dir="rtl"
                                      value={lvl.subtitle}
                                      onChange={(e) =>
                                        updateEditingLevels((levels) =>
                                          levels.map((lv, i) =>
                                            i === lvlIdx
                                              ? { ...lv, subtitle: e.target.value }
                                              : lv
                                          )
                                        )
                                      }
                                      className="hidden sm:block w-44 px-2.5 py-1.5 text-xs font-uthmani rounded-lg border border-[var(--input)] bg-white"
                                    />
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    <select
                                      value={lvl.sceneTheme || 'greetings'}
                                      onChange={(e) =>
                                        updateEditingLevels((levels) =>
                                          levels.map((lv, i) =>
                                            i === lvlIdx
                                              ? {
                                                  ...lv,
                                                  sceneTheme: e.target.value as SceneThemeId,
                                                }
                                              : lv
                                          )
                                        )
                                      }
                                      className="px-2 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-white"
                                    >
                                      {(
                                        [
                                          'greetings',
                                          'numbers',
                                          'family',
                                          'time',
                                          'colors',
                                          'coffee',
                                          'food',
                                          'market',
                                          'clothes',
                                          'travel',
                                          'airport',
                                          'masjid',
                                          'weather',
                                          'health',
                                          'office',
                                          'phone',
                                          'celebration',
                                          'mastery',
                                        ] as SceneThemeId[]
                                      ).map((th) => (
                                        <option key={th} value={th}>
                                          Scene: {th}
                                        </option>
                                      ))}
                                    </select>

                                    {primaryLesson && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updatePrimaryLesson((ls) => ({
                                            ...ls,
                                            isFree: !ls.isFree,
                                          }))
                                        }
                                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                                          isFreeLevel
                                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                            : 'bg-amber-100 text-amber-900 border border-amber-300'
                                        }`}
                                      >
                                        {isFreeLevel ? (
                                          <>
                                            <Unlock className="w-3 h-3" />
                                            <span>Free</span>
                                          </>
                                        ) : (
                                          <>
                                            <Lock className="w-3 h-3" />
                                            <span>Locked</span>
                                          </>
                                        )}
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveEditLevelId(isRowOpen ? null : lvl.id)
                                      }
                                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                                        isRowOpen
                                          ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                          : 'bg-white text-[var(--primary)] border-[var(--primary)]/30 hover:bg-[var(--primary-tint)]'
                                      }`}
                                    >
                                      {isRowOpen
                                        ? 'Close Pages'
                                        : `Edit Pages (${primaryLesson?.cards.length || 0}p · ${
                                            primaryLesson?.quiz.length || 0
                                          }q)`}
                                    </button>

                                    {editingInteractiveCourse.levels.length > 1 && (
                                      <button
                                        type="button"
                                        title="Delete Level"
                                        onClick={() =>
                                          updateEditingLevels((levels) =>
                                            levels.filter((_, idx) => idx !== lvlIdx)
                                          )
                                        }
                                        className="p-1.5 rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Expanded Single-Level Editor Drawer (Phrases, Dialogue, Drills) */}
                                {isRowOpen && primaryLesson && (
                                  <div className="p-4 pt-3 border-t border-[#EBD7A7] space-y-4">
                                    {/* Cards / Phrases + Dialogue */}
                                    <div className="space-y-2.5">
                                      <div className="flex items-center justify-between">
                                        <p className="text-xs font-bold text-[var(--primary)] inline-flex items-center gap-1.5">
                                          <Volume2 className="w-3.5 h-3.5" />
                                          <span>
                                            Lesson Pages ({primaryLesson.cards.length})
                                          </span>
                                        </p>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updatePrimaryLesson((ls) => ({
                                              ...ls,
                                              cards: [
                                                ...ls.cards,
                                                {
                                                  id: `c-${Date.now().toString(36)}`,
                                                  title: `Key Expression ${ls.cards.length + 1}`,
                                                  pageType: 'vocab',
                                                  sceneTheme: lvl.sceneTheme || 'greetings',
                                                  arabicScript: 'أَهْلاً وَسَهْلاً',
                                                  transliteration: 'Ahlan wa sahlan',
                                                  translation: 'Welcome warmly!',
                                                  phoneticTip: 'Speak naturally with a smile.',
                                                  speechText: 'أَهْلاً وَسَهْلاً',
                                                },
                                              ],
                                            }))
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white border border-[var(--primary)]/30 text-[var(--primary)] cursor-pointer"
                                        >
                                          <Plus className="w-3 h-3" />
                                          <span>Add Phrase Page</span>
                                        </button>
                                      </div>

                                      {primaryLesson.cards.map(
                                        (card: InteractiveStepCard, cIdx: number) => (
                                          <div
                                            key={card.id}
                                            className="rounded-lg border border-[var(--border)] bg-white p-3 space-y-2"
                                          >
                                            <div className="flex items-center justify-between text-[11px] font-bold text-[#8C6218]">
                                              <span>
                                                Page {cIdx + 1} ·{' '}
                                                {card.pageType === 'dialogue'
                                                  ? 'Conversation Scene'
                                                  : 'Picture & Voice Phrase'}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  updatePrimaryLesson((ls) => ({
                                                    ...ls,
                                                    cards: ls.cards.filter(
                                                      (_, ci) => ci !== cIdx
                                                    ),
                                                  }))
                                                }
                                                className="text-red-700 hover:underline cursor-pointer"
                                              >
                                                Remove
                                              </button>
                                            </div>

                                            {card.pageType === 'dialogue' &&
                                            card.speakerA &&
                                            card.speakerB ? (
                                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                <div className="p-2.5 rounded-lg bg-[#FAF9F5] border border-[var(--border)] space-y-1.5">
                                                  <p className="text-[11px] font-bold text-[var(--primary)]">
                                                    {card.speakerA.name}
                                                  </p>
                                                  <input
                                                    type="text"
                                                    dir="rtl"
                                                    value={card.speakerA.arabic}
                                                    onChange={(e) =>
                                                      updatePrimaryLesson((ls) => ({
                                                        ...ls,
                                                        cards: ls.cards.map((c, ci) =>
                                                          ci === cIdx && c.speakerA
                                                            ? {
                                                                ...c,
                                                                speakerA: {
                                                                  ...c.speakerA,
                                                                  arabic: e.target.value,
                                                                },
                                                              }
                                                            : c
                                                        ),
                                                      }))
                                                    }
                                                    placeholder="Speaker A Arabic"
                                                    className="w-full px-2 py-1 text-sm font-uthmani rounded border border-[var(--input)] bg-white"
                                                  />
                                                  <input
                                                    type="text"
                                                    value={card.speakerA.english}
                                                    onChange={(e) =>
                                                      updatePrimaryLesson((ls) => ({
                                                        ...ls,
                                                        cards: ls.cards.map((c, ci) =>
                                                          ci === cIdx && c.speakerA
                                                            ? {
                                                                ...c,
                                                                speakerA: {
                                                                  ...c.speakerA,
                                                                  english: e.target.value,
                                                                },
                                                              }
                                                            : c
                                                        ),
                                                      }))
                                                    }
                                                    placeholder="Speaker A English"
                                                    className="w-full px-2 py-1 text-xs rounded border border-[var(--input)] bg-white"
                                                  />
                                                </div>
                                                <div className="p-2.5 rounded-lg bg-[#FAF9F5] border border-[var(--border)] space-y-1.5">
                                                  <p className="text-[11px] font-bold text-[#8C6218]">
                                                    {card.speakerB.name}
                                                  </p>
                                                  <input
                                                    type="text"
                                                    dir="rtl"
                                                    value={card.speakerB.arabic}
                                                    onChange={(e) =>
                                                      updatePrimaryLesson((ls) => ({
                                                        ...ls,
                                                        cards: ls.cards.map((c, ci) =>
                                                          ci === cIdx && c.speakerB
                                                            ? {
                                                                ...c,
                                                                speakerB: {
                                                                  ...c.speakerB,
                                                                  arabic: e.target.value,
                                                                },
                                                              }
                                                            : c
                                                        ),
                                                      }))
                                                    }
                                                    placeholder="Speaker B Arabic"
                                                    className="w-full px-2 py-1 text-sm font-uthmani rounded border border-[var(--input)] bg-white"
                                                  />
                                                  <input
                                                    type="text"
                                                    value={card.speakerB.english}
                                                    onChange={(e) =>
                                                      updatePrimaryLesson((ls) => ({
                                                        ...ls,
                                                        cards: ls.cards.map((c, ci) =>
                                                          ci === cIdx && c.speakerB
                                                            ? {
                                                                ...c,
                                                                speakerB: {
                                                                  ...c.speakerB,
                                                                  english: e.target.value,
                                                                },
                                                              }
                                                            : c
                                                        ),
                                                      }))
                                                    }
                                                    placeholder="Speaker B English"
                                                    className="w-full px-2 py-1 text-xs rounded border border-[var(--input)] bg-white"
                                                  />
                                                </div>
                                              </div>
                                            ) : (
                                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                <input
                                                  type="text"
                                                  dir="rtl"
                                                  value={card.arabicScript || ''}
                                                  onChange={(e) =>
                                                    updatePrimaryLesson((ls) => ({
                                                      ...ls,
                                                      cards: ls.cards.map((c, ci) =>
                                                        ci === cIdx
                                                          ? {
                                                              ...c,
                                                              arabicScript: e.target.value,
                                                              speechText: e.target.value,
                                                            }
                                                          : c
                                                      ),
                                                    }))
                                                  }
                                                  placeholder="Arabic Script"
                                                  className="px-2.5 py-1.5 text-sm font-uthmani rounded-lg border border-[var(--input)]"
                                                />
                                                <input
                                                  type="text"
                                                  value={card.transliteration || ''}
                                                  onChange={(e) =>
                                                    updatePrimaryLesson((ls) => ({
                                                      ...ls,
                                                      cards: ls.cards.map((c, ci) =>
                                                        ci === cIdx
                                                          ? {
                                                              ...c,
                                                              transliteration: e.target.value,
                                                            }
                                                          : c
                                                      ),
                                                    }))
                                                  }
                                                  placeholder="Transliteration"
                                                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)]"
                                                />
                                                <input
                                                  type="text"
                                                  value={card.translation}
                                                  onChange={(e) =>
                                                    updatePrimaryLesson((ls) => ({
                                                      ...ls,
                                                      cards: ls.cards.map((c, ci) =>
                                                        ci === cIdx
                                                          ? { ...c, translation: e.target.value }
                                                          : c
                                                      ),
                                                    }))
                                                  }
                                                  placeholder="English Meaning"
                                                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)]"
                                                />
                                                <input
                                                  type="text"
                                                  value={card.phoneticTip}
                                                  onChange={(e) =>
                                                    updatePrimaryLesson((ls) => ({
                                                      ...ls,
                                                      cards: ls.cards.map((c, ci) =>
                                                        ci === cIdx
                                                          ? { ...c, phoneticTip: e.target.value }
                                                          : c
                                                      ),
                                                    }))
                                                  }
                                                  placeholder="Pronunciation & Usage Tip"
                                                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)]"
                                                />
                                              </div>
                                            )}
                                          </div>
                                        )
                                      )}
                                    </div>

                                    {/* Interactive Quiz / Sentence Drills */}
                                    <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
                                      <div className="flex items-center justify-between">
                                        <p className="text-xs font-bold text-[#8C6218] inline-flex items-center gap-1.5">
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          <span>
                                            Interactive Exercises ({primaryLesson.quiz.length})
                                          </span>
                                        </p>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updatePrimaryLesson((ls) => ({
                                              ...ls,
                                              quiz: [
                                                ...ls.quiz,
                                                {
                                                  id: `q-${Date.now().toString(36)}`,
                                                  exerciseType: 'meaning-pick',
                                                  prompt: 'Choose the correct meaning:',
                                                  arabicPrompt: '',
                                                  options: [
                                                    'Correct Answer',
                                                    'Wrong Choice 1',
                                                    'Wrong Choice 2',
                                                    'Wrong Choice 3',
                                                  ],
                                                  correctIndex: 0,
                                                  explanation: 'Explanation after answering.',
                                                },
                                              ],
                                            }))
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white border border-[#C28E2B]/50 text-[#8C6218] cursor-pointer"
                                        >
                                          <Plus className="w-3 h-3" />
                                          <span>Add Exercise</span>
                                        </button>
                                      </div>

                                      {primaryLesson.quiz.map(
                                        (qz: InteractiveQuizQuestion, qIdx: number) => (
                                          <div
                                            key={qz.id}
                                            className="rounded-lg border border-[var(--border)] bg-white p-3 space-y-2"
                                          >
                                            <div className="flex items-center justify-between text-[11px] font-bold text-[#8C6218]">
                                              <span>
                                                Exercise {qIdx + 1} (
                                                {qz.exerciseType || 'meaning-pick'})
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  updatePrimaryLesson((ls) => ({
                                                    ...ls,
                                                    quiz: ls.quiz.filter(
                                                      (_, qi) => qi !== qIdx
                                                    ),
                                                  }))
                                                }
                                                className="text-red-700 hover:underline cursor-pointer"
                                              >
                                                Remove
                                              </button>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                              <input
                                                type="text"
                                                value={qz.prompt}
                                                onChange={(e) =>
                                                  updatePrimaryLesson((ls) => ({
                                                    ...ls,
                                                    quiz: ls.quiz.map((item, qi) =>
                                                      qi === qIdx
                                                        ? { ...item, prompt: e.target.value }
                                                        : item
                                                    ),
                                                  }))
                                                }
                                                placeholder="Exercise Prompt"
                                                className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--input)]"
                                              />
                                              <input
                                                type="text"
                                                dir="rtl"
                                                value={qz.arabicPrompt || ''}
                                                onChange={(e) =>
                                                  updatePrimaryLesson((ls) => ({
                                                    ...ls,
                                                    quiz: ls.quiz.map((item, qi) =>
                                                      qi === qIdx
                                                        ? {
                                                            ...item,
                                                            arabicPrompt: e.target.value,
                                                          }
                                                        : item
                                                    ),
                                                  }))
                                                }
                                                placeholder="Arabic Prompt"
                                                className="px-2.5 py-1.5 text-sm font-uthmani rounded-lg border border-[var(--input)]"
                                              />
                                            </div>
                                            {qz.exerciseType === 'sentence-builder' ? (
                                              <input
                                                type="text"
                                                dir="rtl"
                                                value={qz.correctSentence || ''}
                                                onChange={(e) =>
                                                  updatePrimaryLesson((ls) => ({
                                                    ...ls,
                                                    quiz: ls.quiz.map((item, qi) =>
                                                      qi === qIdx
                                                        ? {
                                                            ...item,
                                                            correctSentence: e.target.value,
                                                            wordBank: e.target.value
                                                              .split(/\s+/)
                                                              .filter(Boolean)
                                                              .reverse(),
                                                          }
                                                        : item
                                                    ),
                                                  }))
                                                }
                                                placeholder="Target Arabic Sentence"
                                                className="w-full px-2.5 py-1.5 text-sm font-uthmani rounded-lg border border-[var(--input)]"
                                              />
                                            ) : (
                                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                {[0, 1, 2, 3].map((optIdx) => (
                                                  <div
                                                    key={optIdx}
                                                    className="flex items-center gap-1.5"
                                                  >
                                                    <input
                                                      type="radio"
                                                      name={`correct-${qz.id}`}
                                                      checked={qz.correctIndex === optIdx}
                                                      onChange={() =>
                                                        updatePrimaryLesson((ls) => ({
                                                          ...ls,
                                                          quiz: ls.quiz.map((item, qi) =>
                                                            qi === qIdx
                                                              ? {
                                                                  ...item,
                                                                  correctIndex: optIdx,
                                                                }
                                                              : item
                                                          ),
                                                        }))
                                                      }
                                                    />
                                                    <input
                                                      type="text"
                                                      value={qz.options[optIdx] || ''}
                                                      onChange={(e) =>
                                                        updatePrimaryLesson((ls) => ({
                                                          ...ls,
                                                          quiz: ls.quiz.map((item, qi) => {
                                                            if (qi !== qIdx) return item;
                                                            const nextOpts = [...item.options];
                                                            nextOpts[optIdx] = e.target.value;
                                                            return {
                                                              ...item,
                                                              options: nextOpts,
                                                            };
                                                          }),
                                                        }))
                                                      }
                                                      placeholder={`Option ${optIdx + 1}`}
                                                      className="flex-1 px-2 py-1 text-xs rounded-lg border border-[var(--input)]"
                                                    />
                                                  </div>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                        )
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                      </div>

                      <div className="pt-3 border-t border-[#EBD7A7] flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs text-[var(--muted-foreground)]">
                          Remember to click Save All Changes after editing levels or toggling Free/Locked access.
                        </p>
                        <button
                          type="submit"
                          disabled={isSavingInteractiveCourse}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer disabled:opacity-60"
                        >
                          {isSavingInteractiveCourse && (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          )}
                          <span>
                            {isSavingInteractiveCourse
                              ? 'Saving...'
                              : isCreatingNewInteractive
                              ? 'Publish Course'
                              : 'Save All Changes'}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}

            {/* Classes Monitor merged into Virtual Classrooms & Monitor */}

            {/* TAB: PAGES MANAGEMENT & CUSTOM PAGES */}
            {activeTab === 'pages' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                        Website Page Visibility &amp; Blur Overlay
                      </p>
                      <h2 className="text-xl font-bold text-[var(--foreground)]">
                        Manage Live, Coming Soon (Blur Mode), or Hidden Pages
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)] mt-1">
                        Pages in <strong>Coming Soon (Blur)</strong> display live blurred background content with a &ldquo;Launching Soon&rdquo; popup for public visitors, while Admin &amp; Developer Preview sessions view the full interactive page unblurred.
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#C28E2B]/50 bg-[#FFFDF7] px-4 py-3 flex items-center justify-between gap-3 shrink-0">
                      <div>
                        <p className="text-xs font-bold text-[#0F241E]">
                          Developer Preview Flag (localStorage)
                        </p>
                        <p className="text-[11px] text-[#4A6B62]">
                          Signed-in Admins auto-bypass blur; toggle this to persist preview after sign-out.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleDevPreviewFlag(!devPreviewEnabled)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap ${
                          devPreviewEnabled
                            ? 'bg-[#0B3B2E] text-white'
                            : 'bg-white border border-[var(--border)] text-[var(--foreground)]'
                        }`}
                      >
                        {devPreviewEnabled ? 'Preview Flag ON' : 'Enable Dev Preview'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {(
                      [
                        { id: 'live-courses', label: 'Live 1-on-1 Courses', route: { type: 'live-courses' as const } },
                        { id: 'self-paced', label: 'Recorded Courses', route: { type: 'self-paced' as const } },
                        { id: 'interactive', label: 'Interactive Learning App', route: { type: 'interactive' as const } },
                        { id: 'videos', label: 'Videos Library', route: { type: 'videos' as const } },
                        { id: 'ebooks', label: 'Ebooks Store', route: { type: 'ebooks' as const } },
                        { id: 'blog', label: 'Islamic Learning Blog', route: { type: 'blog' as const } },
                        { id: 'tuition', label: 'Tuition Plans', route: { type: 'home' as const } },
                        { id: 'about', label: 'About Academy', route: { type: 'about' as const } },
                        { id: 'contact', label: 'Contact Support', route: { type: 'contact' as const } },
                      ]
                    ).map((pg) => {
                      const isHidden = hiddenPages.includes(pg.id);
                      const isComingSoon = !isHidden && comingSoonPages.includes(pg.id);
                      const currentStatus: 'live' | 'coming-soon' | 'hidden' = isHidden
                        ? 'hidden'
                        : isComingSoon
                        ? 'coming-soon'
                        : 'live';
                      return (
                        <div
                          key={pg.id}
                          className={`rounded-xl border p-4 space-y-3 ${
                            isHidden
                              ? 'border-red-200 bg-red-50/50'
                              : isComingSoon
                              ? 'border-amber-300 bg-[#FFFDF7]'
                              : 'border-[#BFE0D0] bg-[#F5FAF7]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-bold text-[#0F241E]">
                              {pg.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => onNavigate(pg.route)}
                              className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer shrink-0"
                            >
                              Preview ↗
                            </button>
                          </div>

                          <div className="grid grid-cols-3 gap-1 bg-white/90 p-1 rounded-lg border border-[var(--border)]">
                            <button
                              type="button"
                              disabled={isSavingPages}
                              onClick={() => handleSetPageStatus(pg.id, 'live')}
                              className={`py-1.5 px-2 text-[11px] font-bold rounded cursor-pointer transition-colors ${
                                currentStatus === 'live'
                                  ? 'bg-[#0B3B2E] text-white'
                                  : 'text-[#4A6B62] hover:text-[#0F241E]'
                              }`}
                            >
                              Live
                            </button>
                            <button
                              type="button"
                              disabled={isSavingPages}
                              onClick={() => handleSetPageStatus(pg.id, 'coming-soon')}
                              className={`py-1.5 px-1.5 text-[11px] font-bold rounded cursor-pointer transition-colors ${
                                currentStatus === 'coming-soon'
                                  ? 'bg-[#C28E2B] text-white'
                                  : 'text-[#4A6B62] hover:text-[#0F241E]'
                              }`}
                            >
                              Coming Soon
                            </button>
                            <button
                              type="button"
                              disabled={isSavingPages}
                              onClick={() => handleSetPageStatus(pg.id, 'hidden')}
                              className={`py-1.5 px-2 text-[11px] font-bold rounded cursor-pointer transition-colors ${
                                currentStatus === 'hidden'
                                  ? 'bg-red-700 text-white'
                                  : 'text-[#4A6B62] hover:text-[#0F241E]'
                              }`}
                            >
                              Hidden
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Coming Soon Waitlist Subscribers */}
                <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                        Launch Alert Waitlist
                      </p>
                      <h3 className="text-lg font-bold text-[var(--foreground)]">
                        Coming Soon Email Subscribers ({comingSoonSubscribers.length})
                      </h3>
                    </div>
                  </div>
                  {comingSoonSubscribers.length === 0 ? (
                    <p className="text-xs text-[var(--muted-foreground)]">
                      No launch notification emails submitted yet. Visitors who enter their email in a Coming Soon modal appear here.
                    </p>
                  ) : (
                    <div className="overflow-x-auto border border-[var(--border)] rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAF9F5] border-b border-[var(--border)] text-[#4A6B62]">
                          <tr>
                            <th className="py-2.5 px-3.5 font-bold">Email</th>
                            <th className="py-2.5 px-3.5 font-bold">Requested Module</th>
                            <th className="py-2.5 px-3.5 font-bold">Scope</th>
                            <th className="py-2.5 px-3.5 font-bold">Submitted</th>
                            <th className="py-2.5 px-3.5 font-bold text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {comingSoonSubscribers.map((sub) => (
                            <tr key={sub.id} className="hover:bg-[#FAF9F5]/60">
                              <td className="py-2.5 px-3.5 font-semibold text-[#0F241E]">
                                {sub.email}
                              </td>
                              <td className="py-2.5 px-3.5">{sub.targetLabel}</td>
                              <td className="py-2.5 px-3.5 capitalize">{sub.targetType}</td>
                              <td className="py-2.5 px-3.5 tabular-nums text-[var(--muted-foreground)]">
                                {new Date(sub.createdAt).toLocaleDateString()}
                              </td>
                              <td className="py-2.5 px-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComingSoonSubscriber(sub.id)}
                                  className="text-red-700 hover:underline font-semibold cursor-pointer"
                                >
                                  Remove
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  <form
                    onSubmit={handleCreateCustomPage}
                    className="xl:col-span-5 rounded-2xl border border-[#C28E2B]/40 bg-white p-6 space-y-3"
                  >
                    <h3 className="text-lg font-bold text-[var(--foreground)]">
                      Publish New Custom Page
                    </h3>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Page Title *</label>
                      <input
                        type="text"
                        required
                        value={customPageDraft.title}
                        onChange={(e) =>
                          setCustomPageDraft({ ...customPageDraft, title: e.target.value })
                        }
                        placeholder="e.g., Ramadan Hifz Intensive 2026"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold mb-1">URL Slug</label>
                        <input
                          type="text"
                          value={customPageDraft.slug}
                          onChange={(e) =>
                            setCustomPageDraft({ ...customPageDraft, slug: e.target.value })
                          }
                          placeholder="ramadan-hifz"
                          className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Arabic Accent (Optional)
                        </label>
                        <input
                          type="text"
                          dir="rtl"
                          value={customPageDraft.arabicAccent}
                          onChange={(e) =>
                            setCustomPageDraft({
                              ...customPageDraft,
                              arabicAccent: e.target.value,
                            })
                          }
                          placeholder="بِسْمِ اللَّهِ"
                          className="w-full px-3 py-2 text-xs sm:text-sm font-uthmani rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Page Content *</label>
                      <textarea
                        rows={5}
                        required
                        value={customPageDraft.body}
                        onChange={(e) =>
                          setCustomPageDraft({ ...customPageDraft, body: e.target.value })
                        }
                        placeholder="Write paragraphs separated by blank lines..."
                        className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold mb-1">CTA Button Text</label>
                        <input
                          type="text"
                          value={customPageDraft.ctaLabel}
                          onChange={(e) =>
                            setCustomPageDraft({ ...customPageDraft, ctaLabel: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">CTA Destination</label>
                        <SearchableSelect
                          ariaLabel="Custom Page CTA Route"
                          value={customPageDraft.ctaRoute}
                          onChange={(val) =>
                            setCustomPageDraft({
                              ...customPageDraft,
                              ctaRoute: val as 'home' | 'book-trial' | 'live-courses' | 'interactive',
                            })
                          }
                          options={[
                            { value: 'book-trial', label: 'Book Free Trial (#book-trial)' },
                            { value: 'live-courses', label: 'Live Courses (#live-courses)' },
                            { value: 'interactive', label: 'Learning App (#interactive)' },
                            { value: 'home', label: 'Homepage' },
                          ]}
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={isSavingPages}
                      className="w-full py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      {isSavingPages ? 'Publishing...' : 'Create & Publish Page'}
                    </button>
                  </form>

                  <div className="xl:col-span-7 space-y-3">
                    <h3 className="text-lg font-bold text-[var(--foreground)]">
                      Custom Website Pages ({customPages.length})
                    </h3>
                    {customPages.length === 0 ? (
                      <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center text-sm text-[var(--muted-foreground)]">
                        No custom pages published yet. Create landing pages for seasonal programs or announcements on the left.
                      </div>
                    ) : (
                      customPages.map((pg) => (
                        <div
                          key={pg.id}
                          className="rounded-2xl border border-[var(--border)] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 text-xs font-semibold">
                              <span className="text-[#8C6218]">#page/{pg.slug}</span>
                              <span>·</span>
                              <span
                                className={
                                  pg.visible ? 'text-[var(--primary)]' : 'text-red-700'
                                }
                              >
                                {pg.visible ? 'Published' : 'Hidden'}
                              </span>
                            </div>
                            <h4 className="text-base font-bold text-[var(--foreground)] truncate">
                              {pg.title}
                            </h4>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onNavigate({ type: 'custom-page', slug: pg.slug })}
                              className="px-3 py-1.5 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 rounded-lg cursor-pointer"
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleCustomPageVisible(pg)}
                              className="px-3 py-1.5 text-xs font-semibold border border-[var(--border)] rounded-lg cursor-pointer"
                            >
                              {pg.visible ? 'Hide' : 'Publish'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomPage(pg.id)}
                              className="px-2.5 py-1.5 text-xs text-red-700 border border-red-200 rounded-lg cursor-pointer"
                              aria-label={`Delete ${pg.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: MANAGER, COORDINATOR & ACCOUNTANT PERMISSIONS */}
            {activeTab === 'access-control' && (
              <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                      Role-Based Staff Security
                    </p>
                    <h2 className="text-xl font-bold text-[var(--foreground)]">
                      Manager, Coordinator &amp; Accountant Portal Permissions
                    </h2>
                    <p className="text-xs text-[var(--muted-foreground)] mt-1">
                      Staff portals are separated strictly by role. Teacher salary PKR figures, invoices &amp; fee management belong exclusively to Admin &amp; Accountant portals.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setUserRoleFilter('coordinator');
                        setActiveTab('users');
                      }}
                      className="px-3.5 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl hover:bg-[var(--secondary)] cursor-pointer"
                    >
                      Manage Staff Accounts
                    </button>
                    <button
                      type="button"
                      disabled={isSavingPermissions}
                      onClick={handleSaveStaffPermissions}
                      className="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      <CheckSquare className="w-4 h-4" />
                      <span>{isSavingPermissions ? 'Saving...' : 'Save Permissions'}</span>
                    </button>
                  </div>
                </div>

                <StickyHorizontalScroll>
                  <table className="w-full min-w-[680px] text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                        <th className="py-2.5 pr-4">Capability</th>
                        <th className="py-2.5 px-3 text-center">Manager (#manager)</th>
                        <th className="py-2.5 px-3 text-center">Coordinator (#coordinator)</th>
                        <th className="py-2.5 pl-3 text-center">Accountant (#accountant)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {STAFF_PERMISSION_META.map((perm) => (
                        <tr key={perm.key}>
                          <td className="py-3 pr-4">
                            <p className="font-bold text-[var(--foreground)]">{perm.label}</p>
                            <p className="text-xs text-[var(--muted-foreground)]">
                              {perm.description}
                            </p>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <input
                              type="checkbox"
                              aria-label={`Manager: ${perm.label}`}
                              checked={Boolean(staffPermissions.manager?.[perm.key])}
                              onChange={(e) =>
                                setStaffPermissions((prev) => ({
                                  ...prev,
                                  manager: {
                                    ...prev.manager,
                                    [perm.key]: e.target.checked,
                                  },
                                }))
                              }
                              className="w-4 h-4 accent-[var(--primary)] cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-3 text-center">
                            <input
                              type="checkbox"
                              aria-label={`Coordinator: ${perm.label}`}
                              checked={Boolean(staffPermissions.coordinator?.[perm.key])}
                              onChange={(e) =>
                                setStaffPermissions((prev) => ({
                                  ...prev,
                                  coordinator: {
                                    ...prev.coordinator,
                                    [perm.key]: e.target.checked,
                                  },
                                }))
                              }
                              className="w-4 h-4 accent-[var(--primary)] cursor-pointer"
                            />
                          </td>
                          <td className="py-3 pl-3 text-center">
                            <input
                              type="checkbox"
                              aria-label={`Accountant: ${perm.label}`}
                              checked={Boolean(staffPermissions.accountant?.[perm.key])}
                              onChange={(e) =>
                                setStaffPermissions((prev) => ({
                                  ...prev,
                                  accountant: {
                                    ...(prev.accountant || DEFAULT_STAFF_PERMISSIONS.accountant),
                                    [perm.key]: e.target.checked,
                                  },
                                }))
                              }
                              className="w-4 h-4 accent-[var(--primary)] cursor-pointer"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </StickyHorizontalScroll>
              </div>
            )}

            {/* TAB: NOTIFICATIONS, SUPERVISION & MESSAGES INBOX */}
            {activeTab === 'notifications' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  <div className="xl:col-span-5 rounded-2xl border border-[var(--border)] bg-white p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
                      <h2 className="text-base font-bold text-[var(--foreground)]">
                        System Alerts ({notifications.length})
                      </h2>
                      {unreadNotificationCount > 0 && token && (
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch('/api/notifications/read', {
                              method: 'POST',
                              headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${token}`,
                              },
                              body: JSON.stringify({ markAll: true }),
                            });
                            await loadDashboard(token);
                          }}
                          className="text-xs font-bold text-[var(--primary)] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[var(--muted-foreground)] py-4 text-center">
                        No notifications yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--border)] max-h-[420px] overflow-y-auto">
                        {notifications.map((n) => {
                          const unread = !n.readByUserIds.includes('admin');
                          return (
                            <div
                              key={n.id}
                              className={`py-3 space-y-1 text-xs ${
                                unread ? 'bg-[#F5FAF7] -mx-2 px-2 rounded-lg' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[var(--foreground)]">{n.title}</span>
                                <span className="text-[10px] uppercase font-bold text-[#8C6218]">
                                  {n.category}
                                </span>
                              </div>
                              <p className="text-[var(--muted-foreground)]">{n.message}</p>
                              <div className="flex items-center justify-between text-[10px] text-[var(--muted-foreground)] tabular-nums">
                                <span>{new Date(n.createdAt).toLocaleString()}</span>
                                {n.targetTab && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveTab(
                                        (n.targetTab === 'classes'
                                          ? 'virtual-classrooms'
                                          : n.targetTab) as AdminTab
                                      )
                                    }
                                    className="font-bold text-[var(--primary)] hover:underline cursor-pointer"
                                  >
                                    Open Section →
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="xl:col-span-7 space-y-4">
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-4">
                      <h2 className="text-base font-bold text-[var(--foreground)]">
                        Parent Messages &amp; Inquiries ({parentMessages.length})
                      </h2>
                      {parentMessages.length === 0 ? (
                        <p className="text-xs text-[var(--muted-foreground)] py-4 text-center">
                          No parent portal inquiries submitted yet.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {parentMessages.map((pm) => (
                            <div
                              key={pm.id}
                              className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-xs font-bold text-[#8C6218]">
                                    {pm.parentName} ({pm.parentEmail})
                                    {pm.studentName ? ` · Student: ${pm.studentName}` : ''}
                                  </p>
                                  <h3 className="text-sm font-bold text-[var(--foreground)]">
                                    {pm.subject}
                                  </h3>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                    pm.status === 'Resolved'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : pm.status === 'Replied'
                                        ? 'bg-blue-50 text-blue-800'
                                        : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  {pm.status}
                                </span>
                              </div>

                              <p className="text-xs text-[var(--foreground)] whitespace-pre-wrap">
                                {pm.message}
                              </p>

                              {pm.replies.length > 0 && (
                                <div className="space-y-1.5 pl-3 border-l-2 border-[var(--primary)]/40">
                                  {pm.replies.map((rep) => (
                                    <div key={rep.id} className="text-xs bg-white rounded-lg p-2.5 border border-[var(--border)]">
                                      <span className="font-bold text-[var(--primary)]">
                                        {rep.senderName}
                                      </span>{' '}
                                      <span className="text-[10px] text-[var(--muted-foreground)] tabular-nums">
                                        · {new Date(rep.createdAt).toLocaleString()}
                                      </span>
                                      <p className="mt-1 text-[var(--foreground)]">{rep.body}</p>
                                    </div>
                                  ))}
                                </div>
                              )}

                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={parentReplyDrafts[pm.id] || ''}
                                  onChange={(e) =>
                                    setParentReplyDrafts((prev) => ({
                                      ...prev,
                                      [pm.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Write reply to parent portal..."
                                  className="flex-1 px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-white"
                                />
                                <button
                                  type="button"
                                  disabled={isSavingReplyId === pm.id}
                                  onClick={() => handleReplyParentMessage(pm.id, false)}
                                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap"
                                >
                                  Send Reply
                                </button>
                                {pm.status !== 'Resolved' && (
                                  <button
                                    type="button"
                                    disabled={isSavingReplyId === pm.id}
                                    onClick={() => handleReplyParentMessage(pm.id, true)}
                                    className="px-3.5 py-2 text-xs font-semibold text-[#08261E] bg-[#F5D68E] rounded-xl cursor-pointer whitespace-nowrap"
                                  >
                                    Resolve
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Staff Supervision & Duty Reminders + Direct Teacher-Student-Parent Chat Oversight */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  <div className="xl:col-span-6 rounded-2xl border border-[#C28E2B]/40 bg-white p-5 space-y-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                        Academic Accountability &amp; Presence
                      </p>
                      <h3 className="text-base font-bold text-[var(--foreground)]">
                        Send Official Duty Reminder to Teacher / Staff
                      </h3>
                    </div>
                    <form onSubmit={handleSendAdminSupervisionReminder} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold mb-1">Staff Member</label>
                          <SearchableSelect
                            ariaLabel="Select Staff Member for Duty Reminder"
                            value={dutyReminderDraft.recipientId}
                            onChange={(val) =>
                              setDutyReminderDraft((prev) => ({ ...prev, recipientId: val }))
                            }
                            searchPlaceholder="Search teacher, coordinator, manager..."
                            options={[
                              { value: '', label: '-- Select Staff Member --' },
                              ...portalUsers
                                .filter(
                                  (u) =>
                                    u.role === 'teacher' ||
                                    u.role === 'coordinator' ||
                                    u.role === 'manager' ||
                                    u.role === 'accountant'
                                )
                                .map((u) => ({
                                  value: u.id,
                                  label: `${u.fullName} (${u.role})`,
                                  badge: isUserOnline(u.lastSeenAt) ? 'Online' : 'Offline',
                                })),
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Reminder Category</label>
                          <select
                            value={dutyReminderDraft.category}
                            onChange={(e) =>
                              setDutyReminderDraft((prev) => ({
                                ...prev,
                                category: e.target.value as
                                  | 'attendance'
                                  | 'homework'
                                  | 'online-presence'
                                  | 'general',
                              }))
                            }
                            className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                          >
                            <option value="attendance">Missed Attendance</option>
                            <option value="homework">Pending Homework</option>
                            <option value="online-presence">Portal Online Presence</option>
                            <option value="general">General Supervision</option>
                          </select>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        required
                        value={dutyReminderDraft.message}
                        onChange={(e) =>
                          setDutyReminderDraft((prev) => ({ ...prev, message: e.target.value }))
                        }
                        placeholder="Write clear duty reminder (e.g., Please submit yesterday's Quran Tajweed attendance logs)..."
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                      <button
                        type="submit"
                        disabled={dutyReminderDraft.isSending || !dutyReminderDraft.recipientId}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {dutyReminderDraft.isSending ? 'Dispatching...' : 'Send Duty Reminder'}
                        </span>
                      </button>
                    </form>

                    {supervisionReminders.length > 0 && (
                      <div className="pt-3 border-t border-[var(--border)] space-y-2 max-h-60 overflow-y-auto">
                        <p className="text-xs font-bold text-[var(--muted-foreground)]">
                          Dispatched Duty Reminders ({supervisionReminders.length})
                        </p>
                        {supervisionReminders.slice(0, 15).map((sr) => (
                          <div
                            key={sr.id}
                            className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#8C6218]">
                                To: {sr.recipientName || sr.targetUserName} ({sr.recipientRole || sr.targetRole})
                              </span>
                              <span className="text-[10px] uppercase font-bold text-[var(--primary)]">
                                {sr.category}
                              </span>
                            </div>
                            <p className="text-[var(--foreground)]">{sr.message}</p>
                            <p className="text-[10px] text-[var(--muted-foreground)] tabular-nums">
                              By {sr.senderName} · {new Date(sr.createdAt).toLocaleString()}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="xl:col-span-6 rounded-2xl border border-[var(--border)] bg-white p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                          Full Oversight &amp; Direct Messaging
                        </p>
                        <h3 className="text-base font-bold text-[var(--foreground)]">
                          Teacher ↔ Student / Parent / Staff Messages ({directMessages.length})
                        </h3>
                      </div>
                    </div>

                    <form
                      onSubmit={handleSendAdminDirectMessage}
                      className="rounded-xl border border-[#C28E2B]/35 bg-[#FFFDF7] p-3.5 space-y-2.5"
                    >
                      <p className="text-xs font-bold text-[#8C6218]">
                        Send Direct Message as Administrator
                      </p>
                      <SearchableSelect
                        ariaLabel="Admin Direct Message Recipient"
                        value={adminDmRecipientId}
                        onChange={setAdminDmRecipientId}
                        searchPlaceholder="Search teacher, coordinator, manager, student, parent..."
                        options={[
                          { value: '', label: '-- Select Recipient --' },
                          ...portalUsers
                            .filter((u) => u.active)
                            .map((u) => ({
                              value: u.id,
                              label: `${u.fullName} (${u.role})`,
                              sublabel: u.email,
                            })),
                        ]}
                      />
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={adminDmBody}
                          onChange={(e) => setAdminDmBody(e.target.value)}
                          placeholder="Write message to teacher, coordinator, manager, or family..."
                          className="flex-1 px-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-white"
                        />
                        <button
                          type="submit"
                          disabled={
                            isSendingAdminDm || !adminDmRecipientId || !adminDmBody.trim()
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isSendingAdminDm ? 'Sending...' : 'Send Message'}</span>
                        </button>
                      </div>
                    </form>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="search"
                        value={dmSearchQuery}
                        onChange={(e) => setDmSearchQuery(e.target.value)}
                        placeholder="Search by teacher, student, parent, or message..."
                        className="flex-1 min-w-[180px] px-3 py-1.5 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                      />
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'staff', label: 'Teachers ↔ Staff' },
                            { id: 'families', label: 'Teachers ↔ Families' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setDmRoleFilter(f.id)}
                            className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer whitespace-nowrap ${
                              dmRoleFilter === f.id
                                ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                                : 'bg-white text-[var(--foreground)] border-[var(--border)]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {(() => {
                      const q = dmSearchQuery.trim().toLowerCase();
                      const staffRoles = new Set([
                        'admin',
                        'manager',
                        'coordinator',
                        'accountant',
                      ]);
                      const filteredDms = directMessages.filter((dm) => {
                        const involvesStaff =
                          staffRoles.has(dm.senderRole) || staffRoles.has(dm.recipientRole);
                        if (dmRoleFilter === 'staff' && !involvesStaff) return false;
                        if (dmRoleFilter === 'families' && involvesStaff) return false;
                        if (!q) return true;
                        return (
                          dm.senderName.toLowerCase().includes(q) ||
                          dm.recipientName.toLowerCase().includes(q) ||
                          (dm.studentName || '').toLowerCase().includes(q) ||
                          dm.body.toLowerCase().includes(q)
                        );
                      });
                      if (filteredDms.length === 0) {
                        return (
                          <p className="text-xs text-[var(--muted-foreground)] py-4 text-center">
                            No direct messages match the current filter.
                          </p>
                        );
                      }
                      return (
                        <div className="divide-y divide-[var(--border)] max-h-[380px] overflow-y-auto">
                          {filteredDms.slice(0, 80).map((dm) => (
                            <div key={dm.id} className="py-2.5 text-xs space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[var(--primary)]">
                                  {dm.senderName} ({dm.senderRole}) → {dm.recipientName} (
                                  {dm.recipientRole})
                                </span>
                                <span className="text-[10px] text-[var(--muted-foreground)] tabular-nums">
                                  {new Date(dm.createdAt).toLocaleString()}
                                </span>
                              </div>
                              {dm.studentName && (
                                <p className="text-[10px] font-semibold text-[#8C6218]">
                                  Student Context: {dm.studentName}
                                </p>
                              )}
                              <p className="text-[var(--foreground)] whitespace-pre-wrap">
                                {dm.body}
                              </p>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: VIRTUAL CLASSROOMS & LIVE CLASSES MONITOR */}
            {activeTab === 'virtual-classrooms' && (() => {
              const vq = virtualRoomSearch.trim().toLowerCase();
              const matchingStudents = studentsList.filter(
                (st) =>
                  !vq ||
                  st.fullName.toLowerCase().includes(vq) ||
                  st.email.toLowerCase().includes(vq) ||
                  (st.permanentMeetingCode || '').toLowerCase().includes(vq) ||
                  (st.courseTitle || '').toLowerCase().includes(vq)
              );

              const todayIso = new Date().toISOString().slice(0, 10);
              const tomorrowIso = addDaysToIso(todayIso, 1);
              const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
              const parsedDate = new Date(`${monitorDate}T12:00:00Z`);
              const dayShort = weekdayNames[parsedDate.getUTCDay()] || 'Mon';
              const monitorDateLabel = formatReadableDateLabel(monitorDate);
              const daySchedules = schedules.filter(
                (s) =>
                  s.active &&
                  s.daysOfWeek.includes(dayShort) &&
                  (monitorTeacherId === 'all' || s.teacherId === monitorTeacherId)
              );
              const dayMakeups = makeUpClasses.filter(
                (m) =>
                  m.makeUpDate === monitorDate &&
                  m.status !== 'Cancelled' &&
                  m.approvalStatus !== 'Declined' &&
                  (monitorTeacherId === 'all' || m.teacherId === monitorTeacherId)
              );

              const monitorRows = [
                ...daySchedules.map((sch) => {
                  const matchedLog = lessonLogs.find(
                    (l) => l.studentId === sch.studentId && l.date === monitorDate
                  );
                  const stUser = studentsList.find((s) => s.id === sch.studentId);
                  const tUser = teachersList.find((t) => t.id === sch.teacherId);
                  const teacherTz =
                    sch.teacherTimezoneLabel ||
                    tUser?.timezone ||
                    'Asia/Karachi (PKT UTC+05:00)';
                  const teacherConv = convertClassWallTimeBetweenTimezones(
                    monitorDate,
                    sch.timeSlot,
                    sch.timezoneLabel,
                    teacherTz
                  );
                  const liveNow =
                    monitorDate === todayIso &&
                    isClassLiveNow(
                      sch.timeSlot,
                      sch.durationMinutes,
                      sch.daysOfWeek,
                      sch.timezoneLabel
                    );
                  return {
                    id: sch.id,
                    type: 'regular' as const,
                    studentId: sch.studentId,
                    studentObj: stUser,
                    teacherOnline: isUserOnline(tUser?.lastSeenAt),
                    liveNow,
                    studentName: sch.studentName,
                    teacherName: sch.teacherName,
                    courseTitle: sch.courseTitle,
                    timeSlot: sch.timeSlot,
                    studentDateLabel: monitorDateLabel,
                    studentWeekday: dayShort,
                    timezoneLabel: sch.timezoneLabel,
                    teacherTimeSlot: teacherConv.targetTimeSlot,
                    teacherDateLabel: formatReadableDateLabel(teacherConv.targetDateIso),
                    teacherWeekday: teacherConv.targetWeekdayShort,
                    teacherTzLabel: teacherTz,
                    durationMinutes: sch.durationMinutes,
                    loggedDurationMinutes: matchedLog?.durationMinutes,
                    loggedWithTeacherMinutes: matchedLog?.withTeacherMinutes,
                    attendanceLabel: matchedLog?.attendance,
                    meetingLink: sch.meetingLink,
                    completed: Boolean(matchedLog),
                    isSubstitute: false,
                    approvalStatus: undefined as 'Pending Approval' | 'Approved' | 'Declined' | undefined,
                    proposedOffsetMinutes: undefined as number | undefined,
                  };
                }),
                ...dayMakeups.map((mk) => {
                  const matchedLog = lessonLogs.find(
                    (l) => l.studentId === mk.studentId && l.date === monitorDate
                  );
                  const stUser = studentsList.find((s) => s.id === mk.studentId);
                  const tUser = teachersList.find((t) => t.id === mk.teacherId);
                  const studentTz = mk.studentTimezoneLabel || stUser?.timezone || 'UTC+00:00';
                  const teacherTz = mk.teacherTimezoneLabel || tUser?.timezone || 'Asia/Karachi (PKT UTC+05:00)';
                  const teacherConv = convertClassWallTimeBetweenTimezones(
                    mk.makeUpDate,
                    mk.timeSlot,
                    studentTz,
                    teacherTz
                  );
                  return {
                    id: mk.id,
                    type: 'makeup' as const,
                    studentId: mk.studentId,
                    studentObj: stUser,
                    teacherOnline: isUserOnline(tUser?.lastSeenAt),
                    liveNow:
                      monitorDate === todayIso &&
                      mk.approvalStatus !== 'Pending Approval' &&
                      isClassLiveNow(
                        mk.timeSlot,
                        mk.durationMinutes,
                        [dayShort],
                        studentTz
                      ),
                    studentName: mk.studentName,
                    teacherName: mk.teacherName,
                    courseTitle: `${mk.courseTitle} (${mk.isSubstitute ? `Substitute for ${mk.originalTeacherName || 'Regular Teacher'}` : `Make-Up for ${mk.originalDate}`})`,
                    timeSlot: mk.timeSlot,
                    studentDateLabel: formatReadableDateLabel(mk.makeUpDate),
                    studentWeekday: dayShort,
                    timezoneLabel: studentTz,
                    teacherTimeSlot: mk.teacherTimeSlot || teacherConv.targetTimeSlot,
                    teacherDateLabel: formatReadableDateLabel(mk.teacherDateIso || teacherConv.targetDateIso),
                    teacherWeekday: teacherConv.targetWeekdayShort,
                    teacherTzLabel: teacherTz,
                    durationMinutes: mk.durationMinutes,
                    loggedDurationMinutes: matchedLog?.durationMinutes,
                    loggedWithTeacherMinutes: matchedLog?.withTeacherMinutes,
                    attendanceLabel: matchedLog?.attendance,
                    meetingLink: mk.meetingLink,
                    completed: Boolean(matchedLog),
                    isSubstitute: Boolean(mk.isSubstitute),
                    approvalStatus: mk.approvalStatus,
                    proposedOffsetMinutes: mk.proposedOffsetMinutes,
                  };
                }),
              ].filter((r) => {
                if (monitorStatus === 'completed') return r.completed;
                if (monitorStatus === 'pending') return !r.completed;
                if (monitorStatus === 'makeup') return r.type === 'makeup';
                return true;
              });

              const teachersWithOpenRooms = teachersList.filter(
                (t) => t.allowPersonalMeetingLink !== false && t.personalMeetingCode
              );

              return (
                <div className="space-y-4">
                  {/* Dedicated AI Translation & Training Quick Access */}
                  <div className="rounded-2xl border border-[#C28E2B]/40 bg-[#FFFDF7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-xl bg-[#0B3B2E] text-[#F5D68E] shrink-0">
                        <Languages className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-[#0B3B2E]">
                          Live 1-on-1 AI Translation &amp; Voice Training Studio
                        </h3>
                        <p className="text-xs text-slate-600">
                          Train the AI via voice/text on Arabic &amp; Tajweed lock rules, test Teacher ↔ Student translations, and manage protected terms in its dedicated section.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('live-translation')}
                      className="px-4 py-2 rounded-xl bg-[#0B3B2E] hover:bg-[#082D23] text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      Open AI Translation &amp; Training
                    </button>
                  </div>

                  {/* Real-time Voice Translation & Voice Blueprint Oversight */}
                  {token && <TranslationAuditOverviewCard authToken={token} />}

                  {/* Section 1: Live Virtual Classrooms */}
                  {liveRooms.length > 0 && (
                    <div id="admin-vc-live" className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/40 p-5 space-y-3 scroll-mt-16">
                      <button
                        type="button"
                        onClick={() =>
                          setVcSectionsOpen((prev) => ({ ...prev, live: !prev.live }))
                        }
                        className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
                          <div>
                            <h2 className="text-base font-bold text-emerald-950">
                              Live Virtual Classrooms Active Right Now ({liveRooms.length})
                            </h2>
                            <p className="text-[11px] text-emerald-800">
                              Real-time rooms with active participants &amp; automatic attendance logging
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
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard
                                      ?.writeText(buildShareableClassroomUrl(lr.roomCode))
                                      .catch(() => {});
                                    setStatusBanner(`Copied classroom link (${lr.roomCode}).`);
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] rounded-lg cursor-pointer whitespace-nowrap"
                                >
                                  Copy
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onNavigate({ type: 'classroom', roomCode: lr.roomCode })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer whitespace-nowrap"
                                >
                                  <Video className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Monitor Live</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Section 2: Meeting Link Generator (Collapsible) */}
                  <div id="admin-vc-generator" className="rounded-2xl border border-[#C28E2B]/40 bg-white p-5 sm:p-6 space-y-4 shadow-xs scroll-mt-16">
                    <div className="flex flex-wrap items-center justify-between gap-3">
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
                          <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                            Alfurqan Live Studio Engine
                          </p>
                          <h2 className="text-lg sm:text-xl font-bold text-[var(--foreground)]">
                            Generate New Virtual Meeting Link
                          </h2>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onNavigate({ type: 'classroom' })}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <Video className="w-4 h-4" aria-hidden="true" />
                        <span>Open Live Studio</span>
                      </button>
                    </div>

                    {vcSectionsOpen.generator && (
                      <form onSubmit={handleCreateAdminVirtualRoom} className="space-y-4 pt-2 border-t border-[var(--border)]">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              Meeting / Classroom Title
                            </label>
                            <input
                              type="text"
                              value={newVirtualRoomTitle}
                              onChange={(e) => setNewVirtualRoomTitle(e.target.value)}
                              placeholder="e.g., Tajweed Assessment · Parent Review"
                              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              Link Student (optional)
                            </label>
                            <SearchableSelect
                              value={newVirtualRoomStudentId}
                              onChange={setNewVirtualRoomStudentId}
                              options={[
                                { value: '', label: 'General / Standalone Meeting' },
                                ...studentsList.map((st) => ({ value: st.id, label: st.fullName })),
                              ]}
                              searchPlaceholder="Choose student..."
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              Assign Teacher (optional)
                            </label>
                            <SearchableSelect
                              value={newVirtualRoomTeacherId}
                              onChange={setNewVirtualRoomTeacherId}
                              options={[
                                { value: '', label: 'Any Teacher / Admin Host' },
                                ...teachersList.map((t) => ({ value: t.id, label: t.fullName })),
                              ]}
                              searchPlaceholder="Choose teacher..."
                            />
                          </div>
                        </div>
                        <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[var(--border)] bg-[var(--background)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newVirtualRoomAllowDirectGuestJoin}
                            onChange={(e) => setNewVirtualRoomAllowDirectGuestJoin(e.target.checked)}
                            className="mt-0.5 w-4 h-4 accent-[#0B3B2E] cursor-pointer"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[var(--foreground)]">
                              Open Direct Link (No Academy Account Required)
                            </p>
                            <p className="text-[11px] text-[var(--muted-foreground)]">
                              Anyone who receives this link can open it directly, enter their name, and join as a Guest or Student without logging into an account.
                            </p>
                          </div>
                        </label>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <p className="text-xs text-[var(--muted-foreground)]">
                            Attendance &amp; actual duration log automatically when teachers and students join Alfurqan Studio.
                          </p>
                          <button
                            type="submit"
                            disabled={isCreatingVirtualRoom}
                            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {isCreatingVirtualRoom
                                ? 'Generating...'
                                : 'Generate Meeting Room Link'}
                            </span>
                          </button>
                        </div>

                        {lastGeneratedVirtualRoom && (
                          <div className="rounded-xl border border-[#C28E2B]/50 bg-[#FFFDF7] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6218]">
                                Meeting Link Ready · {lastGeneratedVirtualRoom.title}
                                {lastGeneratedVirtualRoom.allowDirectGuestJoin
                                  ? ' · Open Guest Access (No Login)'
                                  : ''}
                              </p>
                              <p className="text-xs font-mono text-[var(--foreground)] truncate">
                                {buildShareableClassroomUrl(lastGeneratedVirtualRoom.roomCode)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard
                                    ?.writeText(
                                      buildShareableClassroomUrl(lastGeneratedVirtualRoom.roomCode)
                                    )
                                    .catch(() => {});
                                  setStatusBanner(
                                    `Copied new meeting link (${lastGeneratedVirtualRoom.roomCode}).`
                                  );
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] rounded-lg cursor-pointer whitespace-nowrap"
                              >
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Copy Link</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigate({
                                    type: 'classroom',
                                    roomCode: lastGeneratedVirtualRoom.roomCode,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer whitespace-nowrap"
                              >
                                <Video className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Launch Meeting</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </form>
                    )}
                  </div>

                  {/* Section 3: Merged Schedule & Live Classes Monitor (Collapsible) */}
                  <div id="admin-vc-monitor" className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-4 scroll-mt-16">
                    <div className="flex flex-wrap items-center justify-between gap-3">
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
                          <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                            Live &amp; Scheduled Oversight ({dayShort} · {monitorDateLabel}) · {monitorRows.length} Sessions
                          </p>
                          <h2 className="text-lg sm:text-xl font-bold text-[var(--foreground)]">
                            Virtual Classes Monitor &amp; Attendance Duration Tracker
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
                          <div className="w-full sm:w-48">
                            <SearchableSelect
                              ariaLabel="Filter by Teacher"
                              value={monitorTeacherId}
                              onChange={setMonitorTeacherId}
                              searchPlaceholder="Search teacher..."
                              options={[
                                { value: 'all', label: 'All Teachers' },
                                ...teachersList.map((t) => ({
                                  value: t.id,
                                  label: t.fullName,
                                })),
                              ]}
                            />
                          </div>
                          <div className="w-full sm:w-40">
                            <SearchableSelect
                              ariaLabel="Filter Class Status"
                              value={monitorStatus}
                              onChange={(val) =>
                                setMonitorStatus(
                                  val as 'all' | 'completed' | 'pending' | 'makeup'
                                )
                              }
                              searchPlaceholder="Status..."
                              options={[
                                { value: 'all', label: 'All Sessions' },
                                { value: 'completed', label: 'Completed ✓' },
                                { value: 'pending', label: 'Upcoming / Scheduled' },
                                { value: 'makeup', label: 'Make-Up & Substitute' },
                              ]}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {vcSectionsOpen.monitor && (
                      monitorRows.length === 0 ? (
                        <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-8 text-center text-sm text-[var(--muted-foreground)]">
                          No live or make-up classes found for {monitorDate} ({dayShort}).
                        </div>
                      ) : (
                        <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-xl overflow-hidden">
                          {monitorRows.map((row) => (
                            <div
                              key={`${row.type}-${row.id}`}
                              className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white"
                            >
                              <div className="space-y-2 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  {row.liveNow ? (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-[10px]">
                                      LIVE
                                    </span>
                                  ) : row.completed ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px] tabular-nums">
                                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                      Completed · {row.loggedDurationMinutes || row.durationMinutes}m
                                      {row.loggedWithTeacherMinutes
                                        ? ` (${row.loggedWithTeacherMinutes}m w/ Teacher)`
                                        : ''}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-orange-100 text-orange-900 border border-orange-300 font-bold text-[10px]">
                                      Upcoming · {row.durationMinutes}m
                                    </span>
                                  )}

                                  {row.type === 'makeup' && (
                                    <span className="px-2 py-0.5 rounded bg-[#FFF5DF] text-[#8C6218] border border-[#C28E2B]/40 font-bold text-[10px]">
                                      {row.isSubstitute ? 'AUTO SUBSTITUTE' : 'MAKE-UP'}
                                    </span>
                                  )}

                                  {row.isSubstitute && row.approvalStatus === 'Pending Approval' && (
                                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[10px]">
                                      Awaiting Student/Parent Approval
                                    </span>
                                  )}
                                  {row.isSubstitute && row.approvalStatus === 'Approved' && (
                                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px]">
                                      Approved
                                    </span>
                                  )}
                                  {typeof row.proposedOffsetMinutes === 'number' && row.proposedOffsetMinutes !== 0 && (
                                    <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 font-semibold text-[10px] tabular-nums">
                                      {row.proposedOffsetMinutes > 0
                                        ? `+${row.proposedOffsetMinutes}`
                                        : row.proposedOffsetMinutes}
                                      m window shift
                                    </span>
                                  )}

                                  {row.completed && row.attendanceLabel && (
                                    <span className="text-[11px] font-semibold text-emerald-800">
                                      Auto-Status: {row.attendanceLabel}
                                    </span>
                                  )}
                                </div>

                                {/* Dual Highlighted Teacher & Student Time/Date/Day Box */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <div className="rounded-xl border border-[#C28E2B]/50 bg-[#FFFDF6] px-3 py-2">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C6218]">
                                      Teacher Time
                                    </p>
                                    <p className="text-sm font-extrabold text-[#08261E] tabular-nums">
                                      {row.teacherTimeSlot}
                                      <span className="text-xs font-semibold text-[#8C6218] ml-1.5">
                                        · {row.teacherWeekday}, {row.teacherDateLabel}
                                      </span>
                                    </p>
                                    <p className="text-[10px] text-[var(--muted-foreground)] break-words">
                                      {row.teacherTzLabel}
                                    </p>
                                  </div>

                                  <div className="rounded-xl border border-[var(--primary)]/30 bg-[#F3FAF7] px-3 py-2">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
                                      Student Time
                                    </p>
                                    <p className="text-sm font-extrabold text-[#08261E] tabular-nums">
                                      {row.timeSlot}
                                      <span className="text-xs font-semibold text-[var(--primary)] ml-1.5">
                                        · {row.studentWeekday}, {row.studentDateLabel}
                                      </span>
                                    </p>
                                    <p className="text-[10px] text-[var(--muted-foreground)] break-words">
                                      {row.timezoneLabel}
                                    </p>
                                  </div>
                                </div>

                                <p className="text-sm font-bold text-[var(--foreground)] flex flex-wrap items-center gap-1.5">
                                  {row.studentObj ? (
                                    <button
                                      type="button"
                                      onClick={() => setStudentRecordModalUser(row.studentObj!)}
                                      className="text-[var(--primary)] hover:underline cursor-pointer"
                                    >
                                      {row.studentName}
                                    </button>
                                  ) : (
                                    <span>{row.studentName}</span>
                                  )}
                                  <span>↔</span>
                                  {row.teacherOnline && (
                                    <span
                                      title="Teacher Online"
                                      className="inline-block w-2 h-2 rounded-full bg-emerald-500"
                                    />
                                  )}
                                  <span>{row.teacherName}</span>
                                  <span className="text-xs font-medium text-[var(--muted-foreground)]">
                                    · {row.courseTitle}
                                  </span>
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {(() => {
                                  const resolvedRowHref = resolveClassroomHref(
                                    row.meetingLink,
                                    row.studentObj?.permanentMeetingCode
                                  );
                                  if (!resolvedRowHref) return null;
                                  if (resolvedRowHref.startsWith('#classroom/')) {
                                    const rc = resolvedRowHref.slice('#classroom/'.length);
                                    return (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onNavigate({ type: 'classroom', roomCode: rc })
                                        }
                                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap"
                                      >
                                        <Video className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Monitor Room</span>
                                      </button>
                                    );
                                  }
                                  return (
                                    <a
                                      href={resolvedRowHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-3 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl whitespace-nowrap"
                                    >
                                      Join Room
                                    </a>
                                  );
                                })()}
                              </div>
                            </div>
                          ))}
                        </div>
                      )
                    )}
                  </div>

                  {/* Section 4: Teachers Personal Open Rooms (Collapsible) */}
                  {teachersWithOpenRooms.length > 0 && (
                    <div id="admin-vc-teacherRooms" className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4 scroll-mt-16">
                      <button
                        type="button"
                        onClick={() =>
                          setVcSectionsOpen((prev) => ({
                            ...prev,
                            teacherRooms: !prev.teacherRooms,
                          }))
                        }
                        className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#8C6218]">
                            Controlled per Teacher via Edit User Permissions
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
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard
                                      ?.writeText(
                                        buildShareableClassroomUrl(t.personalMeetingCode!)
                                      )
                                      .catch(() => {});
                                    setStatusBanner(`Copied personal open room for ${t.fullName}.`);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] rounded-lg cursor-pointer whitespace-nowrap"
                                >
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Copy Link</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onNavigate({
                                      type: 'classroom',
                                      roomCode: t.personalMeetingCode!,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer whitespace-nowrap"
                                >
                                  <Video className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Monitor Open Room</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Section 5: Custom Rooms (Collapsible) */}
                  {virtualRooms.length > 0 && (
                    <div id="admin-vc-customRooms" className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4 scroll-mt-16">
                      <button
                        type="button"
                        onClick={() =>
                          setVcSectionsOpen((prev) => ({
                            ...prev,
                            customRooms: !prev.customRooms,
                          }))
                        }
                        className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#8C6218]">
                            Admin &amp; Staff Instant Meetings
                          </p>
                          <h2 className="text-lg font-bold text-[var(--foreground)]">
                            Created Custom Meeting Rooms ({virtualRooms.length})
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
                                  {room.allowDirectGuestJoin
                                    ? ' · Open Link (No Account Needed)'
                                    : ''}
                                  {room.studentName ? ` · Student: ${room.studentName}` : ''}
                                  {room.teacherName ? ` · Teacher: ${room.teacherName}` : ''}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard
                                      ?.writeText(buildShareableClassroomUrl(room.roomCode))
                                      .catch(() => {});
                                    setStatusBanner(`Copied meeting link (${room.roomCode}).`);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] rounded-lg cursor-pointer whitespace-nowrap"
                                >
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Copy Link</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onNavigate({ type: 'classroom', roomCode: room.roomCode })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer whitespace-nowrap"
                                >
                                  <Video className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Join Room</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteAdminVirtualRoom(room.id)}
                                  className="p-1.5 text-red-700 border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                                  aria-label={`Delete room ${room.title}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Section 6: Student Permanent Classroom Links (Collapsible) */}
                  <div id="admin-vc-studentLinks" className="rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6 space-y-4 scroll-mt-16">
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
                            Auto-Generated at Student Account Creation (Trial → Regular)
                          </p>
                          <h2 className="text-lg font-bold text-[var(--foreground)]">
                            Student Permanent Classroom Links Directory ({matchingStudents.length})
                          </h2>
                        </div>
                      </button>

                      {vcSectionsOpen.studentLinks && (
                        <input
                          type="search"
                          value={virtualRoomSearch}
                          onChange={(e) => setVirtualRoomSearch(e.target.value)}
                          placeholder="Search student or room code..."
                          className="w-full sm:w-64 px-3.5 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)]"
                        />
                      )}
                    </div>

                    {vcSectionsOpen.studentLinks && (
                      <div className="divide-y divide-[var(--border)] pt-2 border-t border-[var(--border)]">
                        {matchingStudents.map((st) => {
                          const rc = st.permanentMeetingCode;
                          const stTeacher = teachersList.find((t) => t.id === st.assignedTeacherId);
                          return (
                            <div
                              key={st.id}
                              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-bold text-[var(--foreground)]">
                                    {st.fullName}
                                  </p>
                                  <span className="text-xs font-semibold text-[var(--primary)]">
                                    · {st.courseTitle || '1-on-1 Quran'}
                                  </span>
                                  {stTeacher && (
                                    <span className="text-xs text-[var(--muted-foreground)]">
                                      · Teacher: {stTeacher.fullName}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[var(--muted-foreground)] font-mono break-all">
                                  {rc ? buildShareableClassroomUrl(rc) : 'Pending room code'}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {rc && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard
                                          ?.writeText(buildShareableClassroomUrl(rc))
                                          .catch(() => {});
                                        setStatusBanner(
                                          `Copied permanent link for ${st.fullName}.`
                                        );
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] rounded-lg cursor-pointer whitespace-nowrap"
                                    >
                                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Copy Link</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onNavigate({ type: 'classroom', roomCode: rc })
                                      }
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer whitespace-nowrap"
                                    >
                                      <Video className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Join &amp; Monitor</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {activeTab === 'live-translation' && token && (
              <AdminTranslationTrainingHub
                authToken={token}
                onStatusMessage={(msg) => setStatusBanner(msg)}
              />
            )}
          </>
        )}
            </PortalWorkspaceLayout>
          );
        })()}
      </div>

      {/* GLOBAL IN-PLACE POPUP MODALS (Accessible from any Admin tab without switching sections) */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSavePortalUser}
            className="w-full max-w-3xl my-2 sm:my-6 rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-8 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
              <div>
                <p className="text-xs font-semibold text-[#8C6218] uppercase">
                  {editingUser.role} Portal Account
                </p>
                <h2 className="text-xl font-bold text-[var(--foreground)]">
                  {editingUser.id
                    ? `Edit ${editingUser.fullName}`
                    : `Create New ${
                        editingUser.role.charAt(0).toUpperCase() + editingUser.role.slice(1)
                      } Account`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                aria-label="Close popup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editingUser.fullName}
                  onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                  Portal Login Email
                </label>
                <input
                  type="email"
                  required
                  value={editingUser.email}
                  onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                  WhatsApp / Phone (Optional)
                </label>
                <input
                  type="text"
                  value={editingUser.phone}
                  onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                  placeholder="+1 555-..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>
              <div className="sm:col-span-2">
                <CountryTimezoneFields
                  country={editingUser.country}
                  timezone={editingUser.timezone}
                  onChange={({ country, timezone }) =>
                    setEditingUser({
                      ...editingUser,
                      country,
                      timezone,
                      countryOrTimezone: `${country} · ${timezone}`,
                    })
                  }
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                  {editingUser.id
                    ? 'Reset Password (leave blank to keep current)'
                    : 'Portal Password (min 6 characters)'}
                </label>
                <input
                  type="password"
                  required={!editingUser.id}
                  minLength={editingUser.id ? undefined : 6}
                  value={editingUser.password}
                  onChange={(e) => setEditingUser({ ...editingUser, password: e.target.value })}
                  placeholder={
                    editingUser.id ? 'Enter new password to reset' : 'Create login password'
                  }
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>

              <div className="flex items-center gap-3 pt-6">
                <input
                  id="portal-user-active"
                  type="checkbox"
                  checked={editingUser.active}
                  onChange={(e) => setEditingUser({ ...editingUser, active: e.target.checked })}
                  className="w-4 h-4 accent-[var(--primary)]"
                />
                <label
                  htmlFor="portal-user-active"
                  className="text-sm font-medium text-[var(--foreground)]"
                >
                  Account Active (uncheck to temporarily pause access)
                </label>
              </div>

              {editingUser.role === 'teacher' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Teaching Specialty
                    </label>
                    <input
                      type="text"
                      value={editingUser.specialty}
                      onChange={(e) =>
                        setEditingUser({ ...editingUser, specialty: e.target.value })
                      }
                      placeholder="e.g., Hifz & Tajweed Specialist"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Hourly Rate (PKR/hr · Admin &amp; Accountant Only)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={editingUser.hourlyRatePkr}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          hourlyRatePkr: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                    />
                    <p className="text-[11px] text-[var(--muted-foreground)] mt-1">
                      6 hrs/week (~24 hrs/mo) at Rs. 1,000/hr = Rs. 24,000/month. Hidden from teacher portal.
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Assigned Supervisor Coordinator
                    </label>
                    <SearchableSelect
                      ariaLabel="Teacher Assigned Coordinator"
                      value={editingUser.assignedCoordinatorId}
                      onChange={(val) =>
                        setEditingUser({ ...editingUser, assignedCoordinatorId: val })
                      }
                      searchPlaceholder="Search coordinator..."
                      options={[
                        { value: '', label: '-- No Coordinator Assigned --' },
                        ...coordinatorsList.map((c) => ({
                          value: c.id,
                          label: c.fullName,
                          sublabel: c.email,
                        })),
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Default Classroom Link (https://)
                    </label>
                    <input
                      type="url"
                      value={editingUser.defaultMeetingLink}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          defaultMeetingLink: e.target.value,
                        })
                      }
                      placeholder="https://zoom.us/j/..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-2.5 pt-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                      Teacher Classroom &amp; Schedule Permissions
                    </p>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        id="teacher-allow-open-room"
                        type="checkbox"
                        checked={editingUser.allowPersonalMeetingLink}
                        onChange={(e) =>
                          setEditingUser({
                            ...editingUser,
                            allowPersonalMeetingLink: e.target.checked,
                          })
                        }
                        className="mt-0.5 w-4 h-4 accent-[var(--primary)]"
                      />
                      <span className="text-sm font-medium text-[var(--foreground)]">
                        Allow Teacher Personal Open Meeting Room Link (instant open-room sessions)
                      </span>
                    </label>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        id="teacher-allow-makeup-shift"
                        type="checkbox"
                        checked={editingUser.allowScheduleMakeUpShift}
                        onChange={(e) =>
                          setEditingUser({
                            ...editingUser,
                            allowScheduleMakeUpShift: e.target.checked,
                          })
                        }
                        className="mt-0.5 w-4 h-4 accent-[var(--primary)]"
                      />
                      <span className="text-sm font-medium text-[var(--foreground)]">
                        Allow Teacher to Shift Class to Make-Up Slot (drag/shift class in weekly timetable with auto-conflict check &amp; notifications)
                      </span>
                    </label>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        id="teacher-allow-edit-schedule"
                        type="checkbox"
                        checked={editingUser.allowEditRegularSchedule}
                        onChange={(e) =>
                          setEditingUser({
                            ...editingUser,
                            allowEditRegularSchedule: e.target.checked,
                          })
                        }
                        className="mt-0.5 w-4 h-4 accent-[var(--primary)]"
                      />
                      <span className="text-sm font-medium text-[var(--foreground)]">
                        Allow Teacher to Edit Assigned Student Regular Weekly Schedules
                      </span>
                    </label>
                  </div>
                </>
              )}

              {editingUser.role === 'coordinator' && (
                <div>
                  <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                    Assigned Supervising Manager
                  </label>
                  <SearchableSelect
                    ariaLabel="Coordinator Assigned Manager"
                    value={editingUser.assignedManagerId}
                    onChange={(val) =>
                      setEditingUser({ ...editingUser, assignedManagerId: val })
                    }
                    searchPlaceholder="Search manager..."
                    options={[
                      { value: '', label: '-- No Manager Assigned --' },
                      ...managersList.map((m) => ({
                        value: m.id,
                        label: m.fullName,
                        sublabel: m.email,
                      })),
                    ]}
                  />
                </div>
              )}

              {editingUser.role === 'student' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Enrolled Course
                    </label>
                    <SearchableSelect
                      ariaLabel="Enrolled Course"
                      value={editingUser.courseTitle}
                      onChange={(val) =>
                        setEditingUser({
                          ...editingUser,
                          courseTitle: val,
                        })
                      }
                      searchPlaceholder="Search course..."
                      options={COURSES.map((c) => ({
                        value: c.title,
                        label: c.title,
                      }))}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Assigned Teacher
                    </label>
                    <SearchableSelect
                      ariaLabel="Assigned Teacher"
                      value={editingUser.assignedTeacherId}
                      onChange={(val) => {
                        const matchedT = teachersList.find((t) => t.id === val);
                        setEditingUser({
                          ...editingUser,
                          assignedTeacherId: val,
                          assignedCoordinatorId:
                            matchedT?.assignedCoordinatorId ||
                            editingUser.assignedCoordinatorId,
                        });
                      }}
                      searchPlaceholder="Search teacher..."
                      options={[
                        { value: '', label: '-- Assign Later --' },
                        ...teachersList.map((t) => ({
                          value: t.id,
                          label: t.fullName,
                          sublabel: t.specialty || 'Quran & Tajweed',
                        })),
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Assigned Coordinator (Auto-filled from Teacher)
                    </label>
                    <SearchableSelect
                      ariaLabel="Assigned Coordinator"
                      value={editingUser.assignedCoordinatorId}
                      onChange={(val) =>
                        setEditingUser({
                          ...editingUser,
                          assignedCoordinatorId: val,
                        })
                      }
                      searchPlaceholder="Search coordinator..."
                      options={[
                        { value: '', label: '-- Unassigned --' },
                        ...coordinatorsList.map((c) => ({
                          value: c.id,
                          label: c.fullName,
                          sublabel: c.email,
                        })),
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Current Milestone
                    </label>
                    <input
                      type="text"
                      value={editingUser.currentMilestone}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          currentMilestone: e.target.value,
                        })
                      }
                      placeholder="e.g., Noorani Qaida Lesson 7"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Tuition Plan
                    </label>
                    <SearchableSelect
                      ariaLabel="Monthly Tuition Plan"
                      value={editingUser.tuitionPlanName}
                      onChange={(val) => {
                        if (val === 'Pay Per Hour') {
                          const defaultHourlyUsd = editingUser.hourlyRateUsd ?? 15;
                          setEditingUser({
                            ...editingUser,
                            tuitionPlanName: 'Pay Per Hour',
                            isFlexibleSchedule: true,
                            hourlyRateUsd: defaultHourlyUsd,
                            hourlyRateLocal:
                              editingUser.hourlyRateLocal ??
                              convertUsdToCurrency(defaultHourlyUsd, editingUser.tuitionCurrency),
                          });
                          return;
                        }
                        const plans = tuitionSettings?.plans?.length
                          ? tuitionSettings.plans
                          : TUITION_PLANS;
                        const matchedPlan = plans.find(
                          (p) => `${p.name} ($${p.baseMonthlyUsd30})` === val || p.name === val
                        );
                        const mult =
                          editingUser.classDurationMinutes === 60
                            ? 2
                            : editingUser.classDurationMinutes === 40
                              ? 1.33
                              : 1;
                        const nextUsd = matchedPlan
                          ? Math.round(matchedPlan.baseMonthlyUsd30 * mult)
                          : editingUser.customMonthlyFeeUsd;
                        setEditingUser({
                          ...editingUser,
                          tuitionPlanName: val,
                          isFlexibleSchedule: false,
                          customMonthlyFeeUsd: nextUsd,
                          customMonthlyFeeLocal: nextUsd
                            ? convertUsdToCurrency(nextUsd, editingUser.tuitionCurrency)
                            : undefined,
                        });
                      }}
                      searchPlaceholder="Select tuition plan..."
                      options={[
                        ...(tuitionSettings?.plans?.length
                          ? tuitionSettings.plans
                          : TUITION_PLANS
                        ).map((p) => ({
                          value: `${p.name} ($${p.baseMonthlyUsd30})`,
                          label: `${p.name} — $${p.baseMonthlyUsd30}/mo (30m)`,
                          sublabel: `${p.classesPerWeek} days/wk · ${p.classesPerMonth} classes/mo`,
                        })),
                        { value: 'Custom Plan', label: 'Custom Plan' },
                        { value: 'Pay Per Hour', label: 'Pay Per Hour (Flexible Timing)' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Class Duration (Minutes)
                    </label>
                    <SearchableSelect
                      ariaLabel="Class Duration"
                      value={String(editingUser.classDurationMinutes)}
                      onChange={(val) =>
                        setEditingUser({
                          ...editingUser,
                          classDurationMinutes: Number(val) as 30 | 40 | 60,
                        })
                      }
                      searchPlaceholder="Duration..."
                      options={[
                        { value: '30', label: '30 Minutes per Class' },
                        { value: '40', label: '40 Minutes per Class' },
                        { value: '60', label: '60 Minutes per Class' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Student Billing Currency
                    </label>
                    <SearchableSelect
                      ariaLabel="Student Billing Currency"
                      value={editingUser.tuitionCurrency}
                      onChange={(code) => {
                        const baseUsd = editingUser.customMonthlyFeeUsd ?? 45;
                        const baseHrUsd = editingUser.hourlyRateUsd ?? 15;
                        setEditingUser({
                          ...editingUser,
                          tuitionCurrency: code,
                          customMonthlyFeeLocal: convertUsdToCurrency(baseUsd, code),
                          hourlyRateLocal:
                            editingUser.tuitionPlanName === 'Pay Per Hour'
                              ? convertUsdToCurrency(baseHrUsd, code)
                              : editingUser.hourlyRateLocal,
                        });
                      }}
                      searchPlaceholder="Search currency (USD, GBP, EUR...)"
                      options={WORLD_CURRENCIES.map((c) => ({
                        value: c.code,
                        label: `${c.code} (${c.symbol}) — ${c.name}`,
                        sublabel: c.countryHint,
                      }))}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      {editingUser.tuitionPlanName === 'Pay Per Hour'
                        ? `Hourly Tuition Rate (${editingUser.tuitionCurrency} / hour)`
                        : `Monthly Tuition Fee (${editingUser.tuitionCurrency})`}
                    </label>
                    {editingUser.tuitionPlanName === 'Pay Per Hour' ? (
                      <input
                        type="number"
                        min={1}
                        max={500000}
                        step="0.01"
                        value={editingUser.hourlyRateLocal ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value ? Number(e.target.value) : undefined;
                          const curOpt = findCurrencyOption(editingUser.tuitionCurrency);
                          const equivUsd =
                            raw !== undefined && curOpt.ratePerUsd > 0
                              ? Math.max(1, Math.round((raw / curOpt.ratePerUsd) * 100) / 100)
                              : undefined;
                          setEditingUser({
                            ...editingUser,
                            hourlyRateLocal: raw,
                            hourlyRateUsd: equivUsd,
                          });
                        }}
                        placeholder={`Hourly rate in ${editingUser.tuitionCurrency}`}
                        className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                      />
                    ) : (
                      <input
                        type="number"
                        min={1}
                        max={5000000}
                        value={editingUser.customMonthlyFeeLocal ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value ? Number(e.target.value) : undefined;
                          const curOpt = findCurrencyOption(editingUser.tuitionCurrency);
                          const equivUsd =
                            raw !== undefined && curOpt.ratePerUsd > 0
                              ? Math.max(1, Math.round(raw / curOpt.ratePerUsd))
                              : undefined;
                          setEditingUser({
                            ...editingUser,
                            customMonthlyFeeLocal: raw,
                            customMonthlyFeeUsd: equivUsd,
                          });
                        }}
                        placeholder={`Monthly fee in ${editingUser.tuitionCurrency}`}
                        className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                      />
                    )}
                  </div>
                  <div className="sm:col-span-2 flex items-center gap-3 pt-1">
                    <input
                      id="student-flexible-schedule"
                      type="checkbox"
                      checked={editingUser.isFlexibleSchedule}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          isFlexibleSchedule: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-[var(--primary)]"
                    />
                    <label
                      htmlFor="student-flexible-schedule"
                      className="text-sm font-medium text-[var(--foreground)]"
                    >
                      Flexible Schedule (no fixed weekly slot — bill by attended Virtual Classroom hours)
                    </label>
                  </div>
                  <div className="sm:col-span-2 flex flex-col gap-2 pt-1">
                    <div className="flex items-center gap-3">
                      <input
                        id="student-sibling-discount"
                        type="checkbox"
                        checked={editingUser.applySiblingDiscount}
                        onChange={(e) =>
                          setEditingUser({
                            ...editingUser,
                            applySiblingDiscount: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[var(--primary)]"
                      />
                      <label
                        htmlFor="student-sibling-discount"
                        className="text-sm font-medium text-[var(--foreground)]"
                      >
                        Apply Sibling Family Discount ({tuitionSettings?.familyDiscountPercent ?? 10}% off on multi-child invoices &amp; checkout)
                      </label>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        id="student-is-adult"
                        type="checkbox"
                        checked={editingUser.isAdultStudent}
                        onChange={(e) =>
                          setEditingUser({
                            ...editingUser,
                            isAdultStudent: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[var(--primary)]"
                      />
                      <label
                        htmlFor="student-is-adult"
                        className="text-sm font-medium text-[var(--foreground)]"
                      >
                        Adult / Independent Self-Managed Learner (grants Tuition, PayPal, Invoices &amp; Support inside Student Portal)
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Tuition Billing Status
                    </label>
                    <SearchableSelect
                      ariaLabel="Tuition Billing Status"
                      value={editingUser.tuitionStatus}
                      onChange={(val) =>
                        setEditingUser({
                          ...editingUser,
                          tuitionStatus: val as TuitionBillingStatus,
                        })
                      }
                      searchPlaceholder="Search status..."
                      options={[
                        { value: 'Trial Active', label: 'Trial Active' },
                        { value: 'Active · Paid', label: 'Active · Paid' },
                        { value: 'Pending Verification', label: 'Pending Verification' },
                        { value: 'Payment Due', label: 'Payment Due' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Merit Points
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={editingUser.meritPoints}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          meritPoints: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center gap-3 pt-1">
                    <input
                      id="student-live-enrolled"
                      type="checkbox"
                      checked={editingUser.enrolledLiveClasses}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          enrolledLiveClasses: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-[var(--primary)]"
                    />
                    <label
                      htmlFor="student-live-enrolled"
                      className="text-sm font-medium text-[var(--foreground)]"
                    >
                      Enrolled in 1-on-1 Live Classes (shows in Live Classes directory &amp; Fee Ledger)
                    </label>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Student Enrollment Status
                    </label>
                    <select
                      value={editingUser.studentStatus}
                      onChange={(e) => {
                        const next = e.target.value as StudentLifecycleStatus;
                        setEditingUser({
                          ...editingUser,
                          studentStatus: next,
                          enrolledLiveClasses:
                            next === 'active' ? editingUser.enrolledLiveClasses : false,
                          active: next === 'active' ? true : false,
                        });
                      }}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    >
                      <option value="active">Active Student</option>
                      <option value="completed">Course Completed (Alumni)</option>
                      <option value="left">Left Academy</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                      Completion / Exit Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={editingUser.statusReason}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          statusReason: e.target.value,
                        })
                      }
                      placeholder="e.g., Completed Hifz / Family relocated"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-[var(--foreground)] mb-2">
                      Grant Access to Self-Paced Recorded Courses
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {selfPacedCourses.map((course) => {
                        const enrolled = editingUser.enrolledSelfPacedIds.includes(course.id);
                        return (
                          <label
                            key={course.id}
                            className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl border cursor-pointer ${
                              enrolled
                                ? 'bg-[var(--primary-tint)] border-[var(--primary)] text-[var(--primary)]'
                                : 'bg-[var(--background)] border-[var(--border)] text-[var(--foreground)]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={enrolled}
                              onChange={() => {
                                const next = enrolled
                                  ? editingUser.enrolledSelfPacedIds.filter((id) => id !== course.id)
                                  : [...editingUser.enrolledSelfPacedIds, course.id];
                                setEditingUser({
                                  ...editingUser,
                                  enrolledSelfPacedIds: next,
                                });
                              }}
                              className="accent-[var(--primary)]"
                            />
                            <span>{course.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sm:col-span-2 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-sm font-medium text-[var(--foreground)]">
                        Grant Learning App Access (Subscription Pass or Individual Apps)
                      </label>
                      <select
                        value={editingUser.appSubscriptionPlan || ''}
                        onChange={(e) =>
                          setEditingUser({
                            ...editingUser,
                            appSubscriptionPlan: (e.target.value || null) as
                              | 'monthly'
                              | 'yearly'
                              | null,
                          })
                        }
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--input)] bg-[var(--background)]"
                      >
                        <option value="">No Full Pass</option>
                        <option value="monthly">All-Access Monthly Pass</option>
                        <option value="yearly">All-Access Yearly Pass</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {interactiveCourses.map((ic) => {
                        const enrolled = editingUser.enrolledInteractiveCourseIds.includes(ic.id);
                        return (
                          <label
                            key={ic.id}
                            className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl border cursor-pointer ${
                              enrolled
                                ? 'bg-[#FFF5DF] border-[#C28E2B] text-[#8C6218]'
                                : 'bg-[var(--background)] border-[var(--border)] text-[var(--foreground)]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={enrolled}
                              onChange={() => {
                                const next = enrolled
                                  ? editingUser.enrolledInteractiveCourseIds.filter(
                                      (id) => id !== ic.id
                                    )
                                  : [...editingUser.enrolledInteractiveCourseIds, ic.id];
                                setEditingUser({
                                  ...editingUser,
                                  enrolledInteractiveCourseIds: next,
                                });
                              }}
                              className="accent-[#C28E2B]"
                            />
                            <span>{ic.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {editingUser.role === 'parent' && (
                <div className="sm:col-span-2 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-sm font-medium text-[var(--foreground)]">
                      Link Children (Students monitored by this Parent)
                    </label>
                    <input
                      type="search"
                      value={parentChildrenSearch}
                      onChange={(e) => setParentChildrenSearch(e.target.value)}
                      placeholder="Search student by name or email..."
                      className="px-3 py-1.5 text-xs rounded-lg border border-[var(--input)] bg-[var(--background)] sm:w-64"
                    />
                  </div>
                  {studentsList.length === 0 ? (
                    <p className="text-xs text-[var(--muted-foreground)]">
                      Create at least one Student account first so you can link them to this Parent.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                      {studentsList
                        .filter((st) => {
                          const q = parentChildrenSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            st.fullName.toLowerCase().includes(q) ||
                            st.email.toLowerCase().includes(q) ||
                            (st.courseTitle || '').toLowerCase().includes(q)
                          );
                        })
                        .map((st) => {
                        const checked = editingUser.linkedStudentIds.includes(st.id);
                        return (
                          <label
                            key={st.id}
                            className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl border cursor-pointer ${
                              checked
                                ? 'bg-[var(--primary-tint)] border-[var(--primary)] text-[var(--primary)]'
                                : 'bg-[var(--background)] border-[var(--border)] text-[var(--foreground)]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = checked
                                  ? editingUser.linkedStudentIds.filter((id) => id !== st.id)
                                  : [...editingUser.linkedStudentIds, st.id];
                                setEditingUser({
                                  ...editingUser,
                                  linkedStudentIds: next,
                                });
                              }}
                              className="accent-[var(--primary)]"
                            />
                            <span>{st.fullName}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {/* Parent Dual-Enrollment Option */}
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 space-y-3 mt-3">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingUser.alsoEnrolledAsStudent)}
                        onChange={(e) =>
                          setEditingUser({
                            ...editingUser,
                            alsoEnrolledAsStudent: e.target.checked,
                            tuitionCurrency:
                              editingUser.tuitionCurrency || inferCurrencyForCountry(editingUser.country),
                          })
                        }
                        className="mt-0.5 accent-[var(--primary)] w-4 h-4"
                      />
                      <div>
                        <span className="text-xs font-bold text-amber-950 block">
                          Parent is also Enrolled as Student (Bachon k sath khud bhi classes letay hain)
                        </span>
                        <span className="text-[11px] text-amber-800 block">
                          Enables dual-role: parent monitors their linked children, and also has their own 1-on-1 Quran lessons, assigned teacher, personal classroom link, and timetable in the Parent Portal.
                        </span>
                      </div>
                    </label>

                    {editingUser.alsoEnrolledAsStudent && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-amber-200">
                        <div>
                          <label className="block text-xs font-semibold text-amber-950 mb-1">
                            Parent's Assigned Quran Teacher
                          </label>
                          <select
                            value={editingUser.assignedTeacherId || ''}
                            onChange={(e) =>
                              setEditingUser({
                                ...editingUser,
                                assignedTeacherId: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 text-xs rounded-xl border border-amber-300 bg-white"
                          >
                            <option value="">Select teacher...</option>
                            {teachersList.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.fullName} ({t.specialty || 'Quran'})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-amber-950 mb-1">
                            Parent's Enrolled Course Title
                          </label>
                          <input
                            type="text"
                            value={editingUser.courseTitle || ''}
                            onChange={(e) =>
                              setEditingUser({
                                ...editingUser,
                                courseTitle: e.target.value,
                              })
                            }
                            placeholder="e.g. Adult Tajweed &amp; Tarteel Foundation"
                            className="w-full px-3 py-2 text-xs rounded-xl border border-amber-300 bg-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(editingUser.role === 'manager' ||
                editingUser.role === 'coordinator' ||
                editingUser.role === 'accountant') && (
                <div className="sm:col-span-2 rounded-xl border border-[var(--border)] bg-[#FAFCFB] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[var(--foreground)]">
                        Custom Permission Overrides (Optional)
                      </p>
                      <p className="text-[11px] text-[var(--muted-foreground)]">
                        Defaults to global {editingUser.role} role matrix unless toggled individually.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingUser({ ...editingUser, customPermissions: undefined })
                      }
                      className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                    >
                      Reset to Role Defaults
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                    {STAFF_PERMISSION_META.map((perm) => {
                      const roleDefault =
                        editingUser.role === 'manager'
                          ? staffPermissions.manager?.[perm.key]
                          : editingUser.role === 'accountant'
                            ? staffPermissions.accountant?.[perm.key] ??
                              DEFAULT_STAFF_PERMISSIONS.accountant[perm.key]
                            : staffPermissions.coordinator?.[perm.key];
                      const effectiveVal =
                        editingUser.customPermissions?.[perm.key] ?? Boolean(roleDefault);
                      return (
                        <label
                          key={perm.key}
                          className="flex items-start gap-2 rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={effectiveVal}
                            onChange={(e) =>
                              setEditingUser({
                                ...editingUser,
                                customPermissions: {
                                  ...(editingUser.customPermissions || {}),
                                  [perm.key]: e.target.checked,
                                },
                              })
                            }
                            className="mt-0.5 accent-[var(--primary)]"
                          />
                          <span>
                            <strong className="block text-[var(--foreground)]">{perm.label}</strong>
                            <span className="text-[11px] text-[var(--muted-foreground)]">
                              {perm.description}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 pt-2 border-t border-[var(--border)]">
              <button
                type="submit"
                disabled={isSavingUser}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl cursor-pointer"
              >
                {isSavingUser
                  ? 'Saving Account...'
                  : editingUser.id
                    ? 'Save Account Changes'
                    : 'Create Portal Account'}
              </button>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-5 py-2.5 text-sm font-semibold text-[var(--foreground)] border border-[var(--border)] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {scheduleTeacherModalUser && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-4xl my-2 sm:my-6 rounded-2xl border-2 border-[#C28E2B] bg-white p-4 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                  Complete 24-Hour Weekly Availability &amp; Bookings
                </p>
                <h3 className="text-xl font-bold text-[var(--foreground)]">
                  {scheduleTeacherModalUser.fullName} — 24h Teacher Schedule
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScheduleTeacherModalUser(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[var(--border)] rounded-lg cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Close Schedule
              </button>
            </div>

            <TeacherWeeklyScheduleGrid
              teacherName={scheduleTeacherModalUser.fullName}
              timezoneLabel={
                scheduleTeacherModalUser.timezone ||
                scheduleTeacherModalUser.countryOrTimezone ||
                'Local Time'
              }
              schedules={schedules.filter((s) => s.teacherId === scheduleTeacherModalUser.id)}
              blockedHoursByDay={scheduleTeacherModalUser.teacherWeeklyAvailability || {}}
              editable
              onSaveAvailability={(avail) =>
                handleSaveTeacherAvailabilityAdmin(scheduleTeacherModalUser.id, avail)
              }
            />
          </div>
        </div>
      )}

      {studentRecordModalUser && !stackedActionModal && (() => {
        const st = studentRecordModalUser;
        const stLogs = lessonLogs.filter((l) => l.studentId === st.id);
        const stInvoices = invoices.filter((i) => i.studentId === st.id);
        const stPayments = payments.filter((p) => p.studentId === st.id);
        const stReports = progressReports.filter((r) => r.studentId === st.id);
        const stSchedules = schedules.filter((s) => s.studentId === st.id);
        const presentCt = stLogs.filter((l) => l.attendance === 'Present').length;
        const lateCt = stLogs.filter((l) => l.attendance === 'Late').length;
        const absentCt = stLogs.filter((l) => l.attendance === 'Absent').length;
        const makeupCt = stLogs.filter((l) => l.attendance === 'Make-Up').length;
        const pct =
          stLogs.length > 0 ? Math.round(((presentCt + lateCt) / stLogs.length) * 100) : 100;
        const stTeacher = teachersList.find((t) => t.id === st.assignedTeacherId);
        return (
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-4xl my-2 sm:my-6 rounded-2xl border-2 border-[var(--primary)] bg-white p-4 sm:p-6 space-y-5 shadow-2xl">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border)]">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                    Complete Student Academic, Attendance &amp; Fee Record
                  </p>
                  <h3 className="text-xl font-bold text-[var(--foreground)]">{st.fullName}</h3>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {st.courseTitle || '1-on-1 Quran'} · Teacher:{' '}
                    {stTeacher ? stTeacher.fullName : 'Unassigned'} · Milestone:{' '}
                    <strong>{st.currentMilestone || 'Active'}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectInvoiceStudent(st.id);
                      setStackedActionModal({
                        kind: 'invoice',
                        studentId: st.id,
                        returnToStudent: st,
                      });
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-lg cursor-pointer"
                  >
                    + Generate Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectReportStudent(st.id);
                      setStackedActionModal({
                        kind: 'report',
                        studentId: st.id,
                        returnToStudent: st,
                      });
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer"
                  >
                    + Send Progress Report
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudentRecordModalUser(null)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[var(--border)] rounded-lg cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Close
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
                  <p className="text-[11px] text-[var(--muted-foreground)]">Attendance Rate</p>
                  <p className="text-lg font-bold text-[var(--primary)] tabular-nums">{pct}%</p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
                  <p className="text-[11px] text-[var(--muted-foreground)]">Present</p>
                  <p className="text-lg font-bold text-[var(--primary)] tabular-nums">{presentCt}</p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
                  <p className="text-[11px] text-[var(--muted-foreground)]">Late</p>
                  <p className="text-lg font-bold text-amber-700 tabular-nums">{lateCt}</p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
                  <p className="text-[11px] text-[var(--muted-foreground)]">Absent</p>
                  <p className="text-lg font-bold text-red-700 tabular-nums">{absentCt}</p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
                  <p className="text-[11px] text-[var(--muted-foreground)]">Make-Up · Merits</p>
                  <p className="text-lg font-bold text-[#8C6218] tabular-nums">
                    {makeupCt} · {st.meritPoints || 0} ★
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[var(--border)] p-4 space-y-2">
                  <h4 className="text-sm font-bold text-[var(--foreground)]">
                    Monthly Invoices &amp; Fee History ({stInvoices.length})
                  </h4>
                  {stInvoices.length === 0 ? (
                    <p className="text-xs text-[var(--muted-foreground)]">
                      No invoices generated for this student yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--border)] max-h-48 overflow-y-auto">
                      {stInvoices.map((inv) => (
                        <div
                          key={inv.id}
                          className="py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-bold text-[#8C6218]">{inv.invoiceNumber}</span> ·{' '}
                            {inv.billingMonth} · {inv.planOrTitle}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <strong className="tabular-nums">${inv.finalAmountUsd}</strong>
                            <span className="px-1.5 py-0.5 rounded bg-[var(--background)] font-semibold">
                              {inv.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[var(--border)] p-4 space-y-2">
                  <h4 className="text-sm font-bold text-[var(--foreground)]">
                    PayPal &amp; Card Payments Archive ({stPayments.length})
                  </h4>
                  {stPayments.length === 0 ? (
                    <p className="text-xs text-[var(--muted-foreground)]">
                      No PayPal/Card payment receipts recorded yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--border)] max-h-48 overflow-y-auto">
                      {stPayments.map((pay) => (
                        <div
                          key={pay.id}
                          className="py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-bold text-[var(--primary)]">
                              {pay.referenceId}
                            </span>{' '}
                            · {pay.itemTitle} ({new Date(pay.createdAt).toLocaleDateString()})
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <strong className="tabular-nums">${pay.amountUsd}</strong>
                            <span className="font-semibold">{pay.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border)] p-4 space-y-2">
                <h4 className="text-sm font-bold text-[var(--foreground)]">
                  Class Attendance, Sabaq &amp; Homework Logs ({stLogs.length})
                </h4>
                {stLogs.length === 0 ? (
                  <p className="text-xs text-[var(--muted-foreground)]">
                    No class attendance logs recorded yet.
                  </p>
                ) : (
                  <StickyHorizontalScroll>
                    <table className="w-full min-w-[640px] text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                          <th className="py-1.5 pr-3">Date</th>
                          <th className="py-1.5 pr-3">Status</th>
                          <th className="py-1.5 pr-3">Lesson Covered</th>
                          <th className="py-1.5 pr-3">Homework</th>
                          <th className="py-1.5">Tajweed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {stLogs.map((l) => (
                          <tr key={l.id}>
                            <td className="py-1.5 pr-3 tabular-nums whitespace-nowrap">{l.date}</td>
                            <td className="py-1.5 pr-3 font-semibold">{l.attendance}</td>
                            <td className="py-1.5 pr-3">{l.lessonCovered}</td>
                            <td className="py-1.5 pr-3">
                              {l.homework || '—'}{' '}
                              {l.homework ? (l.homeworkCompleted ? '(✓)' : '(Pending)') : ''}
                            </td>
                            <td className="py-1.5 font-bold text-[#8C6218] tabular-nums">
                              {l.tajweedRating}/5 ★
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </StickyHorizontalScroll>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-[var(--border)] p-4 space-y-1.5">
                  <h4 className="text-sm font-bold text-[var(--foreground)]">
                    Active Weekly Timetables ({stSchedules.length})
                  </h4>
                  {stSchedules.length === 0 ? (
                    <p className="text-[var(--muted-foreground)]">No class slots set.</p>
                  ) : (
                    stSchedules.map((sch) => (
                      <p key={sch.id}>
                        • {sch.daysOfWeek.join(', ')} at {sch.timeSlot} ({sch.timezoneLabel}) —{' '}
                        {sch.teacherName}
                      </p>
                    ))
                  )}
                </div>
                <div className="rounded-xl border border-[var(--border)] p-4 space-y-1.5">
                  <h4 className="text-sm font-bold text-[var(--foreground)]">
                    Sent Progress Reports ({stReports.length}) · Learning App XP:{' '}
                    {st.interactiveXp || 0}
                  </h4>
                  {stReports.length === 0 ? (
                    <p className="text-[var(--muted-foreground)]">No progress reports sent yet.</p>
                  ) : (
                    stReports.map((r) => (
                      <p key={r.id}>
                        • {r.periodType.toUpperCase()} ({r.periodLabel}): {r.sabaqCovered} —{' '}
                        {r.tajweedScore}/5 ★
                      </p>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {editingSchedule && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveSchedule}
            className="w-full max-w-2xl my-2 sm:my-6 rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-8 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
              <h2 className="text-xl font-bold text-[var(--foreground)]">
                {editingSchedule.id
                  ? 'Edit 1-on-1 Class Schedule'
                  : 'Assign New 1-on-1 Class Schedule'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingSchedule(null)}
                className="w-8 h-8 rounded-lg border border-[var(--border)] flex items-center justify-center text-[var(--muted-foreground)] cursor-pointer"
                aria-label="Close popup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                  Student
                </label>
                <SearchableSelect
                  ariaLabel="Student"
                  value={editingSchedule.studentId}
                  onChange={(val) => setEditingSchedule({ ...editingSchedule, studentId: val })}
                  searchPlaceholder="Search student..."
                  options={[
                    { value: '', label: '-- Select Student --' },
                    ...studentsList.map((st) => ({
                      value: st.id,
                      label: st.fullName,
                      sublabel: st.courseTitle || st.email,
                    })),
                  ]}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                  Teacher
                </label>
                <SearchableSelect
                  ariaLabel="Teacher"
                  value={editingSchedule.teacherId}
                  onChange={(val) => setEditingSchedule({ ...editingSchedule, teacherId: val })}
                  searchPlaceholder="Search teacher..."
                  options={[
                    { value: '', label: '-- Select Teacher --' },
                    ...teachersList.map((t) => ({
                      value: t.id,
                      label: t.fullName,
                      sublabel: t.specialty || 'Quran & Tajweed',
                    })),
                  ]}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                  Course Title
                </label>
                <SearchableSelect
                  ariaLabel="Course Title"
                  value={editingSchedule.courseTitle}
                  onChange={(val) => setEditingSchedule({ ...editingSchedule, courseTitle: val })}
                  searchPlaceholder="Search course..."
                  options={COURSES.map((c) => ({
                    value: c.title,
                    label: c.title,
                  }))}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                  Session Duration
                </label>
                <SearchableSelect
                  ariaLabel="Session Duration"
                  value={String(editingSchedule.durationMinutes)}
                  onChange={(val) =>
                    setEditingSchedule({
                      ...editingSchedule,
                      durationMinutes: Number(val) as 30 | 40 | 60,
                    })
                  }
                  searchPlaceholder="Filter duration..."
                  options={[
                    { value: '30', label: '30 Minutes' },
                    { value: '40', label: '40 Minutes' },
                    { value: '60', label: '60 Minutes' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                  Class Time
                </label>
                <input
                  type="text"
                  required
                  value={editingSchedule.timeSlot}
                  onChange={(e) =>
                    setEditingSchedule({ ...editingSchedule, timeSlot: e.target.value })
                  }
                  placeholder="e.g., 5:00 PM"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                  Student Timezone Label
                </label>
                <input
                  type="text"
                  required
                  value={editingSchedule.timezoneLabel}
                  onChange={(e) =>
                    setEditingSchedule({ ...editingSchedule, timezoneLabel: e.target.value })
                  }
                  placeholder="e.g., USA EST / UK GMT"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-[var(--foreground)] mb-2">
                  Class Days
                </label>
                <div className="flex flex-wrap gap-2">
                  {DAYS_OF_WEEK.map((day) => {
                    const selected = editingSchedule.daysOfWeek.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => {
                          const next = selected
                            ? editingSchedule.daysOfWeek.filter((d) => d !== day)
                            : [...editingSchedule.daysOfWeek, day];
                          setEditingSchedule({ ...editingSchedule, daysOfWeek: next });
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                          selected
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

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-[var(--foreground)] mb-1">
                  Classroom Meeting URL (https:// Zoom, Teams, or Meet)
                </label>
                <input
                  type="url"
                  value={editingSchedule.meetingLink}
                  onChange={(e) =>
                    setEditingSchedule({ ...editingSchedule, meetingLink: e.target.value })
                  }
                  placeholder="https://zoom.us/j/... (leave blank to inherit teacher default)"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2 border-t border-[var(--border)]">
              <button
                type="submit"
                disabled={isSavingSchedule}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl cursor-pointer"
              >
                {isSavingSchedule ? 'Saving Schedule...' : 'Save Class Schedule'}
              </button>
              <button
                type="button"
                onClick={() => setEditingSchedule(null)}
                className="px-5 py-2.5 text-sm font-semibold text-[var(--foreground)] border border-[var(--border)] rounded-xl cursor-pointer"
              >
                Cancel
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
          teachersList,
          schedules
        );
        const studentTz = lead.preferredTimezone || lead.regionOrCountry;
        return (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLeadDetailModalLead(null);
            }}
          >
            <form
              onSubmit={handleSaveLeadTrials}
              className="w-full max-w-3xl rounded-2xl bg-white border border-[var(--border)] shadow-2xl p-6 space-y-5 my-auto"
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
                    onChange={(val) => handleLeadUpdate(lead.id, { status: val as LeadStatus })}
                    searchPlaceholder="Status..."
                    options={[
                      { value: 'new', label: 'New' },
                      { value: 'scheduled', label: 'Scheduled' },
                      { value: 'enrolled', label: 'Enrolled' },
                      { value: 'archived', label: 'Archived' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Assigned Coordinator</label>
                  <SearchableSelect
                    ariaLabel="Modal Assigned Coordinator"
                    value={lead.assignedCoordinatorId || ''}
                    onChange={(coordId) =>
                      handleLeadUpdate(lead.id, { assignedCoordinatorId: coordId })
                    }
                    searchPlaceholder="Search coordinator..."
                    options={[
                      { value: '', label: '-- No Coordinator Assigned --' },
                      ...coordinatorsList.map((c) => ({
                        value: c.id,
                        label: c.fullName,
                        sublabel: c.email,
                      })),
                    ]}
                  />
                </div>
              </div>

              {teachersList.length > 0 && (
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
              )}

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
                        const match = teachersList.find((t) => t.id === tid);
                        if (!leadTrialLink && match?.defaultMeetingLink) {
                          setLeadTrialLink(match.defaultMeetingLink);
                        }
                      }}
                      searchPlaceholder="Search any teacher..."
                      options={[
                        { value: '', label: '-- Select Teacher --' },
                        ...teachersList.map((t) => ({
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

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => {
                    const resolved = resolveCountryAndTimezone(
                      undefined,
                      lead.preferredTimezone,
                      lead.regionOrCountry
                    );
                    const tId = leadTrialTeacherId || lead.assignedTeacherId || teachersList[0]?.id || '';
                    const matchedT = teachersList.find((t) => t.id === tId);
                    setLeadDetailModalLead(null);
                    setEditingUser({
                      ...createEmptyUserDraft('student'),
                      fullName: lead.fullName,
                      email: lead.email,
                      phone: lead.phone,
                      country: resolved.country,
                      timezone: resolved.timezone,
                      countryOrTimezone: `${resolved.country} · ${resolved.timezone}`,
                      tuitionCurrency: inferCurrencyForCountry(resolved.country),
                      courseTitle: lead.courseTitle || 'Quran Reading with Tajweed',
                      assignedTeacherId: tId,
                      assignedCoordinatorId:
                        lead.assignedCoordinatorId || matchedT?.assignedCoordinatorId || '',
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#8C6218] bg-[#FFF5DF] border border-[#C28E2B]/40 rounded-xl cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Student Account</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLeadDetailModalLead(null)}
                    className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingLeadTrials || !leadTrialTeacherId}
                    className="px-5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    {isSavingLeadTrials ? 'Scheduling...' : 'Save & Schedule 2 Trials'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        );
      })()}

      {/* IN-PLACE STACKED INVOICE / PROGRESS REPORT MODAL (Preserves Active Tab & Scroll Position) */}
      {stackedActionModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setStackedActionModal(null);
            }
          }}
        >
          <div className="w-full max-w-3xl my-2 sm:my-6 rounded-2xl border-2 border-[#C28E2B] bg-white p-4 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[var(--border)]">
              <div className="flex items-center gap-2.5">
                {stackedActionModal.returnToStudent && (
                  <button
                    type="button"
                    onClick={() => setStackedActionModal(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[var(--primary)] bg-[var(--primary-tint)] hover:bg-[#DCEEE6] border border-[var(--primary)]/25 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Back to {stackedActionModal.returnToStudent.fullName}</span>
                  </button>
                )}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6218]">
                    {stackedActionModal.kind === 'invoice'
                      ? 'In-Place Billing Composer'
                      : 'In-Place Student Report Card'}
                  </p>
                  <h3 className="text-lg font-bold text-[var(--foreground)]">
                    {stackedActionModal.kind === 'invoice'
                      ? 'Generate & Dispatch Invoice'
                      : 'Send Weekly / Monthly Progress Report'}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStackedActionModal(null);
                  setStudentRecordModalUser(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[var(--border)] hover:bg-[var(--secondary)] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            {stackedActionModal.kind === 'invoice' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Student</label>
                    <SearchableSelect
                      ariaLabel="Modal Invoice Student"
                      value={invStudentId}
                      onChange={(val) => handleSelectInvoiceStudent(val)}
                      searchPlaceholder="Search student..."
                      options={studentsList.map((st) => ({
                        value: st.id,
                        label: st.fullName,
                        badge: st.tuitionStatus || 'Active',
                      }))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Recipient Name</label>
                    <input
                      type="text"
                      value={invRecipientName}
                      onChange={(e) => setInvRecipientName(e.target.value)}
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Billing Email</label>
                    <input
                      type="email"
                      value={invRecipientEmail}
                      onChange={(e) => setInvRecipientEmail(e.target.value)}
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Billing Mode</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInvBillingMode('package')}
                        className={`py-2 text-xs font-bold rounded-lg border cursor-pointer ${
                          invBillingMode === 'package'
                            ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                            : 'bg-white text-[var(--muted-foreground)] border-[var(--border)]'
                        }`}
                      >
                        Package
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInvAttendanceBilled(false);
                          setInvBillingMode('hourly');
                          if (invStudentId) {
                            applyInvoiceRange(invFromMonthKey, invToMonthKey, invStudentId, 'hourly');
                          }
                        }}
                        className={`py-2 text-xs font-bold rounded-lg border cursor-pointer ${
                          invBillingMode === 'hourly'
                            ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                            : 'bg-white text-[var(--muted-foreground)] border-[var(--border)]'
                        }`}
                      >
                        Hourly
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Billing Period</label>
                    <input
                      type="text"
                      value={invBillingMonth}
                      onChange={(e) => setInvBillingMonth(e.target.value)}
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Currency</label>
                    <SearchableSelect
                      ariaLabel="Modal Invoice Currency"
                      value={invCurrency}
                      onChange={setInvCurrency}
                      searchPlaceholder="Currency..."
                      options={WORLD_CURRENCIES.map((c) => ({
                        value: c.code,
                        label: `${c.code} (${c.symbol})`,
                      }))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Due Date</label>
                    <input
                      type="date"
                      value={invDueDate}
                      onChange={(e) => setInvDueDate(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                    />
                  </div>
                </div>

                {invBillingMode === 'hourly' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[#FAFCFB] p-3.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Hourly Rate ({findCurrencyOption(invCurrency).symbol}/hr)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={invHourlyRateUsd}
                        onChange={(e) => setInvHourlyRateUsd(Math.max(1, Number(e.target.value) || 12))}
                        className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Total Attended Hours (hrs)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={0.25}
                        value={invBilledHours}
                        onChange={(e) => setInvBilledHours(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-white tabular-nums"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[#FAFCFB] p-3.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Monthly Base Amount ({findCurrencyOption(invCurrency).symbol})
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={invAmountUsd}
                        onChange={(e) => setInvAmountUsd(Number(e.target.value) || 45)}
                        className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Discount %</label>
                      <input
                        type="number"
                        min={0}
                        max={80}
                        value={invDiscountPercent}
                        onChange={(e) => setInvDiscountPercent(Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-white tabular-nums"
                      />
                    </div>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={invNotes}
                  onChange={(e) => setInvNotes(e.target.value)}
                  placeholder="Optional internal or parent invoice notes..."
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isSavingInvoice}
                      onClick={async () => {
                        await handleCreateInvoice(false);
                        setStackedActionModal(null);
                      }}
                      className="px-4 py-2 text-xs font-semibold text-[var(--foreground)] border border-[var(--border)] hover:bg-[var(--secondary)] rounded-xl cursor-pointer"
                    >
                      Save Draft
                    </button>
                    <button
                      type="button"
                      disabled={isSavingInvoice}
                      onClick={async () => {
                        await handleCreateInvoice(true);
                        setStackedActionModal(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isSavingInvoice ? 'Dispatching...' : 'Send Invoice & Pay Link'}</span>
                    </button>
                  </div>
                  {stackedActionModal.returnToStudent && (
                    <button
                      type="button"
                      onClick={() => setStackedActionModal(null)}
                      className="text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      Return to Record
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  await handleCreateProgressReport(e);
                  setStackedActionModal(null);
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Student</label>
                    <SearchableSelect
                      ariaLabel="Modal Report Student"
                      value={repStudentId}
                      onChange={(val) => handleSelectReportStudent(val)}
                      searchPlaceholder="Search student..."
                      options={studentsList.map((st) => ({
                        value: st.id,
                        label: st.fullName,
                      }))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Frequency</label>
                    <SearchableSelect
                      ariaLabel="Modal Report Frequency"
                      value={repPeriodType}
                      onChange={(val) => setRepPeriodType(val as 'weekly' | 'monthly')}
                      options={[
                        { value: 'weekly', label: 'Weekly Report' },
                        { value: 'monthly', label: 'Monthly Report' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Period Label</label>
                    <input
                      type="text"
                      required
                      value={repPeriodLabel}
                      onChange={(e) => setRepPeriodLabel(e.target.value)}
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Tajweed &amp; Recitation Rating (1–5 ★)
                    </label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRepTajweedScore(n)}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer ${
                            repTajweedScore === n
                              ? 'bg-[#C28E2B] text-white border-[#C28E2B]'
                              : 'bg-[var(--background)] border-[var(--border)]'
                          }`}
                        >
                          {n} ★
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Attendance Summary</label>
                    <input
                      type="text"
                      value={repAttendanceSummary}
                      onChange={(e) => setRepAttendanceSummary(e.target.value)}
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Sabaq / Curriculum Covered</label>
                  <input
                    type="text"
                    required
                    value={repSabaqCovered}
                    onChange={(e) => setRepSabaqCovered(e.target.value)}
                    placeholder="e.g., Completed Qaida Lesson 9 & Surah Al-Mulk Ayah 1–10"
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Key Strengths</label>
                    <input
                      type="text"
                      value={repStrengths}
                      onChange={(e) => setRepStrengths(e.target.value)}
                      placeholder="Consistent Ghunnah & fluency"
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Areas to Practice Next</label>
                    <input
                      type="text"
                      value={repAreasToImprove}
                      onChange={(e) => setRepAreasToImprove(e.target.value)}
                      placeholder="10 minutes daily Madd revision"
                      className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Remarks</label>
                  <textarea
                    rows={2}
                    value={repRemarks}
                    onChange={(e) => setRepRemarks(e.target.value)}
                    placeholder="MashaAllah steady progress..."
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                  <button
                    type="submit"
                    disabled={isSavingReport}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isSavingReport ? 'Dispatching...' : 'Send to Parent Portal & Email'}</span>
                  </button>
                  {stackedActionModal.returnToStudent && (
                    <button
                      type="button"
                      onClick={() => setStackedActionModal(null)}
                      className="text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      Back to Record
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

