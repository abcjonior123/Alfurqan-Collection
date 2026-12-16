import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TUITION_PLANS, type TuitionPlan } from '../src/data/academyData.ts';
import {
  BLOG_ARTICLES,
  DEFAULT_BLOG_CATEGORIES,
  type BlogArticle,
  type BlogCategoryOption,
} from '../src/data/blogData.ts';
import {
  SEED_EBOOKS,
  SEED_SELF_PACED_COURSES,
  SEED_VIDEOS,
  type AcademyVideo,
  type EbookItem,
  type SelfPacedCourse,
} from '../src/data/catalogData.ts';
import {
  DEFAULT_APP_SUBSCRIPTION_PLANS,
  SEED_INTERACTIVE_COURSES,
  type AppSubscriptionPlan,
  type InteractiveCourse,
} from '../src/data/interactiveCoursesData.ts';
import { seedRealisticAcademyData } from './seedAcademyData.ts';
import {
  createDefaultTranslationAiTrainingConfig,
  type TeacherVoiceBlueprintRecord,
  type TranslationAiTrainingConfig,
  type TranslationAuditLogEntry,
} from '../src/data/translationLanguages.ts';
import {
  SEED_FEATURED_TEACHERS,
  type FeaturedTeacherProfile,
  type FeaturedTeacherTrialBooking,
} from '../src/data/featuredTeachersData.ts';

export type { FeaturedTeacherProfile, FeaturedTeacherTrialBooking };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export type LeadStatus = 'new' | 'scheduled' | 'enrolled' | 'archived';
export type PortalRole =
  | 'teacher'
  | 'student'
  | 'parent'
  | 'manager'
  | 'coordinator'
  | 'accountant';
export type StudentLifecycleStatus = 'active' | 'completed' | 'left';
export type StaffPermissionKey =
  | 'view_leads'
  | 'assign_trials'
  | 'manage_teachers'
  | 'manage_coordinators'
  | 'view_students'
  | 'manage_schedules'
  | 'view_teacher_reports'
  | 'view_fees'
  | 'manage_fees'
  | 'send_fee_reminders'
  | 'view_invoices'
  | 'manage_invoices'
  | 'view_payments'
  | 'view_finance'
  | 'manage_finance'
  | 'view_salaries'
  | 'manage_salaries'
  | 'monitor_attendance'
  | 'view_supervision'
  | 'send_duty_reminders'
  | 'handle_parent_messages'
  | 'view_direct_messages'
  | 'view_classes_monitor'
  | 'manage_pages'
  | 'view_virtual_classrooms'
  | 'create_meeting_links'
  | 'join_virtual_classrooms'
  | 'handle_support_complaints';

export type StaffRolePermissions = {
  manager: Record<StaffPermissionKey, boolean>;
  coordinator: Record<StaffPermissionKey, boolean>;
  accountant: Record<StaffPermissionKey, boolean>;
};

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
    send_fee_reminders: false,
    view_invoices: false,
    manage_invoices: false,
    view_payments: false,
    view_finance: false,
    manage_finance: false,
    view_salaries: false,
    manage_salaries: false,
    monitor_attendance: true,
    view_supervision: true,
    send_duty_reminders: true,
    handle_parent_messages: true,
    view_direct_messages: true,
    view_classes_monitor: true,
    manage_pages: false,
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
    send_fee_reminders: false,
    view_invoices: false,
    manage_invoices: false,
    view_payments: false,
    view_finance: false,
    manage_finance: false,
    view_salaries: false,
    manage_salaries: false,
    monitor_attendance: true,
    view_supervision: true,
    send_duty_reminders: true,
    handle_parent_messages: true,
    view_direct_messages: true,
    view_classes_monitor: true,
    manage_pages: false,
    view_virtual_classrooms: true,
    create_meeting_links: true,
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
    send_fee_reminders: true,
    view_invoices: true,
    manage_invoices: true,
    view_payments: true,
    view_finance: true,
    manage_finance: true,
    view_salaries: true,
    manage_salaries: true,
    monitor_attendance: false,
    view_supervision: false,
    send_duty_reminders: false,
    handle_parent_messages: false,
    view_direct_messages: false,
    view_classes_monitor: false,
    manage_pages: false,
    view_virtual_classrooms: false,
    create_meeting_links: false,
    join_virtual_classrooms: false,
    handle_support_complaints: false,
  },
};

export type AttendanceStatus = 'Present' | 'Late' | 'Absent' | 'Make-Up';
export type TuitionBillingStatus =
  | 'Active · Paid'
  | 'Trial Active'
  | 'Payment Due'
  | 'Pending Verification';

export type PaymentItemType =
  | 'tuition'
  | 'self-paced-course'
  | 'ebook'
  | 'invoice'
  | 'app-subscription';
export type PaymentRecordStatus = 'Pending Verification' | 'Paid · Verified' | 'Cancelled';
export type PaymentMethodChoice =
  | 'PayPal Wallet'
  | 'Debit / Credit Card'
  | 'Apple Pay'
  | 'Pay Later'
  | 'Venmo';

export type InvoiceStatus = 'Draft' | 'Sent · Due' | 'Paid' | 'Overdue' | 'Cancelled';

export type FeeLedgerStatus =
  | 'Paid'
  | 'Unpaid · Due'
  | 'Overdue'
  | 'Pending Verification'
  | 'Waived'
  | 'Off';

export interface FeeMonthRecord {
  id: string;
  studentId: string;
  monthKey: string;
  status: FeeLedgerStatus;
  amountUsd: number;
  paymentMethod?: string;
  referenceNote?: string;
  paidAt?: string;
  updatedAt: string;
}

export type FeeReminderTone = 'friendly' | 'formal' | 'urgent';

export interface FeeReminderRecord {
  id: string;
  studentId: string;
  studentName: string;
  recipientName: string;
  recipientEmail: string;
  monthKey: string;
  monthLabel: string;
  amountUsd: number;
  tone: FeeReminderTone;
  customNote?: string;
  emailSent: boolean;
  sentAt: string;
  sentBy: string;
}

export interface InvoiceLineItem {
  description: string;
  monthKey?: string;
  period: string;
  amountUsd: number;
  amountLocal?: number;
  hoursBilled?: number;
  attendedCount?: number;
  scheduledCount?: number;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  parentId?: string;
  recipientName: string;
  recipientEmail: string;
  recipientPhone?: string;
  planOrTitle: string;
  billingMonth: string;
  amountUsd: number;
  discountPercent: number;
  finalAmountUsd: number;
  currency?: string;
  amountLocal?: number;
  finalAmountLocal?: number;
  donationAmount?: number;
  donationAmountUsd?: number;
  attendanceBilled?: boolean;
  attendedClassesCount?: number;
  scheduledClassesCount?: number;
  perClassRateUsd?: number;
  dueDate: string;
  notes: string;
  status: InvoiceStatus;
  billingMode?: 'package' | 'hourly';
  hourlyRateUsd?: number;
  billedHours?: number;
  billToSelf?: boolean;
  includedMonthKeys?: string[];
  lineItems?: InvoiceLineItem[];
  sentAt?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrialClassSession {
  trialNumber: 1 | 2;
  date: string;
  dayOfWeek: string;
  timeSlot: string;
  timezoneLabel: string;
  durationMinutes: 30;
  teacherId: string;
  teacherName: string;
  meetingLink?: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
}

export interface ProgressReportRecord {
  id: string;
  studentId: string;
  studentName: string;
  teacherId?: string;
  teacherName?: string;
  periodType: 'weekly' | 'monthly';
  periodLabel: string;
  tajweedScore: number;
  attendanceSummary: string;
  sabaqCovered: string;
  strengths: string;
  areasToImprove: string;
  remarks: string;
  sentBy: string;
  createdAt: string;
}

export type LiveClassReportStatus =
  | 'Recording'
  | 'Uploading'
  | 'Transcribing'
  | 'Analyzing'
  | 'Generating PDF'
  | 'PDF Ready'
  | 'Sent'
  | 'Failed';

export type LiveClassReportTemplateId =
  | 'tajweed_nazra'
  | 'hifz'
  | 'arabic_grammar'
  | 'spoken_arabic'
  | 'islamic_studies'
  | 'urdu_english'
  | 'general';

export interface LiveClassPromptTemplate {
  id: LiveClassReportTemplateId;
  name: string;
  description: string;
  focusInstructions: string;
  preserveArabicTerms: boolean;
  includeTajweedBreakdown: boolean;
  updatedAt: string;
}

export interface LiveClassTranscriptSegment {
  speaker: string;
  language: 'Arabic' | 'Tajweed/Tilawat' | 'Urdu' | 'English' | 'Mixed';
  text: string;
  timestamp?: string;
}

export interface LiveClassArabicTajweedNote {
  term: string;
  category: string;
  explanation: string;
  context?: string;
}

export interface LiveClassReportRecipientDelivery {
  role: 'admin' | PortalRole;
  userId?: string;
  name: string;
  channel: 'portal' | 'email';
  deliveredAt: string;
}

export interface LiveClassAiReportRecord {
  id: string;
  sessionId: string;
  roomCode: string;
  title: string;
  courseTitle: string;
  templateId: LiveClassReportTemplateId;
  scheduleId?: string;
  startedAt: string;
  endedAt?: string;
  durationMinutes: number;
  createdByUserId?: string;
  createdByRole?: PortalRole | 'admin';
  teacherId?: string;
  teacherName: string;
  studentId?: string;
  studentName: string;
  parentIds: string[];
  coordinatorId?: string;
  managerId?: string;
  participants: Array<{ name: string; role: string; userId?: string }>;
  status: LiveClassReportStatus;
  statusHistory: Array<{ status: LiveClassReportStatus; at: string; note?: string }>;
  errorMessage?: string;
  retryCount: number;
  audioChunkCount: number;
  audioTotalBytes: number;
  audioMimeType?: string;
  detectedLanguages: string[];
  transcriptText: string;
  transcriptSegments: LiveClassTranscriptSegment[];
  summary: string;
  topicsCovered: string[];
  teacherExplanations: string[];
  arabicAndTajweedNotes: LiveClassArabicTajweedNote[];
  studentParticipationAndCorrections: string[];
  homeworkAssigned: string[];
  nextSteps: string[];
  pdfFileName?: string;
  pdfGeneratedAt?: string;
  deliveredRecipients: LiveClassReportRecipientDelivery[];
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_LIVE_CLASS_TEMPLATES: LiveClassPromptTemplate[] = [
  {
    id: 'tajweed_nazra',
    name: 'Tajweed & Quran Recitation (Tilawat / Nazra)',
    description:
      'Captures Surahs/Ayat recited, Makharij, Madd, Ghunnah, Idgham/Ikhfa rules, teacher corrections, and daily Sabaq/Sabqi practice.',
    focusInstructions:
      'Distinguish clearly between Quranic recitation (Tilawat) and spoken explanation (Urdu/English/Arabic). Preserve exact Arabic Surahs, Ayah references, and authentic Tajweed terms (Makharij, Ghunnah, Idgham, Ikhfa, Iqlab, Izhar, Qalqalah, Madd Muttasil/Munfasil/Lazim, Tafkheem/Tarqeeq) without forced awkward translation. Highlight exact pronunciation mistakes caught and corrected by the teacher plus assigned daily recitation homework.',
    preserveArabicTerms: true,
    includeTajweedBreakdown: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'hifz',
    name: 'Hifz-ul-Quran (Memorization, Sabaq, Sabqi, Manzil)',
    description:
      'Tracks new Sabaq memorized, Sabqi recent revision, Manzil/Dour portion, Mutashabihat warnings, and memory accuracy.',
    focusInstructions:
      'Separate new Sabaq (memorized lines/ayat), Sabqi (recent para/juz revision), and Manzil (old revision). Note any hesitant spots, Mutashabihat (similar verses) pointed out by the Ustad/Ustadha, fluency rating observations, and specific memorization targets for next class.',
    preserveArabicTerms: true,
    includeTajweedBreakdown: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'arabic_grammar',
    name: 'Arabic Grammar (Nahw & Sarf / Classical Arabic)',
    description:
      'Records grammatical rules, I’rab examples, verb conjugations, root letters, and morphology drills.',
    focusInstructions:
      'Keep authentic Arabic grammatical terminology intact (e.g., Ism, Fi’l, Harf, Mubtada & Khabar, Fa’il, Maf’ul bihi, Mudaf Ilayh, Awzan, Harf-ul-Jarr, I’rab markings). Show Arabic examples alongside clear Urdu/English explanation covered by the teacher and practice sentences assigned.',
    preserveArabicTerms: true,
    includeTajweedBreakdown: false,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'spoken_arabic',
    name: 'Spoken Arabic & Conversation',
    description:
      'Summarizes dialogue scenarios, vocabulary phrases, pronunciation coaching, and conversation drills.',
    focusInstructions:
      'Highlight key Arabic conversational phrases with diacritics/context, student speaking practice, vocabulary expansion, teacher corrections on natural phrasing, and real-life speaking homework.',
    preserveArabicTerms: true,
    includeTajweedBreakdown: false,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'islamic_studies',
    name: 'Islamic Studies, Fiqh, Seerah & Duas',
    description:
      'Captures Islamic concepts, Hadith/Ayah references, daily Duas/Masnoon Adhkar, and character/Tarbiyah lessons.',
    focusInstructions:
      'Document key Islamic teachings, Duas/Surahs reviewed, student questions and teacher answers, Q&A clarifications, and practical character/worship habits assigned for the week.',
    preserveArabicTerms: true,
    includeTajweedBreakdown: false,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'urdu_english',
    name: 'Urdu / English Bilingual Coaching',
    description:
      'Clear bilingual lesson summary focusing on comprehension, reading, writing, and parent-friendly feedback.',
    focusInstructions:
      'Capture the main teaching points, vocabulary or reading passages practiced, comprehension feedback, and homework clearly so both student and parents can review easily.',
    preserveArabicTerms: true,
    includeTajweedBreakdown: false,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'general',
    name: 'General Live Class / Parent-Teacher Review',
    description:
      'Balanced summary for trials, evaluations, mentoring meetings, and multi-subject sessions.',
    focusInstructions:
      'Summarize the core topics discussed, key explanations/assessments shared, student participation or parent questions, and clear next action items.',
    preserveArabicTerms: true,
    includeTajweedBreakdown: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

export interface PaymentRecord {
  id: string;
  referenceId: string;
  itemType: PaymentItemType;
  itemId: string;
  itemTitle: string;
  payerName: string;
  payerEmail: string;
  studentId?: string;
  studentIds?: string[];
  monthKeys?: string[];
  parentId?: string;
  amountUsd: number;
  currency?: string;
  amountLocal?: number;
  donationAmount?: number;
  donationAmountUsd?: number;
  method: 'PayPal';
  paymentMethod?: PaymentMethodChoice;
  paypalOrderId?: string;
  paypalTransactionRef?: string;
  status: PaymentRecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface LeadRecord {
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

export interface VirtualMeetingRoom {
  id: string;
  roomCode: string;
  title: string;
  hostName: string;
  studentId?: string;
  studentName?: string;
  teacherId?: string;
  teacherName?: string;
  coordinatorId?: string;
  createdByRole: 'admin' | 'manager' | 'coordinator' | 'system';
  createdByName: string;
  isPermanentStudentRoom: boolean;
  allowDirectGuestJoin?: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MakeUpClassRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  studentId: string;
  studentName: string;
  parentId?: string;
  originalDate: string;
  makeUpDate: string;
  timeSlot: string;
  durationMinutes: 30 | 40 | 60;
  courseTitle: string;
  meetingLink: string;
  reason?: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  isSubstitute?: boolean;
  approvalStatus?: 'Pending Approval' | 'Approved' | 'Declined';
  proposedOffsetMinutes?: number;
  studentTimezoneLabel?: string;
  teacherDateIso?: string;
  teacherTimeSlot?: string;
  teacherTimezoneLabel?: string;
  approvedByUserId?: string;
  approvedByName?: string;
  approvedByRole?: 'student' | 'parent' | 'admin' | 'staff';
  approvedAt?: string;
  declinedByUserId?: string;
  declinedByRole?: 'student' | 'parent' | 'admin' | 'staff';
  declinedAt?: string;
  declineReason?: string;
  originalTeacherId?: string;
  originalTeacherName?: string;
  leaveRequestId?: string;
  lastLessonSummary?: string;
  lastHomeworkSummary?: string;
  studentProgressNote?: string;
  createdAt: string;
}

export interface ParentMessageRecord {
  id: string;
  parentId: string;
  parentName: string;
  parentEmail: string;
  studentId?: string;
  studentName?: string;
  coordinatorId?: string;
  subject: string;
  message: string;
  status: 'Open' | 'Replied' | 'Resolved';
  replies: {
    id: string;
    senderId: string;
    senderName: string;
    senderRole: string;
    body: string;
    createdAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface DirectMessageRecord {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: PortalRole | 'admin';
  recipientId: string;
  recipientName: string;
  recipientRole: PortalRole | 'admin';
  studentId?: string;
  studentName?: string;
  body: string;
  createdAt: string;
  readAt?: string;
}

export interface SupervisionReminderRecord {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: PortalRole | 'admin';
  recipientId: string;
  recipientName: string;
  recipientRole: PortalRole;
  targetUserId?: string;
  targetUserName?: string;
  targetRole?: PortalRole;
  category: 'attendance' | 'homework' | 'online-presence' | 'offline' | 'schedule' | 'general';
  message: string;
  createdAt: string;
}

export interface PortalNotification {
  id: string;
  recipientRole: 'admin' | PortalRole;
  recipientUserId?: string;
  title: string;
  message: string;
  category: 'lead' | 'trial' | 'makeup' | 'fee' | 'homework' | 'message' | 'system';
  targetTab?: string;
  readByUserIds: string[];
  createdAt: string;
}

export interface CustomSitePage {
  id: string;
  slug: string;
  title: string;
  arabicAccent?: string;
  body: string;
  ctaLabel?: string;
  ctaRoute?: 'book-trial' | 'live-courses' | 'interactive' | 'home';
  visible: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TeacherSalaryStatus = 'Paid' | 'Unpaid';

export interface TeacherSalaryRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  monthKey: string;
  attendedSessions: number;
  loggedHours: number;
  hourlyRatePkrSnapshot: number;
  bonusPkr: number;
  deductionPkr: number;
  totalSalaryPkr: number;
  status: TeacherSalaryStatus;
  paymentMethod?: string;
  referenceNote?: string;
  paidAt?: string;
  expenseEntryId?: string;
  updatedAt: string;
}

export type FinanceTransactionType = 'income' | 'expense';
export type FinanceCurrencyCode = 'PKR' | 'USD' | 'GBP' | 'EUR' | 'CAD' | 'AUD' | 'SGD';

export type FinanceFxRates = Record<FinanceCurrencyCode, number>;

export const DEFAULT_FINANCE_FX_RATES: FinanceFxRates = {
  PKR: 1,
  USD: 278,
  GBP: 352,
  EUR: 300,
  CAD: 204,
  AUD: 182,
  SGD: 207,
};

export interface FinanceTransaction {
  id: string;
  type: FinanceTransactionType;
  category: string;
  title: string;
  monthKey: string;
  date: string;
  originalCurrency: FinanceCurrencyCode;
  originalAmount: number;
  exchangeRateToPkr: number;
  amountPkr: number;
  notes?: string;
  sourceRef?: string;
  createdAt: string;
  updatedAt: string;
}

export type TeacherAttendanceDayStatus = 'Present' | 'Absent' | 'Leave' | 'Sick';
export type TeacherClassSessionStatus =
  | 'Scheduled'
  | 'Live Active'
  | 'On Time'
  | 'Late'
  | 'Missed'
  | 'Cancelled'
  | 'Substituted'
  | 'Make-Up';

export interface TeacherDayAttendanceRecord {
  id: string;
  teacherId: string;
  date: string; // YYYY-MM-DD
  status: TeacherAttendanceDayStatus;
  reason?: string;
  leaveRequestId?: string;
  updatedBy?: string;
  updatedAt: string;
}

export interface TeacherClassSessionLog {
  id: string;
  teacherId: string;
  date: string; // YYYY-MM-DD
  scheduleId?: string;
  makeUpId?: string;
  studentId: string;
  studentName: string;
  courseTitle: string;
  timeSlot: string;
  durationMinutes: number;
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
  updatedAt: string;
}

export interface TeacherLeaveRequestRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  type: 'Leave' | 'Sick';
  startDate: string;
  endDate: string;
  durationLabel?: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  affectedStudentIds?: string[];
  substituteSummary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherMonthlyReportRecord {
  id: string;
  monthKey: string;
  monthLabel: string;
  teacherId: string;
  teacherName: string;
  specialty?: string;
  assignedStudentsCount: number;
  scheduledClassesCount: number;
  attendedClassesCount: number;
  onTimeCount: number;
  lateCount: number;
  missedCount: number;
  leaveDaysCount: number;
  coPresenceMinutes: number;
  homeworkTrackedRate: number;
  averageTajweedRating: number;
  openComplaintsCount: number;
  resolvedComplaintsCount: number;
  attendanceRate: number;
  punctualityRate: number;
  overallScore: number;
  performanceGrade: 'Outstanding' | 'Very Good' | 'Satisfactory' | 'Needs Attention';
  summaryText: string;
  emailedToStaffCount?: number;
  generatedBy?: string;
  generatedAt: string;
}

export interface SupportComplaintTicket {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: 'parent' | 'student';
  studentId?: string;
  studentName?: string;
  topic: string;
  subject: string;
  message: string;
  assignedTeacherName?: string;
  coordinatorId?: string;
  status: 'Open' | 'In Review' | 'Resolved';
  replies: {
    id: string;
    senderId: string;
    senderName: string;
    senderRole: string;
    body: string;
    createdAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface DonationLedgerEntry {
  id: string;
  type: 'received' | 'disbursed';
  amount: number;
  currency: string;
  amountPkr: number;
  donorName?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  recipientOrPurpose: string;
  date: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface CertificateRecord {
  id: string;
  serialNumber: string;
  studentId: string;
  studentName: string;
  courseTitle: string;
  categoryLabel: string;
  completionDate: string;
  gradeLabel: string;
  issuedByName: string;
  remarks?: string;
  emailedAt?: string;
  createdAt: string;
}

export interface PortalUser {
  id: string;
  role: PortalRole;
  fullName: string;
  email: string;
  phone?: string;
  country?: string;
  timezone?: string;
  countryOrTimezone?: string;
  passwordSalt: string;
  passwordHash: string;
  visiblePassword?: string;
  avatarUrl?: string;
  active: boolean;
  // Teacher-specific fields
  gender?: 'Male' | 'Female' | string;
  specialty?: string;
  defaultMeetingLink?: string;
  personalMeetingCode?: string;
  allowPersonalMeetingLink?: boolean;
  allowScheduleMakeUpShift?: boolean;
  allowEditRegularSchedule?: boolean;
  teacherWeeklyAvailability?: Record<string, string[]>;
  hourlyRatePkr?: number;
  // Student-specific fields
  enrolledLiveClasses?: boolean;
  studentStatus?: StudentLifecycleStatus;
  statusReason?: string;
  statusChangedAt?: string;
  completedCourseTitle?: string;
  courseTitle?: string;
  assignedTeacherId?: string;
  assignedCoordinatorId?: string;
  assignedManagerId?: string;
  permanentMeetingCode?: string;
  currentMilestone?: string;
  tuitionPlanName?: string;
  classDurationMinutes?: 30 | 40 | 60;
  tuitionCurrency?: string;
  customMonthlyFeeLocal?: number;
  customMonthlyFeeUsd?: number;
  hourlyRateLocal?: number;
  hourlyRateUsd?: number;
  isFlexibleSchedule?: boolean;
  applySiblingDiscount?: boolean;
  isAdultStudent?: boolean;
  trialClasses?: TrialClassSession[];
  tuitionStatus?: TuitionBillingStatus;
  meritPoints?: number;
  enrolledSelfPacedIds?: string[];
  enrolledEbookIds?: string[];
  enrolledInteractiveCourseIds?: string[];
  completedLessonIds?: string[];
  appSubscriptionPlan?: 'none' | 'monthly' | 'yearly';
  appSubscriptionExpiresAt?: string;
  interactiveXp?: number;
  completedInteractiveLessonIds?: string[];
  // Parent-specific fields
  linkedStudentIds?: string[];
  alsoEnrolledAsStudent?: boolean;
  // Staff (Manager / Coordinator / Accountant) optional per-user overrides
  customPermissions?: Partial<Record<StaffPermissionKey, boolean>>;
  lastSeenAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicPortalUser {
  id: string;
  role: PortalRole;
  fullName: string;
  email: string;
  phone?: string;
  country?: string;
  timezone?: string;
  countryOrTimezone?: string;
  avatarUrl?: string;
  active: boolean;
  specialty?: string;
  defaultMeetingLink?: string;
  personalMeetingCode?: string;
  allowPersonalMeetingLink?: boolean;
  allowScheduleMakeUpShift?: boolean;
  allowEditRegularSchedule?: boolean;
  teacherWeeklyAvailability?: Record<string, string[]>;
  enrolledLiveClasses?: boolean;
  studentStatus?: StudentLifecycleStatus;
  statusReason?: string;
  statusChangedAt?: string;
  completedCourseTitle?: string;
  courseTitle?: string;
  assignedTeacherId?: string;
  assignedCoordinatorId?: string;
  assignedManagerId?: string;
  permanentMeetingCode?: string;
  currentMilestone?: string;
  tuitionPlanName?: string;
  classDurationMinutes?: 30 | 40 | 60;
  tuitionCurrency?: string;
  customMonthlyFeeLocal?: number;
  customMonthlyFeeUsd?: number;
  hourlyRateLocal?: number;
  hourlyRateUsd?: number;
  isFlexibleSchedule?: boolean;
  applySiblingDiscount?: boolean;
  isAdultStudent?: boolean;
  trialClasses?: TrialClassSession[];
  tuitionStatus?: TuitionBillingStatus;
  meritPoints?: number;
  enrolledSelfPacedIds?: string[];
  enrolledEbookIds?: string[];
  enrolledInteractiveCourseIds?: string[];
  completedLessonIds?: string[];
  appSubscriptionPlan?: 'none' | 'monthly' | 'yearly';
  appSubscriptionExpiresAt?: string;
  interactiveXp?: number;
  completedInteractiveLessonIds?: string[];
  linkedStudentIds?: string[];
  alsoEnrolledAsStudent?: boolean;
  customPermissions?: Partial<Record<StaffPermissionKey, boolean>>;
  lastSeenAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPortalUser extends PublicPortalUser {
  visiblePassword?: string;
  hourlyRatePkr?: number;
}

export interface ClassSchedule {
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
  durationMinutes: 30 | 40 | 60;
  meetingLink: string;
  active: boolean;
  isTrial?: boolean;
  createdAt: string;
  updatedAt: string;
}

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
  durationMinutes?: number;
  withTeacherMinutes?: number;
  liveSessionCount?: number;
  joinedAt?: string;
  leftAt?: string;
  autoRecorded?: boolean;
  isUnscheduledExtra?: boolean;
  createdAt: string;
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
  ownerEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpFrom: string;
  ownerWhatsappNumber: string;
  whatsappPhoneNumberId: string;
  twilioWhatsappFrom: string;
}

export interface SentEmailLog {
  id: string;
  templateId: string;
  templateName: string;
  recipientName: string;
  recipientEmail: string;
  subject: string;
  provider: string;
  sentAt: string;
}

export interface AdminCredential {
  salt: string;
  hash: string;
  updatedAt: string;
}

export interface AdminProfileInfo {
  fullName?: string;
  email?: string;
  avatarUrl?: string;
  timezone?: string;
  phone?: string;
  updatedAt?: string;
}

export interface ComingSoonSubscriber {
  id: string;
  email: string;
  targetType: 'page' | 'self-paced' | 'interactive';
  targetId: string;
  targetLabel: string;
  createdAt: string;
}

export interface PushSubscriptionRecord {
  id: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userId: string;
  role: 'admin' | PortalRole;
  userName: string;
  deviceLabel?: string;
  userAgent?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VapidKeyPairConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
  createdAt: string;
}

export interface SyncedSeedRegistry {
  blogCategories: string[];
  blogArticles: string[];
  selfPacedCourses: string[];
  ebooks: string[];
  videos: string[];
  interactiveCourses: string[];
  featuredTeachers: string[];
}

export interface AcademyDatabase {
  adminCredential: AdminCredential | null;
  adminProfile?: AdminProfileInfo;
  leads: LeadRecord[];
  blogCategories: BlogCategoryOption[];
  blogArticles: BlogArticle[];
  tuitionSettings: TuitionSettings;
  integrations: IntegrationSettings;
  portalUsers: PortalUser[];
  schedules: ClassSchedule[];
  lessonLogs: LessonLog[];
  selfPacedCourses: SelfPacedCourse[];
  ebooks: EbookItem[];
  videos: AcademyVideo[];
  payments: PaymentRecord[];
  invoices: InvoiceRecord[];
  feeLedger: FeeMonthRecord[];
  feeReminders: FeeReminderRecord[];
  progressReports: ProgressReportRecord[];
  interactiveCourses: InteractiveCourse[];
  interactiveCatalogVersion?: number;
  appSubscriptionPlans: AppSubscriptionPlan[];
  teacherSalaries: TeacherSalaryRecord[];
  financeTransactions: FinanceTransaction[];
  financeFxRates: FinanceFxRates;
  certificates: CertificateRecord[];
  hiddenPages: string[];
  comingSoonPages: string[];
  comingSoonSubscribers: ComingSoonSubscriber[];
  customPages: CustomSitePage[];
  staffPermissions: StaffRolePermissions;
  staffPermissionsVersion?: number;
  makeUpClasses: MakeUpClassRecord[];
  parentMessages: ParentMessageRecord[];
  directMessages: DirectMessageRecord[];
  supervisionReminders: SupervisionReminderRecord[];
  notifications: PortalNotification[];
  virtualRooms: VirtualMeetingRoom[];
  teacherAttendanceDays: TeacherDayAttendanceRecord[];
  teacherClassLogs: TeacherClassSessionLog[];
  teacherLeaveRequests: TeacherLeaveRequestRecord[];
  teacherMonthlyReports: TeacherMonthlyReportRecord[];
  supportTickets: SupportComplaintTicket[];
  donationLedger: DonationLedgerEntry[];
  liveClassReports: LiveClassAiReportRecord[];
  liveClassReportTemplates: LiveClassPromptTemplate[];
  sentEmailLogs: SentEmailLog[];
  voiceBlueprints: TeacherVoiceBlueprintRecord[];
  translationAuditLogs: TranslationAuditLogEntry[];
  roomTranslationConfigs: Record<
    string,
    Record<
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
    >
  >;
  roomTranslationPreferences?: Record<
    string,
    {
      teacherSpokenLanguage?: string;
      studentToTeacherEnabled?: boolean;
      teacherTargetLanguageCode?: string;
      updatedBy?: string;
      updatedByRole?: string;
      updatedAt?: string;
    }
  >;
  translationTraining?: TranslationAiTrainingConfig;
  featuredTeachers: FeaturedTeacherProfile[];
  featuredTeacherLeads: FeaturedTeacherTrialBooking[];
  pushSubscriptions?: PushSubscriptionRecord[];
  vapidKeys?: VapidKeyPairConfig;
  sentPushReminderKeys?: Record<string, string>;
  syncedSeedRegistry?: SyncedSeedRegistry;
}

export function generatePermanentRoomCode(prefix = 'afq'): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

export function getDataBaseDir(): string {
  const configuredDir = process.env.DATA_DIR?.trim();
  const baseDir = configuredDir
    ? path.resolve(configuredDir)
    : path.resolve(__dirname, '..', 'data');
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  return baseDir;
}

function getDbFilePath(): string {
  return path.join(getDataBaseDir(), 'academy-db.json');
}

function buildSeedDatabase(): AcademyDatabase {
  return {
    adminCredential: null,
    leads: [],
    blogCategories: structuredClone(DEFAULT_BLOG_CATEGORIES),
    blogArticles: structuredClone(BLOG_ARTICLES),
    tuitionSettings: {
      familyDiscountPercent: 10,
      plans: structuredClone(TUITION_PLANS),
    },
    integrations: {
      ga4MeasurementId: '',
      adsensePublisherId: '',
      googleSiteVerification: '',
      paypalClientId: process.env.PAYPAL_CLIENT_ID?.trim() || '',
      paypalBusinessEmail: '',
      paypalMeHandle: '',
      paypalSandbox: true,
      ownerEmail: process.env.OWNER_EMAIL?.trim() || '',
      smtpHost: process.env.SMTP_HOST?.trim() || '',
      smtpPort: Number(process.env.SMTP_PORT) || 465,
      smtpSecure: process.env.SMTP_SECURE !== 'false',
      smtpUser: process.env.SMTP_USER?.trim() || '',
      smtpFrom: process.env.SMTP_FROM?.trim() || '',
      ownerWhatsappNumber: process.env.OWNER_WHATSAPP_NUMBER?.trim() || '',
      whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '',
      twilioWhatsappFrom: process.env.TWILIO_WHATSAPP_FROM?.trim() || '',
    },
    portalUsers: [],
    schedules: [],
    lessonLogs: [],
    selfPacedCourses: structuredClone(SEED_SELF_PACED_COURSES),
    ebooks: structuredClone(SEED_EBOOKS),
    videos: structuredClone(SEED_VIDEOS),
    payments: [],
    invoices: [],
    feeLedger: [],
    feeReminders: [],
    progressReports: [],
    interactiveCourses: structuredClone(SEED_INTERACTIVE_COURSES),
    interactiveCatalogVersion: 4,
    appSubscriptionPlans: structuredClone(DEFAULT_APP_SUBSCRIPTION_PLANS),
    teacherSalaries: [],
    financeTransactions: [],
    financeFxRates: { ...DEFAULT_FINANCE_FX_RATES },
    certificates: [],
    hiddenPages: [],
    comingSoonPages: [],
    comingSoonSubscribers: [],
    customPages: [],
    staffPermissions: structuredClone(DEFAULT_STAFF_PERMISSIONS),
    staffPermissionsVersion: 4,
    makeUpClasses: [],
    parentMessages: [],
    directMessages: [],
    supervisionReminders: [],
    notifications: [],
    virtualRooms: [],
    teacherAttendanceDays: [],
    teacherClassLogs: [],
    teacherLeaveRequests: [],
    teacherMonthlyReports: [],
    supportTickets: [],
    donationLedger: [],
    liveClassReports: [],
    liveClassReportTemplates: structuredClone(DEFAULT_LIVE_CLASS_TEMPLATES),
    sentEmailLogs: [],
    voiceBlueprints: [],
    translationAuditLogs: [],
    roomTranslationConfigs: {},
    roomTranslationPreferences: {},
    translationTraining: createDefaultTranslationAiTrainingConfig(),
    featuredTeachers: structuredClone(SEED_FEATURED_TEACHERS),
    featuredTeacherLeads: [],
    pushSubscriptions: [],
    sentPushReminderKeys: {},
    syncedSeedRegistry: {
      blogCategories: DEFAULT_BLOG_CATEGORIES.map((c) => c.id),
      blogArticles: BLOG_ARTICLES.map((b) => b.id),
      selfPacedCourses: SEED_SELF_PACED_COURSES.map((c) => c.id),
      ebooks: SEED_EBOOKS.map((e) => e.id),
      videos: SEED_VIDEOS.map((v) => v.id),
      interactiveCourses: SEED_INTERACTIVE_COURSES.map((ic) => ic.id),
      featuredTeachers: SEED_FEATURED_TEACHERS.map((ft) => ft.id),
    },
  };
}

function createPopulatedSeedDatabase(): AcademyDatabase {
  const db = buildSeedDatabase();
  seedRealisticAcademyData(db);
  return db;
}

export function sanitizeUserForClient(user: PortalUser): PublicPortalUser {
  const {
    passwordSalt: _salt,
    passwordHash: _hash,
    visiblePassword: _visible,
    hourlyRatePkr: _hourlyRatePkr,
    ...safe
  } = user;
  return safe;
}

export function sanitizeUserForAdmin(user: PortalUser): AdminPortalUser {
  const { passwordSalt: _salt, passwordHash: _hash, ...safe } = user;
  return safe;
}

export function readDatabase(): AcademyDatabase {
  const dbPath = getDbFilePath();
  if (!fs.existsSync(dbPath)) {
    const initial = createPopulatedSeedDatabase();
    writeDatabase(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(dbPath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AcademyDatabase>;
    const seed = buildSeedDatabase();
    const rawInt = (parsed.integrations ?? {}) as Partial<IntegrationSettings>;
    const needsInteractiveMigration = parsed.interactiveCatalogVersion !== 4;
    const migratedDb: AcademyDatabase = {
      adminCredential: parsed.adminCredential ?? null,
      adminProfile: parsed.adminProfile,
      leads: Array.isArray(parsed.leads) ? parsed.leads : [],
      blogCategories:
        Array.isArray(parsed.blogCategories) && parsed.blogCategories.length > 0
          ? parsed.blogCategories
          : seed.blogCategories,
      blogArticles:
        Array.isArray(parsed.blogArticles) && parsed.blogArticles.length > 0
          ? parsed.blogArticles
          : seed.blogArticles,
      tuitionSettings:
        parsed.tuitionSettings && Array.isArray(parsed.tuitionSettings.plans)
          ? parsed.tuitionSettings
          : seed.tuitionSettings,
      integrations: {
        ga4MeasurementId: String(rawInt.ga4MeasurementId || ''),
        adsensePublisherId: String(rawInt.adsensePublisherId || ''),
        googleSiteVerification: String(rawInt.googleSiteVerification || ''),
        paypalClientId: String(
          rawInt.paypalClientId || process.env.PAYPAL_CLIENT_ID?.trim() || ''
        ),
        paypalBusinessEmail: String(rawInt.paypalBusinessEmail || ''),
        paypalMeHandle: String(rawInt.paypalMeHandle || ''),
        paypalSandbox:
          typeof rawInt.paypalSandbox === 'boolean' ? rawInt.paypalSandbox : true,
        ownerEmail: String(rawInt.ownerEmail || process.env.OWNER_EMAIL?.trim() || ''),
        smtpHost: String(rawInt.smtpHost || process.env.SMTP_HOST?.trim() || ''),
        smtpPort:
          Number.isFinite(Number(rawInt.smtpPort)) && Number(rawInt.smtpPort) > 0
            ? Number(rawInt.smtpPort)
            : Number(process.env.SMTP_PORT) || 465,
        smtpSecure:
          typeof rawInt.smtpSecure === 'boolean'
            ? rawInt.smtpSecure
            : process.env.SMTP_SECURE !== 'false',
        smtpUser: String(rawInt.smtpUser || process.env.SMTP_USER?.trim() || ''),
        smtpFrom: String(rawInt.smtpFrom || process.env.SMTP_FROM?.trim() || ''),
        ownerWhatsappNumber: String(
          rawInt.ownerWhatsappNumber || process.env.OWNER_WHATSAPP_NUMBER?.trim() || ''
        ),
        whatsappPhoneNumberId: String(
          rawInt.whatsappPhoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || ''
        ),
        twilioWhatsappFrom: String(
          rawInt.twilioWhatsappFrom || process.env.TWILIO_WHATSAPP_FROM?.trim() || ''
        ),
      },
      portalUsers: Array.isArray(parsed.portalUsers) ? parsed.portalUsers : [],
      schedules: Array.isArray(parsed.schedules) ? parsed.schedules : [],
      lessonLogs: Array.isArray(parsed.lessonLogs) ? parsed.lessonLogs : [],
      selfPacedCourses:
        Array.isArray(parsed.selfPacedCourses) && parsed.selfPacedCourses.length > 0
          ? parsed.selfPacedCourses
          : seed.selfPacedCourses,
      ebooks:
        Array.isArray(parsed.ebooks) && parsed.ebooks.length > 0
          ? parsed.ebooks
          : seed.ebooks,
      videos:
        Array.isArray(parsed.videos) && parsed.videos.length > 0
          ? parsed.videos
          : seed.videos,
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
      feeLedger: Array.isArray(parsed.feeLedger) ? parsed.feeLedger : [],
      feeReminders: Array.isArray(parsed.feeReminders) ? parsed.feeReminders : [],
      progressReports: Array.isArray(parsed.progressReports)
        ? parsed.progressReports
        : [],
      interactiveCourses: needsInteractiveMigration
        ? seed.interactiveCourses
        : Array.isArray(parsed.interactiveCourses) && parsed.interactiveCourses.length > 0
          ? parsed.interactiveCourses
          : seed.interactiveCourses,
      interactiveCatalogVersion: 4,
      appSubscriptionPlans:
        needsInteractiveMigration ||
        !Array.isArray(parsed.appSubscriptionPlans) ||
        parsed.appSubscriptionPlans.length === 0
          ? seed.appSubscriptionPlans
          : parsed.appSubscriptionPlans,
      teacherSalaries: Array.isArray(parsed.teacherSalaries) ? parsed.teacherSalaries : [],
      financeTransactions: Array.isArray(parsed.financeTransactions)
        ? parsed.financeTransactions
        : [],
      financeFxRates: {
        ...DEFAULT_FINANCE_FX_RATES,
        ...(parsed.financeFxRates || {}),
        PKR: 1,
      },
      certificates: Array.isArray(parsed.certificates) ? parsed.certificates : [],
      hiddenPages: Array.isArray(parsed.hiddenPages) ? parsed.hiddenPages : [],
      comingSoonPages: Array.isArray(parsed.comingSoonPages) ? parsed.comingSoonPages : [],
      comingSoonSubscribers: Array.isArray(parsed.comingSoonSubscribers)
        ? parsed.comingSoonSubscribers
        : [],
      customPages: Array.isArray(parsed.customPages) ? parsed.customPages : [],
      staffPermissions: {
        manager: {
          ...DEFAULT_STAFF_PERMISSIONS.manager,
          ...(parsed.staffPermissions?.manager || {}),
          ...(parsed.staffPermissionsVersion !== 2 &&
          parsed.staffPermissionsVersion !== 3 &&
          parsed.staffPermissionsVersion !== 4
            ? { view_fees: false, manage_fees: false }
            : {}),
        },
        coordinator: {
          ...DEFAULT_STAFF_PERMISSIONS.coordinator,
          ...(parsed.staffPermissions?.coordinator || {}),
        },
        accountant: {
          ...DEFAULT_STAFF_PERMISSIONS.accountant,
          ...(parsed.staffPermissions?.accountant || {}),
        },
      },
      staffPermissionsVersion: 4,
      makeUpClasses: Array.isArray(parsed.makeUpClasses) ? parsed.makeUpClasses : [],
      parentMessages: Array.isArray(parsed.parentMessages) ? parsed.parentMessages : [],
      directMessages: Array.isArray(parsed.directMessages) ? parsed.directMessages : [],
      supervisionReminders: Array.isArray(parsed.supervisionReminders)
        ? parsed.supervisionReminders
        : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      virtualRooms: Array.isArray(parsed.virtualRooms) ? parsed.virtualRooms : [],
      teacherAttendanceDays: Array.isArray(parsed.teacherAttendanceDays)
        ? parsed.teacherAttendanceDays
        : [],
      teacherClassLogs: Array.isArray(parsed.teacherClassLogs)
        ? parsed.teacherClassLogs
        : [],
      teacherLeaveRequests: Array.isArray(parsed.teacherLeaveRequests)
        ? parsed.teacherLeaveRequests
        : [],
      teacherMonthlyReports: Array.isArray(parsed.teacherMonthlyReports)
        ? parsed.teacherMonthlyReports
        : [],
      supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : [],
      donationLedger: Array.isArray(parsed.donationLedger) ? parsed.donationLedger : [],
      liveClassReports: Array.isArray(parsed.liveClassReports) ? parsed.liveClassReports : [],
      liveClassReportTemplates:
        Array.isArray(parsed.liveClassReportTemplates) &&
        parsed.liveClassReportTemplates.length > 0
          ? parsed.liveClassReportTemplates
          : seed.liveClassReportTemplates,
      sentEmailLogs: Array.isArray(parsed.sentEmailLogs) ? parsed.sentEmailLogs : [],
      voiceBlueprints: Array.isArray(parsed.voiceBlueprints) ? parsed.voiceBlueprints : [],
      translationAuditLogs: Array.isArray(parsed.translationAuditLogs)
        ? parsed.translationAuditLogs
        : [],
      roomTranslationConfigs:
        parsed.roomTranslationConfigs && typeof parsed.roomTranslationConfigs === 'object'
          ? parsed.roomTranslationConfigs
          : {},
      roomTranslationPreferences:
        parsed.roomTranslationPreferences &&
        typeof parsed.roomTranslationPreferences === 'object'
          ? parsed.roomTranslationPreferences
          : {},
      translationTraining: (() => {
        const defaultTraining = createDefaultTranslationAiTrainingConfig();
        const raw = parsed.translationTraining;
        if (!raw || typeof raw !== 'object') return defaultTraining;
        const existingTerms = Array.isArray(raw.protectedTerms) ? raw.protectedTerms : [];
        const existingTermIds = new Set(existingTerms.map((t) => t.id));
        const mergedTerms = [
          ...existingTerms,
          ...defaultTraining.protectedTerms.filter((t) => !existingTermIds.has(t.id)),
        ];
        return {
          strictArabicAndTajweedLock:
            typeof raw.strictArabicAndTajweedLock === 'boolean'
              ? raw.strictArabicAndTajweedLock
              : true,
          strictContextAwareness:
            typeof raw.strictContextAwareness === 'boolean'
              ? raw.strictContextAwareness
              : true,
          customSystemDirective:
            typeof raw.customSystemDirective === 'string' && raw.customSystemDirective.trim()
              ? raw.customSystemDirective
              : defaultTraining.customSystemDirective,
          protectedTerms: mergedTerms,
          trainingRules:
            Array.isArray(raw.trainingRules) && raw.trainingRules.length > 0
              ? raw.trainingRules
              : defaultTraining.trainingRules,
          trainingExamples:
            Array.isArray(raw.trainingExamples) && raw.trainingExamples.length > 0
              ? raw.trainingExamples
              : defaultTraining.trainingExamples,
          updatedAt: raw.updatedAt || defaultTraining.updatedAt,
        };
      })(),
      featuredTeachers:
        Array.isArray(parsed.featuredTeachers) && parsed.featuredTeachers.length > 0
          ? parsed.featuredTeachers
          : seed.featuredTeachers,
      featuredTeacherLeads: Array.isArray(parsed.featuredTeacherLeads)
        ? parsed.featuredTeacherLeads
        : [],
      pushSubscriptions: Array.isArray(parsed.pushSubscriptions) ? parsed.pushSubscriptions : [],
      vapidKeys:
        parsed.vapidKeys &&
        typeof parsed.vapidKeys.publicKey === 'string' &&
        typeof parsed.vapidKeys.privateKey === 'string'
          ? parsed.vapidKeys
          : undefined,
      sentPushReminderKeys:
        parsed.sentPushReminderKeys && typeof parsed.sentPushReminderKeys === 'object'
          ? parsed.sentPushReminderKeys
          : {},
      syncedSeedRegistry: {
        blogCategories: Array.isArray(parsed.syncedSeedRegistry?.blogCategories)
          ? [...parsed.syncedSeedRegistry.blogCategories]
          : [],
        blogArticles: Array.isArray(parsed.syncedSeedRegistry?.blogArticles)
          ? [...parsed.syncedSeedRegistry.blogArticles]
          : [],
        selfPacedCourses: Array.isArray(parsed.syncedSeedRegistry?.selfPacedCourses)
          ? [...parsed.syncedSeedRegistry.selfPacedCourses]
          : [],
        ebooks: Array.isArray(parsed.syncedSeedRegistry?.ebooks)
          ? [...parsed.syncedSeedRegistry.ebooks]
          : [],
        videos: Array.isArray(parsed.syncedSeedRegistry?.videos)
          ? [...parsed.syncedSeedRegistry.videos]
          : [],
        interactiveCourses: Array.isArray(parsed.syncedSeedRegistry?.interactiveCourses)
          ? [...parsed.syncedSeedRegistry.interactiveCourses]
          : [],
        featuredTeachers: Array.isArray(parsed.syncedSeedRegistry?.featuredTeachers)
          ? [...parsed.syncedSeedRegistry.featuredTeachers]
          : [],
      },
    };
    const needsAcademyCohortSeed = migratedDb.portalUsers.length === 0;
    if (needsAcademyCohortSeed) {
      seedRealisticAcademyData(migratedDb);
    }
    let needsBackfillWrite = !parsed.syncedSeedRegistry;

    // Safely auto-merge ONLY brand-new code-added seed items without overwriting live edits or resurrecting deleted items
    const syncSeedCollection = <T extends { id: string; slug?: string }>(
      key: keyof SyncedSeedRegistry,
      targetList: T[],
      seedList: T[],
      prependNew: boolean
    ) => {
      const registry = migratedDb.syncedSeedRegistry!;
      const seenSet = new Set(registry[key]);
      const existingIds = new Set(targetList.map((item) => item.id));
      const existingSlugs = new Set(
        targetList
          .map((item) => (typeof item.slug === 'string' ? item.slug : ''))
          .filter(Boolean)
      );

      for (const seedItem of seedList) {
        if (seenSet.has(seedItem.id)) continue;
        seenSet.add(seedItem.id);
        registry[key].push(seedItem.id);
        needsBackfillWrite = true;

        const slugConflict =
          typeof seedItem.slug === 'string' &&
          seedItem.slug.length > 0 &&
          existingSlugs.has(seedItem.slug);
        if (!existingIds.has(seedItem.id) && !slugConflict) {
          const clone = structuredClone(seedItem);
          if (prependNew) {
            targetList.unshift(clone);
          } else {
            targetList.push(clone);
          }
          existingIds.add(seedItem.id);
          if (typeof seedItem.slug === 'string' && seedItem.slug.length > 0) {
            existingSlugs.add(seedItem.slug);
          }
        }
      }
    };

    syncSeedCollection('blogCategories', migratedDb.blogCategories, seed.blogCategories, false);
    syncSeedCollection('blogArticles', migratedDb.blogArticles, seed.blogArticles, true);
    syncSeedCollection('selfPacedCourses', migratedDb.selfPacedCourses, seed.selfPacedCourses, true);
    syncSeedCollection('ebooks', migratedDb.ebooks, seed.ebooks, true);
    syncSeedCollection('videos', migratedDb.videos, seed.videos, true);
    syncSeedCollection('interactiveCourses', migratedDb.interactiveCourses, seed.interactiveCourses, false);
    syncSeedCollection('featuredTeachers', migratedDb.featuredTeachers, seed.featuredTeachers, false);

    // Backfill permanent classroom links for students/leads and personal open rooms for teachers
    migratedDb.portalUsers = migratedDb.portalUsers.map((u) => {
      if ((u.role === 'student' || (u.role === 'parent' && u.alsoEnrolledAsStudent)) && !u.permanentMeetingCode) {
        needsBackfillWrite = true;
        const cleanSlug =
          u.id.startsWith('stu-') || u.id.startsWith('alu-') || u.id.startsWith('left-')
            ? `afq-${u.id}`
            : generatePermanentRoomCode('afq-stu');
        return { ...u, permanentMeetingCode: cleanSlug };
      }
      if (u.role === 'teacher' && (!u.personalMeetingCode || typeof u.allowPersonalMeetingLink !== 'boolean')) {
        needsBackfillWrite = true;
        return {
          ...u,
          personalMeetingCode: u.personalMeetingCode || generatePermanentRoomCode('afq-tch'),
          allowPersonalMeetingLink:
            typeof u.allowPersonalMeetingLink === 'boolean' ? u.allowPersonalMeetingLink : true,
        };
      }
      return u;
    });
    migratedDb.leads = migratedDb.leads.map((l) => {
      if (!l.permanentMeetingCode) {
        needsBackfillWrite = true;
        const cleanSlug = l.id.startsWith('lead-')
          ? `afq-${l.id}`
          : generatePermanentRoomCode('afq-trl');
        return { ...l, permanentMeetingCode: cleanSlug };
      }
      return l;
    });
    // Backfill 6 verified reviews onto seeded featured teachers if legacy database had fewer
    if (Array.isArray(migratedDb.featuredTeachers) && migratedDb.featuredTeachers.length > 0) {
      migratedDb.featuredTeachers = migratedDb.featuredTeachers.map((ft) => {
        const seedTeacher = SEED_FEATURED_TEACHERS.find(
          (s) => s.id === ft.id || s.slug === ft.slug
        );
        if (!seedTeacher) return ft;
        const existingReviews = Array.isArray(ft.reviews) ? ft.reviews : [];
        if (existingReviews.length >= 6) return ft;
        const existingIds = new Set(existingReviews.map((r) => r.id));
        const merged = [
          ...existingReviews,
          ...seedTeacher.reviews.filter((r) => !existingIds.has(r.id)),
        ].slice(0, Math.max(6, existingReviews.length));
        if (merged.length !== existingReviews.length) {
          needsBackfillWrite = true;
          return { ...ft, reviews: merged };
        }
        return ft;
      });
    }
    // Deduplicate auto-synced finance entries by sourceRef if any duplicates ever persisted
    if (migratedDb.financeTransactions.length > 0) {
      const seenSourceRefs = new Set<string>();
      const dedupedFinance = migratedDb.financeTransactions.filter((t) => {
        if (!t.sourceRef) return true;
        if (seenSourceRefs.has(t.sourceRef)) {
          needsBackfillWrite = true;
          return false;
        }
        seenSourceRefs.add(t.sourceRef);
        return true;
      });
      migratedDb.financeTransactions = dedupedFinance;
    }
    const coordList = migratedDb.portalUsers.filter((u) => u.role === 'coordinator');
    const mgrList = migratedDb.portalUsers.filter((u) => u.role === 'manager');
    if (coordList.length > 0 || mgrList.length > 0) {
      let tchIdx = 0;
      let coIdx = 0;
      migratedDb.portalUsers = migratedDb.portalUsers.map((u) => {
        if (u.role === 'teacher' && !u.assignedCoordinatorId && coordList.length > 0) {
          needsBackfillWrite = true;
          const coord = coordList[tchIdx % coordList.length];
          tchIdx += 1;
          return { ...u, assignedCoordinatorId: coord.id };
        }
        if (u.role === 'coordinator' && !u.assignedManagerId && mgrList.length > 0) {
          needsBackfillWrite = true;
          const mgr = mgrList[coIdx % mgrList.length];
          coIdx += 1;
          return { ...u, assignedManagerId: mgr.id };
        }
        return u;
      });
    }
    if (!migratedDb.portalUsers.some((u) => u.role === 'accountant')) {
      const demoPwd = process.env.DEMO_PORTAL_PASSWORD?.trim() || 'Alfurqan@2025';
      const cred = hashPassword(demoPwd);
      const nowIso = new Date().toISOString();
      migratedDb.portalUsers.push({
        id: 'acc-1',
        role: 'accountant',
        fullName: 'Saadullah Siddiqui (Chief Accountant)',
        email: 'accountant1@alfurqan.academy',
        phone: '+92 321 7744100',
        country: 'Pakistan',
        timezone: 'Asia/Karachi (PKT UTC+05:00)',
        countryOrTimezone: 'Pakistan · Asia/Karachi (PKT UTC+05:00)',
        passwordSalt: cred.salt,
        passwordHash: cred.hash,
        visiblePassword: demoPwd,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      needsBackfillWrite = true;
    }
    if (
      needsInteractiveMigration ||
      needsAcademyCohortSeed ||
      parsed.staffPermissionsVersion !== 4 ||
      needsBackfillWrite
    ) {
      writeDatabase(migratedDb);
    }
    return migratedDb;
  } catch {
    const fallback = createPopulatedSeedDatabase();
    writeDatabase(fallback);
    return fallback;
  }
}

export function writeDatabase(db: AcademyDatabase): void {
  const dbPath = getDbFilePath();
  const tmpPath = `${dbPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, dbPath);
}

export function hashPassword(password: string): AdminCredential {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return {
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
}

export function verifyPasswordHash(
  password: string,
  credential: { salt: string; hash: string }
): boolean {
  const derived = crypto.scryptSync(password, credential.salt, 64);
  const stored = Buffer.from(credential.hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
