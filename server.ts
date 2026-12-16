import { GoogleGenAI } from '@google/genai';
import 'dotenv/config';
import crypto from 'crypto';
import dns from 'dns/promises';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import { createServer as createHttpServer } from 'http';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import zlib from 'zlib';
import {
  attachClassroomSocketServer,
  emitPortalLiveAlert,
  getLiveRoomsSnapshot,
  getRoomParticipantCount,
  type VerifiedClassroomSession,
} from './server/classroomSocket.ts';
import {
  processLiveSpeechChunk,
  selectTtsVoiceName,
  testTrainedTranslation,
  testVoiceCloneSample,
  trainAiWithVoiceOrText,
} from './server/liveVoiceTranslation.ts';
import {
  createDefaultTranslationAiTrainingConfig,
  getSupportedTranslationLanguages,
  getTranslationLanguageByCode,
  isTranslationControllerRole,
  type ProtectedTajweedTermEntry,
  type ProtectedTermCategory,
  type TeacherVoiceBlueprintRecord,
  type TranslationAuditLogEntry,
  type TranslationTrainingExample,
  type TranslationTrainingRule,
} from './src/data/translationLanguages.ts';
import {
  addDaysToIso,
  classWallTimeToUtcInterval,
  getCoveredLocalHoursForTeacher,
  isHourBlockedInAvailability,
  utcMsToZonedParts,
} from './src/utils/timezoneEngine.ts';
import {
  autoAssignSubstitutesForTeacherLeave,
  buildContentOnlyZipArchive,
  buildDatabaseZipArchive,
  buildTeacherAttendanceView,
  computeStudentMeritProfile,
  enumerateDatesInclusive,
  generateMonthlyTeacherPerformanceReports,
  getDatabaseStorageStats,
  getScheduledTeacherClassesForDate,
  mergeContentPackZipArchive,
  purgePreviousYearData,
  recordParticipantJoinedClassroom,
  recordParticipantLeftClassroom,
  recordTeacherLiveClassJoin,
  respondToSubstituteApproval,
  type ContentMergeConflictMode,
  type ContentPackCategoryKey,
} from './server/academyModules.ts';
import { COURSES } from './src/data/academyData.ts';
import {
  convertLocalToUsd,
  findCurrencyOption,
  formatCurrencyAmount,
} from './src/data/worldCurrencies.ts';
import {
  inferCurrencyFromCountryCode,
  inferCurrencyFromTimezone,
  resolveHourlyRateForCurrency,
} from './src/utils/currencyEngine.ts';
import {
  SEED_FEATURED_TEACHERS,
  sortFeaturedTeachers,
  type FeaturedTeacherProfile,
  type FeaturedTeacherTrialBooking,
} from './src/data/featuredTeachersData.ts';
import type {
  BlogArticle,
  BlogBlock,
  BlogCategoryOption,
  BlogFaqItem,
} from './src/data/blogData.ts';
import {
  ACADEMY_BRAND_NAME,
  ACADEMY_LOGO_URL,
  type AcademyVideo,
  type EbookItem,
  type SelfPacedCourse,
  type SelfPacedLesson,
} from './src/data/catalogData.ts';
import type {
  AppSubscriptionPlan,
  DialogueTurn,
  InteractiveCourse,
  InteractiveLevel,
  SceneThemeId,
  VoiceProfileId,
} from './src/data/interactiveCoursesData.ts';
import {
  DEFAULT_FINANCE_FX_RATES,
  DEFAULT_STAFF_PERMISSIONS,
  generatePermanentRoomCode,
  getDataBaseDir,
  hashPassword,
  readDatabase,
  sanitizeUserForAdmin,
  sanitizeUserForClient,
  timingSafeEqualStrings,
  verifyPasswordHash,
  writeDatabase,
  type AcademyDatabase,
  type AdminProfileInfo,
  type AttendanceStatus,
  type CertificateRecord,
  type ClassSchedule,
  type ComingSoonSubscriber,
  type CustomSitePage,
  type DirectMessageRecord,
  type DonationLedgerEntry,
  type FeeLedgerStatus,
  type FeeMonthRecord,
  type FeeReminderRecord,
  type FeeReminderTone,
  type FinanceCurrencyCode,
  type FinanceFxRates,
  type FinanceTransaction,
  type InvoiceLineItem,
  type InvoiceRecord,
  type InvoiceStatus,
  type LeadRecord,
  type LeadStatus,
  type LessonLog,
  type HomeworkAttachmentItem,
  type HomeworkVideoLinkItem,
  type LiveClassAiReportRecord,
  type LiveClassPromptTemplate,
  type LiveClassReportTemplateId,
  type MakeUpClassRecord,
  type ParentMessageRecord,
  type PaymentItemType,
  type PaymentMethodChoice,
  type PaymentRecord,
  type PaymentRecordStatus,
  type PortalNotification,
  type PortalRole,
  type PortalUser,
  type ProgressReportRecord,
  type StaffPermissionKey,
  type StaffRolePermissions,
  type SupervisionReminderRecord,
  type SupportComplaintTicket,
  type SentEmailLog,
  type TeacherAttendanceDayStatus,
  type TeacherClassSessionStatus,
  type TeacherMonthlyReportRecord,
  type TeacherSalaryRecord,
  type TeacherSalaryStatus,
  type TrialClassSession,
  type TuitionBillingStatus,
  type VirtualMeetingRoom,
} from './server/store.ts';
import {
  buildBrandedAcademyEmail,
  renderAcademyTemplateEmail,
} from './server/emailTemplates.ts';
import {
  ACADEMY_EMAIL_TEMPLATE_PRESETS,
  type EmailTemplateId,
} from './src/data/emailTemplatePresets.ts';
import {
  appendLiveClassAudioChunk,
  autoFinalizeOpenSessionsForRoom,
  finalizeLiveClassAiSession,
  generateLiveClassReportPdfBuffer,
  registerLiveClassReportEmailSender,
  resolveReportPdfPath,
  retryLiveClassReportJob,
  startLiveClassAiSession,
} from './server/liveClassReportAgent.ts';

import {
  getLinkedParentIdsForStudent,
  getSubscriptionsForUser,
  getVapidPublicKey,
  notifySupervisorsPush,
  removePushSubscription,
  sendWebPushToRecipients,
  startPushReminderScheduler,
  upsertPushSubscription,
} from './server/pushNotifications.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

process.stdout?.on?.('error', () => {});
process.stderr?.on?.('error', () => {});

const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = IS_PROD ? Number(process.env.PORT) || 3000 : 3000;

let activeClassroomIo: ReturnType<typeof attachClassroomSocketServer> | null = null;

function resolveServerBaseUrl(req?: Request): string {
  const configured = process.env.APP_URL?.trim().replace(/\/$/, '');
  if (configured) return configured;
  if (req) {
    const host = req.get('host');
    if (host) return `${req.protocol}://${host}`;
  }
  return 'https://myquranschool.com';
}

// Ephemeral fallback ensures server stays operable if SESSION_SECRET env var isn't set yet
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const VALID_LEAD_STATUSES: LeadStatus[] = [
  'new',
  'scheduled',
  'enrolled',
  'archived',
];

const VALID_INVOICE_STATUSES: InvoiceStatus[] = [
  'Draft',
  'Sent · Due',
  'Paid',
  'Overdue',
  'Cancelled',
];

const VALID_FEE_LEDGER_STATUSES: FeeLedgerStatus[] = [
  'Paid',
  'Unpaid · Due',
  'Overdue',
  'Pending Verification',
  'Waived',
  'Off',
];

const VALID_FEE_REMINDER_TONES: FeeReminderTone[] = ['friendly', 'formal', 'urgent'];

const VALID_FINANCE_CURRENCIES: FinanceCurrencyCode[] = [
  'PKR',
  'USD',
  'GBP',
  'EUR',
  'CAD',
  'AUD',
  'SGD',
];

function formatMonthKeyLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const date = new Date(Date.UTC(year, monthIdx, 1));
  return date.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function parseIsoWeekdayShort(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return 'Mon';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getUTCDay()] || 'Mon';
}

function sanitizeTrialClassesInput(
  rawTrials: unknown,
  teacher: PortalUser,
  timezoneLabel: string
): TrialClassSession[] {
  if (!Array.isArray(rawTrials)) return [];
  const results: TrialClassSession[] = [];
  rawTrials.slice(0, 2).forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Record<string, unknown>;
    const date = sanitizeText(obj.date, 20);
    const timeSlot = sanitizeText(obj.timeSlot, 60);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !timeSlot) return;
    const statusRaw = sanitizeText(obj.status, 20);
    const status: TrialClassSession['status'] =
      statusRaw === 'Completed' || statusRaw === 'Cancelled' ? statusRaw : 'Scheduled';
    results.push({
      trialNumber: idx === 0 ? 1 : 2,
      date,
      dayOfWeek: parseIsoWeekdayShort(date),
      timeSlot,
      timezoneLabel: sanitizeText(obj.timezoneLabel, 80) || timezoneLabel,
      durationMinutes: 30,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      meetingLink: teacher.defaultMeetingLink || undefined,
      status,
    });
  });
  return results;
}

function syncTrialsForLeadAndStudent(
  db: AcademyDatabase,
  opts: {
    lead: LeadRecord;
    teacher: PortalUser;
    trials: TrialClassSession[];
    nowIso: string;
  }
) {
  const { lead, teacher, trials, nowIso } = opts;
  lead.assignedTeacherId = teacher.id;
  lead.assignedTeacherName = teacher.fullName;
  lead.trialClasses = trials;
  lead.status = 'scheduled';
  lead.updatedAt = nowIso;

  const matchingStudent = db.portalUsers.find(
    (u) => u.role === 'student' && u.email.toLowerCase() === lead.email.toLowerCase()
  );
  const targetStudentId = matchingStudent?.id || `lead-${lead.id}`;
  if (!lead.permanentMeetingCode) {
    lead.permanentMeetingCode =
      matchingStudent?.permanentMeetingCode || generatePermanentRoomCode('afq-trl');
  }
  const permanentRoomLink = `#classroom/${matchingStudent?.permanentMeetingCode || lead.permanentMeetingCode}`;
  if (matchingStudent) {
    matchingStudent.assignedTeacherId = teacher.id;
    if (!matchingStudent.permanentMeetingCode) {
      matchingStudent.permanentMeetingCode = lead.permanentMeetingCode;
    }
    matchingStudent.trialClasses = trials.map((tr) => ({
      ...tr,
      meetingLink: tr.meetingLink || permanentRoomLink,
    }));
    if (!matchingStudent.assignedCoordinatorId && teacher.assignedCoordinatorId) {
      matchingStudent.assignedCoordinatorId = teacher.assignedCoordinatorId;
    }
    matchingStudent.updatedAt = nowIso;
  }

  // Replace prior trial schedules for this lead/student with clean 1-on-1 30-min trial sessions
  db.schedules = db.schedules.filter(
    (s) => !(s.isTrial && (s.studentId === targetStudentId || s.studentId === `lead-${lead.id}`))
  );
  for (const tr of trials.slice().reverse()) {
    const trialSch: ClassSchedule = {
      id: `trial-${lead.id}-${tr.trialNumber}-${Date.now().toString(36)}`,
      studentId: targetStudentId,
      studentName: `${lead.fullName} (Trial ${tr.trialNumber})`,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      courseTitle: `${lead.courseTitle || 'Free 1-on-1 Trial Class'} · Trial ${tr.trialNumber} (${tr.date})`,
      daysOfWeek: [tr.dayOfWeek],
      timeSlot: tr.timeSlot,
      timezoneLabel: tr.timezoneLabel,
      teacherTimezoneLabel: teacher.timezone || 'Asia/Karachi (PKT UTC+05:00)',
      durationMinutes: 30,
      meetingLink: tr.meetingLink || permanentRoomLink,
      active: tr.status === 'Scheduled',
      isTrial: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.schedules.unshift(trialSch);
  }
}

function syncTuitionIncomeToFinance(
  db: AcademyDatabase,
  params: {
    sourceRef: string;
    title: string;
    category: string;
    currency: string;
    amountOriginal: number;
    amountUsdFallback: number;
    dateIso: string;
    notes?: string;
  }
) {
  if (!Array.isArray(db.financeTransactions)) db.financeTransactions = [];
  if (params.amountOriginal <= 0 && params.amountUsdFallback <= 0) return;
  const curCode = (VALID_FINANCE_CURRENCIES.includes(params.currency.toUpperCase() as FinanceCurrencyCode)
    ? params.currency.toUpperCase()
    : 'USD') as FinanceCurrencyCode;
  const origAmt = curCode === params.currency.toUpperCase() ? params.amountOriginal : params.amountUsdFallback;
  const rateToPkr =
    (db.financeFxRates as Record<string, number>)?.[curCode] ||
    (DEFAULT_FINANCE_FX_RATES as Record<string, number>)[curCode] ||
    278;
  const amountPkr = Math.max(1, Math.round(origAmt * rateToPkr));
  const dateOnly = params.dateIso.slice(0, 10);
  const monthKey = dateOnly.slice(0, 7);
  const existingIdx = db.financeTransactions.findIndex((t) => t.sourceRef === params.sourceRef);
  const nowIso = new Date().toISOString();
  const tx: FinanceTransaction = {
    id: existingIdx >= 0 ? db.financeTransactions[existingIdx].id : crypto.randomUUID(),
    type: 'income',
    category: params.category,
    title: params.title,
    monthKey,
    date: dateOnly,
    originalCurrency: curCode,
    originalAmount: Math.round(origAmt * 100) / 100,
    exchangeRateToPkr: rateToPkr,
    amountPkr,
    notes: params.notes,
    sourceRef: params.sourceRef,
    createdAt: existingIdx >= 0 ? db.financeTransactions[existingIdx].createdAt : nowIso,
    updatedAt: nowIso,
  };
  if (existingIdx >= 0) db.financeTransactions[existingIdx] = tx;
  else db.financeTransactions.unshift(tx);
}

function settleInvoiceLedgerMonths(
  db: AcademyDatabase,
  inv: InvoiceRecord,
  nowIso: string,
  methodLabel: string
) {
  db.portalUsers = db.portalUsers.map((u) => {
    if (u.id !== inv.studentId || u.role !== 'student') return u;
    return {
      ...u,
      tuitionStatus: 'Active · Paid',
      trialClasses: u.trialClasses?.map((tc) => ({ ...tc, status: 'Completed' })),
      updatedAt: nowIso,
    };
  });
  const monthsToClear = new Set<string>(inv.includedMonthKeys || []);
  if (Array.isArray(inv.lineItems)) {
    for (const li of inv.lineItems) {
      if (li.monthKey && /^\d{4}-\d{2}$/.test(li.monthKey)) {
        monthsToClear.add(li.monthKey);
      }
    }
  }
  if (monthsToClear.size === 0 && inv.createdAt) {
    monthsToClear.add(inv.createdAt.slice(0, 7));
  }
  const perMonthAmt =
    monthsToClear.size > 0
      ? Math.max(1, Math.round(inv.finalAmountUsd / monthsToClear.size))
      : inv.finalAmountUsd;

  for (const mk of monthsToClear) {
    if (!/^\d{4}-\d{2}$/.test(mk)) continue;
    const lIdx = db.feeLedger.findIndex(
      (r) => r.studentId === inv.studentId && r.monthKey === mk
    );
    if (lIdx >= 0) {
      db.feeLedger[lIdx] = {
        ...db.feeLedger[lIdx],
        status: 'Paid',
        paymentMethod: methodLabel,
        referenceNote: inv.invoiceNumber,
        paidAt: db.feeLedger[lIdx].paidAt || nowIso,
        updatedAt: nowIso,
      };
    } else {
      db.feeLedger.push({
        id: crypto.randomUUID(),
        studentId: inv.studentId,
        monthKey: mk,
        status: 'Paid',
        amountUsd: perMonthAmt,
        paymentMethod: methodLabel,
        referenceNote: inv.invoiceNumber,
        paidAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  const invCur = (inv.currency || 'USD').toUpperCase();
  const tuitionOriginal =
    invCur !== 'USD' && typeof inv.finalAmountLocal === 'number' && inv.finalAmountLocal > 0
      ? inv.finalAmountLocal
      : inv.finalAmountUsd;
  syncTuitionIncomeToFinance(db, {
    sourceRef: `invoice:${inv.id}`,
    title: `Invoice Paid · ${inv.invoiceNumber} (${inv.studentName})`,
    category: 'Student Tuition Fee',
    currency: invCur,
    amountOriginal: tuitionOriginal,
    amountUsdFallback: inv.finalAmountUsd,
    dateIso: inv.paidAt || nowIso,
    notes: `${inv.billingMonth} · ${methodLabel}`,
  });
}

function computeTeacherMonthlyEarnings(
  db: AcademyDatabase,
  teacher: PortalUser,
  monthKey: string
): { attendedSessions: number; loggedHours: number; hourlyRatePkr: number; autoTotalPkr: number } {
  const hourlyRatePkr =
    typeof teacher.hourlyRatePkr === 'number' && Number.isFinite(teacher.hourlyRatePkr) && teacher.hourlyRatePkr >= 0
      ? Math.round(teacher.hourlyRatePkr)
      : 1000; // Default benchmark rate: Rs. 1,000/hr (editable per teacher)
  const teacherLogs = db.lessonLogs.filter(
    (l) => l.teacherId === teacher.id && l.date.startsWith(monthKey) && l.attendance !== 'Absent'
  );
  let totalMinutes = 0;
  for (const log of teacherLogs) {
    if (typeof log.durationMinutes === 'number' && log.durationMinutes > 0) {
      totalMinutes += log.durationMinutes;
    } else {
      const sch = db.schedules.find(
        (s) => s.teacherId === teacher.id && s.studentId === log.studentId
      );
      totalMinutes += sch?.durationMinutes || 60;
    }
  }
  const loggedHours = Math.round((totalMinutes / 60) * 100) / 100;
  const autoTotalPkr = Math.round(loggedHours * hourlyRatePkr);
  return {
    attendedSessions: teacherLogs.length,
    loggedHours,
    hourlyRatePkr,
    autoTotalPkr,
  };
}

function buildPayPalGradeInvoiceHtml(inv: InvoiceRecord, baseUrl?: string): string {
  const isPaid = inv.status === 'Paid';
  const statusColor = isPaid ? '#0B6E4F' : inv.status === 'Overdue' ? '#B91C1C' : '#8C6218';
  const statusBg = isPaid ? '#E7F6F0' : inv.status === 'Overdue' ? '#FEF2F2' : '#FFF7E0';
  const paidDateStr = inv.paidAt
    ? new Date(inv.paidAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
    : '';
  const invCurrency = (inv.currency || 'USD').toUpperCase();
  const fmtMoney = (amtLocal: number | undefined, amtUsd: number) =>
    formatCurrencyAmount(
      invCurrency !== 'USD' && typeof amtLocal === 'number' && amtLocal > 0 ? amtLocal : amtUsd,
      invCurrency
    );
  const subtotalDisplay = fmtMoney(inv.amountLocal, inv.amountUsd);
  const finalDisplay = fmtMoney(inv.finalAmountLocal, inv.finalAmountUsd);
  const donationDisplay =
    typeof inv.donationAmount === 'number' && inv.donationAmount > 0
      ? formatCurrencyAmount(inv.donationAmount, invCurrency)
      : '';
  const discountDiffUsd = inv.amountUsd - inv.finalAmountUsd;
  const discountDiffLocal =
    invCurrency !== 'USD' && inv.amountLocal && inv.finalAmountLocal
      ? Math.max(0, Math.round((inv.amountLocal - inv.finalAmountLocal) * 100) / 100)
      : undefined;
  const discountDisplay = fmtMoney(discountDiffLocal, discountDiffUsd);
  const publicPayUrl = `${(baseUrl || process.env.APP_URL || '').replace(/\/$/, '')}/#invoice/${encodeURIComponent(inv.id)}`;

  const itemsToRender: InvoiceLineItem[] =
    inv.lineItems && inv.lineItems.length > 0
      ? inv.lineItems
      : [
          {
            description: inv.planOrTitle,
            period: inv.billingMonth,
            amountUsd: inv.amountUsd,
            amountLocal: inv.amountLocal,
          },
        ];
  const rowsHtml = itemsToRender
    .map((li) => {
      const extraDetails: string[] = [];
      if (typeof li.hoursBilled === 'number' && li.hoursBilled > 0) {
        extraDetails.push(`${li.hoursBilled} hrs attended`);
      }
      if (typeof li.attendedCount === 'number' && typeof li.scheduledCount === 'number') {
        extraDetails.push(`${li.attendedCount}/${li.scheduledCount} classes`);
      }
      return `<tr style="border-bottom:1px solid #E5E7EB;">
            <td style="padding:12px;font-weight:600;color:#111827;">
              ${escapeHtml(li.description)}
              ${extraDetails.length > 0 ? `<div style="font-size:11px;font-weight:500;color:#6B7280;margin-top:2px;">${escapeHtml(extraDetails.join(' · '))}</div>` : ''}
            </td>
            <td style="padding:12px;color:#4B5563;">${escapeHtml(li.period)}</td>
            <td style="padding:12px;text-align:right;font-weight:600;">${escapeHtml(fmtMoney(li.amountLocal, li.amountUsd))}</td>
          </tr>`;
    })
    .join('');

  return `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#F3F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
  <div style="max-width:640px;margin:0 auto;background:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E5E7EB;">
    <div style="background:#0B3B2E;padding:24px 28px;border-bottom:4px solid #C28E2B;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="vertical-align:middle;">
            <img src="${escapeHtml(ACADEMY_LOGO_URL)}" alt="${ACADEMY_BRAND_NAME}" style="height:40px;background:#FFFFFF;padding:4px 8px;border-radius:6px;display:inline-block;vertical-align:middle;" />
            <div style="margin-top:10px;color:#FFFFFF;font-size:20px;font-weight:700;">${escapeHtml(ACADEMY_BRAND_NAME)}</div>
            <div style="color:#F5D68E;font-size:12px;">Official Online Quran &amp; Arabic Tuition Invoice · Currency: ${escapeHtml(invCurrency)}</div>
          </td>
          <td style="text-align:right;vertical-align:top;">
            <div style="display:inline-block;padding:6px 14px;border-radius:6px;background:${statusBg};color:${statusColor};font-size:12px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;">${escapeHtml(inv.status)}</div>
            <div style="color:#FFFFFF;font-size:15px;font-weight:700;margin-top:10px;">${escapeHtml(inv.invoiceNumber)}</div>
            <div style="color:#D1FAE5;font-size:12px;margin-top:2px;">Billing: ${escapeHtml(inv.billingMonth)}</div>
          </td>
        </tr>
      </table>
    </div>
    <div style="padding:26px 28px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:22px;font-size:13px;">
        <tr>
          <td style="width:52%;vertical-align:top;padding-right:12px;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#6B7280;margin-bottom:4px;">Bill To${inv.billToSelf ? ' (Direct Student Self-Pay)' : ''}</div>
            <div style="font-weight:700;font-size:14px;color:#111827;">${escapeHtml(inv.recipientName)}</div>
            <div style="color:#4B5563;">${escapeHtml(inv.recipientEmail)}</div>
            <div style="color:#0B3B2E;font-weight:600;margin-top:4px;">Student: ${escapeHtml(inv.studentName)}</div>
          </td>
          <td style="width:48%;vertical-align:top;text-align:right;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#6B7280;margin-bottom:4px;">Invoice Details</div>
            <div style="color:#374151;">Issued: ${escapeHtml(new Date(inv.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }))}</div>
            <div style="color:#374151;">Due Date: <strong>${escapeHtml(inv.dueDate)}</strong></div>
            ${paidDateStr ? `<div style="color:#0B6E4F;font-weight:700;margin-top:2px;">Paid On: ${escapeHtml(paidDateStr)}</div>` : ''}
          </td>
        </tr>
      </table>

      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-bottom:20px;font-size:13px;">
        <thead>
          <tr style="background:#F9FAFB;border-top:1px solid #E5E7EB;border-bottom:1px solid #E5E7EB;color:#6B7280;font-size:11px;text-transform:uppercase;">
            <th style="text-align:left;padding:10px 12px;">Description</th>
            <th style="text-align:left;padding:10px 12px;">Month / Period</th>
            <th style="text-align:right;padding:10px 12px;">Amount (${escapeHtml(invCurrency)})</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:13px;margin-bottom:18px;">
        <tr>
          <td style="width:55%;vertical-align:top;">
            ${inv.attendanceBilled ? `<div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;padding:10px 12px;font-size:12px;color:#1E3A8A;margin-right:16px;"><strong>Attendance-Based Tuition:</strong> ${inv.attendedClassesCount ?? 0} of ${inv.scheduledClassesCount ?? 0} scheduled classes attended.</div>` : ''}
            ${inv.billingMode === 'hourly' && inv.billedHours ? `<div style="background:#FEFCE8;border:1px solid #FDE047;border-radius:8px;padding:10px 12px;font-size:12px;color:#854D0E;margin-right:16px;margin-top:6px;"><strong>Hourly Tuition Summary:</strong> ${inv.billedHours} total hours logged from attendance.</div>` : ''}
          </td>
          <td style="width:45%;">
            <table width="100%" cellpadding="4" cellspacing="0" border="0">
              <tr>
                <td style="color:#6B7280;">Subtotal</td>
                <td style="text-align:right;font-weight:600;">${escapeHtml(subtotalDisplay)}</td>
              </tr>
              ${inv.discountPercent > 0 ? `<tr><td style="color:#0B6E4F;">Sibling / Fee Discount (${inv.discountPercent}%)</td><td style="text-align:right;color:#0B6E4F;font-weight:600;">-${escapeHtml(discountDisplay)}</td></tr>` : ''}
              ${donationDisplay ? `<tr><td style="color:#8C6218;">Optional Donation / Sadqa</td><td style="text-align:right;color:#8C6218;font-weight:600;">+${escapeHtml(donationDisplay)}</td></tr>` : ''}
              <tr style="border-top:2px solid #0B3B2E;">
                <td style="padding-top:10px;font-size:15px;font-weight:800;color:#0B3B2E;">${isPaid ? 'Total Paid' : 'Total Due'}</td>
                <td style="padding-top:10px;text-align:right;font-size:18px;font-weight:800;color:#0B3B2E;">${escapeHtml(finalDisplay)}</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      ${!isPaid && publicPayUrl.startsWith('http') ? `<div style="text-align:center;margin:20px 0;"><a href="${escapeHtml(publicPayUrl)}" style="display:inline-block;background:#0B3B2E;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 26px;border-radius:10px;border-bottom:3px solid #C28E2B;">Pay Invoice Online (PayPal / Card / Optional Donation) &rarr;</a></div>` : ''}
      ${inv.notes ? `<div style="background:#FFFDF7;border:1px solid #E8D59C;border-radius:8px;padding:12px 14px;font-size:12px;color:#4B5563;margin-bottom:16px;"><strong>Note:</strong> ${escapeHtml(inv.notes)}</div>` : ''}
      <div style="border-top:1px solid #E5E7EB;padding-top:14px;font-size:12px;color:#6B7280;">
        Thank you for learning with <strong>${escapeHtml(ACADEMY_BRAND_NAME)}</strong>. Open your invoice payment link anytime to pay or optionally include a Donation / Sadqa contribution.
      </div>
    </div>
  </div>
</body>
</html>`;
}

const HOURS_24 = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);

const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() || '';
const aiTextClient = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;
const ttsAi = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function splitArabicTtsChunks(input: string, maxLen = 170): string[] {
  const clean = input.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const segments = clean.split(/([.!؟،;]+)/);
  const chunks: string[] = [];
  let current = '';
  for (const part of segments) {
    if (!part) continue;
    if ((current + part).length <= maxLen) {
      current += part;
    } else {
      if (current.trim()) chunks.push(current.trim());
      if (part.length > maxLen) {
        const words = part.split(/\s+/);
        let buf = '';
        for (const w of words) {
          if ((buf + ' ' + w).trim().length <= maxLen) {
            buf = (buf + ' ' + w).trim();
          } else {
            if (buf) chunks.push(buf);
            buf = w.slice(0, maxLen);
          }
        }
        current = buf;
      } else {
        current = part;
      }
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

function normalizeArabicComparison(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[؟?!.,،؛:"'()\-ـ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function computeArabicSimilarityScore(spoken: string, target: string): number {
  const a = normalizeArabicComparison(spoken);
  const b = normalizeArabicComparison(target);
  if (!a || !b) return 0;
  if (a === b || a.includes(b) || b.includes(a)) return 100;

  const wordsA = a.split(' ').filter(Boolean);
  const wordsB = b.split(' ').filter(Boolean);
  const matchedWords = wordsB.filter((wb) =>
    wordsA.some((wa) => wa === wb || wa.includes(wb) || wb.includes(wa))
  ).length;
  const wordOverlap = wordsB.length > 0 ? (matchedWords / wordsB.length) * 100 : 0;

  // Character-level Levenshtein similarity for short phrases / single words
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  const maxLen = Math.max(m, n, 1);
  const charSim = Math.max(0, Math.round(((maxLen - dp[m][n]) / maxLen) * 100));
  return Math.max(Math.round(wordOverlap), charSim);
}

// In-memory rate limiters
const leadRateLimitMap = new Map<string, { count: number; resetAt: number }>();
const authRateLimitMap = new Map<string, { count: number; resetAt: number }>();
const ttsRateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(
  map: Map<string, { count: number; resetAt: number }>,
  ip: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const entry = map.get(ip);
  if (!entry || now > entry.resetAt) {
    map.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

function sanitizeText(value: unknown, maxLen = 300): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\x00-\x1F\x7F]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeMultilineText(value: unknown, maxLen = 2000): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/g, ' ').trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
  'sharklasers.com',
  'trashmail.com',
  'throwawaymail.com',
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'fake.com',
  'invalid.com',
  'maildrop.cc',
  'getnada.com',
]);

const EMAIL_TYPO_SUGGESTIONS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahho.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmal.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
};

async function verifyContactDetailsServer(
  rawEmail: string,
  rawPhone: string
): Promise<
  | { ok: true; email: string; phone: string; mxVerified: boolean; verificationBadge: string }
  | { ok: false; field: 'email' | 'phone'; error: string }
> {
  const email = rawEmail.trim().toLowerCase();
  if (!isValidEmail(email)) {
    return { ok: false, field: 'email', error: 'Please enter a valid email address.' };
  }
  const atIdx = email.lastIndexOf('@');
  const domain = atIdx >= 0 ? email.slice(atIdx + 1) : '';
  if (!domain || !domain.includes('.') || domain.endsWith('.invalid') || domain.endsWith('.local')) {
    return {
      ok: false,
      field: 'email',
      error: 'Please provide a real email domain (e.g., gmail.com, outlook.com).',
    };
  }
  if (EMAIL_TYPO_SUGGESTIONS[domain]) {
    return {
      ok: false,
      field: 'email',
      error: `Did you mean ${email.slice(0, atIdx + 1)}${EMAIL_TYPO_SUGGESTIONS[domain]}? Please check for typos.`,
    };
  }
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return {
      ok: false,
      field: 'email',
      error: 'Disposable or placeholder email domains are not accepted. Please use your real email.',
    };
  }

  let mxVerified = false;
  try {
    const mxLookup = Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('DNS_TIMEOUT')), 2200)
      ),
    ]);
    const records = await mxLookup;
    if (Array.isArray(records) && records.length > 0) {
      mxVerified = true;
    } else {
      const aRecords = await Promise.race([
        dns.resolve4(domain),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('DNS_TIMEOUT')), 1500)
        ),
      ]);
      mxVerified = Array.isArray(aRecords) && aRecords.length > 0;
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code || (err as Error)?.message || '';
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'NXDOMAIN') {
      return {
        ok: false,
        field: 'email',
        error: `We could not verify an active mail server for "@${domain}". Please double-check your email address.`,
      };
    }
    // Offline sandbox fallback (ETIMEOUT/EAI_AGAIN/DNS_TIMEOUT) permits syntax-valid real domains
  }

  const phone = rawPhone.trim();
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    return {
      ok: false,
      field: 'phone',
      error: 'Please enter a valid international WhatsApp / phone number (country code + number).',
    };
  }
  const localDigits = digits.length > 7 ? digits.slice(-7) : digits;
  if (/^(\d)\1{6,}$/.test(localDigits) || localDigits === '1234567' || localDigits === '7654321' || localDigits === '0123456') {
    return {
      ok: false,
      field: 'phone',
      error: 'Please enter your real WhatsApp / phone number so our coordinator can reach you.',
    };
  }

  return {
    ok: true,
    email,
    phone,
    mxVerified,
    verificationBadge: mxVerified
      ? 'Email domain MX & WhatsApp verified'
      : 'Email & WhatsApp format verified',
  };
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || `article-${Date.now()}`
  );
}

const VALID_PORTAL_ROLES: PortalRole[] = [
  'teacher',
  'student',
  'parent',
  'manager',
  'coordinator',
  'accountant',
];
const VALID_STAFF_PERMISSION_KEYS: StaffPermissionKey[] = [
  'view_leads',
  'assign_trials',
  'manage_teachers',
  'manage_coordinators',
  'view_students',
  'manage_schedules',
  'view_teacher_reports',
  'view_fees',
  'manage_fees',
  'send_fee_reminders',
  'view_invoices',
  'manage_invoices',
  'view_payments',
  'view_finance',
  'manage_finance',
  'view_salaries',
  'manage_salaries',
  'monitor_attendance',
  'view_supervision',
  'send_duty_reminders',
  'handle_parent_messages',
  'view_direct_messages',
  'view_classes_monitor',
  'manage_pages',
  'view_virtual_classrooms',
  'create_meeting_links',
  'join_virtual_classrooms',
  'handle_support_complaints',
];
const VALID_HIDEABLE_PAGES = [
  'live-courses',
  'self-paced',
  'interactive',
  'videos',
  'ebooks',
  'blog',
  'tuition',
  'about',
  'contact',
  'privacy',
  'cookies',
  'terms',
  'disclaimer',
  'book-trial',
];

function getWeekdayCodeUtcOrLocal(dateStr: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return '';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0));
  const map = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return map[dt.getUTCDay()] || '';
}

function normalizeSlotKey(timeSlot: string): string {
  const clean = timeSlot.trim();
  const m12 = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(clean);
  if (m12) {
    let h = Number(m12[1]);
    const min = m12[2];
    const ampm = m12[3].toUpperCase();
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${min}`;
  }
  const m24 = /^(\d{1,2}):(\d{2})$/.exec(clean);
  if (m24) {
    return `${String(Number(m24[1])).padStart(2, '0')}:${m24[2]}`;
  }
  return clean.toLowerCase();
}

function hasTeacherSlotConflict(
  db: AcademyDatabase,
  teacherId: string,
  daysOfWeek: string[],
  timeSlot: string,
  excludeScheduleId?: string
): ClassSchedule | undefined {
  const targetKey = normalizeSlotKey(timeSlot);
  const targetDays = new Set(daysOfWeek.map((d) => d.trim().slice(0, 3).toLowerCase()));
  return db.schedules.find((s) => {
    if (excludeScheduleId && s.id === excludeScheduleId) return false;
    if (s.teacherId !== teacherId || s.active === false) return false;
    if (normalizeSlotKey(s.timeSlot) !== targetKey) return false;
    return s.daysOfWeek.some((d) => targetDays.has(d.trim().slice(0, 3).toLowerCase()));
  });
}

function resolveStudentMonthlyUsd(db: AcademyDatabase, student: PortalUser): number {
  if (
    typeof student.customMonthlyFeeUsd === 'number' &&
    Number.isFinite(student.customMonthlyFeeUsd) &&
    student.customMonthlyFeeUsd > 0
  ) {
    return Math.round(student.customMonthlyFeeUsd);
  }
  const priceMatch = /\$([0-9]{2,4})/.exec(student.tuitionPlanName || '');
  if (priceMatch) return Number(priceMatch[1]);
  const matchedPlan = db.tuitionSettings.plans.find((p) =>
    (student.tuitionPlanName || '').toLowerCase().includes(p.name.toLowerCase())
  );
  return matchedPlan ? matchedPlan.baseMonthlyUsd30 : 45;
}

const onlinePresenceMap = new Map<string, string>();
function markUserOnline(userId: string): void {
  onlinePresenceMap.set(userId, new Date().toISOString());
}
function attachPresence<T extends { id: string; lastSeenAt?: string }>(u: T): T {
  const mem = onlinePresenceMap.get(u.id);
  if (!mem) return u;
  if (!u.lastSeenAt || mem > u.lastSeenAt) {
    return { ...u, lastSeenAt: mem };
  }
  return u;
}

function resolveEffectiveStaffPermissions(
  db: AcademyDatabase,
  user: PortalUser
): Record<StaffPermissionKey, boolean> {
  if (user.role !== 'manager' && user.role !== 'coordinator' && user.role !== 'accountant') {
    const allFalse = {} as Record<StaffPermissionKey, boolean>;
    for (const k of VALID_STAFF_PERMISSION_KEYS) allFalse[k] = false;
    return allFalse;
  }
  const base = {
    ...DEFAULT_STAFF_PERMISSIONS[user.role],
    ...(db.staffPermissions?.[user.role] || {}),
  };
  if (user.customPermissions && typeof user.customPermissions === 'object') {
    for (const key of VALID_STAFF_PERMISSION_KEYS) {
      if (typeof user.customPermissions[key] === 'boolean') {
        base[key] = user.customPermissions[key] as boolean;
      }
    }
  }
  return base;
}

function hasStaffPermission(
  db: AcademyDatabase,
  user: PortalUser,
  key: StaffPermissionKey
): boolean {
  if (user.role !== 'manager' && user.role !== 'coordinator' && user.role !== 'accountant') {
    return false;
  }
  return resolveEffectiveStaffPermissions(db, user)[key] === true;
}

function pushNotification(
  db: AcademyDatabase,
  entry: Omit<PortalNotification, 'id' | 'readByUserIds' | 'createdAt'>
): PortalNotification {
  const item: PortalNotification = {
    id: crypto.randomUUID(),
    ...entry,
    readByUserIds: [],
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(item);
  if (db.notifications.length > 350) {
    db.notifications = db.notifications.slice(0, 350);
  }
  return item;
}

function sanitizeCustomPermissions(
  raw: unknown
): Partial<Record<StaffPermissionKey, boolean>> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const out: Partial<Record<StaffPermissionKey, boolean>> = {};
  for (const key of VALID_STAFF_PERMISSION_KEYS) {
    if (typeof src[key] === 'boolean') {
      out[key] = src[key] as boolean;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function isPublicIpAddress(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/, '').trim();
  if (!clean) return false;
  if (
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean.startsWith('10.') ||
    clean.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(clean) ||
    clean.startsWith('fc') ||
    clean.startsWith('fd') ||
    clean.startsWith('fe80')
  ) {
    return false;
  }
  return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(clean) || /^[0-9a-f:]+$/i.test(clean);
}
const VALID_ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'Present',
  'Late',
  'Absent',
  'Make-Up',
];
const VALID_PAYMENT_METHODS: PaymentMethodChoice[] = [
  'PayPal Wallet',
  'Debit / Credit Card',
  'Apple Pay',
  'Pay Later',
  'Venmo',
];
const VALID_TUITION_STATUSES: TuitionBillingStatus[] = [
  'Active · Paid',
  'Trial Active',
  'Payment Due',
  'Pending Verification',
];
const VALID_PAYMENT_STATUSES: PaymentRecordStatus[] = [
  'Pending Verification',
  'Paid · Verified',
  'Cancelled',
];
const VALID_SELF_PACED_CATEGORIES: SelfPacedCourse['category'][] = [
  'Qaida & Reading',
  'Tajweed',
  'Iqra Series',
  'Arabic Grammar',
  'Spoken Arabic',
];
const VALID_EBOOK_CATEGORIES: EbookItem['category'][] = [
  'Qaida & Reading',
  'Tajweed',
  'Iqra Series',
  'Arabic Grammar',
  'Islamic Studies',
];
const VALID_VIDEO_CATEGORIES: AcademyVideo['category'][] = [
  'Tajweed & Qaida',
  'Recitation & Hifz',
  'Arabic Language',
  'Islamic Studies',
];
const VALID_DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function validateOptionalHttpsUrl(raw: unknown): { valid: boolean; value: string } {
  if (typeof raw !== 'string') return { valid: true, value: '' };
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: '' };
  if (trimmed.startsWith('#classroom/') || trimmed.startsWith('/virtual-class/')) {
    return { valid: true, value: trimmed.slice(0, 200) };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, value: '' };
    }
    return { valid: true, value: parsed.toString().slice(0, 500) };
  } catch {
    return { valid: false, value: '' };
  }
}

function sanitizeSelfPacedCourseForPublic(course: SelfPacedCourse): SelfPacedCourse {
  return {
    ...course,
    lessons: course.lessons.map((lesson) => ({
      ...lesson,
      videoUrl: lesson.isFreePreview ? lesson.videoUrl : '',
    })),
  };
}

function sanitizeEbookForPublic(ebook: EbookItem): EbookItem {
  return {
    ...ebook,
    downloadUrl: ebook.priceUsd <= 0 ? ebook.downloadUrl : '',
  };
}

function hasActiveAppSubscription(user: PortalUser | null, courseId?: string): boolean {
  if (!user) return false;
  if (
    courseId &&
    Array.isArray(user.enrolledInteractiveCourseIds) &&
    user.enrolledInteractiveCourseIds.includes(courseId)
  ) {
    return true;
  }
  if (
    !courseId &&
    Array.isArray(user.enrolledInteractiveCourseIds) &&
    user.enrolledInteractiveCourseIds.length > 0
  ) {
    return true;
  }
  if (user.appSubscriptionPlan !== 'monthly' && user.appSubscriptionPlan !== 'yearly') {
    return false;
  }
  if (!user.appSubscriptionExpiresAt) return true;
  const exp = new Date(user.appSubscriptionExpiresAt).getTime();
  return Number.isFinite(exp) && exp > Date.now();
}

function sanitizeInteractiveCourseForUser(
  course: InteractiveCourse,
  unlocked: boolean
): InteractiveCourse {
  if (unlocked) return course;
  return {
    ...course,
    levels: course.levels.map((lvl) => ({
      ...lvl,
      lessons: lvl.lessons.map((lesson) =>
        lesson.isFree
          ? lesson
          : {
              ...lesson,
              cards: [],
              quiz: [],
            }
      ),
    })),
  };
}

function summarizeInteractiveCourseForPublic(
  course: InteractiveCourse
): InteractiveCourse {
  const freeLessonsCount = (course.levels || []).reduce(
    (acc, lvl) => acc + (lvl.lessons || []).filter((l) => l.isFree).length,
    0
  );
  return {
    ...course,
    totalLevelsCount: course.totalLevelsCount ?? (course.levels?.length || 0),
    freeLessonsCount: course.freeLessonsCount ?? freeLessonsCount,
    levels: [],
  };
}

function validateSafeAttachmentUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^\/api\/uploads\/[a-f0-9-]{8,64}\.(png|jpg|webp|pdf)$/i.test(trimmed)) {
    return trimmed;
  }
  const httpsCheck = validateOptionalHttpsUrl(trimmed);
  return httpsCheck.valid ? httpsCheck.value : '';
}

function normalizeTeacherAvailability(
  raw: unknown
): Record<string, string[]> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const cleaned: Record<string, string[]> = {};
  for (const day of VALID_DAYS_OF_WEEK) {
    const arr = Array.isArray(obj[day]) ? obj[day] : [];
    const validHours = Array.from(
      new Set(
        arr
          .map((h) => sanitizeText(h, 10))
          .filter((h) => HOURS_24.includes(h))
      )
    );
    if (validHours.length > 0) {
      cleaned[day] = validHours;
    }
  }
  return cleaned;
}

interface SessionPayload {
  role: 'admin' | PortalRole;
  userId: string;
  fullName: string;
  iat: number;
  exp: number;
}

interface PortalAuthenticatedRequest extends Request {
  portalUser?: PortalUser;
}

function createSessionToken(info: {
  role: 'admin' | PortalRole;
  userId: string;
  fullName: string;
}): string {
  const payload: SessionPayload = {
    role: info.role,
    userId: info.userId,
    fullName: info.fullName,
    iat: Date.now(),
    exp: Date.now() + 12 * 60 * 60 * 1000, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function createAdminToken(): string {
  return createSessionToken({
    role: 'admin',
    userId: 'admin',
    fullName: 'Academy Administrator',
  });
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!timingSafeEqualStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;
    if (
      (parsed.role === 'admin' ||
        parsed.role === 'teacher' ||
        parsed.role === 'student' ||
        parsed.role === 'parent' ||
        parsed.role === 'manager' ||
        parsed.role === 'coordinator' ||
        parsed.role === 'accountant') &&
      typeof parsed.userId === 'string' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    ) {
      return parsed as SessionPayload;
    }
    return null;
  } catch {
    return null;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'Admin authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const session = verifySessionToken(token);
  if (!session || session.role !== 'admin') {
    res.status(401).json({ ok: false, error: 'Session expired or invalid. Please log in again.' });
    return;
  }
  next();
}

function requirePortalAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'Portal login required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const session = verifySessionToken(token);
  if (!session || session.role === 'admin') {
    res.status(401).json({ ok: false, error: 'Session expired or invalid. Please log in again.' });
    return;
  }
  const db = readDatabase();
  const user = db.portalUsers.find(
    (u) => u.id === session.userId && u.role === session.role
  );
  if (!user || !user.active) {
    res.status(401).json({
      ok: false,
      error: 'Account unavailable or paused. Contact administration.',
    });
    return;
  }
  markUserOnline(user.id);
  (req as PortalAuthenticatedRequest).portalUser = user;
  next();
}

function getAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  if (process.env.ADMIN_PASSWORD?.trim()) {
    return 'env';
  }
  const db = readDatabase();
  return db.adminCredential ? 'claimed' : 'unclaimed';
}

interface NotificationPayload {
  type: 'trial' | 'contact';
  referenceId: string;
  fullName: string;
  email: string;
  phone: string;
  regionOrCountry: string;
  courseTitle?: string;
  learnerType?: string;
  tutorGender?: string;
  preferredSlot?: string;
  notesOrMessage?: string;
}

function normalizeDisplayFromAddress(rawFrom: string): {
  formattedFrom: string;
  senderDomain: string;
} {
  const trimmed = rawFrom.trim();
  const angleMatch = /<([^<>]+@[^<>]+)>/.exec(trimmed);
  if (angleMatch) {
    const addr = angleMatch[1].trim();
    const displayPart = trimmed.slice(0, angleMatch.index).trim().replace(/^"+|"+$/g, '');
    const domain = addr.split('@')[1] || 'myquranschool.com';
    return {
      formattedFrom: displayPart ? `"${displayPart}" <${addr}>` : `"${ACADEMY_BRAND_NAME}" <${addr}>`,
      senderDomain: domain,
    };
  }
  if (isValidEmail(trimmed)) {
    const domain = trimmed.split('@')[1] || 'myquranschool.com';
    return {
      formattedFrom: `"${ACADEMY_BRAND_NAME}" <${trimmed}>`,
      senderDomain: domain,
    };
  }
  return {
    formattedFrom: `"${ACADEMY_BRAND_NAME}" <info@myquranschool.com>`,
    senderDomain: 'myquranschool.com',
  };
}

async function sendRawEmail(params: {
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>;
}): Promise<{ sent: boolean; provider?: string; error?: string }> {
  const db = readDatabase();
  const configuredFrom =
    process.env.SMTP_FROM?.trim() || db.integrations.smtpFrom.trim();
  const defaultReplyTo =
    params.replyTo?.trim() ||
    process.env.OWNER_EMAIL?.trim() ||
    db.integrations.ownerEmail.trim() ||
    'info@myquranschool.com';
  const resendKey = process.env.RESEND_API_KEY?.trim();

  if (resendKey) {
    try {
      const fromMeta = normalizeDisplayFromAddress(
        configuredFrom || `${ACADEMY_BRAND_NAME} <onboarding@resend.dev>`
      );
      const messageId = `<${crypto.randomUUID()}@${fromMeta.senderDomain}>`;
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromMeta.formattedFrom,
          to: [params.to],
          reply_to: defaultReplyTo,
          subject: params.subject,
          text: params.text,
          html: params.html,
          headers: {
            'Message-ID': messageId,
            'X-Auto-Response-Suppress': 'OOF, AutoReply',
            'X-Entity-Ref-ID': crypto.randomUUID(),
          },
          ...(params.attachments && params.attachments.length > 0
            ? {
                attachments: params.attachments.map((att) => ({
                  filename: att.filename,
                  content: att.content.toString('base64'),
                })),
              }
            : {}),
        }),
      });
      if (resp.ok) {
        return { sent: true, provider: 'resend' };
      }
      const errText = await resp.text().catch(() => '');
      if (!process.env.SMTP_PASS?.trim()) {
        return { sent: false, error: `Resend HTTP ${resp.status}: ${errText.slice(0, 140)}` };
      }
    } catch (err) {
      if (!process.env.SMTP_PASS?.trim()) {
        return {
          sent: false,
          error: err instanceof Error ? err.message : 'Resend connection failed.',
        };
      }
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim() || db.integrations.smtpHost.trim();
  const smtpUser = process.env.SMTP_USER?.trim() || db.integrations.smtpUser.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpPort = Number(process.env.SMTP_PORT) || db.integrations.smtpPort || 465;
  const smtpSecure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE !== 'false'
    : db.integrations.smtpSecure !== false;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      const fromMeta = normalizeDisplayFromAddress(
        configuredFrom || `${ACADEMY_BRAND_NAME} <${smtpUser}>`
      );
      const messageId = `<${crypto.randomUUID()}@${fromMeta.senderDomain}>`;

      await transporter.sendMail({
        from: fromMeta.formattedFrom,
        to: params.to,
        replyTo: defaultReplyTo,
        subject: params.subject,
        text: params.text,
        html: params.html,
        messageId,
        date: new Date(),
        headers: {
          'X-Auto-Response-Suppress': 'OOF, AutoReply',
          'X-Entity-Ref-ID': crypto.randomUUID(),
        },
        ...(params.attachments && params.attachments.length > 0
          ? {
              attachments: params.attachments.map((att) => ({
                filename: att.filename,
                content: att.content,
                contentType: att.contentType || 'application/pdf',
              })),
            }
          : {}),
      });
      return { sent: true, provider: 'smtp' };
    } catch (err) {
      return {
        sent: false,
        error: err instanceof Error ? err.message : 'SMTP delivery failed.',
      };
    }
  }

  return {
    sent: false,
    error: !smtpPass && !resendKey
      ? 'Server email secret missing: set SMTP_PASS (or RESEND_API_KEY) in server Secrets / .env.'
      : 'SMTP Host and SMTP Username are required.',
  };
}

function getEffectiveOwnerEmail(db?: AcademyDatabase): string {
  const store = db || readDatabase();
  return (
    process.env.OWNER_EMAIL?.trim() ||
    store.integrations.ownerEmail.trim() ||
    'info@myquranschool.com'
  );
}

function getEffectiveOwnerWhatsapp(db?: AcademyDatabase): string {
  const store = db || readDatabase();
  return (
    process.env.OWNER_WHATSAPP_NUMBER?.trim() ||
    store.integrations.ownerWhatsappNumber.trim() ||
    '923235332613'
  ).replace(/\D/g, '');
}

async function sendEmailNotification(payload: NotificationPayload): Promise<{
  sent: boolean;
  provider?: string;
}> {
  const db = readDatabase();
  const ownerEmail =
    process.env.OWNER_EMAIL?.trim() || db.integrations.ownerEmail.trim();
  if (!ownerEmail) {
    return { sent: false };
  }

  const subjectPrefix =
    payload.type === 'trial'
      ? `[Free Trial #${payload.referenceId}] ${payload.fullName}`
      : `[Website Inquiry #${payload.referenceId}] ${payload.fullName}`;

  const summaryRows = [
    { label: 'Reference ID', value: payload.referenceId, highlight: true },
    { label: 'Applicant Name', value: payload.fullName },
    { label: 'Email Address', value: payload.email },
    { label: 'WhatsApp / Phone', value: payload.phone },
    { label: 'Country / Region', value: payload.regionOrCountry },
  ];
  if (payload.courseTitle) summaryRows.push({ label: 'Course Track', value: payload.courseTitle });
  if (payload.learnerType) summaryRows.push({ label: 'Student Profile', value: payload.learnerType });
  if (payload.tutorGender) summaryRows.push({ label: 'Tutor Preference', value: payload.tutorGender });
  if (payload.preferredSlot) summaryRows.push({ label: 'Preferred Timing', value: payload.preferredSlot });

  const rendered = buildBrandedAcademyEmail({
    headerBadge: payload.type === 'trial' ? 'New Free Trial Lead' : 'Website Inquiry',
    headline:
      payload.type === 'trial'
        ? `New Free Trial Booking: ${payload.fullName}`
        : `New Contact Inquiry: ${payload.fullName}`,
    subheadline: 'Submitted via Alfurqan Academy Website',
    recipientName: 'Academy Coordinator / Manager',
    paragraphs: [
      payload.type === 'trial'
        ? 'A prospective family has booked 2 Free 1-on-1 Trial Classes. Please review their preferred time window and assign a teacher inside the Admin Portal.'
        : 'A visitor submitted a contact inquiry on the website. Details are summarized below for follow-up.',
    ],
    summaryTitle: 'Lead Details',
    summaryRows,
    calloutTitle: payload.notesOrMessage ? 'Notes from Applicant' : undefined,
    calloutBody: payload.notesOrMessage || undefined,
    ctaLabel: 'Open Admin & Leads Portal',
    ctaUrl: '/admin',
    replyToEmail: payload.email,
    websiteUrl: process.env.APP_URL?.trim() || 'https://myquranschool.com',
  });

  return sendRawEmail({
    to: ownerEmail,
    replyTo: payload.email,
    subject: subjectPrefix,
    text: rendered.text,
    html: rendered.html,
  });
}

async function sendStudentConfirmationEmail(
  payload: NotificationPayload,
  whatsappDirectUrl: string
): Promise<{ sent: boolean; provider?: string }> {
  if (!isValidEmail(payload.email)) {
    return { sent: false };
  }

  const isTrial = payload.type === 'trial';
  const subject = isTrial
    ? `Your 2 Free Trial Classes Are Confirmed – ${ACADEMY_BRAND_NAME} (${payload.referenceId})`
    : `We Received Your Message – ${ACADEMY_BRAND_NAME} (${payload.referenceId})`;

  const safeName = escapeHtml(payload.fullName);
  const safeRef = escapeHtml(payload.referenceId);
  const safeCountry = escapeHtml(payload.regionOrCountry);
  const safeCourse = escapeHtml(payload.courseTitle || 'Live 1-on-1 Quran & Arabic Classes');
  const safeLearner = escapeHtml(payload.learnerType || 'Personalized Assessment');
  const safeTutor = escapeHtml(payload.tutorGender || 'Either Male or Female');
  const safeSlot = escapeHtml(payload.preferredSlot || 'Flexible — Coordinator Will Confirm');
  const safePhone = escapeHtml(payload.phone);
  const safeNotes = payload.notesOrMessage ? escapeHtml(payload.notesOrMessage) : '';
  const safeWaUrl = escapeHtml(whatsappDirectUrl);
  const ownerReply = process.env.OWNER_EMAIL?.trim() || 'info@myquranschool.com';

  const textBody = [
    `Assalamu Alaikum ${payload.fullName},`,
    '',
    isTrial
      ? `JazakAllahu Khayran for booking 2 Free 1-on-1 Trial Classes with ${ACADEMY_BRAND_NAME}.`
      : `JazakAllahu Khayran for contacting ${ACADEMY_BRAND_NAME}. We have received your inquiry.`,
    '',
    `Reference ID: ${payload.referenceId}`,
    `Country: ${payload.regionOrCountry}`,
    `WhatsApp / Phone: ${payload.phone}`,
    payload.courseTitle ? `Course Track: ${payload.courseTitle}` : '',
    payload.learnerType ? `Student Profile: ${payload.learnerType}` : '',
    payload.tutorGender ? `Tutor Preference: ${payload.tutorGender}` : '',
    payload.preferredSlot ? `Preferred Time Window: ${payload.preferredSlot}` : '',
    payload.notesOrMessage ? `Notes: ${payload.notesOrMessage}` : '',
    '',
    'What Happens Next:',
    '1. Our Academic Coordinator reviews your selected country & preferred time window.',
    '2. Within 2–4 hours, we send your Zoom / Google Meet classroom link via WhatsApp & Email.',
    '3. Enjoy 2 free 1-on-1 sessions using our interactive Digital Pen Tablet method (zero credit card needed).',
    '',
    `Direct WhatsApp Support: ${whatsappDirectUrl}`,
    `Warm regards,\n${ACADEMY_BRAND_NAME} Admissions Team\nhttps://myquranschool.com`,
  ]
    .filter(Boolean)
    .join('\n');

  const htmlBody = `<!doctype html>
<html>
  <body style="margin:0;padding:0;background-color:#F6F8F6;font-family:Inter,Arial,Helvetica,sans-serif;color:#111D18;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 14px;background-color:#F6F8F6;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #DFDCD3;">
            <tr>
              <td style="background-color:#0B3B2E;padding:24px 28px;border-bottom:4px solid #C28E2B;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td>
                      <img src="${escapeHtml(ACADEMY_LOGO_URL)}" alt="${ACADEMY_BRAND_NAME}" style="height:44px;width:auto;display:block;border-radius:6px;background:#FFFFFF;padding:4px 8px;" />
                    </td>
                    <td align="right" style="color:#F5D68E;font-size:12px;font-weight:700;letter-spacing:0.4px;">
                      Ref: ${safeRef}
                    </td>
                  </tr>
                </table>
                <h1 style="margin:18px 0 6px 0;color:#FFFFFF;font-size:22px;line-height:1.3;">
                  ${isTrial ? 'Your 2 Free Trial Classes Request Is Confirmed' : 'We Have Received Your Message'}
                </h1>
                <p style="margin:0;color:#E2ECE8;font-size:13px;line-height:1.5;">
                  Live 1-on-1 Online Quran, Tajweed, Hifz, Arabic &amp; Islamic Studies Worldwide
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 28px;font-size:14px;line-height:1.65;color:#2D3E36;">
                <p style="margin:0 0 14px 0;">Assalamu Alaikum <strong>${safeName}</strong>,</p>
                <p style="margin:0 0 18px 0;">
                  ${
                    isTrial
                      ? `JazakAllahu Khayran for registering with <strong>${ACADEMY_BRAND_NAME}</strong>. Our Academic Coordinator is preparing your free 1-on-1 Digital Pen Tablet trial schedule.`
                      : `JazakAllahu Khayran for writing to <strong>${ACADEMY_BRAND_NAME}</strong>. Our support coordinator has received your inquiry and will reply shortly.`
                  }
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8FAF8;border:1px solid #E3E7E3;border-radius:12px;margin-bottom:20px;">
                  <tr>
                    <td style="padding:14px 18px;border-bottom:1px solid #E3E7E3;font-size:12px;font-weight:700;color:#0B3B2E;text-transform:uppercase;letter-spacing:0.5px;">
                      Submitted Registration Details
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:14px 18px;font-size:13px;line-height:1.7;">
                      <strong>Reference ID:</strong> ${safeRef}<br/>
                      <strong>Country:</strong> ${safeCountry}<br/>
                      <strong>WhatsApp / Phone:</strong> ${safePhone}<br/>
                      ${
                        isTrial
                          ? `<strong>Course Track:</strong> ${safeCourse}<br/>
                             <strong>Student Profile:</strong> ${safeLearner}<br/>
                             <strong>Tutor Preference:</strong> ${safeTutor}<br/>
                             <strong>Preferred Time Window:</strong> ${safeSlot}<br/>`
                          : ''
                      }
                      ${safeNotes ? `<strong>Notes:</strong> ${safeNotes}` : ''}
                    </td>
                  </tr>
                </table>
                <div style="background-color:#FFFDF7;border:1px solid #EBD7A7;border-radius:10px;padding:14px 16px;margin-bottom:20px;font-size:13px;color:#4B3B16;">
                  <strong style="color:#8C6218;">What Happens Next:</strong><br/>
                  1. We match you with an English-fluent male or female instructor suited to your goals.<br/>
                  2. You receive your Zoom / Google Meet classroom link via WhatsApp &amp; Email within 2–4 hours.<br/>
                  3. Attend 2 completely free 1-on-1 classes — no credit card required.
                </div>
                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="border-radius:8px;background-color:#0B3B2E;">
                      <a href="${safeWaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;color:#FFFFFF;font-size:13px;font-weight:700;text-decoration:none;">
                        Message Coordinator on WhatsApp
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="background-color:#08261E;padding:18px 28px;color:#CFE0DA;font-size:12px;line-height:1.6;">
                <strong style="color:#F5D68E;">${ACADEMY_BRAND_NAME}</strong> · Founded April 2016<br/>
                Website: <a href="https://myquranschool.com" style="color:#F5D68E;text-decoration:none;">myquranschool.com</a> · Support: ${escapeHtml(ownerReply)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return sendRawEmail({
    to: payload.email,
    replyTo: ownerReply,
    subject,
    text: textBody,
    html: htmlBody,
  });
}

async function sendPaymentReceiptEmail(payment: PaymentRecord): Promise<void> {
  if (!isValidEmail(payment.payerEmail)) return;
  const baseUrl = resolveServerBaseUrl();
  const rendered = buildBrandedAcademyEmail({
    headerBadge: 'PayPal Payment Receipt',
    referenceTag: payment.referenceId,
    headline: `Payment Confirmation: ${payment.itemTitle}`,
    subheadline: `${payment.status} · ${ACADEMY_BRAND_NAME}`,
    preheader: `Receipt ${payment.referenceId} for ${payment.itemTitle} ($${payment.amountUsd} USD).`,
    recipientName: payment.payerName,
    paragraphs: [
      `JazakAllahu Khayran for your transaction with ${ACADEMY_BRAND_NAME}. Below is your official confirmation summary.`,
    ],
    summaryTitle: 'Payment Summary',
    summaryRows: [
      { label: 'Reference ID', value: payment.referenceId, highlight: true },
      { label: 'Program / Item', value: payment.itemTitle },
      { label: 'Amount Paid', value: `$${payment.amountUsd} USD (${payment.paymentMethod || payment.method})` },
      { label: 'Verification Status', value: payment.status },
    ],
    ctaLabel: 'Open Student / Parent Portal',
    ctaUrl: `${baseUrl}/#portal`,
    replyToEmail: getEffectiveOwnerEmail(),
    websiteUrl: baseUrl,
  });

  await sendRawEmail({
    to: payment.payerEmail,
    replyTo: getEffectiveOwnerEmail(),
    subject: `Payment Receipt (${payment.referenceId}) – ${ACADEMY_BRAND_NAME}`,
    text: rendered.text,
    html: rendered.html,
  }).catch(() => {});
}

async function sendPortalWelcomeEmail(
  user: PortalUser,
  plainPassword: string,
  baseAppUrl: string
): Promise<void> {
  if (!isValidEmail(user.email)) return;
  const roleLabelMap: Record<PortalRole, string> = {
    student: 'Student Portal',
    parent: 'Parent Portal',
    teacher: 'Teacher Portal',
    coordinator: 'Coordinator Portal',
    manager: 'Manager Portal',
    accountant: 'Accountant Portal',
  };
  const targetHash =
    user.role === 'coordinator' || user.role === 'manager' || user.role === 'accountant'
      ? `/#staff-${user.role}`
      : '/#portal';
  const summaryRows = [
    { label: 'Account Type', value: roleLabelMap[user.role] || user.role },
    { label: 'Login Email', value: user.email, highlight: true },
    { label: 'Portal Password', value: plainPassword, highlight: true },
  ];
  if (user.timezone) {
    summaryRows.push({ label: 'Timezone', value: user.timezone });
  }
  if (user.permanentMeetingCode && user.role === 'student') {
    summaryRows.push({
      label: 'Permanent 1-Click Classroom Link',
      value: `${baseAppUrl}/#classroom/${user.permanentMeetingCode}`,
    });
  }

  const rendered = buildBrandedAcademyEmail({
    headerBadge: 'Portal Access Ready',
    headline: `Welcome to ${ACADEMY_BRAND_NAME}`,
    subheadline: `Your ${roleLabelMap[user.role]} account is now active`,
    preheader: `Your login email (${user.email}) and password for ${ACADEMY_BRAND_NAME} are ready.`,
    recipientName: user.fullName,
    paragraphs: [
      `Assalamu Alaikum ${user.fullName}, your ${roleLabelMap[user.role]} account has been created at ${ACADEMY_BRAND_NAME}. Keep your credentials below safe for signing in anytime.`,
    ],
    summaryTitle: 'Your Sign-In Details',
    summaryRows,
    calloutTitle: 'One-Click Sign-In & Classroom Access',
    calloutBody:
      'Once signed into your portal, clicking "Join Meeting" connects you directly into your virtual classroom without re-entering your email or password.',
    ctaLabel: `Open ${roleLabelMap[user.role]}`,
    ctaUrl: `${baseAppUrl}${targetHash}`,
    replyToEmail: getEffectiveOwnerEmail(),
    websiteUrl: baseAppUrl,
  });

  await sendRawEmail({
    to: user.email,
    replyTo: getEffectiveOwnerEmail(),
    subject: `Your ${roleLabelMap[user.role]} Login Details – ${ACADEMY_BRAND_NAME}`,
    text: rendered.text,
    html: rendered.html,
  }).catch(() => {});
}

function generateAutoBuyerPassword(): string {
  return `AFQ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function provisionBuyerPortalAccountAndFulfill(
  db: AcademyDatabase,
  payment: PaymentRecord,
  opts?: { skipEntitlements?: boolean }
): {
  user: PortalUser | null;
  tempPassword: string | null;
  isNewAccount: boolean;
  token: string | null;
} {
  const emailLower = (payment.payerEmail || '').trim().toLowerCase();
  let user =
    (payment.studentId ? db.portalUsers.find((u) => u.id === payment.studentId) : undefined) ||
    (isValidEmail(emailLower)
      ? db.portalUsers.find((u) => u.email.toLowerCase() === emailLower)
      : undefined) ||
    null;

  let tempPassword: string | null = null;
  let isNewAccount = false;
  const nowIso = new Date().toISOString();

  if (!user && isValidEmail(emailLower)) {
    tempPassword = generateAutoBuyerPassword();
    const cred = hashPassword(tempPassword);
    const created: PortalUser = {
      id: crypto.randomUUID(),
      role: 'student',
      fullName: payment.payerName || 'Academy Learner',
      email: emailLower,
      country: 'United States',
      timezone: 'UTC',
      countryOrTimezone: 'International',
      passwordSalt: cred.salt,
      passwordHash: cred.hash,
      visiblePassword: tempPassword,
      active: true,
      enrolledLiveClasses: false,
      studentStatus: 'active',
      courseTitle: payment.itemTitle,
      permanentMeetingCode: generatePermanentRoomCode('afq-stu'),
      currentMilestone: 'Self-Paced / Digital Catalog Enrollment',
      tuitionPlanName: 'Digital Access & Academy Membership',
      classDurationMinutes: 30,
      tuitionStatus: payment.status === 'Paid · Verified' ? 'Active · Paid' : 'Pending Verification',
      meritPoints: 10,
      enrolledSelfPacedIds:
        payment.itemType === 'self-paced-course' && payment.status === 'Paid · Verified'
          ? [payment.itemId]
          : [],
      enrolledEbookIds:
        payment.itemType === 'ebook' && payment.status === 'Paid · Verified'
          ? [payment.itemId]
          : [],
      enrolledInteractiveCourseIds: [],
      appSubscriptionPlan:
        payment.itemType === 'app-subscription' && payment.status === 'Paid · Verified'
          ? payment.itemId.toLowerCase().includes('year')
            ? 'yearly'
            : 'monthly'
          : 'none',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.portalUsers.unshift(created);
    user = created;
    isNewAccount = true;
  }

  if (user && !payment.studentId) {
    payment.studentId = user.id;
    const payIdx = db.payments.findIndex((p) => p.id === payment.id);
    if (payIdx !== -1) {
      db.payments[payIdx] = { ...db.payments[payIdx], studentId: user.id };
    }
  }

  if (!opts?.skipEntitlements && payment.status === 'Paid · Verified') {
    applyVerifiedPaymentEntitlements(db, payment);
    if (user) {
      user = db.portalUsers.find((u) => u.id === user!.id) || user;
    }
  }

  const token =
    user && user.active
      ? createSessionToken({
          role: user.role,
          userId: user.id,
          fullName: user.fullName,
        })
      : null;

  return { user, tempPassword, isNewAccount, token };
}

async function sendPurchaseAccessAndReceiptEmail(
  payment: PaymentRecord,
  opts: {
    user: PortalUser | null;
    tempPassword: string | null;
    isNewAccount: boolean;
    baseAppUrl: string;
    downloadUrl?: string | null;
  }
): Promise<void> {
  if (!isValidEmail(payment.payerEmail)) return;
  const baseUrl = (opts.baseAppUrl || resolveServerBaseUrl()).replace(/\/$/, '');
  const accessHash =
    payment.itemType === 'self-paced-course'
      ? `/#self-paced/${encodeURIComponent(payment.itemId)}`
      : payment.itemType === 'app-subscription'
        ? '/#interactive'
        : payment.itemType === 'ebook'
          ? '/#ebooks'
          : '/#portal';
  const accessUrl =
    payment.itemType === 'ebook' && opts.downloadUrl ? opts.downloadUrl : `${baseUrl}${accessHash}`;
  const isVerified = payment.status === 'Paid · Verified';

  const summaryRows = [
    { label: 'Order Reference', value: payment.referenceId, highlight: true },
    { label: 'Purchased Program', value: payment.itemTitle },
    {
      label: 'Amount',
      value: payment.amountUsd > 0 ? `$${payment.amountUsd} USD (${payment.paymentMethod || payment.method})` : 'Free Digital Access',
    },
    { label: 'Access Status', value: isVerified ? 'Unlocked & Active' : payment.status },
  ];
  if (opts.user) {
    summaryRows.push({ label: 'Portal Login Email', value: opts.user.email, highlight: true });
    if (opts.tempPassword) {
      summaryRows.push({ label: 'Portal Password', value: opts.tempPassword, highlight: true });
    } else if (opts.user.visiblePassword) {
      summaryRows.push({ label: 'Portal Password', value: 'Use your existing Academy Portal password (saved on account)' });
    }
    summaryRows.push({ label: 'Full Student Portal URL', value: `${baseUrl}/#portal` });
  }

  const rendered = buildBrandedAcademyEmail({
    headerBadge: isVerified ? 'Instant Access & Receipt' : 'Order & Account Created',
    referenceTag: payment.referenceId,
    headline: isVerified
      ? `Your Access to ${payment.itemTitle} Is Live`
      : `Order Received: ${payment.itemTitle}`,
    subheadline: opts.isNewAccount
      ? 'Your Student Portal account was automatically created with full catalog access'
      : `Linked automatically to your ${ACADEMY_BRAND_NAME} Portal account`,
    preheader: `${payment.itemTitle} confirmation, receipt ${payment.referenceId}, and direct portal sign-in details.`,
    recipientName: payment.payerName,
    paragraphs: [
      isVerified
        ? `JazakAllahu Khayran! Your access to "${payment.itemTitle}" is unlocked immediately. You can launch it right now or sign into your Student Portal anytime to browse Recorded Courses, the Interactive Learning App, Ebooks, and Live 1-on-1 Classes.`
        : `Thank you for submitting your payment reference (${payment.paypalTransactionRef || payment.referenceId}). Your Student Portal account is ready, and full course unlock activates as soon as verification completes.`,
    ],
    summaryTitle: 'Receipt & Portal Account Details',
    summaryRows,
    calloutTitle: opts.isNewAccount ? 'Automatic Account Created' : 'Direct Access Inside Your Portal',
    calloutBody:
      opts.isNewAccount && opts.tempPassword
        ? `Save your Student Portal login (${opts.user?.email} / Password: ${opts.tempPassword}). Inside your portal you can study your purchased program AND view or upgrade to Recorded Courses, the Learning App, Ebooks, and Live 1-on-1 Quran Classes.`
        : `Sign into ${baseUrl}/#portal with your existing email (${opts.user?.email || payment.payerEmail}) to access this program and explore all courses, ebooks, and learning apps.`,
    ctaLabel:
      payment.itemType === 'self-paced-course'
        ? 'Open My Recorded Course'
        : payment.itemType === 'app-subscription'
          ? 'Launch Interactive Learning App'
          : payment.itemType === 'ebook'
            ? 'Access My Ebook'
            : 'Open Student Portal',
    ctaUrl: accessUrl,
    replyToEmail: getEffectiveOwnerEmail(),
    websiteUrl: baseUrl,
  });

  await sendRawEmail({
    to: payment.payerEmail,
    replyTo: getEffectiveOwnerEmail(),
    subject: `${isVerified ? 'Access Unlocked' : 'Order & Portal Ready'}: ${payment.itemTitle} – ${ACADEMY_BRAND_NAME}`,
    text: rendered.text,
    html: rendered.html,
  }).catch(() => {});
}

async function sendSubstituteConfirmedEmails(
  db: AcademyDatabase,
  mk: MakeUpClassRecord,
  approvedByName: string,
  baseAppUrl: string
): Promise<void> {
  const baseUrl = (baseAppUrl || resolveServerBaseUrl()).replace(/\/$/, '');
  const student = db.portalUsers.find((u) => u.id === mk.studentId);
  const subTeacher = db.portalUsers.find((u) => u.id === mk.teacherId);
  const linkedParents = db.portalUsers.filter(
    (u) => u.role === 'parent' && u.linkedStudentIds?.includes(mk.studentId)
  );
  const studentTimeDisplay = `${mk.makeUpDate} at ${mk.timeSlot}${mk.studentTimezoneLabel ? ` (${mk.studentTimezoneLabel})` : ''}`;
  const teacherTimeDisplay = mk.teacherTimeSlot
    ? `${mk.teacherDateIso || mk.makeUpDate} at ${mk.teacherTimeSlot}${mk.teacherTimezoneLabel ? ` (${mk.teacherTimezoneLabel})` : ''}`
    : studentTimeDisplay;
  const classroomLink = student?.permanentMeetingCode
    ? `${baseUrl}/#classroom/${student.permanentMeetingCode}`
    : `${baseUrl}/#portal`;

  const familyRecipients = [
    ...(student && isValidEmail(student.email) ? [{ name: student.fullName, email: student.email }] : []),
    ...linkedParents.filter((p) => isValidEmail(p.email)).map((p) => ({ name: p.fullName, email: p.email })),
  ];
  const seenEmails = new Set<string>();
  for (const rec of familyRecipients) {
    const lower = rec.email.toLowerCase();
    if (seenEmails.has(lower)) continue;
    seenEmails.add(lower);
    const rendered = buildBrandedAcademyEmail({
      headerBadge: 'Substitute Teacher Confirmed',
      headline: `Class Arrangement Approved for ${mk.studentName}`,
      subheadline: `${mk.courseTitle} · ${studentTimeDisplay}`,
      preheader: `${mk.teacherName} will teach ${mk.studentName} on ${studentTimeDisplay}.`,
      recipientName: rec.name,
      paragraphs: [
        `${mk.originalTeacherName || 'Your regular teacher'} is unavailable for the upcoming session. ${approvedByName} has approved an experienced substitute instructor so ${mk.studentName}'s Quran learning continues uninterrupted.`,
      ],
      summaryTitle: 'Confirmed Class Details',
      summaryRows: [
        { label: 'Student', value: mk.studentName },
        { label: 'Course', value: mk.courseTitle },
        { label: 'Confirmed Substitute Instructor', value: mk.teacherName, highlight: true },
        { label: 'Student Local Time', value: studentTimeDisplay, highlight: true },
      ],
      ctaLabel: 'Open Portal / Join Classroom',
      ctaUrl: classroomLink,
      replyToEmail: getEffectiveOwnerEmail(db),
      websiteUrl: baseUrl,
    });
    sendRawEmail({
      to: rec.email,
      replyTo: getEffectiveOwnerEmail(db),
      subject: `Substitute Class Confirmed (${mk.makeUpDate}) – ${mk.studentName} – ${ACADEMY_BRAND_NAME}`,
      text: rendered.text,
      html: rendered.html,
    }).catch(() => {});
  }

  if (subTeacher && isValidEmail(subTeacher.email)) {
    const renderedSub = buildBrandedAcademyEmail({
      headerBadge: 'Substitute Assignment Approved',
      headline: `Substitute Assignment: ${mk.studentName}`,
      subheadline: `Approved by ${approvedByName} · Your Time: ${teacherTimeDisplay}`,
      preheader: `Substitute class confirmed for ${mk.studentName} at ${teacherTimeDisplay}.`,
      recipientName: subTeacher.fullName,
      paragraphs: [
        `JazakAllahu Khayran for covering ${mk.originalTeacherName || 'your colleague'}'s session. Below are both your local schedule time and the student's local time plus recent lesson progress.`,
      ],
      summaryTitle: 'Session & Lesson Handoff',
      summaryRows: [
        { label: 'Student', value: mk.studentName },
        { label: 'Your Local Class Time', value: teacherTimeDisplay, highlight: true },
        { label: 'Student Local Class Time', value: studentTimeDisplay },
        { label: 'Last Lesson Covered', value: mk.lastLessonSummary || 'Check Student Portal' },
        { label: 'Previous Homework', value: mk.lastHomeworkSummary || 'None assigned' },
      ],
      ctaLabel: 'Open Teacher Portal',
      ctaUrl: `${baseUrl}/#portal`,
      replyToEmail: getEffectiveOwnerEmail(db),
      websiteUrl: baseUrl,
    });
    sendRawEmail({
      to: subTeacher.email,
      replyTo: getEffectiveOwnerEmail(db),
      subject: `Substitute Class Approved: ${mk.studentName} (${mk.teacherTimeSlot || mk.timeSlot})`,
      text: renderedSub.text,
      html: renderedSub.html,
    }).catch(() => {});
  }
}

async function dispatchMonthlyPerformanceReportsAndEmails(
  db: AcademyDatabase,
  monthKey: string,
  opts?: { generatedBy?: string; overwriteExisting?: boolean; baseAppUrl?: string }
): Promise<{ reports: TeacherMonthlyReportRecord[]; emailedCount: number }> {
  const reports = generateMonthlyTeacherPerformanceReports(db, monthKey, opts);
  const baseUrl = (opts?.baseAppUrl || resolveServerBaseUrl()).replace(/\/$/, '');
  const nowIso = new Date().toISOString();
  const monthLabel = reports[0]?.monthLabel || formatMonthKeyLabel(monthKey);

  // Notify Admin, Managers, Coordinators inside portals
  pushNotification(db, {
    recipientRole: 'admin',
    title: `Monthly Teacher Performance Reports Ready (${monthLabel})`,
    message: `${reports.length} active teacher scorecard(s) compiled for ${monthLabel}.`,
    category: 'system',
    targetTab: 'monthly-reports',
  });
  for (const staff of db.portalUsers.filter(
    (u) => u.active && (u.role === 'manager' || u.role === 'coordinator')
  )) {
    pushNotification(db, {
      recipientRole: staff.role,
      recipientUserId: staff.id,
      title: `Monthly Teacher Performance Reports (${monthLabel})`,
      message: `Performance reports for ${monthLabel} are ready inside your staff portal.`,
      category: 'system',
      targetTab: 'monthly-reports',
    });
  }

  let emailedCount = 0;
  const adminEmail = getEffectiveOwnerEmail(db);
  const recipientTargets: Array<{ name: string; email: string; role: string; scopedReports: TeacherMonthlyReportRecord[] }> = [];
  if (isValidEmail(adminEmail)) {
    recipientTargets.push({
      name: db.adminProfile?.fullName || 'Academy Administrator',
      email: adminEmail,
      role: 'Admin',
      scopedReports: reports,
    });
  }

  for (const staff of db.portalUsers.filter(
    (u) => u.active && (u.role === 'manager' || u.role === 'coordinator') && isValidEmail(u.email)
  )) {
    let scoped = reports;
    if (staff.role === 'coordinator') {
      const tIds = new Set(
        db.portalUsers.filter((u) => u.role === 'teacher' && u.assignedCoordinatorId === staff.id).map((t) => t.id)
      );
      scoped = reports.filter((r) => tIds.has(r.teacherId));
    } else if (staff.role === 'manager') {
      const cIds = new Set(
        db.portalUsers.filter((u) => u.role === 'coordinator' && u.assignedManagerId === staff.id).map((c) => c.id)
      );
      const tIds = new Set(
        db.portalUsers
          .filter(
            (u) =>
              u.role === 'teacher' &&
              (u.assignedManagerId === staff.id || (u.assignedCoordinatorId && cIds.has(u.assignedCoordinatorId)))
          )
          .map((t) => t.id)
      );
      scoped = reports.filter((r) => tIds.has(r.teacherId));
    }
    if (scoped.length > 0 && !recipientTargets.some((t) => t.email.toLowerCase() === staff.email.toLowerCase())) {
      recipientTargets.push({
        name: staff.fullName,
        email: staff.email,
        role: staff.role === 'manager' ? 'Manager' : 'Coordinator',
        scopedReports: scoped,
      });
    }
  }

  for (const target of recipientTargets) {
    const topRows = target.scopedReports.slice(0, 12).map((r, idx) => ({
      label: `${idx + 1}. ${r.teacherName} (${r.performanceGrade})`,
      value: `Score ${r.overallScore}/100 · Att ${r.attendanceRate}% · On-Time ${r.punctualityRate}% · Classes ${r.attendedClassesCount}`,
      highlight: r.overallScore >= 85 || r.overallScore < 65,
    }));
    const avgScore =
      target.scopedReports.length > 0
        ? Math.round(target.scopedReports.reduce((s, r) => s + r.overallScore, 0) / target.scopedReports.length)
        : 100;
    const rendered = buildBrandedAcademyEmail({
      headerBadge: `Monthly Faculty Review · ${target.role}`,
      headline: `Monthly Teacher Performance Report — ${monthLabel}`,
      subheadline: `${target.scopedReports.length} Teacher(s) · Average Score ${avgScore}/100`,
      preheader: `${monthLabel} teacher attendance, punctuality, Tajweed & homework performance summary.`,
      recipientName: target.name,
      paragraphs: [
        `Here is your automated ${monthLabel} Teacher Performance Summary covering attendance consistency, on-time classroom start rate, Tajweed quality ratings, homework tracking, and support resolution.`,
      ],
      summaryTitle: `Teacher Scorecards (${monthLabel})`,
      summaryRows: topRows,
      ctaLabel: target.role === 'Admin' ? 'Open Admin Performance Reports' : 'Open Staff Reports',
      ctaUrl: target.role === 'Admin' ? `${baseUrl}/#admin` : `${baseUrl}/#staff-${target.role.toLowerCase()}`,
      replyToEmail: adminEmail,
      websiteUrl: baseUrl,
    });
    const resEmail = await sendRawEmail({
      to: target.email,
      replyTo: adminEmail,
      subject: `Monthly Teacher Performance Report (${monthLabel}) – ${ACADEMY_BRAND_NAME}`,
      text: rendered.text,
      html: rendered.html,
    }).catch(() => ({ sent: false }));
    if (resEmail.sent) emailedCount += 1;
  }

  if (emailedCount > 0) {
    db.teacherMonthlyReports = db.teacherMonthlyReports.map((r) =>
      r.monthKey === monthKey ? { ...r, emailedToStaffAt: nowIso } : r
    );
  }

  return { reports, emailedCount };
}

async function sendWhatsAppNotification(payload: NotificationPayload): Promise<{
  sent: boolean;
  provider?: string;
  error?: string;
}> {
  const db = readDatabase();
  const ownerWa = (
    process.env.OWNER_WHATSAPP_NUMBER?.trim() ||
    db.integrations.ownerWhatsappNumber.trim()
  ).replace(/\D/g, '');
  if (!ownerWa) {
    return {
      sent: false,
      error: 'Owner WhatsApp number is not configured yet.',
    };
  }

  const msgLines = [
    payload.type === 'trial'
      ? `*New Free Trial Booking (${payload.referenceId})*`
      : `*New Contact Inquiry (${payload.referenceId})*`,
    `Name: ${payload.fullName}`,
    `Phone/WA: ${payload.phone}`,
    `Email: ${payload.email}`,
    `Region: ${payload.regionOrCountry}`,
  ];
  if (payload.courseTitle) msgLines.push(`Course: ${payload.courseTitle}`);
  if (payload.learnerType) msgLines.push(`Student: ${payload.learnerType}`);
  if (payload.tutorGender) msgLines.push(`Tutor: ${payload.tutorGender}`);
  if (payload.preferredSlot) msgLines.push(`Time: ${payload.preferredSlot}`);
  if (payload.notesOrMessage) msgLines.push(`Notes: ${payload.notesOrMessage}`);

  const messageText = msgLines.join('\n');

  const waToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const waPhoneId =
    process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ||
    db.integrations.whatsappPhoneNumberId.trim();
  if (waToken && waPhoneId) {
    try {
      const resp = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${waToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: ownerWa,
            type: 'text',
            text: { body: messageText },
          }),
        }
      );
      if (resp.ok) {
        return { sent: true, provider: 'meta-cloud' };
      }
      const errBody = await resp.text().catch(() => '');
      return {
        sent: false,
        provider: 'meta-cloud',
        error: `Meta Cloud API HTTP ${resp.status}: ${errBody.slice(0, 140)}`,
      };
    } catch (err) {
      return {
        sent: false,
        provider: 'meta-cloud',
        error: err instanceof Error ? err.message : 'Meta WhatsApp request failed.',
      };
    }
  }

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom =
    process.env.TWILIO_WHATSAPP_FROM?.trim() ||
    db.integrations.twilioWhatsappFrom.trim();
  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const bodyParams = new URLSearchParams({
        From: twilioFrom.startsWith('whatsapp:') ? twilioFrom : `whatsapp:${twilioFrom}`,
        To: `whatsapp:+${ownerWa}`,
        Body: messageText,
      });
      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: bodyParams.toString(),
        }
      );
      if (resp.ok) {
        return { sent: true, provider: 'twilio' };
      }
      const errBody = await resp.text().catch(() => '');
      return {
        sent: false,
        provider: 'twilio',
        error: `Twilio HTTP ${resp.status}: ${errBody.slice(0, 140)}`,
      };
    } catch (err) {
      return {
        sent: false,
        provider: 'twilio',
        error: err instanceof Error ? err.message : 'Twilio request failed.',
      };
    }
  }

  const callMeBotKey = process.env.CALLMEBOT_API_KEY?.trim();
  if (callMeBotKey) {
    try {
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
        ownerWa
      )}&text=${encodeURIComponent(messageText)}&apikey=${encodeURIComponent(callMeBotKey)}`;
      const resp = await fetch(url, { method: 'GET' });
      if (resp.ok) {
        return { sent: true, provider: 'callmebot' };
      }
      return {
        sent: false,
        provider: 'callmebot',
        error: `CallMeBot returned HTTP ${resp.status}.`,
      };
    } catch (err) {
      return {
        sent: false,
        provider: 'callmebot',
        error: err instanceof Error ? err.message : 'CallMeBot request failed.',
      };
    }
  }

  return {
    sent: false,
    error:
      'WhatsApp API secret missing: add CALLMEBOT_API_KEY or WHATSAPP_CLOUD_TOKEN (or TWILIO_*) in server Secrets / .env.',
  };
}

function buildWhatsAppDirectLink(payload: NotificationPayload): string {
  const defaultNumber = getEffectiveOwnerWhatsapp();
  const lines = [
    `Assalamu Alaikum ${ACADEMY_BRAND_NAME},`,
    payload.type === 'trial'
      ? `I just booked 2 Free Trial Classes (Ref: ${payload.referenceId}).`
      : `I submitted a contact inquiry (Ref: ${payload.referenceId}).`,
    `Name: ${payload.fullName}`,
    `Email: ${payload.email}`,
    `Country: ${payload.regionOrCountry}`,
  ];
  if (payload.courseTitle) lines.push(`Course: ${payload.courseTitle}`);
  if (payload.learnerType) lines.push(`Student: ${payload.learnerType}`);
  if (payload.tutorGender) lines.push(`Tutor Preference: ${payload.tutorGender}`);
  if (payload.preferredSlot) lines.push(`Preferred Time: ${payload.preferredSlot}`);
  if (payload.notesOrMessage) lines.push(`Notes: ${payload.notesOrMessage}`);
  return `https://wa.me/${defaultNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function resolvePortalUserOptional(req: Request): PortalUser | null {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const session = verifySessionToken(authHeader.slice(7).trim());
  if (!session || session.role === 'admin') return null;
  const db = readDatabase();
  const user = db.portalUsers.find(
    (u) => u.id === session.userId && u.role === session.role && u.active
  );
  return user || null;
}

function getPayPalApiBase(sandbox: boolean): string {
  return sandbox
    ? 'https://api-m.sandbox.paypal.com'
    : 'https://api-m.paypal.com';
}

async function getPayPalAccessToken(db: AcademyDatabase): Promise<{
  token: string;
  baseUrl: string;
} | null> {
  const clientId =
    process.env.PAYPAL_CLIENT_ID?.trim() || db.integrations.paypalClientId.trim();
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;

  const baseUrl = getPayPalApiBase(db.integrations.paypalSandbox);
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const resp = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!resp.ok) return null;
  const data = (await resp.json()) as { access_token?: string };
  if (!data.access_token) return null;
  return { token: data.access_token, baseUrl };
}

function applyVerifiedPaymentEntitlements(
  db: AcademyDatabase,
  payment: PaymentRecord
): void {
  const nowIso = new Date().toISOString();
  if (payment.itemType === 'self-paced-course') {
    db.portalUsers = db.portalUsers.map((u) => {
      const matchesUser = payment.studentId
        ? u.id === payment.studentId
        : u.email.toLowerCase() === payment.payerEmail.toLowerCase();
      if (!matchesUser) return u;
      const existingSet = new Set(u.enrolledSelfPacedIds || []);
      existingSet.add(payment.itemId);
      return {
        ...u,
        enrolledSelfPacedIds: Array.from(existingSet),
        updatedAt: nowIso,
      };
    });
  } else if (payment.itemType === 'ebook') {
    db.portalUsers = db.portalUsers.map((u) => {
      const matchesUser = payment.studentId
        ? u.id === payment.studentId
        : u.email.toLowerCase() === payment.payerEmail.toLowerCase();
      if (!matchesUser) return u;
      const existingEbooks = new Set(u.enrolledEbookIds || []);
      existingEbooks.add(payment.itemId);
      return {
        ...u,
        enrolledEbookIds: Array.from(existingEbooks),
        updatedAt: nowIso,
      };
    });
  } else if (payment.itemType === 'tuition') {
    const targetIds = new Set<string>(
      payment.studentIds && payment.studentIds.length > 0
        ? payment.studentIds
        : payment.studentId
          ? [payment.studentId]
          : []
    );
    const targetMonths =
      payment.monthKeys && payment.monthKeys.length > 0
        ? payment.monthKeys
        : [nowIso.slice(0, 7)];

    if (targetIds.size > 0) {
      db.portalUsers = db.portalUsers.map((u) =>
        targetIds.has(u.id) && u.role === 'student'
          ? { ...u, tuitionStatus: 'Active · Paid', updatedAt: nowIso }
          : u
      );
      for (const sId of targetIds) {
        const studentObj = db.portalUsers.find((u) => u.id === sId && u.role === 'student');
        const perStudentUsd = studentObj ? resolveStudentMonthlyUsd(db, studentObj) : 45;
        for (const mk of targetMonths) {
          const existingIdx = db.feeLedger.findIndex(
            (r) => r.studentId === sId && r.monthKey === mk
          );
          const nextRec: FeeMonthRecord = {
            id: existingIdx >= 0 ? db.feeLedger[existingIdx].id : crypto.randomUUID(),
            studentId: sId,
            monthKey: mk,
            status: 'Paid',
            amountUsd: existingIdx >= 0 ? db.feeLedger[existingIdx].amountUsd : perStudentUsd,
            paymentMethod: payment.paymentMethod || 'PayPal Wallet',
            referenceNote: payment.referenceId,
            paidAt: nowIso,
            updatedAt: nowIso,
          };
          if (existingIdx >= 0) db.feeLedger[existingIdx] = nextRec;
          else db.feeLedger.unshift(nextRec);
        }
        db.invoices = db.invoices.map((inv) => {
          if (inv.studentId !== sId || inv.status === 'Paid' || inv.status === 'Cancelled') {
            return inv;
          }
          const matchesMonth = targetMonths.some(
            (mk) =>
              inv.createdAt.startsWith(mk) ||
              inv.includedMonthKeys?.includes(mk) ||
              inv.billingMonth.toLowerCase().includes(formatMonthKeyLabel(mk).toLowerCase())
          );
          if (!matchesMonth) return inv;
          return { ...inv, status: 'Paid', paidAt: nowIso, updatedAt: nowIso };
        });
      }
    }
  } else if (payment.itemType === 'invoice') {
    const invIdx = db.invoices.findIndex((inv) => inv.id === payment.itemId);
    if (invIdx !== -1) {
      const settledInv: InvoiceRecord = {
        ...db.invoices[invIdx],
        status: 'Paid',
        donationAmount:
          typeof payment.donationAmount === 'number' && payment.donationAmount > 0
            ? payment.donationAmount
            : db.invoices[invIdx].donationAmount,
        donationAmountUsd:
          typeof payment.donationAmountUsd === 'number' && payment.donationAmountUsd > 0
            ? payment.donationAmountUsd
            : db.invoices[invIdx].donationAmountUsd,
        paidAt: nowIso,
        updatedAt: nowIso,
      };
      db.invoices[invIdx] = settledInv;

      // Record any attached donation strictly into separate Donation / Sadqa Ledger (never Academy Tuition Income)
      if (typeof payment.donationAmount === 'number' && payment.donationAmount > 0) {
        if (!Array.isArray(db.donationLedger)) db.donationLedger = [];
        const alreadyLogged = db.donationLedger.some(
          (d) => d.type === 'received' && d.invoiceId === settledInv.id && d.notes?.includes(payment.referenceId)
        );
        if (!alreadyLogged) {
          const curCode = (payment.currency || settledInv.currency || 'USD').toUpperCase();
          const usdEquiv =
            payment.donationAmountUsd && payment.donationAmountUsd > 0
              ? payment.donationAmountUsd
              : convertLocalToUsd(payment.donationAmount, curCode);
          const fxToPkr =
            (db.financeFxRates as Record<string, number>)?.[curCode] ||
            (curCode === 'PKR' ? 1 : (db.financeFxRates?.USD || 278) * (usdEquiv / Math.max(0.01, payment.donationAmount)));
          db.donationLedger.unshift({
            id: crypto.randomUUID(),
            type: 'received',
            amount: payment.donationAmount,
            currency: curCode,
            amountPkr: Math.max(1, Math.round(payment.donationAmount * fxToPkr)),
            donorName: payment.payerName || settledInv.recipientName,
            invoiceId: settledInv.id,
            invoiceNumber: settledInv.invoiceNumber,
            recipientOrPurpose: `Optional Sadqa / Donation via Invoice ${settledInv.invoiceNumber}`,
            date: nowIso.slice(0, 10),
            notes: `Ref: ${payment.referenceId}`,
            createdBy: payment.payerName || 'Invoice Link Payer',
            createdAt: nowIso,
          });
        }
      }

      const targetStudentId = settledInv.studentId;
      if (targetStudentId) {
        db.portalUsers = db.portalUsers.map((u) =>
          u.id === targetStudentId && u.role === 'student'
            ? { ...u, tuitionStatus: 'Active · Paid', updatedAt: nowIso }
            : u
        );
        const monthsToClear = new Set<string>(settledInv.includedMonthKeys || []);
        if (Array.isArray(settledInv.lineItems)) {
          for (const li of settledInv.lineItems) {
            if (li.monthKey && /^\d{4}-\d{2}$/.test(li.monthKey)) {
              monthsToClear.add(li.monthKey);
            }
          }
        }
        if (monthsToClear.size === 0 && settledInv.createdAt) {
          monthsToClear.add(settledInv.createdAt.slice(0, 7));
        }
        for (const mk of monthsToClear) {
          if (!/^\d{4}-\d{2}$/.test(mk)) continue;
          const lIdx = db.feeLedger.findIndex(
            (r) => r.studentId === targetStudentId && r.monthKey === mk
          );
          if (lIdx >= 0) {
            db.feeLedger[lIdx] = {
              ...db.feeLedger[lIdx],
              status: 'Paid',
              paymentMethod: payment.paymentMethod || 'PayPal Invoice',
              referenceNote: settledInv.invoiceNumber,
              paidAt: nowIso,
              updatedAt: nowIso,
            };
          } else {
            db.feeLedger.unshift({
              id: crypto.randomUUID(),
              studentId: targetStudentId,
              monthKey: mk,
              status: 'Paid',
              amountUsd: settledInv.finalAmountUsd,
              paymentMethod: payment.paymentMethod || 'PayPal Invoice',
              referenceNote: settledInv.invoiceNumber,
              paidAt: nowIso,
              updatedAt: nowIso,
            });
          }
        }
      }

      const invCurCode = (settledInv.currency || payment.currency || 'USD').toUpperCase();
      const invTuitionLocal =
        invCurCode !== 'USD' && typeof settledInv.finalAmountLocal === 'number' && settledInv.finalAmountLocal > 0
          ? settledInv.finalAmountLocal
          : settledInv.finalAmountUsd;
      syncTuitionIncomeToFinance(db, {
        sourceRef: `invoice:${settledInv.id}`,
        title: `Invoice Paid · ${settledInv.invoiceNumber} (${settledInv.studentName})`,
        category: 'Student Tuition Fee',
        currency: invCurCode,
        amountOriginal: invTuitionLocal,
        amountUsdFallback: settledInv.finalAmountUsd,
        dateIso: nowIso,
        notes: `${settledInv.billingMonth} · ${payment.paymentMethod || 'PayPal'} (${payment.referenceId})`,
      });
    }
  } else if (payment.itemType === 'app-subscription') {
    const plan = db.appSubscriptionPlans.find((p) => p.id === payment.itemId);
    const cycle: 'monthly' | 'yearly' = plan?.billingCycle === 'yearly' ? 'yearly' : 'monthly';
    const days = cycle === 'yearly' ? 366 : 31;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    db.portalUsers = db.portalUsers.map((u) => {
      const matchesUser = payment.studentId
        ? u.id === payment.studentId
        : u.email.toLowerCase() === payment.payerEmail.toLowerCase();
      if (!matchesUser) return u;
      return {
        ...u,
        appSubscriptionPlan: cycle,
        appSubscriptionExpiresAt: expiresAt,
        updatedAt: nowIso,
      };
    });
  }

  // Sync non-invoice verified payments (direct tuition, self-paced courses, ebooks, app subscriptions) to Academy Income
  if (payment.itemType !== 'invoice') {
    const pCur = (payment.currency || 'USD').toUpperCase();
    const donationUsd = typeof payment.donationAmountUsd === 'number' ? payment.donationAmountUsd : 0;
    const tuitionUsd = Math.max(0, payment.amountUsd - donationUsd);
    const tuitionLocal =
      pCur !== 'USD' && typeof payment.amountLocal === 'number' && payment.amountLocal > 0
        ? payment.amountLocal
        : tuitionUsd;
    syncTuitionIncomeToFinance(db, {
      sourceRef: `payment:${payment.id}`,
      title: `${payment.itemTitle} (${payment.payerName})`,
      category: payment.itemType === 'tuition' ? 'Student Tuition Fee' : 'Digital Catalog & Subscriptions',
      currency: pCur,
      amountOriginal: tuitionLocal,
      amountUsdFallback: tuitionUsd,
      dateIso: nowIso,
      notes: `${payment.paymentMethod || payment.method} · ${payment.referenceId}`,
    });
  }
}

function computeAuthoritativeOrder(
  db: AcademyDatabase,
  body: Record<string, unknown>,
  portalUser: PortalUser | null
): {
  error?: string;
  itemType: PaymentItemType;
  itemId: string;
  itemTitle: string;
  amountUsd: number;
  studentId?: string;
  studentIds?: string[];
  monthKeys?: string[];
  parentId?: string;
} {
  const itemTypeRaw = sanitizeText(body.itemType, 30) as PaymentItemType;
  const itemId = sanitizeText(body.itemId, 100);

  if (itemTypeRaw === 'self-paced-course') {
    const course = db.selfPacedCourses.find((c) => c.id === itemId);
    if (!course) {
      return {
        error: 'Selected self-paced course was not found.',
        itemType: 'self-paced-course',
        itemId,
        itemTitle: '',
        amountUsd: 0,
      };
    }
    return {
      itemType: 'self-paced-course',
      itemId: course.id,
      itemTitle: course.title,
      amountUsd: course.priceUsd,
      studentId: portalUser?.role === 'student' ? portalUser.id : undefined,
      parentId: portalUser?.role === 'parent' ? portalUser.id : undefined,
    };
  }

  if (itemTypeRaw === 'ebook') {
    const ebook = db.ebooks.find((e) => e.id === itemId);
    if (!ebook) {
      return {
        error: 'Selected ebook was not found.',
        itemType: 'ebook',
        itemId,
        itemTitle: '',
        amountUsd: 0,
      };
    }
    return {
      itemType: 'ebook',
      itemId: ebook.id,
      itemTitle: ebook.title,
      amountUsd: ebook.priceUsd,
      studentId: portalUser?.role === 'student' ? portalUser.id : undefined,
      parentId: portalUser?.role === 'parent' ? portalUser.id : undefined,
    };
  }

  if (itemTypeRaw === 'tuition') {
    const durationNum = Number(body.durationMinutes);
    const duration: 30 | 40 | 60 =
      durationNum === 40 || durationNum === 60 ? durationNum : 30;
    const multiplier = duration === 40 ? 40 / 30 : duration === 60 ? 2 : 1;

    const rawStudentIds = Array.isArray(body.studentIds)
      ? body.studentIds.map((id) => sanitizeText(id, 80)).filter(Boolean)
      : [];
    const requestedStudentId = sanitizeText(body.studentId, 80);
    if (requestedStudentId && !rawStudentIds.includes(requestedStudentId)) {
      rawStudentIds.push(requestedStudentId);
    }
    const targetStudents = db.portalUsers.filter(
      (u) => u.role === 'student' && rawStudentIds.includes(u.id)
    );

    const monthKeys = Array.isArray(body.monthKeys)
      ? Array.from(
          new Set(
            body.monthKeys
              .map((m) => sanitizeText(m, 10))
              .filter((m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m))
          )
        )
      : [];

    if (targetStudents.length > 0) {
      let totalAmountUsd = 0;
      const monthCount = Math.max(1, monthKeys.length);
      for (const st of targetStudents) {
        if (monthKeys.length > 0) {
          for (const mk of monthKeys) {
            const ledgerRow = db.feeLedger.find(
              (r) => r.studentId === st.id && r.monthKey === mk
            );
            totalAmountUsd +=
              ledgerRow && ledgerRow.amountUsd > 0
                ? ledgerRow.amountUsd
                : resolveStudentMonthlyUsd(db, st);
          }
        } else {
          totalAmountUsd += resolveStudentMonthlyUsd(db, st);
        }
      }

      // Sibling discount ONLY applies when explicitly requested (opt-in toggle)
      const siblingEligible =
        (portalUser?.role === 'parent' && (portalUser.linkedStudentIds?.length || 0) >= 2) ||
        targetStudents.some((s) => s.applySiblingDiscount === true) ||
        portalUser?.applySiblingDiscount === true;
      const applySiblingDiscount =
        Boolean(body.applySiblingDiscount) && siblingEligible && db.tuitionSettings.familyDiscountPercent > 0;

      if (applySiblingDiscount) {
        totalAmountUsd = Math.round(
          totalAmountUsd * (1 - db.tuitionSettings.familyDiscountPercent / 100)
        );
      }

      const namesList = targetStudents.map((s) => s.fullName).join(', ');
      const monthsSummary =
        monthKeys.length > 0 ? ` · ${monthKeys.join(', ')}` : monthCount > 1 ? ` · ${monthCount} months` : '';

      return {
        itemType: 'tuition',
        itemId: targetStudents.length === 1 ? itemId || 'tuition-monthly' : 'tuition-multi-child',
        itemTitle:
          targetStudents.length > 1
            ? `Combined Family Tuition (${targetStudents.length} Students: ${namesList}${monthsSummary})`
            : `Monthly Tuition — ${namesList}${monthsSummary}`,
        amountUsd: Math.max(1, totalAmountUsd),
        studentId: targetStudents[0]?.id,
        studentIds: targetStudents.map((s) => s.id),
        monthKeys: monthKeys.length > 0 ? monthKeys : undefined,
        parentId: portalUser?.role === 'parent' ? portalUser.id : undefined,
      };
    }

    const planMatch =
      db.tuitionSettings.plans.find((p) => p.id === itemId || p.name === itemId) ||
      db.tuitionSettings.plans[1] ||
      db.tuitionSettings.plans[0];

    if (!planMatch) {
      return {
        error: 'No tuition plan configured.',
        itemType: 'tuition',
        itemId,
        itemTitle: '',
        amountUsd: 0,
      };
    }

    let amountUsd = Math.round(planMatch.baseMonthlyUsd30 * multiplier);
    const explicitSiblingOptIn =
      Boolean(body.applySiblingDiscount) &&
      (portalUser?.applySiblingDiscount === true ||
        (portalUser?.role === 'parent' && (portalUser.linkedStudentIds?.length || 0) >= 2));
    if (explicitSiblingOptIn && db.tuitionSettings.familyDiscountPercent > 0) {
      amountUsd = Math.round(
        amountUsd * (1 - db.tuitionSettings.familyDiscountPercent / 100)
      );
    }

    return {
      itemType: 'tuition',
      itemId: planMatch.id,
      itemTitle: `${planMatch.name} (${duration} min/class)`,
      amountUsd,
      parentId: portalUser?.role === 'parent' ? portalUser.id : undefined,
    };
  }

  if (itemTypeRaw === 'invoice') {
    const invoice = db.invoices.find((inv) => inv.id === itemId);
    if (!invoice || invoice.status === 'Paid' || invoice.status === 'Cancelled') {
      return {
        error: 'Selected invoice is unavailable or already settled.',
        itemType: 'invoice',
        itemId,
        itemTitle: '',
        amountUsd: 0,
      };
    }
    const donationLocalRaw = Number(body.donationAmount);
    const donationLocal =
      Number.isFinite(donationLocalRaw) && donationLocalRaw > 0 && donationLocalRaw <= 50000
        ? Math.round(donationLocalRaw * 100) / 100
        : 0;
    const invCurrency = (invoice.currency || 'USD').toUpperCase();
    const donationUsd = donationLocal > 0 ? convertLocalToUsd(donationLocal, invCurrency) : 0;
    return {
      itemType: 'invoice',
      itemId: invoice.id,
      itemTitle: `Invoice ${invoice.invoiceNumber} — ${invoice.planOrTitle} (${invoice.studentName})${donationLocal > 0 ? ` + Donation` : ''}`,
      amountUsd: invoice.finalAmountUsd + donationUsd,
      studentId: invoice.studentId,
      parentId: invoice.parentId || (portalUser?.role === 'parent' ? portalUser.id : undefined),
    };
  }

  if (itemTypeRaw === 'app-subscription') {
    const plan = db.appSubscriptionPlans.find((p) => p.id === itemId);
    if (!plan) {
      return {
        error: 'Selected interactive app subscription plan was not found.',
        itemType: 'app-subscription',
        itemId,
        itemTitle: '',
        amountUsd: 0,
      };
    }
    return {
      itemType: 'app-subscription',
      itemId: plan.id,
      itemTitle: `${plan.name} (${plan.billingCycle === 'yearly' ? 'Annual' : 'Monthly'})`,
      amountUsd: plan.priceUsd,
      studentId: portalUser?.role === 'student' ? portalUser.id : undefined,
      parentId: portalUser?.role === 'parent' ? portalUser.id : undefined,
    };
  }

  return {
    error: 'Invalid payment item type.',
    itemType: 'tuition',
    itemId,
    itemTitle: '',
    amountUsd: 0,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(self), microphone=(self), display-capture=(self), geolocation=()'
    );
    next();
  });

  // Lightweight gzip compression for JSON, HTML, CSS, JS, XML, and SVG responses
  app.use((req: Request, res: Response, next: NextFunction) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (
      !acceptEncoding.includes('gzip') ||
      req.path.startsWith('/api/uploads') ||
      (!IS_PROD && !req.path.startsWith('/api/') && req.path !== '/sitemap.xml' && req.path !== '/robots.txt')
    ) {
      next();
      return;
    }

    const origEnd = res.end.bind(res) as (...args: unknown[]) => Response;
    const origWrite = res.write.bind(res) as (...args: unknown[]) => boolean;
    const chunks: Buffer[] = [];
    let bypassed = false;

    const shouldCompress = (): boolean => {
      if (res.getHeader('Content-Encoding')) return false;
      const ct = String(res.getHeader('Content-Type') || '').toLowerCase();
      return (
        ct.includes('application/json') ||
        ct.includes('text/html') ||
        ct.includes('text/css') ||
        ct.includes('application/javascript') ||
        ct.includes('text/javascript') ||
        ct.includes('application/xml') ||
        ct.includes('text/xml') ||
        ct.includes('image/svg+xml') ||
        ct.includes('text/plain')
      );
    };

    res.write = ((chunk: unknown, encoding?: unknown, cb?: unknown): boolean => {
      if (bypassed) {
        return origWrite(chunk, encoding, cb);
      }
      if (chunk !== undefined && chunk !== null) {
        chunks.push(
          Buffer.isBuffer(chunk)
            ? chunk
            : Buffer.from(String(chunk), typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8')
        );
      }
      if (typeof encoding === 'function') encoding();
      else if (typeof cb === 'function') cb();
      return true;
    }) as typeof res.write;

    res.end = ((chunk?: unknown, encoding?: unknown, cb?: unknown): Response => {
      if (bypassed) {
        return origEnd(chunk, encoding, cb);
      }
      if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
        chunks.push(
          Buffer.isBuffer(chunk)
            ? chunk
            : Buffer.from(String(chunk), typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8')
        );
      }
      const callback =
        typeof chunk === 'function'
          ? (chunk as () => void)
          : typeof encoding === 'function'
          ? (encoding as () => void)
          : typeof cb === 'function'
          ? (cb as () => void)
          : undefined;

      const raw = Buffer.concat(chunks);
      if (!shouldCompress() || raw.length < 1024) {
        bypassed = true;
        return origEnd(raw, callback);
      }

      zlib.gzip(raw, (err, compressed) => {
        bypassed = true;
        if (err) {
          origEnd(raw, callback);
          return;
        }
        res.removeHeader('Content-Length');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        origEnd(compressed, callback);
      });
      return res;
    }) as typeof res.end;

    next();
  });

  // Allow larger base64 uploads on explicit upload/speech/class-audio/content-import routes, keep tight limit elsewhere
  app.use('/api/classroom/ai-session', express.json({ limit: '18mb' }));
  app.use('/api/portal/uploads', express.json({ limit: '8mb' }));
  app.use('/api/admin/interactive-courses', express.json({ limit: '6mb' }));
  app.use('/api/interactive/evaluate-speech', express.json({ limit: '4mb' }));
  app.use('/api/admin/import-content-zip', express.json({ limit: '38mb' }));
  app.use('/api/admin/translation-training', express.json({ limit: '15mb' }));
  app.use(express.json({ limit: '512kb' }));

  registerLiveClassReportEmailSender(async (mailParams) => {
    return sendRawEmail({
      to: mailParams.to,
      subject: mailParams.subject,
      text: mailParams.text,
      html: mailParams.html,
      attachments: [
        {
          filename: mailParams.attachmentFilename,
          content: mailParams.attachmentBuffer,
          contentType: 'application/pdf',
        },
      ],
    });
  });

  // Ensure initial DB seed exists on boot
  readDatabase();

  const uploadsDir = path.join(getDataBaseDir(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  const ttsCacheDir = path.join(getDataBaseDir(), 'tts-cache');
  if (!fs.existsSync(ttsCacheDir)) {
    fs.mkdirSync(ttsCacheDir, { recursive: true });
  }

  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const filename = path.basename(String(req.params.filename || ''));
    if (!/^[a-f0-9-]{8,64}\.(png|jpg|webp|pdf)$/i.test(filename)) {
      res.status(400).json({ ok: false, error: 'Invalid file identifier.' });
      return;
    }
    const resolvedPath = path.resolve(uploadsDir, filename);
    if (!resolvedPath.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ ok: false, error: 'Uploaded file not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.sendFile(resolvedPath);
  });

  app.post('/api/portal/uploads', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    if (caller.role !== 'teacher') {
      res.status(403).json({
        ok: false,
        error: 'Only teachers can upload homework files.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const originalName = sanitizeText(body.fileName, 120) || 'homework-file';
    const mimeType = sanitizeText(body.mimeType, 80).toLowerCase();
    const base64Data = typeof body.base64Data === 'string' ? body.base64Data.trim() : '';

    const extMap: Record<string, { ext: string; kind: 'image' | 'pdf' }> = {
      'image/png': { ext: 'png', kind: 'image' },
      'image/jpeg': { ext: 'jpg', kind: 'image' },
      'image/jpg': { ext: 'jpg', kind: 'image' },
      'image/webp': { ext: 'webp', kind: 'image' },
      'application/pdf': { ext: 'pdf', kind: 'pdf' },
    };
    const meta = extMap[mimeType];
    if (!meta) {
      res.status(400).json({
        ok: false,
        error: 'Only PNG, JPG, WEBP images or PDF files are supported.',
      });
      return;
    }

    const cleanedB64 = base64Data.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanedB64, 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({
        ok: false,
        error: 'File must be between 1 byte and 5 MB.',
      });
      return;
    }

    const storedName = `${crypto.randomUUID()}.${meta.ext}`;
    const destPath = path.resolve(uploadsDir, storedName);
    if (!destPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ ok: false, error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(destPath, buffer);
    res.status(201).json({
      ok: true,
      url: `/api/uploads/${storedName}`,
      fileName: originalName,
      fileType: meta.kind,
    });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Public ads.txt for Google AdSense verification
  app.get('/ads.txt', (_req: Request, res: Response) => {
    const db = readDatabase();
    const pubId = db.integrations.adsensePublisherId.trim();
    res.type('text/plain');
    if (pubId && /^ca-pub-[0-9]{10,20}$/.test(pubId)) {
      const barePub = pubId.replace(/^ca-/, '');
      res.send(`google.com, ${barePub}, DIRECT, f08c47fec0942fa0\n`);
      return;
    }
    res.send('# Configure your Google AdSense Publisher ID in Admin Portal -> Analytics & AdSense\n');
  });

  // Public non-PII content (sanitized courses & ebooks + videos + integrations + interactive courses + pages)
  app.get('/api/public/content', (_req: Request, res: Response) => {
    const db = readDatabase();
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.json({
      ok: true,
      blogCategories: db.blogCategories,
      blogArticles: db.blogArticles,
      tuitionSettings: db.tuitionSettings,
      integrations: {
        ga4MeasurementId: db.integrations.ga4MeasurementId,
        adsensePublisherId: db.integrations.adsensePublisherId,
        googleSiteVerification: db.integrations.googleSiteVerification,
        paypalClientId:
          db.integrations.paypalClientId || process.env.PAYPAL_CLIENT_ID?.trim() || '',
        paypalBusinessEmail: db.integrations.paypalBusinessEmail,
        paypalMeHandle: db.integrations.paypalMeHandle,
        paypalSandbox: db.integrations.paypalSandbox,
      },
      selfPacedCourses: db.selfPacedCourses.map(sanitizeSelfPacedCourseForPublic),
      ebooks: db.ebooks.map(sanitizeEbookForPublic),
      videos: db.videos,
      interactiveCourses: db.interactiveCourses.map(summarizeInteractiveCourseForPublic),
      appSubscriptionPlans: db.appSubscriptionPlans,
      hiddenPages: db.hiddenPages,
      comingSoonPages: db.comingSoonPages,
      customPages: db.customPages.filter((p) => p.visible !== false),
      featuredTeachers: sortFeaturedTeachers(
        (db.featuredTeachers || []).filter((t) => t.active !== false)
      ),
    });
  });

  // Public Coming Soon Waitlist Notification Signup
  app.post('/api/coming-soon/subscribe', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(leadRateLimitMap, clientIp, 15, 15 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Too many requests. Please try again in a few minutes.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = sanitizeText(body.email, 160).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }

    const targetTypeRaw = sanitizeText(body.targetType, 30);
    const targetType: ComingSoonSubscriber['targetType'] =
      targetTypeRaw === 'self-paced' || targetTypeRaw === 'interactive'
        ? targetTypeRaw
        : 'page';
    const targetId = sanitizeText(body.targetId, 100) || 'general';
    const targetLabel = sanitizeText(body.targetLabel, 160) || 'Upcoming Module';

    const db = readDatabase();
    const existing = db.comingSoonSubscribers.find(
      (s) =>
        s.email.toLowerCase() === email &&
        s.targetType === targetType &&
        s.targetId === targetId
    );
    if (existing) {
      res.json({ ok: true, alreadySubscribed: true, subscriber: existing });
      return;
    }

    const entry: ComingSoonSubscriber = {
      id: `sub-${crypto.randomBytes(6).toString('hex')}`,
      email,
      targetType,
      targetId,
      targetLabel,
      createdAt: new Date().toISOString(),
    };
    db.comingSoonSubscribers.unshift(entry);
    if (db.comingSoonSubscribers.length > 2000) {
      db.comingSoonSubscribers = db.comingSoonSubscribers.slice(0, 2000);
    }

    pushNotification(db, {
      recipientRole: 'admin',
      title: `Launch Notification Signup: ${targetLabel}`,
      message: `${email} requested launch notification for ${targetLabel}.`,
      category: 'lead',
      targetTab: 'pages',
    });

    writeDatabase(db);
    res.status(201).json({ ok: true, alreadySubscribed: false, subscriber: entry });
  });

  // Public Geo / Country, Currency & Timezone Auto-Detection by Request IP (SSRF-safe)
  app.get('/api/geo', async (req: Request, res: Response) => {
    const headerCountry = sanitizeText(
      String(req.headers['cf-ipcountry'] || req.headers['x-appengine-country'] || ''),
      8
    ).toUpperCase();
    if (/^[A-Z]{2}$/.test(headerCountry) && headerCountry !== 'XX') {
      const cur = inferCurrencyFromCountryCode(headerCountry) || 'USD';
      res.json({ ok: true, countryCode: headerCountry, timezone: '', currencyCode: cur });
      return;
    }

    const fwd = String(req.headers['x-forwarded-for'] || '');
    const rawIp = (fwd.split(',')[0] || req.ip || req.socket.remoteAddress || '').trim();
    const cleanIp = rawIp.replace(/^::ffff:/, '');

    if (isPublicIpAddress(cleanIp)) {
      try {
        const resp = await fetch(
          `https://ipapi.co/${encodeURIComponent(cleanIp)}/json/`,
          {
            method: 'GET',
            headers: { 'User-Agent': 'AlfurqanAcademy/1.0' },
            signal: AbortSignal.timeout(2200),
          }
        );
        if (resp.ok) {
          const geoData = (await resp.json()) as {
            country_code?: string;
            timezone?: string;
            currency?: string;
          };
          const cc = sanitizeText(geoData.country_code, 8).toUpperCase();
          const tz = sanitizeText(geoData.timezone, 80);
          const cur =
            inferCurrencyFromCountryCode(cc) ||
            (geoData.currency ? sanitizeText(geoData.currency, 8).toUpperCase() : '') ||
            inferCurrencyFromTimezone(tz) ||
            'USD';
          if (/^[A-Z]{2}$/.test(cc)) {
            res.json({ ok: true, countryCode: cc, timezone: tz, currencyCode: cur });
            return;
          }
        }
      } catch {
        // Fall through cleanly to browser timezone fallback
      }
    }

    res.json({ ok: true, countryCode: '', timezone: '', currencyCode: '' });
  });

  // Public Featured Teachers & Founder Profiles
  app.get('/api/featured-teachers', (_req: Request, res: Response) => {
    const db = readDatabase();
    res.json({
      ok: true,
      featuredTeachers: sortFeaturedTeachers(
        (db.featuredTeachers || []).filter((t) => t.active !== false)
      ),
    });
  });

  // Pre-verify Email (MX domain check) & Compulsory International WhatsApp/Phone
  app.post('/api/featured-teachers/verify-contact', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(leadRateLimitMap, clientIp, 30, 15 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Too many verification attempts. Please wait a minute and try again.',
      });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = sanitizeText(body.email, 160);
    const phone = sanitizeText(body.phone, 50);
    const check = await verifyContactDetailsServer(email, phone);
    if (!check.ok) {
      res.status(400).json({ ok: false, field: check.field, error: check.error });
      return;
    }
    res.json({
      ok: true,
      email: check.email,
      phone: check.phone,
      mxVerified: check.mxVerified,
      verificationBadge: check.verificationBadge,
    });
  });

  // Public Featured Teacher / Founder 1-on-1 Trial Booking Submission
  app.post('/api/featured-teachers/book-trial', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(leadRateLimitMap, clientIp, 15, 15 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Too many booking attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const teacherId = sanitizeText(body.teacherId, 80);
    const studentName = sanitizeText(body.studentName, 120);
    const rawEmail = sanitizeText(body.email, 160).toLowerCase();
    const rawPhone = sanitizeText(body.phone, 50);
    const countryName = sanitizeText(body.countryName, 80);
    const weeklyHoursRaw = Number(body.weeklyHours);
    const weeklyHours = Number.isFinite(weeklyHoursRaw)
      ? Math.max(1, Math.min(20, Math.round(weeklyHoursRaw * 2) / 2))
      : 2;
    const selectedDateIso = sanitizeText(body.selectedDateIso, 20);
    const selectedTimeSlotStudent = sanitizeText(body.selectedTimeSlotStudent, 60);
    const studentTimezone = sanitizeText(body.studentTimezone, 80) || 'UTC';
    const selectedTimeSlotTeacher = sanitizeText(body.selectedTimeSlotTeacher, 60) || selectedTimeSlotStudent;
    const currencyCode = sanitizeText(body.currencyCode, 8).toUpperCase() || 'USD';

    if (studentName.length < 2) {
      res.status(400).json({ ok: false, error: 'Please enter your full name.' });
      return;
    }
    const contactCheck = await verifyContactDetailsServer(rawEmail, rawPhone);
    if (!contactCheck.ok) {
      res.status(400).json({ ok: false, field: contactCheck.field, error: contactCheck.error });
      return;
    }
    const email = contactCheck.email;
    const phone = contactCheck.phone;
    if (!selectedDateIso || !selectedTimeSlotStudent) {
      res.status(400).json({ ok: false, error: 'Please choose an available date and time slot.' });
      return;
    }

    const db = readDatabase();
    const teacher = (db.featuredTeachers || []).find(
      (t) => t.id === teacherId || t.slug === teacherId
    );
    if (!teacher) {
      res.status(404).json({ ok: false, error: 'Selected instructor was not found.' });
      return;
    }

    const hourlyRateQuoted = resolveHourlyRateForCurrency(
      teacher.hourlyRatesByCurrency,
      currencyCode
    );
    const nowIso = new Date().toISOString();
    const booking: FeaturedTeacherTrialBooking = {
      id: `ftb-${crypto.randomBytes(6).toString('hex')}`,
      referenceId: `FT-${Math.floor(100000 + Math.random() * 899999)}`,
      teacherId: teacher.id,
      teacherSlug: teacher.slug,
      teacherName: teacher.name,
      isFounder: Boolean(teacher.isFounder),
      studentName,
      email,
      phone,
      weeklyHours,
      selectedDateIso,
      selectedTimeSlotStudent,
      studentTimezone,
      selectedTimeSlotTeacher,
      teacherTimezone: teacher.timezone,
      currencyCode,
      hourlyRateQuoted,
      status: 'Pending',
      adminNotes: countryName ? `Country: ${countryName}` : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.featuredTeacherLeads = [booking, ...(db.featuredTeacherLeads || [])].slice(0, 1500);
    pushNotification(db, {
      recipientRole: 'admin',
      title: `${teacher.isFounder ? 'Founder' : 'Featured Teacher'} Trial Request: ${studentName}`,
      message: `${teacher.name} · ${selectedDateIso} @ ${selectedTimeSlotStudent} (${studentTimezone}${countryName ? `, ${countryName}` : ''}) · ${weeklyHours} hrs/wk (${currencyCode} ${hourlyRateQuoted}/hr)`,
      category: 'lead',
      targetTab: 'featured-teachers',
    });
    writeDatabase(db);

    // Automatic owner alert + visitor confirmation email
    try {
      const baseUrl = resolveServerBaseUrl(req);
      const ownerEmail =
        process.env.OWNER_EMAIL?.trim() || db.integrations.ownerEmail.trim() || '';
      const mailReady = Boolean(
        process.env.RESEND_API_KEY?.trim() ||
          ((process.env.SMTP_HOST?.trim() || db.integrations.smtpHost.trim()) &&
            (process.env.SMTP_USER?.trim() || db.integrations.smtpUser.trim()) &&
            process.env.SMTP_PASS?.trim())
      );
      if (mailReady && ownerEmail) {
        const rendered = buildBrandedAcademyEmail({
          headerBadge: teacher.isFounder ? 'Founder Trial Request' : 'Featured Scholar Trial Request',
          referenceTag: booking.referenceId,
          headline: `New 1-on-1 Trial Request for ${teacher.name}`,
          subheadline: `${selectedDateIso} at ${selectedTimeSlotStudent} (${studentTimezone})`,
          preheader: `New trial request ${booking.referenceId} from ${studentName} for ${teacher.name}.`,
          recipientName: 'Alfurqan Admin Team',
          paragraphs: [
            `A prospective student/family booked a 1-on-1 trial session directly from ${teacher.name}'s profile page.`,
          ],
          summaryTitle: 'Booking Details',
          summaryRows: [
            { label: 'Student / Parent', value: `${studentName} (${email}, ${phone})` },
            { label: 'Instructor', value: teacher.name },
            { label: 'Visitor Timezone Slot', value: `${selectedDateIso} at ${selectedTimeSlotStudent} (${studentTimezone})`, highlight: true },
            { label: 'Instructor Reference Time', value: `${selectedTimeSlotTeacher} (${teacher.timezone})` },
            { label: 'Weekly Hours & Quoted Rate', value: `${weeklyHours} hrs/week · ${currencyCode} ${hourlyRateQuoted}/hr` },
          ],
          ctaLabel: 'Review in Admin Portal',
          ctaUrl: `${baseUrl}/#admin`,
          replyToEmail: email,
          websiteUrl: baseUrl,
        });
        await sendRawEmail({
          to: ownerEmail,
          replyTo: email,
          subject: `[${booking.referenceId}] Trial Request for ${teacher.name} – ${studentName}`,
          text: rendered.text,
          html: rendered.html,
        });
      }

      if (mailReady && isValidEmail(email)) {
        const ownerWa = getEffectiveOwnerWhatsapp(db);
        const waConfirmUrl = `https://wa.me/${ownerWa}?text=${encodeURIComponent(
          `Assalamu Alaikum! Confirming trial booking ${booking.referenceId} with ${teacher.name} on ${selectedDateIso} at ${selectedTimeSlotStudent}.`
        )}`;
        const studentRendered = buildBrandedAcademyEmail({
          headerBadge: 'Trial Request Confirmed',
          referenceTag: booking.referenceId,
          headline: `Trial Class Request Confirmed with ${teacher.name}`,
          subheadline: `${selectedDateIso} at ${selectedTimeSlotStudent} (${studentTimezone})`,
          preheader: `Confirmation ${booking.referenceId} for your 1-on-1 trial session with ${teacher.name}.`,
          recipientName: studentName,
          paragraphs: [
            `Assalamu Alaikum ${studentName}, JazakAllahu Khayran for booking a 1-on-1 Quran trial session with ${teacher.name} at ${ACADEMY_BRAND_NAME}. Our Academic Coordinator has received your preferred slot and will send your 1-click Virtual Classroom link shortly.`,
          ],
          summaryTitle: 'Your Booking Summary',
          summaryRows: [
            { label: 'Reference ID', value: booking.referenceId, highlight: true },
            { label: 'Selected Scholar', value: teacher.name },
            { label: 'Your Local Slot', value: `${selectedDateIso} at ${selectedTimeSlotStudent} (${studentTimezone})`, highlight: true },
            { label: 'Weekly Plan & Rate', value: `${weeklyHours} hrs/week · ${currencyCode} ${hourlyRateQuoted}/hr` },
          ],
          ctaLabel: 'Confirm via WhatsApp',
          ctaUrl: waConfirmUrl,
          replyToEmail: ownerEmail || 'info@myquranschool.com',
          websiteUrl: baseUrl,
        });
        await sendRawEmail({
          to: email,
          replyTo: ownerEmail || 'info@myquranschool.com',
          subject: `Trial Booking Confirmed (${booking.referenceId}) – ${teacher.name} – ${ACADEMY_BRAND_NAME}`,
          text: studentRendered.text,
          html: studentRendered.html,
        });
      }
    } catch {
      // Never block user confirmation on email delivery errors
    }

    res.status(201).json({ ok: true, booking });
  });

  // Interactive Learning App routes (Email Login + Roadmap Access + Progress Tracking)
  app.post('/api/interactive/auth', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(authRateLimitMap, clientIp, 20, 15 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Too many authentication attempts. Please wait a few minutes.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = sanitizeText(body.email, 160).toLowerCase();
    const fullName = sanitizeText(body.fullName, 100) || email.split('@')[0] || 'Learner';
    const password = typeof body.password === 'string' ? body.password : '';
    const mode = body.mode === 'signup' ? 'signup' : 'signin';

    if (!isValidEmail(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'Please enter a password of at least 6 characters.',
      });
      return;
    }

    const db = readDatabase();
    const existing = db.portalUsers.find((u) => u.email.toLowerCase() === email);

    if (existing) {
      if (mode === 'signup') {
        res.status(409).json({
          ok: false,
          error: 'An account with this email already exists. Please sign in instead.',
        });
        return;
      }
      if (
        !verifyPasswordHash(password, {
          salt: existing.passwordSalt,
          hash: existing.passwordHash,
        })
      ) {
        res.status(401).json({
          ok: false,
          error: 'Incorrect password for this email address.',
        });
        return;
      }
      if (!existing.active) {
        res.status(403).json({
          ok: false,
          error: 'This account is currently paused. Contact academy support.',
        });
        return;
      }
      const token = createSessionToken({
        role: existing.role,
        userId: existing.id,
        fullName: existing.fullName,
      });
      res.json({
        ok: true,
        token,
        user: sanitizeUserForClient(existing),
        hasSubscription: hasActiveAppSubscription(existing),
      });
      return;
    }

    // Auto-create free interactive learner account on first login/signup
    const cred = hashPassword(password);
    const nowIso = new Date().toISOString();
    const newStudent: PortalUser = {
      id: crypto.randomUUID(),
      role: 'student',
      fullName,
      email,
      passwordSalt: cred.salt,
      passwordHash: cred.hash,
      visiblePassword: password,
      active: true,
      courseTitle: 'Interactive Learning App',
      currentMilestone: 'Level 1 Interactive Starter',
      tuitionStatus: 'Trial Active',
      meritPoints: 0,
      appSubscriptionPlan: 'none',
      interactiveXp: 0,
      completedInteractiveLessonIds: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.portalUsers.unshift(newStudent);
    writeDatabase(db);
    const token = createSessionToken({
      role: 'student',
      userId: newStudent.id,
      fullName: newStudent.fullName,
    });

    res.status(201).json({
      ok: true,
      token,
      user: sanitizeUserForClient(newStudent),
      hasSubscription: false,
    });
  });

  app.get('/api/interactive/courses/:id', (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    const course = db.interactiveCourses.find((c) => c.id === id || c.slug === id);
    if (!course) {
      res.status(404).json({ ok: false, error: 'Interactive course not found.' });
      return;
    }
    const portalUser = resolvePortalUserOptional(req);
    const unlocked = hasActiveAppSubscription(portalUser, course.id);
    res.json({
      ok: true,
      hasSubscription: unlocked,
      subscriptionPlan: portalUser?.appSubscriptionPlan || 'none',
      subscriptionExpiresAt: portalUser?.appSubscriptionExpiresAt || null,
      interactiveXp: portalUser?.interactiveXp || 0,
      completedLessonIds: portalUser?.completedInteractiveLessonIds || [],
      course: sanitizeInteractiveCourseForUser(course, unlocked),
    });
  });

  app.post('/api/interactive/progress', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const courseId = sanitizeText(req.body?.courseId, 100);
    const lessonId = sanitizeText(req.body?.lessonId, 100);
    if (!courseId || !lessonId) {
      res.status(400).json({ ok: false, error: 'Course ID and Lesson ID are required.' });
      return;
    }

    const db = readDatabase();
    const course = db.interactiveCourses.find((c) => c.id === courseId);
    const targetLesson = course?.levels
      .flatMap((l) => l.lessons)
      .find((ls) => ls.id === lessonId);
    if (!targetLesson) {
      res.status(404).json({ ok: false, error: 'Interactive lesson not found.' });
      return;
    }

    const unlocked = hasActiveAppSubscription(caller, courseId);
    if (!targetLesson.isFree && !unlocked) {
      res.status(403).json({
        ok: false,
        error: 'Monthly or Yearly Learning App subscription required for this level.',
      });
      return;
    }

    const idx = db.portalUsers.findIndex((u) => u.id === caller.id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'User account not found.' });
      return;
    }

    const existingCompleted = new Set(
      db.portalUsers[idx].completedInteractiveLessonIds || []
    );
    const alreadyDone = existingCompleted.has(lessonId);
    existingCompleted.add(lessonId);
    const nextXp = alreadyDone
      ? db.portalUsers[idx].interactiveXp || 0
      : (db.portalUsers[idx].interactiveXp || 0) + (targetLesson.xpReward || 40);

    db.portalUsers[idx] = {
      ...db.portalUsers[idx],
      completedInteractiveLessonIds: Array.from(existingCompleted),
      interactiveXp: nextXp,
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);

    res.json({
      ok: true,
      interactiveXp: nextXp,
      completedLessonIds: Array.from(existingCompleted),
    });
  });

  // -------------------------------------------------------------------------
  // NATIVE FUSHA ARABIC MULTI-VOICE (AGE & GENDER) TTS & SPEECH VERIFICATION
  // -------------------------------------------------------------------------
  const resolveVoiceProfileConfig = (
    rawVoice: unknown,
    rateMode: 'normal' | 'slow'
  ): { profileKey: string; voiceName: string; stylePrompt: string } => {
    const v = sanitizeText(rawVoice, 32).toLowerCase();
    const slowPrefix =
      rateMode === 'slow'
        ? 'Speak slowly, calmly, and ultra-clearly with crisp Tashkeel endings, pausing softly between words. '
        : 'Speak smoothly, warmly, naturally, and expressively at a pleasant native conversational pace. ';

    switch (v) {
      case 'elder-male':
        return {
          profileKey: 'elder-male',
          voiceName: 'Charon',
          stylePrompt: `${slowPrefix}Voice persona: warm, dignified, wise elder Arab grandfather speaking authentic Modern Standard Arabic (Fusha).`,
        };
      case 'elder-female':
        return {
          profileKey: 'elder-female',
          voiceName: 'Kore',
          stylePrompt: `${slowPrefix}Voice persona: gentle, loving, calm elder Arab grandmother speaking authentic Modern Standard Arabic (Fusha).`,
        };
      case 'adult-male':
        return {
          profileKey: 'adult-male',
          voiceName: 'Fenrir',
          stylePrompt: `${slowPrefix}Voice persona: confident, warm, friendly Arab father / adult male native speaker speaking Modern Standard Arabic (Fusha).`,
        };
      case 'young-male':
        return {
          profileKey: 'young-male',
          voiceName: 'Puck',
          stylePrompt: `${slowPrefix}Voice persona: bright, energetic young Arab man / teenage brother speaking clear Modern Standard Arabic (Fusha).`,
        };
      case 'young-female':
        return {
          profileKey: 'young-female',
          voiceName: 'Zephyr',
          stylePrompt: `${slowPrefix}Voice persona: bright, cheerful, expressive young Arab woman / teenage sister speaking clear Modern Standard Arabic (Fusha).`,
        };
      case 'child-male':
        return {
          profileKey: 'child-male',
          voiceName: 'Puck',
          stylePrompt: `${slowPrefix}Voice persona: playful, cheerful, curious young Arab boy (age 8) speaking clear Modern Standard Arabic (Fusha).`,
        };
      case 'child-female':
        return {
          profileKey: 'child-female',
          voiceName: 'Zephyr',
          stylePrompt: `${slowPrefix}Voice persona: sweet, joyful, lively young Arab girl (age 7) speaking clear Modern Standard Arabic (Fusha).`,
        };
      case 'adult-female':
      default:
        return {
          profileKey: 'adult-female',
          voiceName: 'Kore',
          stylePrompt: `${slowPrefix}Voice persona: attractive, warm, natural, fluent adult Arab female native instructor speaking Modern Standard Arabic (Fusha).`,
        };
    }
  };

  const handleArabicTtsRequest = async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ttsRateLimitMap, ip, 160, 60_000)) {
      res.status(429).json({ ok: false, error: 'Too many audio requests. Please wait a moment.' });
      return;
    }

    const rawText =
      req.method === 'POST'
        ? (req.body?.text as unknown)
        : (req.query.text as unknown);
    const rawRate =
      req.method === 'POST'
        ? (req.body?.rate as unknown)
        : (req.query.rate as unknown);
    const rawVoice =
      req.method === 'POST'
        ? (req.body?.voice as unknown)
        : (req.query.voice as unknown);

    const text = sanitizeText(rawText, 500);
    if (!text) {
      res.status(400).json({ ok: false, error: 'Arabic text is required.' });
      return;
    }
    const rateMode = rawRate === 'slow' ? 'slow' : 'normal';
    const voiceCfg = resolveVoiceProfileConfig(rawVoice, rateMode);

    const hash = crypto
      .createHash('sha256')
      .update(`fusha-v4:${voiceCfg.profileKey}:${rateMode}:${text}`)
      .digest('hex');

    const wavCachePath = path.join(ttsCacheDir, `${hash}.wav`);
    const mp3CachePath = path.join(ttsCacheDir, `${hash}.mp3`);

    if (fs.existsSync(wavCachePath)) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.sendFile(wavCachePath);
      return;
    }
    if (fs.existsSync(mp3CachePath)) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.sendFile(mp3CachePath);
      return;
    }

    // Tier 1: Gemini 3.8 Flash Lite TTS with matched family/native speaker voice when GEMINI_API_KEY is available
    if (ttsAi) {
      try {
        const response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style: voiceCfg.stylePrompt,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: voiceCfg.voiceName },
              },
            },
          },
        });
        const base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
          const wavBuffer = Buffer.from(base64Audio, 'base64');
          fs.writeFileSync(wavCachePath, wavBuffer);
          res.setHeader('Content-Type', 'audio/wav');
          res.setHeader('Cache-Control', 'public, max-age=604800');
          res.send(wavBuffer);
          return;
        }
      } catch {
        // Gracefully fall through to Google Arabic Fusha TTS
      }
    }

    // Tier 2: Google Arabic Fusha Neural/WaveNet TTS fallback (chunked cleanly for dialogues)
    try {
      const chunks = splitArabicTtsChunks(text, 165);
      const buffers: Buffer[] = [];
      for (const chunk of chunks) {
        const speedParam = rateMode === 'slow' ? '&ttsspeed=0.55' : '&ttsspeed=1';
        const ttsUrl = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ar${speedParam}&q=${encodeURIComponent(
          chunk
        )}`;
        const upstream = await fetch(ttsUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            Referer: 'https://translate.google.com/',
          },
        });
        if (upstream.ok) {
          const arr = await upstream.arrayBuffer();
          buffers.push(Buffer.from(arr));
        }
      }
      if (buffers.length > 0) {
        const combined = Buffer.concat(buffers);
        fs.writeFileSync(mp3CachePath, combined);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=604800');
        res.send(combined);
        return;
      }
    } catch {
      // Upstream unreachable
    }

    res.status(503).json({
      ok: false,
      error: 'Arabic voice synthesis temporarily unavailable.',
    });
  };

  app.get('/api/tts/arabic', handleArabicTtsRequest);
  app.post('/api/tts/arabic', handleArabicTtsRequest);

  app.post('/api/interactive/evaluate-speech', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ttsRateLimitMap, ip, 60, 60_000)) {
      res.status(429).json({ ok: false, error: 'Too many speech evaluations.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const expectedArabic = sanitizeText(body.expectedArabic, 280);
    const spokenText = sanitizeText(body.spokenText, 280);

    if (!expectedArabic) {
      res.status(400).json({ ok: false, error: 'Target phrase is required.' });
      return;
    }

    if (spokenText) {
      const score = computeArabicSimilarityScore(spokenText, expectedArabic);
      res.json({
        ok: true,
        transcript: spokenText,
        score,
        passed: score >= 58,
      });
      return;
    }

    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const mimeType = sanitizeText(body.mimeType, 50) || 'audio/webm';
    if (!audioBase64 || !aiTextClient) {
      res.json({
        ok: false,
        useBrowserRecognition: true,
      });
      return;
    }

    if (audioBase64.length > 3_500_000) {
      res.status(400).json({ ok: false, error: 'Recording is too long (max 15 seconds).' });
      return;
    }

    try {
      const response = await aiTextClient.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType.startsWith('audio/') ? mimeType : 'audio/webm',
                data: audioBase64,
              },
            },
            {
              text: `Transcribe the spoken Arabic phrase in this recording accurately with Arabic script only. Target phrase reference: "${expectedArabic}". Return only the transcribed Arabic text.`,
            },
          ],
        },
      });
      const transcript = sanitizeText(response.text || '', 280);
      const score = computeArabicSimilarityScore(transcript, expectedArabic);
      res.json({
        ok: true,
        transcript,
        score,
        passed: score >= 55,
      });
    } catch {
      res.json({ ok: false, useBrowserRecognition: true });
    }
  });

  // Self-paced course lesson access check (unlocks full URLs only for enrolled learners or verified PayPal receipts)
  app.get('/api/self-paced/:courseId/lessons', (req: Request, res: Response) => {
    const courseId = sanitizeText(req.params.courseId, 100);
    const db = readDatabase();
    const course = db.selfPacedCourses.find((c) => c.id === courseId || c.slug === courseId);
    if (!course) {
      res.status(404).json({ ok: false, error: 'Self-paced course not found.' });
      return;
    }

    const portalUser = resolvePortalUserOptional(req);
    const orderRef = sanitizeText(req.query.orderRef, 40).toUpperCase();
    const emailQuery = sanitizeText(req.query.email, 160).toLowerCase();

    let unlocked = course.priceUsd <= 0;

    if (!unlocked && portalUser) {
      if (
        portalUser.role === 'student' &&
        Array.isArray(portalUser.enrolledSelfPacedIds) &&
        portalUser.enrolledSelfPacedIds.includes(course.id)
      ) {
        unlocked = true;
      } else if (portalUser.role === 'parent') {
        const linkedSet = new Set(portalUser.linkedStudentIds || []);
        const childEnrolled = db.portalUsers.some(
          (u) =>
            u.role === 'student' &&
            linkedSet.has(u.id) &&
            u.enrolledSelfPacedIds?.includes(course.id)
        );
        if (childEnrolled) unlocked = true;
      }
      if (!unlocked) {
        const paidByPortalEmail = db.payments.some(
          (p) =>
            p.itemType === 'self-paced-course' &&
            p.itemId === course.id &&
            p.status === 'Paid · Verified' &&
            p.payerEmail.toLowerCase() === portalUser.email.toLowerCase()
        );
        if (paidByPortalEmail) unlocked = true;
      }
    }

    if (!unlocked && orderRef && emailQuery) {
      const matchedOrder = db.payments.some(
        (p) =>
          p.itemType === 'self-paced-course' &&
          p.itemId === course.id &&
          p.status === 'Paid · Verified' &&
          p.referenceId.toUpperCase() === orderRef &&
          p.payerEmail.toLowerCase() === emailQuery
      );
      if (matchedOrder) unlocked = true;
    }

    res.json({
      ok: true,
      unlocked,
      completedLessonIds: portalUser?.completedLessonIds || [],
      course: unlocked ? course : sanitizeSelfPacedCourseForPublic(course),
    });
  });

  app.post('/api/self-paced/progress', requirePortalAuth, (req: Request, res: Response) => {
    const user = (req as PortalAuthenticatedRequest).portalUser!;
    const lessonId = sanitizeText(req.body?.lessonId, 80);
    const completed = Boolean(req.body?.completed);
    if (!lessonId) {
      res.status(400).json({ ok: false, error: 'Lesson ID is required.' });
      return;
    }

    const db = readDatabase();
    const index = db.portalUsers.findIndex((u) => u.id === user.id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Account not found.' });
      return;
    }

    const set = new Set(db.portalUsers[index].completedLessonIds || []);
    if (completed) {
      set.add(lessonId);
    } else {
      set.delete(lessonId);
    }
    const nextIds = Array.from(set);
    db.portalUsers[index] = {
      ...db.portalUsers[index],
      completedLessonIds: nextIds,
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json({ ok: true, completedLessonIds: nextIds });
  });

  app.post('/api/ebooks/claim-free', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(leadRateLimitMap, clientIp, 20, 15 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'Too many requests. Please wait a few minutes.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const ebookId = sanitizeText(body.ebookId, 80);
    const targetStudentId = sanitizeText(body.studentId, 80);
    const payerName = sanitizeText(body.fullName, 100) || 'Academy Reader';
    const payerEmail = sanitizeText(body.email, 160);

    const db = readDatabase();
    const ebook = db.ebooks.find((e) => e.id === ebookId);
    if (!ebook) {
      res.status(404).json({ ok: false, error: 'Ebook not found.' });
      return;
    }
    if (ebook.priceUsd > 0) {
      res.status(403).json({
        ok: false,
        error: 'This ebook requires PayPal checkout before download.',
      });
      return;
    }

    let provisionedToken: string | null = null;
    let provisionedUser: ReturnType<typeof sanitizeUserForClient> | null = null;
    let isNewAccount = false;

    if (payerEmail && isValidEmail(payerEmail)) {
      const nowIso = new Date().toISOString();
      const freePayment: PaymentRecord = {
        id: crypto.randomUUID(),
        referenceId: `AFQ-EB-${Math.floor(100000 + Math.random() * 900000)}`,
        itemType: 'ebook',
        itemId: ebook.id,
        itemTitle: `${ebook.title} (Free Edition)`,
        studentId: targetStudentId || undefined,
        payerName,
        payerEmail: payerEmail.toLowerCase(),
        amountUsd: 0,
        method: 'PayPal',
        status: 'Paid · Verified',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.payments.unshift(freePayment);
      const prov = provisionBuyerPortalAccountAndFulfill(db, freePayment);
      provisionedToken = prov.token;
      provisionedUser = prov.user ? sanitizeUserForClient(prov.user) : null;
      isNewAccount = prov.isNewAccount;
      writeDatabase(db);
      const baseAppUrl = resolveServerBaseUrl(req);
      sendPurchaseAccessAndReceiptEmail(freePayment, {
        user: prov.user,
        tempPassword: prov.tempPassword,
        isNewAccount: prov.isNewAccount,
        baseAppUrl,
        downloadUrl: ebook.downloadUrl || null,
      }).catch(() => {});
    }

    res.json({
      ok: true,
      ebook,
      downloadUrl: ebook.downloadUrl || null,
      token: provisionedToken,
      user: provisionedUser,
      isNewAccount,
    });
  });

  app.post('/api/ebooks/unlock-download', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const ebookId = sanitizeText(body.ebookId, 80);
    const orderRef = sanitizeText(body.orderRef, 40).toUpperCase();
    const email = sanitizeText(body.email, 160).toLowerCase();
    const portalUser = resolvePortalUserOptional(req);

    const db = readDatabase();
    const ebook = db.ebooks.find((e) => e.id === ebookId);
    if (!ebook) {
      res.status(404).json({ ok: false, error: 'Ebook not found.' });
      return;
    }
    if (ebook.priceUsd <= 0) {
      res.json({ ok: true, ebook, downloadUrl: ebook.downloadUrl || null });
      return;
    }

    const matchByRef =
      orderRef &&
      email &&
      db.payments.some(
        (p) =>
          p.itemType === 'ebook' &&
          p.itemId === ebook.id &&
          p.status === 'Paid · Verified' &&
          p.referenceId.toUpperCase() === orderRef &&
          p.payerEmail.toLowerCase() === email
      );
    const matchByPortal =
      portalUser &&
      db.payments.some(
        (p) =>
          p.itemType === 'ebook' &&
          p.itemId === ebook.id &&
          p.status === 'Paid · Verified' &&
          p.payerEmail.toLowerCase() === portalUser.email.toLowerCase()
      );

    if (!matchByRef && !matchByPortal) {
      res.status(403).json({
        ok: false,
        error: 'No verified PayPal payment found for this ebook and order details.',
      });
      return;
    }

    res.json({
      ok: true,
      ebook,
      downloadUrl: ebook.downloadUrl || null,
    });
  });

  // -------------------------------------------------------------------------
  // PAYPAL CHECKOUT & FEE SUBMISSION ROUTES
  // -------------------------------------------------------------------------
  app.post('/api/payments/paypal/create-order', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(leadRateLimitMap, clientIp, 25, 15 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Too many checkout requests. Please wait a few minutes.',
      });
      return;
    }

    const portalUser = resolvePortalUserOptional(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const payerName = sanitizeText(body.payerName, 100) || portalUser?.fullName || '';
    const payerEmail =
      sanitizeText(body.payerEmail, 160).toLowerCase() ||
      portalUser?.email.toLowerCase() ||
      '';

    if (payerName.length < 2 || !isValidEmail(payerEmail)) {
      res.status(400).json({
        ok: false,
        error: 'Please enter a valid full name and email address for your PayPal receipt.',
      });
      return;
    }

    const db = readDatabase();
    const orderInfo = computeAuthoritativeOrder(db, body, portalUser);
    if (orderInfo.error) {
      res.status(400).json({ ok: false, error: orderInfo.error });
      return;
    }

    if (orderInfo.amountUsd <= 0) {
      res.status(400).json({
        ok: false,
        error: 'Selected item is free and does not require a PayPal charge.',
      });
      return;
    }

    const referenceId = `AFQ-PAY-${Math.floor(100000 + Math.random() * 900000)}`;
    const nowIso = new Date().toISOString();
    const rawMethod = sanitizeText(body.paymentMethod, 40) as PaymentMethodChoice;
    const paymentMethod: PaymentMethodChoice = VALID_PAYMENT_METHODS.includes(rawMethod)
      ? rawMethod
      : 'PayPal Wallet';

    const invRef =
      orderInfo.itemType === 'invoice'
        ? db.invoices.find((inv) => inv.id === orderInfo.itemId)
        : undefined;
    const rawDonation = Number(body.donationAmount);
    const donationAmount =
      orderInfo.itemType === 'invoice' &&
      Number.isFinite(rawDonation) &&
      rawDonation > 0 &&
      rawDonation <= 50000
        ? Math.round(rawDonation * 100) / 100
        : undefined;
    const donationAmountUsd =
      donationAmount && invRef
        ? convertLocalToUsd(donationAmount, invRef.currency || 'USD')
        : undefined;

    const payment: PaymentRecord = {
      id: crypto.randomUUID(),
      referenceId,
      itemType: orderInfo.itemType,
      itemId: orderInfo.itemId,
      itemTitle: orderInfo.itemTitle,
      payerName,
      payerEmail,
      studentId: orderInfo.studentId,
      studentIds: orderInfo.studentIds,
      monthKeys: orderInfo.monthKeys,
      parentId: orderInfo.parentId,
      amountUsd: orderInfo.amountUsd,
      currency: invRef?.currency || 'USD',
      amountLocal: invRef?.finalAmountLocal,
      donationAmount,
      donationAmountUsd,
      method: 'PayPal',
      paymentMethod,
      status: 'Pending Verification',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // Attempt live PayPal REST API Order v2 creation if server secret & Client ID exist
    const ppAuth = await getPayPalAccessToken(db).catch(() => null);
    if (ppAuth) {
      const ppResp = await fetch(`${ppAuth.baseUrl}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ppAuth.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          application_context: {
            brand_name: ACADEMY_BRAND_NAME,
            landing_page:
              paymentMethod === 'Debit / Credit Card' ? 'BILLING' : 'NO_PREFERENCE',
            shipping_preference: 'NO_SHIPPING',
            user_action: 'PAY_NOW',
          },
          purchase_units: [
            {
              reference_id: referenceId,
              description: `${ACADEMY_BRAND_NAME}: ${orderInfo.itemTitle}`.slice(0, 127),
              amount: {
                currency_code: 'USD',
                value: orderInfo.amountUsd.toFixed(2),
              },
            },
          ],
        }),
      }).catch(() => null);

      if (ppResp && ppResp.ok) {
        const ppData = (await ppResp.json()) as {
          id?: string;
          links?: { rel: string; href: string }[];
        };
        if (ppData.id) {
          payment.paypalOrderId = ppData.id;
          db.payments.unshift(payment);
          writeDatabase(db);
          const approvalUrl = ppData.links?.find((l) => l.rel === 'approve')?.href;
          res.status(201).json({
            ok: true,
            mode: 'rest',
            paypalOrderId: ppData.id,
            referenceId,
            approvalUrl,
            payment,
          });
          return;
        }
      }
    }

    // Fallback: Direct PayPal Business Card Checkout or PayPal.Me URL
    let paypalCheckoutUrl = '';
    const meHandle = db.integrations.paypalMeHandle.trim().replace(/^@+/, '');
    const businessEmail = db.integrations.paypalBusinessEmail.trim();
    if (businessEmail && isValidEmail(businessEmail)) {
      const params = new URLSearchParams({
        cmd: '_xclick',
        business: businessEmail,
        item_name: `${ACADEMY_BRAND_NAME} - ${orderInfo.itemTitle} (${referenceId})`,
        amount: orderInfo.amountUsd.toFixed(2),
        currency_code: 'USD',
        no_shipping: '1',
      });
      if (paymentMethod === 'Debit / Credit Card') {
        params.set('landing_page', 'Billing');
      }
      paypalCheckoutUrl = `https://www.paypal.com/cgi-bin/webscr?${params.toString()}`;
    } else if (meHandle && /^[a-zA-Z0-9._-]{2,60}$/.test(meHandle)) {
      paypalCheckoutUrl = `https://paypal.me/${encodeURIComponent(meHandle)}/${orderInfo.amountUsd}USD`;
    }

    db.payments.unshift(payment);
    writeDatabase(db);

    res.status(201).json({
      ok: true,
      mode: paypalCheckoutUrl ? 'direct' : 'reference-only',
      referenceId,
      paypalCheckoutUrl: paypalCheckoutUrl || undefined,
      payment,
    });
  });

  app.post('/api/payments/paypal/capture-order', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const paypalOrderId = sanitizeText(body.paypalOrderId, 80);
    if (!paypalOrderId) {
      res.status(400).json({ ok: false, error: 'PayPal order ID is required.' });
      return;
    }

    const db = readDatabase();
    const index = db.payments.findIndex((p) => p.paypalOrderId === paypalOrderId);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Order record not found.' });
      return;
    }

    const ppAuth = await getPayPalAccessToken(db).catch(() => null);
    if (!ppAuth) {
      res.status(503).json({
        ok: false,
        error: 'PayPal REST capture is not configured on the server.',
      });
      return;
    }

    const captureResp = await fetch(
      `${ppAuth.baseUrl}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ppAuth.token}`,
          'Content-Type': 'application/json',
        },
      }
    ).catch(() => null);

    if (!captureResp || !captureResp.ok) {
      res.status(502).json({
        ok: false,
        error: 'Unable to capture PayPal payment. Please verify your PayPal approval.',
      });
      return;
    }

    const captureData = (await captureResp.json()) as {
      status?: string;
      purchase_units?: {
        payments?: { captures?: { id?: string; amount?: { value?: string } }[] };
      }[];
    };

    if (captureData.status !== 'COMPLETED') {
      res.status(400).json({
        ok: false,
        error: `PayPal payment status is ${captureData.status || 'incomplete'}.`,
      });
      return;
    }

    const captureId =
      captureData.purchase_units?.[0]?.payments?.captures?.[0]?.id || paypalOrderId;
    const nowIso = new Date().toISOString();
    const updatedPayment: PaymentRecord = {
      ...db.payments[index],
      status: 'Paid · Verified',
      paypalTransactionRef: captureId,
      updatedAt: nowIso,
    };
    db.payments[index] = updatedPayment;
    const prov = provisionBuyerPortalAccountAndFulfill(db, updatedPayment);
    writeDatabase(db);

    const unlockedEbook =
      updatedPayment.itemType === 'ebook'
        ? db.ebooks.find((e) => e.id === updatedPayment.itemId) || null
        : null;
    const unlockedCourse =
      updatedPayment.itemType === 'self-paced-course'
        ? db.selfPacedCourses.find((c) => c.id === updatedPayment.itemId) || null
        : null;

    const baseAppUrl = resolveServerBaseUrl(req);
    sendPurchaseAccessAndReceiptEmail(updatedPayment, {
      user: prov.user,
      tempPassword: prov.tempPassword,
      isNewAccount: prov.isNewAccount,
      baseAppUrl,
      downloadUrl: unlockedEbook?.downloadUrl || null,
    }).catch(() => {});

    res.json({
      ok: true,
      payment: updatedPayment,
      token: prov.token,
      user: prov.user ? sanitizeUserForClient(prov.user) : null,
      isNewAccount: prov.isNewAccount,
      unlockedDownloadUrl: unlockedEbook?.downloadUrl || null,
      unlockedCourse,
    });
  });

  app.post('/api/payments/submit-paypal-reference', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(leadRateLimitMap, clientIp, 25, 15 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Too many payment reference submissions. Please wait a few minutes.',
      });
      return;
    }

    const portalUser = resolvePortalUserOptional(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const referenceId = sanitizeText(body.referenceId, 40).toUpperCase();
    const paypalTransactionRef = sanitizeText(body.paypalTransactionRef, 120);

    if (paypalTransactionRef.length < 4) {
      res.status(400).json({
        ok: false,
        error: 'Please enter your PayPal Transaction ID or confirmation note.',
      });
      return;
    }

    const db = readDatabase();
    let payment: PaymentRecord | undefined;

    const rawMethod = sanitizeText(body.paymentMethod, 40) as PaymentMethodChoice;
    const paymentMethod: PaymentMethodChoice = VALID_PAYMENT_METHODS.includes(rawMethod)
      ? rawMethod
      : 'PayPal Wallet';

    if (referenceId) {
      const idx = db.payments.findIndex(
        (p) => p.referenceId.toUpperCase() === referenceId
      );
      if (idx !== -1) {
        db.payments[idx] = {
          ...db.payments[idx],
          paymentMethod: db.payments[idx].paymentMethod || paymentMethod,
          paypalTransactionRef,
          status:
            db.payments[idx].status === 'Paid · Verified'
              ? 'Paid · Verified'
              : 'Pending Verification',
          updatedAt: new Date().toISOString(),
        };
        payment = db.payments[idx];
      }
    }

    if (!payment) {
      const payerName = sanitizeText(body.payerName, 100) || portalUser?.fullName || '';
      const payerEmail =
        sanitizeText(body.payerEmail, 160).toLowerCase() ||
        portalUser?.email.toLowerCase() ||
        '';
      if (payerName.length < 2 || !isValidEmail(payerEmail)) {
        res.status(400).json({
          ok: false,
          error: 'Valid payer name and email are required.',
        });
        return;
      }

      const orderInfo = computeAuthoritativeOrder(db, body, portalUser);
      if (orderInfo.error) {
        res.status(400).json({ ok: false, error: orderInfo.error });
        return;
      }

      const nowIso = new Date().toISOString();
      payment = {
        id: crypto.randomUUID(),
        referenceId: `AFQ-PAY-${Math.floor(100000 + Math.random() * 900000)}`,
        itemType: orderInfo.itemType,
        itemId: orderInfo.itemId,
        itemTitle: orderInfo.itemTitle,
        payerName,
        payerEmail,
        studentId: orderInfo.studentId,
        parentId: orderInfo.parentId,
        amountUsd: orderInfo.amountUsd,
        method: 'PayPal',
        paymentMethod,
        paypalTransactionRef,
        status: 'Pending Verification',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.payments.unshift(payment);
    }

    // Mark child's tuition as Pending Verification while Admin confirms the PayPal reference
    if (payment.itemType === 'tuition' && payment.studentId) {
      db.portalUsers = db.portalUsers.map((u) =>
        u.id === payment!.studentId &&
        u.role === 'student' &&
        u.tuitionStatus !== 'Active · Paid'
          ? {
              ...u,
              tuitionStatus: 'Pending Verification',
              updatedAt: new Date().toISOString(),
            }
          : u
      );
    }

    const prov =
      !portalUser &&
      (payment.itemType === 'self-paced-course' ||
        payment.itemType === 'app-subscription' ||
        payment.itemType === 'ebook')
        ? provisionBuyerPortalAccountAndFulfill(db, payment, { skipEntitlements: true })
        : { user: portalUser, tempPassword: null, isNewAccount: false, token: null };

    writeDatabase(db);
    const baseAppUrl = resolveServerBaseUrl(req);
    if (
      payment.itemType === 'self-paced-course' ||
      payment.itemType === 'app-subscription' ||
      payment.itemType === 'ebook'
    ) {
      sendPurchaseAccessAndReceiptEmail(payment, {
        user: prov.user,
        tempPassword: prov.tempPassword,
        isNewAccount: prov.isNewAccount,
        baseAppUrl,
      }).catch(() => {});
    } else {
      sendPaymentReceiptEmail(payment);
    }

    res.json({
      ok: true,
      payment,
      token: prov.token,
      user: prov.user ? sanitizeUserForClient(prov.user) : null,
      isNewAccount: prov.isNewAccount,
    });
  });

  // Lead Submission + Persistence + Email & WhatsApp Dispatch
  app.post('/api/notify-lead', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(leadRateLimitMap, clientIp, 15, 15 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Too many requests. Please wait a few minutes and try again.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const type = body.type === 'contact' ? 'contact' : 'trial';
    const fullName = sanitizeText(body.fullName, 100);
    const email = sanitizeText(body.email, 160);
    const phone = sanitizeText(body.phone, 40);
    const regionOrCountry = sanitizeText(body.regionOrCountry, 80);
    const courseTitle = sanitizeText(body.courseTitle, 120);
    const learnerType = sanitizeText(body.learnerType, 80);
    const tutorGender = sanitizeText(body.tutorGender, 30);
    const preferredSlot = sanitizeText(body.preferredSlot, 100);
    const notesOrMessage = sanitizeText(body.notesOrMessage, 800);

    if (fullName.length < 2) {
      res.status(400).json({ ok: false, error: 'Full name is required.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ ok: false, error: 'A valid email address is required.' });
      return;
    }
    if (type === 'trial' && phone.replace(/\D/g, '').length < 7) {
      res.status(400).json({
        ok: false,
        error: 'A valid WhatsApp or phone number is required.',
      });
      return;
    }

    const referenceId = `AFQ-${Math.floor(100000 + Math.random() * 900000)}`;
    const nowIso = new Date().toISOString();

    const payload: NotificationPayload = {
      type,
      referenceId,
      fullName,
      email,
      phone: phone || 'Not provided',
      regionOrCountry: regionOrCountry || 'International',
      courseTitle: courseTitle || undefined,
      learnerType: learnerType || undefined,
      tutorGender: tutorGender || undefined,
      preferredSlot: preferredSlot || undefined,
      notesOrMessage: notesOrMessage || undefined,
    };

    // Persist lead into database
    const db = readDatabase();
    const preferredTimezone = sanitizeText(body.preferredTimezone, 90);
    const permanentMeetingCode = generatePermanentRoomCode('afq-trl');
    const newLead: LeadRecord = {
      id: crypto.randomUUID(),
      referenceId,
      type,
      status: 'new',
      fullName,
      email,
      phone: payload.phone,
      regionOrCountry: payload.regionOrCountry,
      preferredTimezone: preferredTimezone || undefined,
      courseTitle: payload.courseTitle,
      learnerType: payload.learnerType,
      tutorGender: payload.tutorGender,
      preferredSlot: payload.preferredSlot,
      notesOrMessage: payload.notesOrMessage,
      permanentMeetingCode,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.leads.unshift(newLead);

    const notifTitle =
      type === 'trial'
        ? `New Trial Booking: ${fullName}`
        : `New Contact Inquiry: ${fullName}`;
    const notifMsg = `${payload.courseTitle || '1-on-1 Trial'} · ${payload.regionOrCountry}${
      preferredTimezone ? ` (${preferredTimezone})` : ''
    }${payload.preferredSlot ? ` · ${payload.preferredSlot}` : ''}`;
    for (const rRole of ['admin', 'manager', 'coordinator'] as const) {
      pushNotification(db, {
        recipientRole: rRole,
        title: notifTitle,
        message: notifMsg,
        category: 'lead',
        targetTab: 'leads',
      });
    }

    writeDatabase(db);

    const whatsappDirectUrl = buildWhatsAppDirectLink(payload);

    const [ownerEmailResult, studentEmailResult, whatsappResult] = await Promise.all([
      sendEmailNotification(payload).catch(() => ({ sent: false })),
      sendStudentConfirmationEmail(payload, whatsappDirectUrl).catch(() => ({ sent: false })),
      sendWhatsAppNotification(payload).catch(() => ({ sent: false })),
    ]);

    res.status(200).json({
      ok: true,
      referenceId,
      notifications: {
        emailSent: ownerEmailResult.sent,
        studentEmailSent: studentEmailResult.sent,
        whatsappSent: whatsappResult.sent,
      },
      whatsappDirectUrl,
    });
  });

  // -------------------------------------------------------------------------
  // ADMIN AUTHENTICATION ROUTES
  // -------------------------------------------------------------------------
  app.get('/api/admin/auth-status', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: getAuthMode() });
  });

  // One-time bootstrap route when ADMIN_PASSWORD env is unset and no password claimed yet
  app.post('/api/admin/bootstrap', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(authRateLimitMap, clientIp, 10, 15 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Too many attempts. Please wait 15 minutes.',
      });
      return;
    }

    if (process.env.ADMIN_PASSWORD?.trim()) {
      res.status(403).json({
        ok: false,
        error: 'Admin password is configured via environment secret.',
      });
      return;
    }

    const db = readDatabase();
    if (db.adminCredential) {
      res.status(403).json({
        ok: false,
        error: 'Admin password has already been claimed. Please sign in.',
      });
      return;
    }

    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'Please choose a password between 8 and 128 characters.',
      });
      return;
    }

    db.adminCredential = hashPassword(password);
    writeDatabase(db);

    res.json({ ok: true, token: createAdminToken(), mode: 'claimed' });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(authRateLimitMap, clientIp, 10, 15 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Too many login attempts. Please wait 15 minutes.',
      });
      return;
    }

    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ ok: false, error: 'Password is required.' });
      return;
    }

    const envPass = process.env.ADMIN_PASSWORD?.trim();
    if (envPass) {
      if (!timingSafeEqualStrings(password, envPass)) {
        res.status(401).json({ ok: false, error: 'Incorrect admin password.' });
        return;
      }
      res.json({ ok: true, token: createAdminToken(), mode: 'env' });
      return;
    }

    const db = readDatabase();
    if (!db.adminCredential) {
      res.status(400).json({
        ok: false,
        error: 'No admin password set yet. Complete initial admin setup first.',
      });
      return;
    }

    if (!verifyPasswordHash(password, db.adminCredential)) {
      res.status(401).json({ ok: false, error: 'Incorrect admin password.' });
      return;
    }

    res.json({ ok: true, token: createAdminToken(), mode: 'claimed' });
  });

  // -------------------------------------------------------------------------
  // PROTECTED ADMIN MANAGEMENT ROUTES
  // -------------------------------------------------------------------------
  app.get('/api/admin/dashboard', requireAdmin, (_req: Request, res: Response) => {
    const db = readDatabase();
    res.json({
      ok: true,
      authMode: getAuthMode(),
      leads: db.leads,
      blogCategories: db.blogCategories,
      blogArticles: db.blogArticles,
      tuitionSettings: db.tuitionSettings,
      integrations: db.integrations,
      portalUsers: db.portalUsers.map((u) => sanitizeUserForAdmin(attachPresence(u))),
      schedules: db.schedules,
      lessonLogs: db.lessonLogs,
      selfPacedCourses: db.selfPacedCourses,
      ebooks: db.ebooks,
      videos: db.videos,
      payments: db.payments,
      invoices: db.invoices,
      feeLedger: db.feeLedger,
      feeReminders: db.feeReminders,
      progressReports: db.progressReports,
      interactiveCourses: db.interactiveCourses,
      appSubscriptionPlans: db.appSubscriptionPlans,
      teacherSalaries: db.teacherSalaries,
      financeTransactions: db.financeTransactions,
      financeFxRates: db.financeFxRates,
      certificates: db.certificates,
      hiddenPages: db.hiddenPages,
      comingSoonPages: db.comingSoonPages,
      comingSoonSubscribers: db.comingSoonSubscribers,
      customPages: db.customPages,
      staffPermissions: db.staffPermissions,
      makeUpClasses: db.makeUpClasses,
      parentMessages: db.parentMessages,
      directMessages: db.directMessages,
      supervisionReminders: db.supervisionReminders,
      notifications: db.notifications.filter((n) => n.recipientRole === 'admin'),
      virtualRooms: db.virtualRooms || [],
      liveRooms: getLiveRoomsSnapshot(),
      teacherAttendanceDays: db.teacherAttendanceDays || [],
      teacherClassLogs: db.teacherClassLogs || [],
      teacherLeaveRequests: db.teacherLeaveRequests || [],
      supportTickets: db.supportTickets || [],
      donationLedger: db.donationLedger || [],
      sentEmailLogs: db.sentEmailLogs || [],
      featuredTeachers: sortFeaturedTeachers(db.featuredTeachers || []),
      featuredTeacherLeads: db.featuredTeacherLeads || [],
      teacherMonthlyReports: db.teacherMonthlyReports || [],
      secretsStatus: {
        geminiApiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
        adminPasswordEnv: Boolean(process.env.ADMIN_PASSWORD?.trim()),
        smtpPass: Boolean(process.env.SMTP_PASS?.trim()),
        resendApiKey: Boolean(process.env.RESEND_API_KEY?.trim()),
        callMeBotApiKey: Boolean(process.env.CALLMEBOT_API_KEY?.trim()),
        whatsappCloudToken: Boolean(process.env.WHATSAPP_CLOUD_TOKEN?.trim()),
        twilioAccountSid: Boolean(process.env.TWILIO_ACCOUNT_SID?.trim()),
        twilioAuthToken: Boolean(process.env.TWILIO_AUTH_TOKEN?.trim()),
        paypalClientSecret: Boolean(process.env.PAYPAL_CLIENT_SECRET?.trim()),
        dataDirEnv: Boolean(process.env.DATA_DIR?.trim()),
        effectiveEmailReady: Boolean(
          process.env.RESEND_API_KEY?.trim() ||
            ((process.env.SMTP_HOST?.trim() || db.integrations.smtpHost.trim()) &&
              (process.env.SMTP_USER?.trim() || db.integrations.smtpUser.trim()) &&
              process.env.SMTP_PASS?.trim())
        ),
        effectiveWhatsappReady: Boolean(
          (process.env.OWNER_WHATSAPP_NUMBER?.trim() ||
            db.integrations.ownerWhatsappNumber.trim()) &&
            (process.env.CALLMEBOT_API_KEY?.trim() ||
              (process.env.WHATSAPP_CLOUD_TOKEN?.trim() &&
                (process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ||
                  db.integrations.whatsappPhoneNumberId.trim())) ||
              (process.env.TWILIO_ACCOUNT_SID?.trim() &&
                process.env.TWILIO_AUTH_TOKEN?.trim() &&
                (process.env.TWILIO_WHATSAPP_FROM?.trim() ||
                  db.integrations.twilioWhatsappFrom.trim())))
        ),
      },
    });
  });

  app.post('/api/admin/portal-users/:id/impersonate', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const user = db.portalUsers.find((u) => u.id === id);
    if (!user) {
      res.status(404).json({ ok: false, error: 'Portal user not found.' });
      return;
    }
    const token = createSessionToken({
      role: user.role,
      userId: user.id,
      fullName: user.fullName,
    });
    res.json({
      ok: true,
      token,
      user: sanitizeUserForClient(user),
    });
  });

  app.patch('/api/admin/leads/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const lead = db.leads.find((l) => l.id === id);
    if (!lead) {
      res.status(404).json({ ok: false, error: 'Lead record not found.' });
      return;
    }

    if (typeof req.body?.status === 'string') {
      if (!VALID_LEAD_STATUSES.includes(req.body.status as LeadStatus)) {
        res.status(400).json({ ok: false, error: 'Invalid status value.' });
        return;
      }
      lead.status = req.body.status as LeadStatus;
      if (lead.status === 'enrolled') {
        const matchStu = db.portalUsers.find(
          (u) => u.role === 'student' && u.email.toLowerCase() === lead.email.toLowerCase()
        );
        if (lead.trialClasses) {
          lead.trialClasses = lead.trialClasses.map((tc) => ({ ...tc, status: 'Completed' }));
        }
        if (matchStu?.trialClasses) {
          matchStu.trialClasses = matchStu.trialClasses.map((tc) => ({ ...tc, status: 'Completed' }));
        }
        db.schedules = db.schedules.map((s) =>
          s.isTrial && (s.studentId === `lead-${lead.id}` || (matchStu && s.studentId === matchStu.id))
            ? { ...s, active: false }
            : s
        );
      }
    }

    if (typeof req.body?.adminNotes === 'string') {
      lead.adminNotes = sanitizeMultilineText(req.body.adminNotes, 1000);
    }

    if (typeof req.body?.assignedCoordinatorId === 'string') {
      const coordId = sanitizeText(req.body.assignedCoordinatorId, 80);
      const coord = db.portalUsers.find((u) => u.id === coordId && u.role === 'coordinator');
      lead.assignedCoordinatorId = coord ? coord.id : undefined;
      lead.assignedCoordinatorName = coord ? coord.fullName : undefined;
      if (coord) {
        pushNotification(db, {
          recipientRole: 'coordinator',
          recipientUserId: coord.id,
          title: `Lead Assigned: ${lead.fullName}`,
          message: `You have been assigned to follow up with ${lead.fullName} (${lead.courseTitle || 'Trial Inquiry'}).`,
          category: 'trial',
          targetTab: 'leads',
        });
      }
    }

    if (typeof req.body?.assignedTeacherId === 'string') {
      const tId = sanitizeText(req.body.assignedTeacherId, 80);
      const tUser = db.portalUsers.find((u) => u.id === tId && u.role === 'teacher');
      const customTrialSlot = sanitizeText(req.body?.trialTimeSlot, 60);
      const trialDays = Array.isArray(req.body?.trialDaysOfWeek)
        ? (req.body.trialDaysOfWeek as unknown[])
            .map((d) => sanitizeText(d, 10))
            .filter((d) => VALID_DAYS_OF_WEEK.includes(d))
        : [VALID_DAYS_OF_WEEK[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1] || 'Mon'];
      if (tUser && customTrialSlot) {
        const conflict = hasTeacherSlotConflict(db, tUser.id, trialDays, customTrialSlot);
        if (conflict) {
          res.status(409).json({
            ok: false,
            error: `1-on-1 Slot Conflict: ${tUser.fullName} is already booked with ${conflict.studentName} on ${conflict.daysOfWeek.join(', ')} at ${conflict.timeSlot}. Choose another slot.`,
          });
          return;
        }
      }
      lead.assignedTeacherId = tUser ? tUser.id : undefined;
      lead.assignedTeacherName = tUser ? tUser.fullName : undefined;
      if (tUser) {
        lead.status = 'scheduled';
        const trialTime = customTrialSlot || lead.preferredSlot || '5:00 PM';
        const trialStudentRecord = db.portalUsers.find(
          (u) => u.role === 'student' && u.email.toLowerCase() === lead.email.toLowerCase()
        );
        if (!lead.permanentMeetingCode) {
          lead.permanentMeetingCode =
            trialStudentRecord?.permanentMeetingCode || generatePermanentRoomCode('afq-trl');
        }
        const permCode = trialStudentRecord?.permanentMeetingCode || lead.permanentMeetingCode;
        const nowIso = new Date().toISOString();
        const trialSch: ClassSchedule = {
          id: `trial-${lead.id}-${Date.now().toString(36)}`,
          studentId: trialStudentRecord?.id || `lead-${lead.id}`,
          studentName: `${lead.fullName} (Trial)`,
          teacherId: tUser.id,
          teacherName: tUser.fullName,
          courseTitle: `${lead.courseTitle || 'Free 1-on-1 Trial Assessment'}`,
          daysOfWeek: trialDays.length > 0 ? trialDays : ['Mon'],
          timeSlot: trialTime,
          timezoneLabel: lead.preferredTimezone || lead.regionOrCountry || 'Student Time',
          teacherTimezoneLabel: tUser.timezone || 'Asia/Karachi (PKT UTC+05:00)',
          durationMinutes: 30,
          meetingLink: `#classroom/${permCode}`,
          active: true,
          isTrial: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        db.schedules = [
          trialSch,
          ...db.schedules.filter((s) => !(s.isTrial && s.studentId === trialSch.studentId)),
        ];
        pushNotification(db, {
          recipientRole: 'teacher',
          recipientUserId: tUser.id,
          title: `Trial Class Assigned: ${lead.fullName}`,
          message: `Free trial scheduled for ${lead.fullName} (${trialTime}).`,
          category: 'trial',
          targetTab: 'timetable',
        });
      }
    }

    lead.updatedAt = new Date().toISOString();
    writeDatabase(db);
    res.json({ ok: true, lead });
  });

  // Simplified 2-Trial Classes Assignment Endpoint (Date, Day, 30 min, Teacher & Student/Parent Sync)
  app.post('/api/admin/leads/:id/assign-trials', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const lead = db.leads.find((l) => l.id === id);
    if (!lead) {
      res.status(404).json({ ok: false, error: 'Lead record not found.' });
      return;
    }
    const teacherId = sanitizeText(req.body?.teacherId, 80);
    const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
    if (!teacher) {
      res.status(400).json({ ok: false, error: 'Please select a valid teacher for the 2 trials.' });
      return;
    }
    const tzLabel =
      sanitizeText(req.body?.timezoneLabel, 80) ||
      lead.preferredTimezone ||
      lead.regionOrCountry ||
      'Student Local Time';
    const trials = sanitizeTrialClassesInput(req.body?.trials, teacher, tzLabel);
    if (trials.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'Please enter at least Trial Class 1 date and time.',
      });
      return;
    }

    for (const tr of trials) {
      const conflict = hasTeacherSlotConflict(db, teacher.id, [tr.dayOfWeek], tr.timeSlot);
      if (conflict && !conflict.isTrial) {
        res.status(409).json({
          ok: false,
          error: `Teacher conflict on Trial ${tr.trialNumber} (${tr.dayOfWeek} at ${tr.timeSlot}): ${teacher.fullName} teaches ${conflict.studentName}.`,
        });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    syncTrialsForLeadAndStudent(db, { lead, teacher, trials, nowIso });
    if (typeof req.body?.adminNotes === 'string') {
      lead.adminNotes = sanitizeMultilineText(req.body.adminNotes, 1000);
    }

    pushNotification(db, {
      recipientRole: 'teacher',
      recipientUserId: teacher.id,
      title: `2 Free Trials Scheduled: ${lead.fullName}`,
      message: trials.map((t) => `Trial ${t.trialNumber}: ${t.dayOfWeek} ${t.date} @ ${t.timeSlot} (30 min)`).join(' · '),
      category: 'trial',
      targetTab: 'timetable',
    });

    writeDatabase(db);
    res.json({ ok: true, lead, trials });
  });

  // Admin Page Visibility & Coming Soon Overlay Settings
  app.put('/api/admin/pages', requireAdmin, (req: Request, res: Response) => {
    const db = readDatabase();
    const hasHiddenPayload = Array.isArray(req.body?.hiddenPages);
    const hasComingSoonPayload = Array.isArray(req.body?.comingSoonPages);

    const hiddenPages = hasHiddenPayload
      ? Array.from(
          new Set<string>(
            (req.body.hiddenPages as unknown[])
              .map((p) => sanitizeText(p, 40))
              .filter((p) => VALID_HIDEABLE_PAGES.includes(p))
          )
        )
      : [...db.hiddenPages];

    const hiddenSet = new Set(hiddenPages);
    const comingSoonPages = (
      hasComingSoonPayload
        ? Array.from(
            new Set<string>(
              (req.body.comingSoonPages as unknown[])
                .map((p) => sanitizeText(p, 40))
                .filter((p) => VALID_HIDEABLE_PAGES.includes(p))
            )
          )
        : [...db.comingSoonPages]
    ).filter((p) => !hiddenSet.has(p));

    db.hiddenPages = hiddenPages;
    db.comingSoonPages = comingSoonPages;
    writeDatabase(db);
    res.json({
      ok: true,
      hiddenPages: db.hiddenPages,
      comingSoonPages: db.comingSoonPages,
    });
  });

  app.delete('/api/admin/coming-soon/subscribers/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    db.comingSoonSubscribers = db.comingSoonSubscribers.filter((s) => s.id !== id);
    writeDatabase(db);
    res.json({ ok: true, comingSoonSubscribers: db.comingSoonSubscribers });
  });

  app.post('/api/admin/custom-pages', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 120);
    const bodyText = sanitizeMultilineText(body.body, 8000);
    if (title.length < 3 || bodyText.length < 10) {
      res.status(400).json({ ok: false, error: 'Page title and content body are required.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const ctaRouteRaw = sanitizeText(body.ctaRoute, 20);
    const ctaRoute =
      ctaRouteRaw === 'book-trial' ||
      ctaRouteRaw === 'live-courses' ||
      ctaRouteRaw === 'interactive'
        ? ctaRouteRaw
        : 'home';
    const page: CustomSitePage = {
      id: crypto.randomUUID(),
      slug: slugify(sanitizeText(body.slug, 80) || title),
      title,
      arabicAccent: sanitizeText(body.arabicAccent, 180) || undefined,
      body: bodyText,
      ctaLabel: sanitizeText(body.ctaLabel, 60) || undefined,
      ctaRoute,
      visible: body.visible !== false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const db = readDatabase();
    db.customPages.unshift(page);
    writeDatabase(db);
    res.status(201).json({ ok: true, page, customPages: db.customPages });
  });

  app.patch('/api/admin/custom-pages/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const idx = db.customPages.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Custom page not found.' });
      return;
    }
    const existing = db.customPages[idx];
    db.customPages[idx] = {
      ...existing,
      visible: typeof req.body?.visible === 'boolean' ? req.body.visible : existing.visible,
      title: sanitizeText(req.body?.title, 120) || existing.title,
      body: typeof req.body?.body === 'string' ? sanitizeMultilineText(req.body.body, 8000) : existing.body,
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json({ ok: true, customPages: db.customPages });
  });

  app.delete('/api/admin/custom-pages/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    db.customPages = db.customPages.filter((p) => p.id !== id);
    writeDatabase(db);
    res.json({ ok: true, customPages: db.customPages });
  });

  // Admin Granular Staff Permissions (Manager, Coordinator & Accountant)
  app.put('/api/admin/permissions', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const db = readDatabase();
    const nextPermissions: StaffRolePermissions = {
      manager: { ...db.staffPermissions.manager },
      coordinator: { ...db.staffPermissions.coordinator },
      accountant: { ...db.staffPermissions.accountant },
    };
    for (const roleKey of ['manager', 'coordinator', 'accountant'] as const) {
      const incoming = body[roleKey] as Record<string, unknown> | undefined;
      if (incoming && typeof incoming === 'object') {
        for (const permKey of VALID_STAFF_PERMISSION_KEYS) {
          if (typeof incoming[permKey] === 'boolean') {
            nextPermissions[roleKey][permKey] = incoming[permKey] as boolean;
          }
        }
      }
    }
    db.staffPermissions = nextPermissions;
    writeDatabase(db);
    res.json({ ok: true, staffPermissions: db.staffPermissions });
  });

  app.delete('/api/admin/leads/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const nextLeads = db.leads.filter((l) => l.id !== id);
    if (nextLeads.length === db.leads.length) {
      res.status(404).json({ ok: false, error: 'Lead record not found.' });
      return;
    }
    db.leads = nextLeads;
    writeDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/blog-categories', requireAdmin, (req: Request, res: Response) => {
    const label = sanitizeText(req.body?.label, 60);
    if (label.length < 2) {
      res.status(400).json({ ok: false, error: 'Category name is required.' });
      return;
    }
    const id = slugify(label);
    const db = readDatabase();
    if (db.blogCategories.some((c) => c.id === id)) {
      res.status(409).json({ ok: false, error: 'A category with this name already exists.' });
      return;
    }
    const newCat: BlogCategoryOption = { id, label };
    db.blogCategories.push(newCat);
    writeDatabase(db);
    res.status(201).json({ ok: true, category: newCat, blogCategories: db.blogCategories });
  });

  app.delete('/api/admin/blog-categories/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    if (db.blogCategories.length <= 1) {
      res.status(400).json({ ok: false, error: 'At least one blog category must remain.' });
      return;
    }
    const next = db.blogCategories.filter((c) => c.id !== id);
    if (next.length === db.blogCategories.length) {
      res.status(404).json({ ok: false, error: 'Category not found.' });
      return;
    }
    db.blogCategories = next;
    writeDatabase(db);
    res.json({ ok: true, blogCategories: db.blogCategories });
  });

  function sanitizeBlogPayload(
    body: Record<string, unknown>,
    db: AcademyDatabase,
    existing?: BlogArticle
  ): { error?: string; blocks: BlogBlock[]; sections: BlogArticle['sections']; category: string; categoryLabel: string; faqItems: BlogFaqItem[] } {
    const catSlug = sanitizeText(body.category, 80) || existing?.category || db.blogCategories[0]?.id || 'fiqh-islamic';
    const catObj = db.blogCategories.find((c) => c.id === catSlug) || db.blogCategories[0];
    const category = catObj?.id || catSlug;
    const categoryLabel = catObj?.label || sanitizeText(body.categoryLabel, 80) || 'Islamic Learning';

    const rawBlocks = Array.isArray(body.blocks) ? body.blocks : null;
    const blocks: BlogBlock[] = [];
    if (rawBlocks && rawBlocks.length > 0) {
      for (let i = 0; i < Math.min(40, rawBlocks.length); i += 1) {
        const b = (rawBlocks[i] ?? {}) as Record<string, unknown>;
        const bType = sanitizeText(b.type, 30) as BlogBlock['type'];
        const bId = sanitizeText(b.id, 60) || `blk-${Date.now().toString(36)}-${i}`;
        if (bType === 'section') {
          const heading = sanitizeText(b.heading, 160);
          const paragraphs = Array.isArray(b.paragraphs)
            ? b.paragraphs.slice(0, 12).map((p) => sanitizeMultilineText(p, 2500)).filter(Boolean)
            : [];
          const bullets = Array.isArray(b.bullets)
            ? b.bullets.slice(0, 20).map((bl) => sanitizeText(bl, 300)).filter(Boolean)
            : undefined;
          if (heading && paragraphs.length > 0) {
            blocks.push({ id: bId, type: 'section', heading, paragraphs, bullets });
          }
        } else if (
          bType === 'live-course' ||
          bType === 'recorded-course' ||
          bType === 'ebook' ||
          bType === 'interactive-course' ||
          bType === 'teacher-card'
        ) {
          const targetId = sanitizeText(b.targetId, 100);
          if (targetId) {
            blocks.push({
              id: bId,
              type: bType,
              targetId,
              customHeading: sanitizeText(b.customHeading, 160) || undefined,
              customNote: sanitizeText(b.customNote, 300) || undefined,
            });
          }
        }
      }
    }

    let sections: BlogArticle['sections'] = blocks
      .filter((b) => b.type === 'section')
      .map((b) => ({
        heading: b.heading || '',
        paragraphs: b.paragraphs || [],
        bullets: b.bullets,
      }));

    if (sections.length === 0) {
      const rawSections = Array.isArray(body.sections) ? body.sections : [];
      sections = rawSections
        .slice(0, 20)
        .map((s) => {
          const sec = (s ?? {}) as Record<string, unknown>;
          const heading = sanitizeText(sec.heading, 160);
          const paragraphs = Array.isArray(sec.paragraphs)
            ? sec.paragraphs.slice(0, 10).map((p) => sanitizeMultilineText(p, 2500)).filter(Boolean)
            : [];
          const bullets = Array.isArray(sec.bullets)
            ? sec.bullets.slice(0, 15).map((b) => sanitizeText(b, 300)).filter(Boolean)
            : undefined;
          return { heading, paragraphs, bullets };
        })
        .filter((s) => s.heading && s.paragraphs.length > 0);
      if (blocks.length === 0 && sections.length > 0) {
        sections.forEach((sec, idx) => {
          blocks.push({
            id: `blk-sec-${idx + 1}`,
            type: 'section',
            heading: sec.heading,
            paragraphs: sec.paragraphs,
            bullets: sec.bullets,
          });
        });
      }
    }

    if (sections.length === 0) {
      return {
        error: 'At least one content section with a heading and paragraph is required.',
        blocks: [],
        sections: [],
        category,
        categoryLabel,
        faqItems: [],
      };
    }

    const rawFaqs = Array.isArray(body.faqItems) ? body.faqItems : [];
    const faqItems: BlogFaqItem[] = rawFaqs
      .slice(0, 12)
      .map((f) => {
        const item = (f ?? {}) as Record<string, unknown>;
        return {
          question: sanitizeText(item.question, 240),
          answer: sanitizeMultilineText(item.answer, 800),
        };
      })
      .filter((f) => f.question.length >= 4 && f.answer.length >= 6);

    return { blocks, sections, category, categoryLabel, faqItems };
  }

  app.post('/api/admin/blog', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 180);
    const arabicAccent = sanitizeText(body.arabicAccent, 240);
    const author = sanitizeText(body.author, 100) || `Muhammad Usman · ${ACADEMY_BRAND_NAME}`;
    const readTime = sanitizeText(body.readTime, 30) || '5 min read';
    const excerpt = sanitizeMultilineText(body.excerpt, 500);
    const seoTitle = sanitizeText(body.seoTitle, 180) || undefined;
    const seoDescription = sanitizeText(body.seoDescription, 220) || excerpt.slice(0, 160);
    const focusKeyword = sanitizeText(body.focusKeyword, 120) || undefined;
    const seoKeywords = sanitizeText(body.seoKeywords, 280) || undefined;
    const canonicalCheck = validateOptionalHttpsUrl(body.canonicalUrl);
    const ogCheck = validateOptionalHttpsUrl(body.ogImageUrl);
    if (!canonicalCheck.valid || !ogCheck.valid) {
      res.status(400).json({
        ok: false,
        error: 'Canonical URL and OG Image URL must start with https://',
      });
      return;
    }
    const relatedCourseId = sanitizeText(body.relatedCourseId, 60) || 'quran-reading';

    if (title.length < 5 || excerpt.length < 15) {
      res.status(400).json({
        ok: false,
        error: 'Article title and excerpt are required.',
      });
      return;
    }

    const db = readDatabase();
    const parsed = sanitizeBlogPayload(body, db);
    if (parsed.error) {
      res.status(400).json({ ok: false, error: parsed.error });
      return;
    }

    const customSlug = sanitizeText(body.slug, 100);
    const slug = customSlug ? slugify(customSlug) : slugify(title);
    const id = `${slug}-${Date.now().toString(36).slice(-4)}`;
    const newArticle: BlogArticle = {
      id,
      slug,
      title,
      arabicAccent: arabicAccent || 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
      category: parsed.category,
      categoryLabel: parsed.categoryLabel,
      publishedAt: new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
      readTime,
      author,
      excerpt,
      seoTitle,
      seoDescription,
      focusKeyword,
      seoKeywords,
      canonicalUrl: canonicalCheck.value || undefined,
      ogImageUrl: ogCheck.value || undefined,
      relatedCourseId,
      featuredTeacherId: sanitizeText(body.featuredTeacherId, 100) || undefined,
      sections: parsed.sections,
      blocks: parsed.blocks,
      faqItems: parsed.faqItems.length > 0 ? parsed.faqItems : undefined,
    };

    db.blogArticles.unshift(newArticle);
    writeDatabase(db);
    res.status(201).json({ ok: true, article: newArticle });
  });

  app.put('/api/admin/blog/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 120);
    const db = readDatabase();
    const index = db.blogArticles.findIndex((a) => a.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Blog article not found.' });
      return;
    }

    const existing = db.blogArticles[index];
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 180) || existing.title;
    const canonicalCheck = validateOptionalHttpsUrl(body.canonicalUrl);
    const ogCheck = validateOptionalHttpsUrl(body.ogImageUrl);
    if (!canonicalCheck.valid || !ogCheck.valid) {
      res.status(400).json({
        ok: false,
        error: 'Canonical URL and OG Image URL must start with https://',
      });
      return;
    }

    const parsed = sanitizeBlogPayload(body, db, existing);
    if (parsed.error) {
      res.status(400).json({ ok: false, error: parsed.error });
      return;
    }

    const customSlug = sanitizeText(body.slug, 100);
    const updated: BlogArticle = {
      ...existing,
      slug: customSlug ? slugify(customSlug) : existing.slug,
      title,
      arabicAccent: sanitizeText(body.arabicAccent, 240) || existing.arabicAccent,
      category: parsed.category,
      categoryLabel: parsed.categoryLabel,
      readTime: sanitizeText(body.readTime, 30) || existing.readTime,
      author: sanitizeText(body.author, 100) || existing.author,
      excerpt: sanitizeMultilineText(body.excerpt, 500) || existing.excerpt,
      seoTitle:
        typeof body.seoTitle === 'string'
          ? sanitizeText(body.seoTitle, 180) || undefined
          : existing.seoTitle,
      seoDescription:
        sanitizeText(body.seoDescription, 220) || existing.seoDescription,
      focusKeyword:
        typeof body.focusKeyword === 'string'
          ? sanitizeText(body.focusKeyword, 120) || undefined
          : existing.focusKeyword,
      seoKeywords:
        typeof body.seoKeywords === 'string'
          ? sanitizeText(body.seoKeywords, 280) || undefined
          : existing.seoKeywords,
      canonicalUrl:
        typeof body.canonicalUrl === 'string'
          ? canonicalCheck.value || undefined
          : existing.canonicalUrl,
      ogImageUrl:
        typeof body.ogImageUrl === 'string'
          ? ogCheck.value || undefined
          : existing.ogImageUrl,
      relatedCourseId:
        sanitizeText(body.relatedCourseId, 60) || existing.relatedCourseId,
      featuredTeacherId:
        typeof body.featuredTeacherId === 'string'
          ? sanitizeText(body.featuredTeacherId, 100) || undefined
          : existing.featuredTeacherId,
      sections: parsed.sections,
      blocks: parsed.blocks,
      faqItems: parsed.faqItems.length > 0 ? parsed.faqItems : undefined,
    };

    db.blogArticles[index] = updated;
    writeDatabase(db);
    res.json({ ok: true, article: updated });
  });

  app.delete('/api/admin/blog/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 120);
    const db = readDatabase();
    const next = db.blogArticles.filter((a) => a.id !== id);
    if (next.length === db.blogArticles.length) {
      res.status(404).json({ ok: false, error: 'Blog article not found.' });
      return;
    }
    db.blogArticles = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/tuition', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const db = readDatabase();

    const discountRaw = Number(body.familyDiscountPercent);
    const familyDiscountPercent = Number.isFinite(discountRaw)
      ? Math.max(0, Math.min(50, Math.round(discountRaw)))
      : db.tuitionSettings.familyDiscountPercent;

    const incomingPlans = Array.isArray(body.plans) ? body.plans : [];
    const updatedPlans = db.tuitionSettings.plans.map((existingPlan) => {
      const match = incomingPlans.find(
        (p) => (p as Record<string, unknown>)?.id === existingPlan.id
      ) as Record<string, unknown> | undefined;
      if (!match) return existingPlan;

      const baseRaw = Number(match.baseMonthlyUsd30);
      const compareRaw = Number(match.compareAtUsd30);
      const baseMonthlyUsd30 =
        Number.isFinite(baseRaw) && baseRaw >= 10 && baseRaw <= 500
          ? Math.round(baseRaw)
          : existingPlan.baseMonthlyUsd30;
      const compareAtUsd30 =
        Number.isFinite(compareRaw) && compareRaw >= baseMonthlyUsd30 && compareRaw <= 600
          ? Math.round(compareRaw)
          : Math.max(baseMonthlyUsd30 + 4, existingPlan.compareAtUsd30);

      return {
        ...existingPlan,
        name: sanitizeText(match.name, 60) || existingPlan.name,
        bestFor: sanitizeText(match.bestFor, 160) || existingPlan.bestFor,
        badgeText:
          typeof match.badgeText === 'string'
            ? sanitizeText(match.badgeText, 40) || undefined
            : existingPlan.badgeText,
        baseMonthlyUsd30,
        compareAtUsd30,
      };
    });

    db.tuitionSettings = {
      familyDiscountPercent,
      plans: updatedPlans,
    };
    writeDatabase(db);
    res.json({ ok: true, tuitionSettings: db.tuitionSettings });
  });

  // -------------------------------------------------------------------------
  // Admin Featured Teachers & Founder Profiles + Trial Lead Management
  // -------------------------------------------------------------------------
  function sanitizeFeaturedTeacherPayload(
    body: Record<string, unknown>,
    existing?: FeaturedTeacherProfile
  ): FeaturedTeacherProfile {
    const name = sanitizeText(body.name, 100) || existing?.name || 'Senior Scholar';
    const rawSlug = sanitizeText(body.slug, 100);
    const slug = rawSlug ? slugify(rawSlug) : existing?.slug || slugify(name);
    const initialsRaw = sanitizeText(body.initials, 4).toUpperCase();
    const initials =
      initialsRaw ||
      name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('') ||
      'FT';

    const rawRates =
      body.hourlyRatesByCurrency && typeof body.hourlyRatesByCurrency === 'object'
        ? (body.hourlyRatesByCurrency as Record<string, unknown>)
        : null;
    const hourlyRatesByCurrency: Record<string, number> = {
      ...(existing?.hourlyRatesByCurrency || { USD: 15, GBP: 12, CAD: 21, SGD: 21, AUD: 23, EUR: 14 }),
    };
    if (rawRates) {
      for (const [k, v] of Object.entries(rawRates)) {
        const code = sanitizeText(k, 8).toUpperCase();
        const num = Number(v);
        if (code && Number.isFinite(num) && num > 0 && num <= 50000) {
          hourlyRatesByCurrency[code] = Math.round(num * 100) / 100;
        }
      }
    }

    const rawSlots =
      body.availableSlotsByDay && typeof body.availableSlotsByDay === 'object'
        ? (body.availableSlotsByDay as Record<string, unknown>)
        : null;
    const availableSlotsByDay: Record<string, string[]> = {
      ...(existing?.availableSlotsByDay || {
        Mon: ['09:00', '16:00', '19:00'],
        Tue: ['09:00', '16:00', '19:00'],
        Wed: ['09:00', '16:00', '19:00'],
        Thu: ['09:00', '16:00', '19:00'],
        Fri: ['15:00', '18:00'],
        Sat: ['10:00', '16:00'],
        Sun: ['10:00', '16:00'],
      }),
    };
    if (rawSlots) {
      const DAY_KEYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      for (const dk of DAY_KEYS) {
        if (Array.isArray(rawSlots[dk])) {
          availableSlotsByDay[dk] = Array.from(
            new Set(
              (rawSlots[dk] as unknown[])
                .map((s) => sanitizeText(s, 10))
                .filter((s) => /^\d{2}:\d{2}$/.test(s))
            )
          ).sort();
        }
      }
    }

    const rawDemos = Array.isArray(body.courseDemos) ? body.courseDemos : null;
    const courseDemos = rawDemos
      ? rawDemos.slice(0, 10).map((d, idx) => {
          const dm = (d ?? {}) as Record<string, unknown>;
          const mType = sanitizeText(dm.mediaType, 16);
          const safeMediaType: 'video' | 'audio' | 'youtube' | 'sample' =
            mType === 'video' || mType === 'audio' || mType === 'youtube' ? mType : 'sample';
          return {
            id: sanitizeText(dm.id, 60) || `demo-${Date.now().toString(36)}-${idx}`,
            courseId: sanitizeText(dm.courseId, 60) || undefined,
            courseTitle: sanitizeText(dm.courseTitle, 100) || 'Quran & Tajweed Demo',
            title: sanitizeText(dm.title, 140) || '1-on-1 Live Teaching Sample',
            durationLabel: sanitizeText(dm.durationLabel, 20) || '03:30',
            mediaUrl: sanitizeText(dm.mediaUrl, 400),
            mediaType: safeMediaType,
            description: sanitizeText(dm.description, 320) || undefined,
          };
        })
      : existing?.courseDemos || [];

    const rawReviews = Array.isArray(body.reviews) ? body.reviews : null;
    const reviews = rawReviews
      ? rawReviews.slice(0, 20).map((r, idx) => {
          const rv = (r ?? {}) as Record<string, unknown>;
          const rat = Number(rv.rating);
          return {
            id: sanitizeText(rv.id, 60) || `rev-${Date.now().toString(36)}-${idx}`,
            authorName: sanitizeText(rv.authorName, 80) || 'Verified Family',
            location: sanitizeText(rv.location, 80) || 'USA',
            rating: Number.isFinite(rat) ? Math.max(1, Math.min(5, Math.round(rat * 10) / 10)) : 5,
            courseTitle: sanitizeText(rv.courseTitle, 100) || '1-on-1 Quran Classes',
            quote: sanitizeMultilineText(rv.quote, 500) || '',
            verifiedDate: sanitizeText(rv.verifiedDate, 40) || '2026',
          };
        }).filter((rv) => rv.quote.length > 0)
      : existing?.reviews || [];

    const rawTilawat =
      body.tilawatSample && typeof body.tilawatSample === 'object'
        ? (body.tilawatSample as Record<string, unknown>)
        : null;
    const tilType = rawTilawat ? sanitizeText(rawTilawat.mediaType, 16) : '';

    return {
      id: existing?.id || `ft-${slug}-${crypto.randomBytes(3).toString('hex')}`,
      slug,
      portalUserId:
        typeof body.portalUserId === 'string'
          ? sanitizeText(body.portalUserId, 80) || undefined
          : existing?.portalUserId,
      isFounder:
        typeof body.isFounder === 'boolean' ? body.isFounder : Boolean(existing?.isFounder),
      priorityOrder: Number.isFinite(Number(body.priorityOrder))
        ? Math.max(1, Math.min(999, Math.round(Number(body.priorityOrder))))
        : existing?.priorityOrder || 10,
      active: typeof body.active === 'boolean' ? body.active : existing?.active ?? true,
      name,
      initials,
      title: sanitizeText(body.title, 120) || existing?.title || 'Senior Quran & Arabic Scholar',
      headline: sanitizeMultilineText(body.headline, 300) || existing?.headline || '',
      gender: body.gender === 'female' ? 'female' : body.gender === 'male' ? 'male' : existing?.gender || 'male',
      photoUrl:
        typeof body.photoUrl === 'string'
          ? sanitizeText(body.photoUrl, 400) || undefined
          : existing?.photoUrl,
      credentials: sanitizeText(body.credentials, 240) || existing?.credentials || '',
      yearsExperience: Number.isFinite(Number(body.yearsExperience))
        ? Math.max(1, Math.min(60, Math.round(Number(body.yearsExperience))))
        : existing?.yearsExperience || 7,
      studentsTaught: Number.isFinite(Number(body.studentsTaught))
        ? Math.max(1, Math.min(50000, Math.round(Number(body.studentsTaught))))
        : existing?.studentsTaught || 200,
      rating: Number.isFinite(Number(body.rating))
        ? Math.max(1, Math.min(5, Math.round(Number(body.rating) * 100) / 100))
        : existing?.rating || 4.95,
      reviewCount: Number.isFinite(Number(body.reviewCount))
        ? Math.max(0, Math.min(10000, Math.round(Number(body.reviewCount))))
        : existing?.reviewCount || reviews.length || 45,
      ratingSummary:
        sanitizeText(body.ratingSummary, 200) ||
        existing?.ratingSummary ||
        '4.95 / 5.0 · Highly rated by families worldwide',
      languages: Array.isArray(body.languages)
        ? (body.languages as unknown[]).map((l) => sanitizeText(l, 60)).filter(Boolean)
        : existing?.languages || ['English (Fluent)', 'Arabic'],
      courseIds: Array.isArray(body.courseIds)
        ? (body.courseIds as unknown[]).map((c) => sanitizeText(c, 60)).filter(Boolean)
        : existing?.courseIds || ['quran-reading'],
      specialties: Array.isArray(body.specialties)
        ? (body.specialties as unknown[]).map((s) => sanitizeText(s, 100)).filter(Boolean)
        : existing?.specialties || ['Quran Reading with Tajweed'],
      bio: sanitizeMultilineText(body.bio, 2500) || existing?.bio || '',
      methodology: sanitizeMultilineText(body.methodology, 2000) || existing?.methodology || '',
      achievements: Array.isArray(body.achievements)
        ? (body.achievements as unknown[]).map((a) => sanitizeText(a, 240)).filter(Boolean)
        : existing?.achievements || [],
      tilawatSample: rawTilawat
        ? {
            title: sanitizeText(rawTilawat.title, 160) || 'Quran Recitation Sample',
            surahLabel: sanitizeText(rawTilawat.surahLabel, 120) || 'Surah Al-Fatihah',
            mediaUrl: sanitizeText(rawTilawat.mediaUrl, 400),
            mediaType:
              tilType === 'video' || tilType === 'audio' || tilType === 'youtube' ? tilType : 'sample',
            durationLabel: sanitizeText(rawTilawat.durationLabel, 20) || '02:00',
            description: sanitizeText(rawTilawat.description, 320) || undefined,
          }
        : existing?.tilawatSample || {
            title: 'Quran Recitation Sample',
            surahLabel: 'Surah Al-Fatihah',
            mediaUrl: '',
            mediaType: 'sample',
            durationLabel: '02:00',
          },
      courseDemos,
      hourlyRatesByCurrency,
      timezone: sanitizeText(body.timezone, 80) || existing?.timezone || 'Asia/Karachi',
      availableSlotsByDay,
      reviews,
      updatedAt: new Date().toISOString(),
    };
  }

  app.post('/api/admin/featured-teachers', requireAdmin, (req: Request, res: Response) => {
    const db = readDatabase();
    const profile = sanitizeFeaturedTeacherPayload((req.body ?? {}) as Record<string, unknown>);
    if (!db.featuredTeachers) db.featuredTeachers = structuredClone(SEED_FEATURED_TEACHERS);
    db.featuredTeachers.push(profile);
    db.featuredTeachers = sortFeaturedTeachers(db.featuredTeachers);
    writeDatabase(db);
    res.status(201).json({
      ok: true,
      featuredTeacher: profile,
      featuredTeachers: db.featuredTeachers,
    });
  });

  app.put('/api/admin/featured-teachers/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    if (!db.featuredTeachers) db.featuredTeachers = structuredClone(SEED_FEATURED_TEACHERS);
    const idx = db.featuredTeachers.findIndex((t) => t.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Featured teacher profile not found.' });
      return;
    }
    const updated = sanitizeFeaturedTeacherPayload(
      (req.body ?? {}) as Record<string, unknown>,
      db.featuredTeachers[idx]
    );
    db.featuredTeachers[idx] = updated;
    db.featuredTeachers = sortFeaturedTeachers(db.featuredTeachers);
    writeDatabase(db);
    res.json({
      ok: true,
      featuredTeacher: updated,
      featuredTeachers: db.featuredTeachers,
    });
  });

  app.delete('/api/admin/featured-teachers/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    const target = (db.featuredTeachers || []).find((t) => t.id === id);
    if (!target) {
      res.status(404).json({ ok: false, error: 'Featured teacher profile not found.' });
      return;
    }
    if (target.isFounder && (db.featuredTeachers || []).filter((t) => t.isFounder).length <= 1) {
      res.status(400).json({
        ok: false,
        error: 'The primary Founder card cannot be deleted—edit or toggle visibility instead.',
      });
      return;
    }
    db.featuredTeachers = sortFeaturedTeachers(
      (db.featuredTeachers || []).filter((t) => t.id !== id)
    );
    writeDatabase(db);
    res.json({ ok: true, featuredTeachers: db.featuredTeachers });
  });

  app.put('/api/admin/featured-teacher-leads/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    const leads = db.featuredTeacherLeads || [];
    const idx = leads.findIndex((l) => l.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Trial booking lead not found.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawStatus = sanitizeText(body.status, 30);
    const validStatuses: FeaturedTeacherTrialBooking['status'][] = [
      'Pending',
      'Confirmed',
      'Converted',
      'Archived',
    ];
    const nextStatus = validStatuses.includes(rawStatus as FeaturedTeacherTrialBooking['status'])
      ? (rawStatus as FeaturedTeacherTrialBooking['status'])
      : leads[idx].status;

    leads[idx] = {
      ...leads[idx],
      status: nextStatus,
      adminNotes:
        typeof body.adminNotes === 'string'
          ? sanitizeMultilineText(body.adminNotes, 1000)
          : leads[idx].adminNotes,
      updatedAt: new Date().toISOString(),
    };
    db.featuredTeacherLeads = leads;
    writeDatabase(db);
    res.json({ ok: true, booking: leads[idx], featuredTeacherLeads: db.featuredTeacherLeads });
  });

  app.delete('/api/admin/featured-teacher-leads/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    db.featuredTeacherLeads = (db.featuredTeacherLeads || []).filter((l) => l.id !== id);
    writeDatabase(db);
    res.json({ ok: true, featuredTeacherLeads: db.featuredTeacherLeads });
  });

  app.post(
    '/api/admin/featured-teacher-leads/:id/convert-student',
    requireAdmin,
    (req: Request, res: Response) => {
      const id = sanitizeText(req.params.id, 100);
      const db = readDatabase();
      const leads = db.featuredTeacherLeads || [];
      const idx = leads.findIndex((l) => l.id === id);
      if (idx === -1) {
        res.status(404).json({ ok: false, error: 'Trial booking lead not found.' });
        return;
      }

      const booking = leads[idx];
      const body = (req.body ?? {}) as Record<string, unknown>;
      const nowIso = new Date().toISOString();

      // Check if an account already exists with this student email or convertedStudentId
      let existingStudent = booking.convertedStudentId
        ? db.portalUsers.find((u) => u.id === booking.convertedStudentId)
        : db.portalUsers.find((u) => u.email.toLowerCase() === booking.email.toLowerCase());

      const ft = (db.featuredTeachers || []).find((t) => t.id === booking.teacherId);
      const assignedTeacherIdParam = sanitizeText(body.assignedTeacherId, 80);
      const matchedTeacher =
        (assignedTeacherIdParam
          ? db.portalUsers.find((u) => u.id === assignedTeacherIdParam && u.role === 'teacher')
          : undefined) ||
        (ft?.portalUserId
          ? db.portalUsers.find((u) => u.id === ft.portalUserId && u.role === 'teacher')
          : undefined) ||
        db.portalUsers.find(
          (u) =>
            u.role === 'teacher' &&
            u.fullName.toLowerCase().includes(booking.teacherName.toLowerCase().split(' ').pop() || '')
        ) ||
        db.portalUsers.find((u) => u.role === 'teacher');

      if (!existingStudent) {
        const defaultPassword =
          sanitizeText(body.password, 64) ||
          `Alfurqan@${Math.floor(1000 + Math.random() * 8999)}`;
        const cred = hashPassword(defaultPassword);
        const roomCode = generatePermanentRoomCode('afq-stu');
        const usdHourly = convertLocalToUsd(booking.hourlyRateQuoted, booking.currencyCode);
        const courseTitle =
          sanitizeText(body.courseTitle, 120) ||
          (ft?.specialties?.[0] ? ft.specialties[0] : '1-on-1 Hourly Mentorship');

        const newStudent: PortalUser = {
          id: crypto.randomUUID(),
          role: 'student',
          fullName: booking.studentName,
          email: booking.email,
          phone: booking.phone,
          country: booking.currencyCode === 'GBP'
            ? 'United Kingdom'
            : booking.currencyCode === 'CAD'
              ? 'Canada'
              : booking.currencyCode === 'SGD'
                ? 'Singapore'
                : booking.currencyCode === 'AUD'
                  ? 'Australia'
                  : 'International',
          timezone: booking.studentTimezone,
          countryOrTimezone: booking.studentTimezone,
          passwordSalt: cred.salt,
          passwordHash: cred.hash,
          visiblePassword: defaultPassword,
          active: true,
          enrolledLiveClasses: true,
          studentStatus: 'active',
          courseTitle,
          assignedTeacherId: matchedTeacher?.id,
          assignedCoordinatorId: matchedTeacher?.assignedCoordinatorId,
          permanentMeetingCode: roomCode,
          currentMilestone: `1-on-1 Trial with ${booking.teacherName}`,
          tuitionPlanName: `Hourly 1-on-1 (${booking.weeklyHours} hrs/wk · ${booking.teacherName})`,
          classDurationMinutes: 60,
          tuitionCurrency: booking.currencyCode,
          hourlyRateLocal: booking.hourlyRateQuoted,
          hourlyRateUsd: usdHourly,
          isFlexibleSchedule: true,
          tuitionStatus: 'Trial Active',
          meritPoints: 10,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        db.portalUsers.unshift(newStudent);
        existingStudent = newStudent;

        // Create permanent classroom room
        db.virtualRooms.unshift({
          id: `vroom-${crypto.randomBytes(5).toString('hex')}`,
          roomCode,
          title: `${newStudent.fullName} · ${booking.teacherName}`,
          hostName: matchedTeacher?.fullName || booking.teacherName,
          studentId: newStudent.id,
          studentName: newStudent.fullName,
          teacherId: matchedTeacher?.id,
          teacherName: matchedTeacher?.fullName || booking.teacherName,
          coordinatorId: matchedTeacher?.assignedCoordinatorId,
          createdByRole: 'admin',
          createdByName: 'Admin Portal',
          isPermanentStudentRoom: true,
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        });

        // Create initial Trial schedule row so it shows immediately in Timetables & Logs
        if (matchedTeacher && body.createSchedule !== false) {
          const dUtc = new Date(`${booking.selectedDateIso}T12:00:00Z`);
          const wdShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dUtc.getUTCDay()] || 'Mon';
          db.schedules.unshift({
            id: `sch-${crypto.randomBytes(5).toString('hex')}`,
            studentId: newStudent.id,
            studentName: newStudent.fullName,
            teacherId: matchedTeacher.id,
            teacherName: matchedTeacher.fullName,
            courseTitle,
            daysOfWeek: [wdShort],
            timeSlot: booking.selectedTimeSlotStudent,
            timezoneLabel: booking.studentTimezone,
            durationMinutes: 60,
            meetingLink: `/virtual-class/${encodeURIComponent(roomCode)}`,
            active: true,
            isTrial: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
      }

      leads[idx] = {
        ...booking,
        status: 'Converted',
        convertedStudentId: existingStudent.id,
        updatedAt: nowIso,
      };
      db.featuredTeacherLeads = leads;
      writeDatabase(db);

      res.json({
        ok: true,
        booking: leads[idx],
        student: sanitizeUserForAdmin(existingStudent),
        featuredTeacherLeads: db.featuredTeacherLeads,
      });
    }
  );

  app.put('/api/admin/integrations', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const db = readDatabase();
    const cur = db.integrations;

    const ga4MeasurementId =
      body.ga4MeasurementId !== undefined
        ? sanitizeText(body.ga4MeasurementId, 32).toUpperCase()
        : cur.ga4MeasurementId;
    const adsensePublisherId =
      body.adsensePublisherId !== undefined
        ? sanitizeText(body.adsensePublisherId, 32).toLowerCase()
        : cur.adsensePublisherId;
    const googleSiteVerification =
      body.googleSiteVerification !== undefined
        ? sanitizeText(body.googleSiteVerification, 120)
        : cur.googleSiteVerification;
    const paypalClientId =
      body.paypalClientId !== undefined
        ? sanitizeText(body.paypalClientId, 160)
        : cur.paypalClientId;
    const paypalBusinessEmail =
      body.paypalBusinessEmail !== undefined
        ? sanitizeText(body.paypalBusinessEmail, 160).toLowerCase()
        : cur.paypalBusinessEmail;
    const paypalMeHandle =
      body.paypalMeHandle !== undefined
        ? sanitizeText(body.paypalMeHandle, 80).replace(/^@+/, '')
        : cur.paypalMeHandle;
    const paypalSandbox =
      typeof body.paypalSandbox === 'boolean' ? body.paypalSandbox : cur.paypalSandbox;

    const ownerEmail =
      body.ownerEmail !== undefined
        ? sanitizeText(body.ownerEmail, 160).toLowerCase()
        : cur.ownerEmail;
    const smtpHost =
      body.smtpHost !== undefined
        ? sanitizeText(body.smtpHost, 120).toLowerCase()
        : cur.smtpHost;
    const smtpPortRaw =
      body.smtpPort !== undefined ? Number(body.smtpPort) : cur.smtpPort;
    const smtpPort =
      Number.isFinite(smtpPortRaw) && smtpPortRaw >= 1 && smtpPortRaw <= 65535
        ? Math.round(smtpPortRaw)
        : 465;
    const smtpSecure =
      typeof body.smtpSecure === 'boolean' ? body.smtpSecure : cur.smtpSecure;
    const smtpUser =
      body.smtpUser !== undefined
        ? sanitizeText(body.smtpUser, 160)
        : cur.smtpUser;
    const smtpFrom =
      body.smtpFrom !== undefined
        ? sanitizeText(body.smtpFrom, 180)
        : cur.smtpFrom;
    const ownerWhatsappNumber =
      body.ownerWhatsappNumber !== undefined
        ? sanitizeText(body.ownerWhatsappNumber, 30).replace(/\D/g, '')
        : cur.ownerWhatsappNumber;
    const whatsappPhoneNumberId =
      body.whatsappPhoneNumberId !== undefined
        ? sanitizeText(body.whatsappPhoneNumberId, 80)
        : cur.whatsappPhoneNumberId;
    const twilioWhatsappFrom =
      body.twilioWhatsappFrom !== undefined
        ? sanitizeText(body.twilioWhatsappFrom, 40)
        : cur.twilioWhatsappFrom;

    if (
      ga4MeasurementId &&
      !/^(G-[A-Z0-9]{6,16}|AW-[0-9]{6,14})$/.test(ga4MeasurementId)
    ) {
      res.status(400).json({
        ok: false,
        error: 'Invalid Google Analytics ID format. Expected e.g. G-XXXXXXXXXX',
      });
      return;
    }

    if (adsensePublisherId && !/^ca-pub-[0-9]{10,20}$/.test(adsensePublisherId)) {
      res.status(400).json({
        ok: false,
        error:
          'Invalid Google AdSense Publisher ID format. Expected e.g. ca-pub-1234567890123456',
      });
      return;
    }

    if (
      googleSiteVerification &&
      !/^[a-zA-Z0-9_-]{10,120}$/.test(googleSiteVerification)
    ) {
      res.status(400).json({
        ok: false,
        error: 'Invalid Google Search Console verification token.',
      });
      return;
    }

    if (paypalBusinessEmail && !isValidEmail(paypalBusinessEmail)) {
      res.status(400).json({
        ok: false,
        error: 'Invalid PayPal Business Email format.',
      });
      return;
    }

    if (paypalMeHandle && !/^[a-zA-Z0-9._-]{2,60}$/.test(paypalMeHandle)) {
      res.status(400).json({
        ok: false,
        error: 'Invalid PayPal.Me handle. Use only letters, numbers, dots, underscores or hyphens.',
      });
      return;
    }

    if (ownerEmail && !isValidEmail(ownerEmail)) {
      res.status(400).json({
        ok: false,
        error: 'Invalid Owner / Notification Email format.',
      });
      return;
    }

    if (smtpHost && !/^[a-z0-9.-]{3,120}$/.test(smtpHost)) {
      res.status(400).json({
        ok: false,
        error: 'Invalid SMTP Hostname format (e.g., smtp.hostinger.com or smtp.gmail.com).',
      });
      return;
    }

    db.integrations = {
      ga4MeasurementId,
      adsensePublisherId,
      googleSiteVerification,
      paypalClientId,
      paypalBusinessEmail,
      paypalMeHandle,
      paypalSandbox,
      ownerEmail,
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
      smtpFrom,
      ownerWhatsappNumber,
      whatsappPhoneNumberId,
      twilioWhatsappFrom,
    };
    writeDatabase(db);
    res.json({ ok: true, integrations: db.integrations });
  });

  app.post('/api/admin/integrations/test-email', requireAdmin, async (req: Request, res: Response) => {
    const db = readDatabase();
    const targetEmail =
      sanitizeText(req.body?.email, 160).toLowerCase() ||
      process.env.OWNER_EMAIL?.trim().toLowerCase() ||
      db.integrations.ownerEmail.trim().toLowerCase();

    if (!isValidEmail(targetEmail)) {
      res.status(400).json({
        ok: false,
        error: 'Enter a valid recipient email address (or save Owner Email first).',
      });
      return;
    }

    const siteBaseUrl =
      process.env.APP_URL?.trim().replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const ownerReply = getEffectiveOwnerEmail(db);
    const rendered = buildBrandedAcademyEmail({
      headerBadge: 'SMTP Connection Test',
      arabicGreeting: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
      headline: 'Email Delivery Connection Verified',
      subheadline: 'Alfurqan Academy Outbound Mail Diagnostics',
      recipientName: 'Administrator',
      paragraphs: [
        'Alhamdulillah — your Alfurqan Academy server email configuration is working properly and ready to deliver branded messages to students, parents, and staff.',
      ],
      summaryTitle: 'Active Mail Configuration',
      summaryRows: [
        { label: 'Delivered To', value: targetEmail, highlight: true },
        {
          label: 'SMTP Host',
          value: process.env.SMTP_HOST?.trim() || db.integrations.smtpHost || 'Resend API / Default',
        },
        { label: 'Reply-To Address', value: ownerReply },
        { label: 'Tested At', value: new Date().toISOString() },
      ],
      ctaLabel: 'Open Admin Portal',
      ctaUrl: `${siteBaseUrl}/admin`,
      closingTeam: 'Alfurqan Academy System Mailer',
      replyToEmail: ownerReply,
      websiteUrl: siteBaseUrl,
    });

    const result = await sendRawEmail({
      to: targetEmail,
      replyTo: ownerReply,
      subject: `Email Setup Verified – ${ACADEMY_BRAND_NAME}`,
      text: rendered.text,
      html: rendered.html,
    });

    if (!result.sent) {
      res.status(400).json({
        ok: false,
        error: result.error || 'Email test could not be sent. Verify SMTP_PASS or RESEND_API_KEY in server Secrets.',
      });
      return;
    }

    res.json({
      ok: true,
      provider: result.provider || 'smtp',
      to: targetEmail,
      message: `Test email sent successfully via ${result.provider || 'smtp'} to ${targetEmail}.`,
    });
  });

  app.post('/api/admin/integrations/test-whatsapp', requireAdmin, async (_req: Request, res: Response) => {
    const db = readDatabase();
    const ownerEmail = getEffectiveOwnerEmail(db);
    const result = await sendWhatsAppNotification({
      type: 'contact',
      referenceId: `TEST-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      fullName: 'Alfurqan Admin Connection Test',
      email: ownerEmail,
      phone: getEffectiveOwnerWhatsapp(db),
      regionOrCountry: 'System Verification',
      notesOrMessage: 'Alhamdulillah! Your automated WhatsApp alert integration is live and working.',
    });

    if (!result.sent) {
      res.status(400).json({
        ok: false,
        error:
          result.error ||
          'WhatsApp test failed. Check OWNER_WHATSAPP_NUMBER and your WhatsApp API key in server Secrets.',
      });
      return;
    }

    res.json({
      ok: true,
      provider: result.provider || 'whatsapp',
      message: `Test WhatsApp alert delivered via ${result.provider || 'whatsapp'}.`,
    });
  });

  app.post('/api/admin/email-templates/send', requireAdmin, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const templateIdRaw = sanitizeText(body.templateId, 50) as EmailTemplateId;
    const validTemplate = ACADEMY_EMAIL_TEMPLATE_PRESETS.some((t) => t.id === templateIdRaw);
    const templateId: EmailTemplateId = validTemplate ? templateIdRaw : 'official-notice';

    const rawRecipients = sanitizeText(body.recipientEmails, 600);
    const recipientEmails = Array.from(
      new Set(
        rawRecipients
          .split(/[\s,;]+/)
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean)
      )
    );

    if (recipientEmails.length === 0 || recipientEmails.length > 10) {
      res.status(400).json({
        ok: false,
        error: 'Provide between 1 and 10 valid recipient email addresses.',
      });
      return;
    }

    for (const email of recipientEmails) {
      if (!isValidEmail(email)) {
        res.status(400).json({
          ok: false,
          error: `Invalid email address: ${email}`,
        });
        return;
      }
    }

    const recipientName = sanitizeText(body.recipientName, 120) || 'Respected Parent / Student';
    const studentName = sanitizeText(body.studentName, 120);
    const subjectInput = sanitizeText(body.subject, 180);
    const headline = sanitizeText(body.headline, 160);
    const courseOrTopic = sanitizeText(body.courseOrTopic, 160);
    const scheduleOrDate = sanitizeText(body.scheduleOrDate, 140);
    const amountOrRef = sanitizeText(body.amountOrRef, 140);
    const bodyText = sanitizeMultilineText(body.bodyText, 4000);
    const highlightNote = sanitizeMultilineText(body.highlightNote, 900);
    const ctaLabel = sanitizeText(body.ctaLabel, 70);
    const ctaUrl = sanitizeText(body.ctaUrl, 400);
    const includeWhatsappButton = body.includeWhatsappButton !== false;

    if (!subjectInput || !bodyText) {
      res.status(400).json({
        ok: false,
        error: 'Subject and message body are required.',
      });
      return;
    }

    const db = readDatabase();
    const siteBaseUrl =
      process.env.APP_URL?.trim().replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const ownerReply = getEffectiveOwnerEmail(db);
    const waNumber = getEffectiveOwnerWhatsapp(db);
    const whatsappSupportUrl =
      includeWhatsappButton && waNumber
        ? `https://wa.me/${waNumber}?text=${encodeURIComponent(
            `Assalamu Alaikum Alfurqan Academy, regarding: ${subjectInput}`
          )}`
        : undefined;

    const rendered = renderAcademyTemplateEmail({
      templateId,
      recipientName,
      studentName,
      subject: subjectInput,
      headline,
      courseOrTopic,
      scheduleOrDate,
      amountOrRef,
      bodyText,
      highlightNote,
      ctaLabel,
      ctaUrl,
      siteBaseUrl,
      replyToEmail: ownerReply,
      whatsappSupportUrl,
    });

    let deliveredCount = 0;
    let lastProvider = 'smtp';
    let lastError = '';
    const nowIso = new Date().toISOString();

    for (const email of recipientEmails) {
      const sendRes = await sendRawEmail({
        to: email,
        replyTo: ownerReply,
        subject: rendered.subject,
        text: rendered.text,
        html: rendered.html,
      });
      if (sendRes.sent) {
        deliveredCount += 1;
        lastProvider = sendRes.provider || 'smtp';
        const logEntry: SentEmailLog = {
          id: `mail-${crypto.randomBytes(5).toString('hex')}`,
          templateId,
          templateName: rendered.presetName,
          recipientName,
          recipientEmail: email,
          subject: rendered.subject,
          provider: lastProvider,
          sentAt: nowIso,
        };
        db.sentEmailLogs.unshift(logEntry);
      } else if (sendRes.error) {
        lastError = sendRes.error;
      }
    }

    if (db.sentEmailLogs.length > 150) {
      db.sentEmailLogs = db.sentEmailLogs.slice(0, 150);
    }
    if (deliveredCount > 0) {
      writeDatabase(db);
    }

    if (deliveredCount === 0) {
      res.status(400).json({
        ok: false,
        error:
          lastError ||
          'Could not send email. Configure SMTP_PASS or RESEND_API_KEY in server Secrets / .env.',
      });
      return;
    }

    res.json({
      ok: true,
      deliveredCount,
      totalRequested: recipientEmails.length,
      provider: lastProvider,
      sentEmailLogs: db.sentEmailLogs,
    });
  });

  // -------------------------------------------------------------------------
  // ADMIN RECORDED COURSES, EBOOKS, VIDEOS & PAYPAL PAYMENTS MANAGEMENT
  // -------------------------------------------------------------------------
  app.post('/api/admin/self-paced', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 140);
    const shortDescription = sanitizeMultilineText(body.shortDescription, 600);
    if (title.length < 4 || shortDescription.length < 10) {
      res.status(400).json({
        ok: false,
        error: 'Course title and description are required.',
      });
      return;
    }

    const categoryRaw = sanitizeText(body.category, 40) as SelfPacedCourse['category'];
    const category = VALID_SELF_PACED_CATEGORIES.includes(categoryRaw)
      ? categoryRaw
      : 'Qaida & Reading';
    const priceRaw = Number(body.priceUsd);
    const priceUsd = Number.isFinite(priceRaw) ? Math.max(0, Math.min(2000, Math.round(priceRaw))) : 29;
    const compareRaw = Number(body.compareAtUsd);
    const compareAtUsd =
      Number.isFinite(compareRaw) && compareRaw > priceUsd
        ? Math.min(3000, Math.round(compareRaw))
        : undefined;

    const rawLessons = Array.isArray(body.lessons) ? body.lessons : [];
    const lessons: SelfPacedLesson[] = [];
    for (let i = 0; i < Math.min(30, rawLessons.length); i += 1) {
      const l = (rawLessons[i] ?? {}) as Record<string, unknown>;
      const lessonTitle = sanitizeText(l.title, 140);
      const urlCheck = validateOptionalHttpsUrl(l.videoUrl);
      if (!urlCheck.valid) {
        res.status(400).json({
          ok: false,
          error: `Lesson "${lessonTitle || i + 1}" must use a valid https:// video URL.`,
        });
        return;
      }
      if (!lessonTitle) continue;
      lessons.push({
        id: sanitizeText(l.id, 60) || `sp-l-${Date.now().toString(36)}-${i + 1}`,
        title: lessonTitle,
        duration: sanitizeText(l.duration, 24) || '15:00',
        videoUrl: urlCheck.value || 'https://www.youtube.com/@OnlineAlfurqanAcademy',
        summary: sanitizeMultilineText(l.summary, 400),
        isFreePreview: Boolean(l.isFreePreview),
      });
    }

    if (lessons.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'At least one video lesson is required.',
      });
      return;
    }

    const outcomes = Array.isArray(body.outcomes)
      ? body.outcomes.map((o) => sanitizeText(o, 220)).filter(Boolean).slice(0, 8)
      : [];

    const newCourse: SelfPacedCourse = {
      id: `sp-${slugify(title)}-${Date.now().toString(36).slice(-3)}`,
      slug: slugify(title),
      title,
      arabicAccent: sanitizeText(body.arabicAccent, 180) || 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
      category,
      level: sanitizeText(body.level, 80) || 'All Levels',
      priceUsd,
      compareAtUsd,
      instructor: sanitizeText(body.instructor, 100) || `Muhammad Usman · ${ACADEMY_BRAND_NAME}`,
      totalDuration: sanitizeText(body.totalDuration, 60) || `${lessons.length} Video Lessons`,
      shortDescription,
      outcomes: outcomes.length > 0 ? outcomes : ['Structured self-paced video curriculum'],
      lessons,
      comingSoon: Boolean(body.comingSoon),
    };

    const db = readDatabase();
    db.selfPacedCourses.unshift(newCourse);
    writeDatabase(db);
    res.status(201).json({ ok: true, course: newCourse });
  });

  app.put('/api/admin/self-paced/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    const index = db.selfPacedCourses.findIndex((c) => c.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Self-paced course not found.' });
      return;
    }
    const existing = db.selfPacedCourses[index];
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 140) || existing.title;
    const categoryRaw = sanitizeText(body.category, 40) as SelfPacedCourse['category'];
    const category = VALID_SELF_PACED_CATEGORIES.includes(categoryRaw)
      ? categoryRaw
      : existing.category;
    const priceRaw = Number(body.priceUsd);
    const priceUsd = Number.isFinite(priceRaw)
      ? Math.max(0, Math.min(2000, Math.round(priceRaw)))
      : existing.priceUsd;
    const compareRaw = Number(body.compareAtUsd);
    const compareAtUsd =
      Number.isFinite(compareRaw) && compareRaw > priceUsd
        ? Math.min(3000, Math.round(compareRaw))
        : undefined;

    let lessons = existing.lessons;
    if (Array.isArray(body.lessons)) {
      const nextLessons: SelfPacedLesson[] = [];
      for (let i = 0; i < Math.min(30, body.lessons.length); i += 1) {
        const l = (body.lessons[i] ?? {}) as Record<string, unknown>;
        const lessonTitle = sanitizeText(l.title, 140);
        const urlCheck = validateOptionalHttpsUrl(l.videoUrl);
        if (!urlCheck.valid) {
          res.status(400).json({
            ok: false,
            error: `Lesson "${lessonTitle || i + 1}" must use a valid https:// video URL.`,
          });
          return;
        }
        if (!lessonTitle) continue;
        nextLessons.push({
          id: sanitizeText(l.id, 60) || `sp-l-${Date.now().toString(36)}-${i + 1}`,
          title: lessonTitle,
          duration: sanitizeText(l.duration, 24) || '15:00',
          videoUrl: urlCheck.value || 'https://www.youtube.com/@OnlineAlfurqanAcademy',
          summary: sanitizeMultilineText(l.summary, 400),
          isFreePreview: Boolean(l.isFreePreview),
        });
      }
      if (nextLessons.length > 0) lessons = nextLessons;
    }

    const updated: SelfPacedCourse = {
      ...existing,
      title,
      arabicAccent: sanitizeText(body.arabicAccent, 180) || existing.arabicAccent,
      category,
      level: sanitizeText(body.level, 80) || existing.level,
      priceUsd,
      compareAtUsd,
      instructor: sanitizeText(body.instructor, 100) || existing.instructor,
      totalDuration: sanitizeText(body.totalDuration, 60) || existing.totalDuration,
      shortDescription:
        sanitizeMultilineText(body.shortDescription, 600) || existing.shortDescription,
      outcomes: Array.isArray(body.outcomes)
        ? body.outcomes.map((o) => sanitizeText(o, 220)).filter(Boolean).slice(0, 8)
        : existing.outcomes,
      lessons,
      comingSoon:
        typeof body.comingSoon === 'boolean' ? body.comingSoon : Boolean(existing.comingSoon),
    };

    db.selfPacedCourses[index] = updated;
    writeDatabase(db);
    res.json({ ok: true, course: updated });
  });

  app.patch('/api/admin/self-paced/:id/coming-soon', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    const index = db.selfPacedCourses.findIndex((c) => c.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Self-paced course not found.' });
      return;
    }
    const comingSoon = Boolean(req.body?.comingSoon);
    db.selfPacedCourses[index] = {
      ...db.selfPacedCourses[index],
      comingSoon,
    };
    writeDatabase(db);
    res.json({ ok: true, course: db.selfPacedCourses[index] });
  });

  app.delete('/api/admin/self-paced/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    const next = db.selfPacedCourses.filter((c) => c.id !== id);
    if (next.length === db.selfPacedCourses.length) {
      res.status(404).json({ ok: false, error: 'Self-paced course not found.' });
      return;
    }
    db.selfPacedCourses = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/ebooks', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 140);
    const description = sanitizeMultilineText(body.description, 600);
    if (title.length < 4 || description.length < 10) {
      res.status(400).json({ ok: false, error: 'Ebook title and description are required.' });
      return;
    }

    const downloadCheck = validateOptionalHttpsUrl(body.downloadUrl);
    const coverCheck = validateOptionalHttpsUrl(body.coverImageUrl);
    if (!downloadCheck.valid || !coverCheck.valid) {
      res.status(400).json({
        ok: false,
        error: 'Ebook download URL and cover URL must start with https://',
      });
      return;
    }

    const categoryRaw = sanitizeText(body.category, 40) as EbookItem['category'];
    const category = VALID_EBOOK_CATEGORIES.includes(categoryRaw)
      ? categoryRaw
      : 'Qaida & Reading';
    const priceRaw = Number(body.priceUsd);
    const priceUsd = Number.isFinite(priceRaw)
      ? Math.max(0, Math.min(500, Math.round(priceRaw)))
      : 12;
    const compareRaw = Number(body.compareAtUsd);
    const compareAtUsd =
      Number.isFinite(compareRaw) && compareRaw > priceUsd
        ? Math.min(600, Math.round(compareRaw))
        : undefined;
    const pagesRaw = Number(body.pagesCount);
    const pagesCount = Number.isFinite(pagesRaw)
      ? Math.max(4, Math.min(1200, Math.round(pagesRaw)))
      : 48;

    const highlights = Array.isArray(body.highlights)
      ? body.highlights.map((h) => sanitizeText(h, 220)).filter(Boolean).slice(0, 6)
      : [];

    const newEbook: EbookItem = {
      id: `eb-${slugify(title)}-${Date.now().toString(36).slice(-3)}`,
      slug: slugify(title),
      title,
      arabicAccent: sanitizeText(body.arabicAccent, 180) || 'اقْرَأْ بِاسْمِ رَبِّكَ',
      category,
      author: sanitizeText(body.author, 100) || `Muhammad Usman · ${ACADEMY_BRAND_NAME}`,
      pagesCount,
      priceUsd,
      compareAtUsd,
      coverImageUrl: coverCheck.value || undefined,
      downloadUrl: downloadCheck.value,
      description,
      highlights: highlights.length > 0 ? highlights : ['Clear printable PDF guide'],
      samplePreview:
        sanitizeMultilineText(body.samplePreview, 600) ||
        'Formatted for tablet, desktop, and home printing.',
    };

    const db = readDatabase();
    db.ebooks.unshift(newEbook);
    writeDatabase(db);
    res.status(201).json({ ok: true, ebook: newEbook });
  });

  app.put('/api/admin/ebooks/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    const index = db.ebooks.findIndex((e) => e.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Ebook not found.' });
      return;
    }

    const existing = db.ebooks[index];
    const body = (req.body ?? {}) as Record<string, unknown>;
    const downloadCheck = validateOptionalHttpsUrl(body.downloadUrl);
    const coverCheck = validateOptionalHttpsUrl(body.coverImageUrl);
    if (!downloadCheck.valid || !coverCheck.valid) {
      res.status(400).json({
        ok: false,
        error: 'Ebook download URL and cover URL must start with https://',
      });
      return;
    }

    const categoryRaw = sanitizeText(body.category, 40) as EbookItem['category'];
    const category = VALID_EBOOK_CATEGORIES.includes(categoryRaw)
      ? categoryRaw
      : existing.category;
    const priceRaw = Number(body.priceUsd);
    const priceUsd = Number.isFinite(priceRaw)
      ? Math.max(0, Math.min(500, Math.round(priceRaw)))
      : existing.priceUsd;
    const compareRaw = Number(body.compareAtUsd);
    const compareAtUsd =
      Number.isFinite(compareRaw) && compareRaw > priceUsd
        ? Math.min(600, Math.round(compareRaw))
        : undefined;
    const pagesRaw = Number(body.pagesCount);
    const pagesCount = Number.isFinite(pagesRaw)
      ? Math.max(4, Math.min(1200, Math.round(pagesRaw)))
      : existing.pagesCount;

    const updated: EbookItem = {
      ...existing,
      title: sanitizeText(body.title, 140) || existing.title,
      arabicAccent: sanitizeText(body.arabicAccent, 180) || existing.arabicAccent,
      category,
      author: sanitizeText(body.author, 100) || existing.author,
      pagesCount,
      priceUsd,
      compareAtUsd,
      coverImageUrl:
        typeof body.coverImageUrl === 'string'
          ? coverCheck.value || undefined
          : existing.coverImageUrl,
      downloadUrl:
        typeof body.downloadUrl === 'string' ? downloadCheck.value : existing.downloadUrl,
      description: sanitizeMultilineText(body.description, 600) || existing.description,
      highlights: Array.isArray(body.highlights)
        ? body.highlights.map((h) => sanitizeText(h, 220)).filter(Boolean).slice(0, 6)
        : existing.highlights,
      samplePreview:
        sanitizeMultilineText(body.samplePreview, 600) || existing.samplePreview,
    };

    db.ebooks[index] = updated;
    writeDatabase(db);
    res.json({ ok: true, ebook: updated });
  });

  app.delete('/api/admin/ebooks/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    const next = db.ebooks.filter((e) => e.id !== id);
    if (next.length === db.ebooks.length) {
      res.status(404).json({ ok: false, error: 'Ebook not found.' });
      return;
    }
    db.ebooks = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/videos', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 160);
    const urlCheck = validateOptionalHttpsUrl(body.youtubeUrl);
    if (title.length < 4 || !urlCheck.valid || !urlCheck.value) {
      res.status(400).json({
        ok: false,
        error: 'Video title and a valid https:// YouTube URL are required.',
      });
      return;
    }

    const categoryRaw = sanitizeText(body.category, 40) as AcademyVideo['category'];
    const category = VALID_VIDEO_CATEGORIES.includes(categoryRaw)
      ? categoryRaw
      : 'Tajweed & Qaida';

    const newVideo: AcademyVideo = {
      id: `vid-${slugify(title)}-${Date.now().toString(36).slice(-3)}`,
      title,
      category,
      youtubeUrl: urlCheck.value,
      duration: sanitizeText(body.duration, 24) || '10:00',
      publishedLabel: sanitizeText(body.publishedLabel, 60) || `${ACADEMY_BRAND_NAME} YouTube`,
      description:
        sanitizeMultilineText(body.description, 500) ||
        'Structured Islamic & Quranic educational lesson.',
    };

    const db = readDatabase();
    db.videos.unshift(newVideo);
    writeDatabase(db);
    res.status(201).json({ ok: true, video: newVideo });
  });

  app.delete('/api/admin/videos/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    const next = db.videos.filter((v) => v.id !== id);
    if (next.length === db.videos.length) {
      res.status(404).json({ ok: false, error: 'Video not found.' });
      return;
    }
    db.videos = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  app.patch('/api/admin/payments/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const statusRaw = sanitizeText(req.body?.status, 40) as PaymentRecordStatus;
    if (!VALID_PAYMENT_STATUSES.includes(statusRaw)) {
      res.status(400).json({ ok: false, error: 'Invalid payment status.' });
      return;
    }

    const db = readDatabase();
    const index = db.payments.findIndex((p) => p.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Payment record not found.' });
      return;
    }

    const updated: PaymentRecord = {
      ...db.payments[index],
      status: statusRaw,
      updatedAt: new Date().toISOString(),
    };
    db.payments[index] = updated;

    if (statusRaw === 'Paid · Verified') {
      const prov = provisionBuyerPortalAccountAndFulfill(db, updated);
      const baseAppUrl = resolveServerBaseUrl(req);
      if (
        updated.itemType === 'self-paced-course' ||
        updated.itemType === 'app-subscription' ||
        updated.itemType === 'ebook'
      ) {
        sendPurchaseAccessAndReceiptEmail(updated, {
          user: prov.user,
          tempPassword: prov.tempPassword,
          isNewAccount: prov.isNewAccount,
          baseAppUrl,
        }).catch(() => {});
      } else {
        sendPaymentReceiptEmail(updated);
      }
    }

    writeDatabase(db);
    res.json({ ok: true, payment: updated });
  });

  app.delete('/api/admin/payments/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const next = db.payments.filter((p) => p.id !== id);
    if (next.length === db.payments.length) {
      res.status(404).json({ ok: false, error: 'Payment record not found.' });
      return;
    }
    db.payments = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // ADMIN USER, SCHEDULE & LESSON LOG MASTER CONTROL
  // -------------------------------------------------------------------------
  app.post('/api/admin/users', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const role = sanitizeText(body.role, 20) as PortalRole;
    const fullName = sanitizeText(body.fullName, 100);
    const email = sanitizeText(body.email, 160).toLowerCase();
    const phone = sanitizeText(body.phone, 40);
    const country = sanitizeText(body.country, 80);
    const timezone = sanitizeText(body.timezone, 80);
    const combinedLabel =
      country && timezone
        ? `${country} · ${timezone}`
        : sanitizeText(body.countryOrTimezone, 120) || country || timezone;
    const password = typeof body.password === 'string' ? body.password : '';

    if (!VALID_PORTAL_ROLES.includes(role)) {
      res.status(400).json({ ok: false, error: 'Invalid portal role selected.' });
      return;
    }
    if (fullName.length < 2) {
      res.status(400).json({ ok: false, error: 'Full name is required.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ ok: false, error: 'A valid email address is required.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'Portal password must be between 6 and 128 characters.',
      });
      return;
    }

    const meetingCheck = validateOptionalHttpsUrl(body.defaultMeetingLink);
    if (!meetingCheck.valid) {
      res.status(400).json({
        ok: false,
        error: 'Classroom meeting link must be a valid https:// URL.',
      });
      return;
    }

    const db = readDatabase();
    if (db.portalUsers.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({
        ok: false,
        error: 'An account with this email address already exists.',
      });
      return;
    }

    const cred = hashPassword(password);
    const nowIso = new Date().toISOString();

    const assignedTeacherIdRaw = sanitizeText(body.assignedTeacherId, 80);
    const assignedTeacherUser = db.portalUsers.find(
      (u) => u.id === assignedTeacherIdRaw && u.role === 'teacher'
    );
    const assignedTeacherExists = Boolean(assignedTeacherUser);
    const assignedCoordIdRaw = sanitizeText(body.assignedCoordinatorId, 80);
    const resolvedCoordId =
      assignedCoordIdRaw ||
      (role === 'student' && assignedTeacherUser?.assignedCoordinatorId
        ? assignedTeacherUser.assignedCoordinatorId
        : '');
    const assignedCoordExists = db.portalUsers.some(
      (u) => u.id === resolvedCoordId && u.role === 'coordinator'
    );
    const assignedMgrIdRaw = sanitizeText(body.assignedManagerId, 80);
    const assignedMgrExists = db.portalUsers.some(
      (u) => u.id === assignedMgrIdRaw && u.role === 'manager'
    );
    const customPermissions =
      role === 'manager' || role === 'coordinator' || role === 'accountant'
        ? sanitizeCustomPermissions(body.customPermissions)
        : undefined;

    const linkedIdsRaw = Array.isArray(body.linkedStudentIds)
      ? body.linkedStudentIds.map((id) => sanitizeText(id, 80))
      : [];
    const validLinkedIds = linkedIdsRaw.filter((id) =>
      db.portalUsers.some((u) => u.id === id && u.role === 'student')
    );

    const tuitionStatusRaw = sanitizeText(body.tuitionStatus, 30) as TuitionBillingStatus;
    const tuitionStatus: TuitionBillingStatus = VALID_TUITION_STATUSES.includes(
      tuitionStatusRaw
    )
      ? tuitionStatusRaw
      : 'Trial Active';

    const meritNum = Number(body.meritPoints);
    const meritPoints = Number.isFinite(meritNum)
      ? Math.max(0, Math.min(10000, Math.round(meritNum)))
      : 0;

    const classDurationRaw = Number(body.classDurationMinutes);
    const classDurationMinutes: 30 | 40 | 60 =
      classDurationRaw === 40 || classDurationRaw === 60 ? classDurationRaw : 30;
    const tuitionCurrency = sanitizeText(body.tuitionCurrency, 10).toUpperCase() || 'USD';
    const customFeeLocalRaw = Number(body.customMonthlyFeeLocal);
    const customMonthlyFeeLocal =
      role === 'student' && Number.isFinite(customFeeLocalRaw) && customFeeLocalRaw > 0
        ? Math.round(customFeeLocalRaw * 100) / 100
        : undefined;
    const customFeeRaw = Number(body.customMonthlyFeeUsd);
    const customMonthlyFeeUsd =
      role === 'student'
        ? Number.isFinite(customFeeRaw) && customFeeRaw > 0 && customFeeRaw <= 5000
          ? Math.round(customFeeRaw)
          : customMonthlyFeeLocal !== undefined
            ? convertLocalToUsd(customMonthlyFeeLocal, tuitionCurrency)
            : undefined
        : undefined;
    const applySiblingDiscount =
      role === 'student' || role === 'parent' ? Boolean(body.applySiblingDiscount) : undefined;
    const alsoEnrolledAsStudent =
      role === 'parent' ? Boolean(body.alsoEnrolledAsStudent) : undefined;
    const isAdultStudent =
      role === 'student'
        ? Boolean(body.isAdultStudent)
        : role === 'parent' && alsoEnrolledAsStudent
          ? true
          : undefined;
    const canHaveStudentProps = role === 'student' || (role === 'parent' && Boolean(alsoEnrolledAsStudent));

    const validSelfPacedIds = Array.isArray(body.enrolledSelfPacedIds)
      ? body.enrolledSelfPacedIds
          .map((cid) => sanitizeText(cid, 100))
          .filter((cid) => db.selfPacedCourses.some((c) => c.id === cid))
      : [];

    const validInteractiveIds = Array.isArray(body.enrolledInteractiveCourseIds)
      ? body.enrolledInteractiveCourseIds
          .map((cid) => sanitizeText(cid, 100))
          .filter((cid) => db.interactiveCourses.some((c) => c.id === cid))
      : [];

    const rawAppPlan = sanitizeText(body.appSubscriptionPlan, 20);
    const appSubscriptionPlan: 'none' | 'monthly' | 'yearly' =
      rawAppPlan === 'monthly' || rawAppPlan === 'yearly'
        ? rawAppPlan
        : validInteractiveIds.length > 0
          ? 'yearly'
          : 'none';

    const hourlyRateRaw = Number(body.hourlyRatePkr);
    const hourlyRatePkr =
      role === 'teacher'
        ? Number.isFinite(hourlyRateRaw) && hourlyRateRaw >= 0
          ? Math.min(50000, Math.round(hourlyRateRaw))
          : 1000
        : undefined;

    const rawStudentStatus = sanitizeText(body.studentStatus, 20);
    const studentStatus: 'active' | 'completed' | 'left' =
      rawStudentStatus === 'completed' || rawStudentStatus === 'left'
        ? rawStudentStatus
        : 'active';

    const enrolledLiveClasses =
      canHaveStudentProps
        ? studentStatus === 'active'
          ? typeof body.enrolledLiveClasses === 'boolean'
            ? body.enrolledLiveClasses
            : true
          : false
        : undefined;

    const matchingLead =
      role === 'student'
        ? db.leads.find((l) => l.email.toLowerCase() === email)
        : undefined;
    const inheritedTrials =
      role === 'student' && tuitionStatus === 'Trial Active' && matchingLead?.trialClasses
        ? matchingLead.trialClasses
        : undefined;

    const newUser: PortalUser = {
      id: crypto.randomUUID(),
      role,
      fullName,
      email,
      phone: phone || undefined,
      country: country || undefined,
      timezone: timezone || undefined,
      countryOrTimezone: combinedLabel || undefined,
      passwordSalt: cred.salt,
      passwordHash: cred.hash,
      visiblePassword: password,
      active: role === 'student' && studentStatus !== 'active' ? false : body.active !== false,
      specialty:
        role === 'teacher'
          ? sanitizeText(body.specialty, 140) || 'Quran Reading & Tajweed'
          : undefined,
      defaultMeetingLink: role === 'teacher' ? meetingCheck.value || undefined : undefined,
      personalMeetingCode: role === 'teacher' ? generatePermanentRoomCode('afq-tch') : undefined,
      allowPersonalMeetingLink:
        role === 'teacher'
          ? typeof body.allowPersonalMeetingLink === 'boolean'
            ? body.allowPersonalMeetingLink
            : true
          : undefined,
      allowScheduleMakeUpShift:
        role === 'teacher' ? Boolean(body.allowScheduleMakeUpShift) : undefined,
      allowEditRegularSchedule:
        role === 'teacher' ? Boolean(body.allowEditRegularSchedule) : undefined,
      teacherWeeklyAvailability:
        role === 'teacher' ? normalizeTeacherAvailability(body.teacherWeeklyAvailability) : undefined,
      hourlyRatePkr,
      enrolledLiveClasses,
      studentStatus: role === 'student' ? studentStatus : undefined,
      statusReason:
        role === 'student' && studentStatus !== 'active'
          ? sanitizeText(body.statusReason, 240) || undefined
          : undefined,
      statusChangedAt:
        role === 'student' && studentStatus !== 'active' ? nowIso : undefined,
      completedCourseTitle:
        role === 'student' && studentStatus === 'completed'
          ? sanitizeText(body.completedCourseTitle, 140) ||
            sanitizeText(body.courseTitle, 120) ||
            undefined
          : undefined,
      courseTitle: canHaveStudentProps
        ? sanitizeText(body.courseTitle, 120) || 'Quran Reading with Tajweed'
        : undefined,
      assignedTeacherId:
        canHaveStudentProps && assignedTeacherExists ? assignedTeacherIdRaw : undefined,
      assignedCoordinatorId:
        (role === 'student' || role === 'teacher') && assignedCoordExists
          ? resolvedCoordId
          : undefined,
      assignedManagerId:
        role === 'coordinator' && assignedMgrExists ? assignedMgrIdRaw : undefined,
      permanentMeetingCode: canHaveStudentProps
        ? matchingLead?.permanentMeetingCode || generatePermanentRoomCode(role === 'parent' ? 'afq-par' : 'afq-stu')
        : undefined,
      currentMilestone: canHaveStudentProps
        ? sanitizeText(body.currentMilestone, 160) || 'Starting Assessment & Qaida'
        : undefined,
      tuitionPlanName:
        role === 'student'
          ? sanitizeText(body.tuitionPlanName, 80) || 'Standard Plan · 3 Days/Week'
          : undefined,
      classDurationMinutes: canHaveStudentProps ? classDurationMinutes : undefined,
      tuitionCurrency: role === 'student' ? tuitionCurrency : undefined,
      customMonthlyFeeLocal,
      customMonthlyFeeUsd,
      hourlyRateLocal:
        role === 'student' && Number.isFinite(Number(body.hourlyRateLocal)) && Number(body.hourlyRateLocal) > 0
          ? Math.round(Number(body.hourlyRateLocal) * 100) / 100
          : undefined,
      hourlyRateUsd:
        role === 'student' && Number.isFinite(Number(body.hourlyRateUsd)) && Number(body.hourlyRateUsd) > 0
          ? Math.round(Number(body.hourlyRateUsd) * 100) / 100
          : role === 'student' && Number.isFinite(Number(body.hourlyRateLocal)) && Number(body.hourlyRateLocal) > 0
            ? convertLocalToUsd(Number(body.hourlyRateLocal), tuitionCurrency)
            : undefined,
      isFlexibleSchedule: role === 'student' ? Boolean(body.isFlexibleSchedule) : undefined,
      applySiblingDiscount,
      isAdultStudent,
      alsoEnrolledAsStudent,
      trialClasses: inheritedTrials,
      tuitionStatus: role === 'student' ? tuitionStatus : undefined,
      meritPoints: role === 'student' ? meritPoints : undefined,
      enrolledSelfPacedIds: canHaveStudentProps ? validSelfPacedIds : undefined,
      enrolledInteractiveCourseIds: canHaveStudentProps ? validInteractiveIds : undefined,
      appSubscriptionPlan: canHaveStudentProps ? appSubscriptionPlan : undefined,
      linkedStudentIds: role === 'parent' ? validLinkedIds : undefined,
      customPermissions,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (matchingLead) {
      if (tuitionStatus !== 'Trial Active') {
        matchingLead.status = 'enrolled';
      }
      db.schedules = db.schedules.map((s) =>
        s.isTrial && s.studentId === `lead-${matchingLead.id}`
          ? { ...s, studentId: newUser.id, active: tuitionStatus === 'Trial Active' }
          : s
      );
    }

    db.portalUsers.unshift(newUser);
    writeDatabase(db);
    sendPortalWelcomeEmail(newUser, password, resolveServerBaseUrl(req)).catch(() => {});
    res.status(201).json({ ok: true, user: sanitizeUserForAdmin(newUser) });
  });

  app.put('/api/admin/users/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const index = db.portalUsers.findIndex((u) => u.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Portal user not found.' });
      return;
    }

    const existing = db.portalUsers[index];
    const body = (req.body ?? {}) as Record<string, unknown>;
    const fullName = sanitizeText(body.fullName, 100) || existing.fullName;
    const email = sanitizeText(body.email, 160).toLowerCase() || existing.email;

    if (!isValidEmail(email)) {
      res.status(400).json({ ok: false, error: 'A valid email address is required.' });
      return;
    }

    if (
      email !== existing.email.toLowerCase() &&
      db.portalUsers.some((u) => u.id !== id && u.email.toLowerCase() === email)
    ) {
      res.status(409).json({
        ok: false,
        error: 'Another account already uses this email address.',
      });
      return;
    }

    const meetingCheck = validateOptionalHttpsUrl(body.defaultMeetingLink);
    if (!meetingCheck.valid) {
      res.status(400).json({
        ok: false,
        error: 'Classroom meeting link must be a valid https:// URL.',
      });
      return;
    }

    let passwordSalt = existing.passwordSalt;
    let passwordHash = existing.passwordHash;
    let visiblePassword = existing.visiblePassword;
    if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
      if (body.newPassword.length < 6 || body.newPassword.length > 128) {
        res.status(400).json({
          ok: false,
          error: 'New password must be between 6 and 128 characters.',
        });
        return;
      }
      const nextCred = hashPassword(body.newPassword);
      passwordSalt = nextCred.salt;
      passwordHash = nextCred.hash;
      visiblePassword = body.newPassword;
    }

    const assignedTeacherIdRaw = sanitizeText(body.assignedTeacherId, 80);
    const assignedTeacherExists = db.portalUsers.some(
      (u) => u.id === assignedTeacherIdRaw && u.role === 'teacher'
    );
    const assignedCoordIdRaw = sanitizeText(body.assignedCoordinatorId, 80);
    const assignedCoordExists = db.portalUsers.some(
      (u) => u.id === assignedCoordIdRaw && u.role === 'coordinator'
    );

    const linkedIdsRaw = Array.isArray(body.linkedStudentIds)
      ? body.linkedStudentIds.map((sid) => sanitizeText(sid, 80))
      : existing.linkedStudentIds || [];
    const validLinkedIds = linkedIdsRaw.filter((sid) =>
      db.portalUsers.some((u) => u.id === sid && u.role === 'student')
    );

    const tuitionStatusRaw = sanitizeText(body.tuitionStatus, 30) as TuitionBillingStatus;
    const tuitionStatus: TuitionBillingStatus = VALID_TUITION_STATUSES.includes(
      tuitionStatusRaw
    )
      ? tuitionStatusRaw
      : existing.tuitionStatus || 'Trial Active';

    const meritPoints =
      existing.role === 'student'
        ? body.meritPoints !== undefined
          ? Math.max(0, Math.min(10000, Math.round(Number(body.meritPoints) || 0)))
          : existing.meritPoints ?? 0
        : existing.meritPoints;

    const validSelfPacedIds =
      existing.role === 'student'
        ? Array.isArray(body.enrolledSelfPacedIds)
          ? body.enrolledSelfPacedIds
              .map((cid) => sanitizeText(cid, 100))
              .filter((cid) => db.selfPacedCourses.some((c) => c.id === cid))
          : existing.enrolledSelfPacedIds
        : existing.enrolledSelfPacedIds;

    const validInteractiveIds =
      existing.role === 'student'
        ? Array.isArray(body.enrolledInteractiveCourseIds)
          ? body.enrolledInteractiveCourseIds
              .map((cid) => sanitizeText(cid, 100))
              .filter((cid) => db.interactiveCourses.some((c) => c.id === cid))
          : existing.enrolledInteractiveCourseIds
        : existing.enrolledInteractiveCourseIds;

    const rawPlanEdit = sanitizeText(body.appSubscriptionPlan, 20);
    const nextAppPlan: 'none' | 'monthly' | 'yearly' | undefined =
      existing.role === 'student'
        ? rawPlanEdit === 'none' || rawPlanEdit === 'monthly' || rawPlanEdit === 'yearly'
          ? rawPlanEdit
          : existing.appSubscriptionPlan
        : existing.appSubscriptionPlan;

    const nextHourlyRatePkr =
      existing.role === 'teacher' && body.hourlyRatePkr !== undefined
        ? Math.max(0, Math.min(50000, Math.round(Number(body.hourlyRatePkr) || 0)))
        : existing.hourlyRatePkr;

    const rawStudentStatusEdit = sanitizeText(body.studentStatus, 20);
    const nextStudentStatus: 'active' | 'completed' | 'left' | undefined =
      existing.role === 'student'
        ? rawStudentStatusEdit === 'active' ||
          rawStudentStatusEdit === 'completed' ||
          rawStudentStatusEdit === 'left'
          ? rawStudentStatusEdit
          : existing.studentStatus || 'active'
        : existing.studentStatus;

    const statusDidChange =
      existing.role === 'student' &&
      nextStudentStatus !== (existing.studentStatus || 'active');

    const nextLiveEnrolled =
      existing.role === 'student'
        ? nextStudentStatus && nextStudentStatus !== 'active'
          ? false
          : statusDidChange && nextStudentStatus === 'active'
            ? true
            : typeof body.enrolledLiveClasses === 'boolean'
              ? body.enrolledLiveClasses
              : existing.enrolledLiveClasses
        : existing.enrolledLiveClasses;

    const nextActiveFlag =
      existing.role === 'student' && statusDidChange
        ? nextStudentStatus === 'active'
        : typeof body.active === 'boolean'
          ? body.active
          : existing.active;

    const nextCountry =
      typeof body.country === 'string'
        ? sanitizeText(body.country, 80) || undefined
        : existing.country;
    const nextTimezone =
      typeof body.timezone === 'string'
        ? sanitizeText(body.timezone, 80) || undefined
        : existing.timezone;
    const nextCombined =
      nextCountry && nextTimezone
        ? `${nextCountry} · ${nextTimezone}`
        : typeof body.countryOrTimezone === 'string'
          ? sanitizeText(body.countryOrTimezone, 120) || existing.countryOrTimezone
          : existing.countryOrTimezone;

    const nextCustomPermissions =
      (existing.role === 'manager' || existing.role === 'coordinator' || existing.role === 'accountant') &&
      body.customPermissions !== undefined
        ? sanitizeCustomPermissions(body.customPermissions)
        : existing.customPermissions;

    const assignedMgrIdRaw = sanitizeText(body.assignedManagerId, 80);
    const assignedMgrExists = db.portalUsers.some(
      (u) => u.id === assignedMgrIdRaw && u.role === 'manager'
    );
    const nextCustomMonthlyFeeUsd =
      existing.role === 'student' && body.customMonthlyFeeUsd !== undefined
        ? Number.isFinite(Number(body.customMonthlyFeeUsd)) && Number(body.customMonthlyFeeUsd) > 0
          ? Math.min(5000, Math.round(Number(body.customMonthlyFeeUsd)))
          : undefined
        : existing.customMonthlyFeeUsd;
    const nextApplySiblingDiscount =
      (existing.role === 'student' || existing.role === 'parent') &&
      typeof body.applySiblingDiscount === 'boolean'
        ? body.applySiblingDiscount
        : existing.applySiblingDiscount;

    const updatedAtIso = new Date().toISOString();

    const nextAlsoEnrolledAsStudent =
      existing.role === 'parent' && typeof body.alsoEnrolledAsStudent === 'boolean'
        ? body.alsoEnrolledAsStudent
        : existing.alsoEnrolledAsStudent;
    const canHaveStudentProps =
      existing.role === 'student' || (existing.role === 'parent' && Boolean(nextAlsoEnrolledAsStudent));

    const updated: PortalUser = {
      ...existing,
      fullName,
      email,
      phone:
        typeof body.phone === 'string'
          ? sanitizeText(body.phone, 40) || undefined
          : existing.phone,
      country: nextCountry,
      timezone: nextTimezone,
      countryOrTimezone: nextCombined,
      active: nextActiveFlag,
      passwordSalt,
      passwordHash,
      visiblePassword,
      specialty:
        existing.role === 'teacher'
          ? sanitizeText(body.specialty, 140) || existing.specialty
          : existing.specialty,
      defaultMeetingLink:
        existing.role === 'teacher'
          ? typeof body.defaultMeetingLink === 'string'
            ? meetingCheck.value || undefined
            : existing.defaultMeetingLink
          : existing.defaultMeetingLink,
      personalMeetingCode:
        existing.role === 'teacher'
          ? existing.personalMeetingCode || generatePermanentRoomCode('afq-tch')
          : existing.personalMeetingCode,
      allowPersonalMeetingLink:
        existing.role === 'teacher' && typeof body.allowPersonalMeetingLink === 'boolean'
          ? body.allowPersonalMeetingLink
          : existing.allowPersonalMeetingLink,
      allowScheduleMakeUpShift:
        existing.role === 'teacher' && typeof body.allowScheduleMakeUpShift === 'boolean'
          ? body.allowScheduleMakeUpShift
          : existing.allowScheduleMakeUpShift,
      allowEditRegularSchedule:
        existing.role === 'teacher' && typeof body.allowEditRegularSchedule === 'boolean'
          ? body.allowEditRegularSchedule
          : existing.allowEditRegularSchedule,
      teacherWeeklyAvailability:
        existing.role === 'teacher' && body.teacherWeeklyAvailability !== undefined
          ? normalizeTeacherAvailability(body.teacherWeeklyAvailability)
          : existing.teacherWeeklyAvailability,
      hourlyRatePkr: nextHourlyRatePkr,
      enrolledLiveClasses: nextLiveEnrolled,
      studentStatus: nextStudentStatus,
      statusReason:
        existing.role === 'student'
          ? nextStudentStatus === 'active' && statusDidChange
            ? undefined
            : typeof body.statusReason === 'string'
              ? sanitizeText(body.statusReason, 240) || undefined
              : existing.statusReason
          : existing.statusReason,
      statusChangedAt:
        existing.role === 'student'
          ? statusDidChange
            ? updatedAtIso
            : existing.statusChangedAt
          : existing.statusChangedAt,
      completedCourseTitle:
        existing.role === 'student'
          ? nextStudentStatus === 'completed'
            ? (typeof body.completedCourseTitle === 'string'
                ? sanitizeText(body.completedCourseTitle, 140)
                : existing.completedCourseTitle) ||
              existing.courseTitle
            : nextStudentStatus === 'active' && statusDidChange
              ? undefined
              : existing.completedCourseTitle
          : existing.completedCourseTitle,
      courseTitle: canHaveStudentProps
        ? sanitizeText(body.courseTitle, 120) || existing.courseTitle || 'Quran Reading with Tajweed'
        : existing.courseTitle,
      assignedTeacherId: canHaveStudentProps
        ? typeof body.assignedTeacherId === 'string'
          ? assignedTeacherExists
            ? assignedTeacherIdRaw
            : undefined
          : existing.assignedTeacherId
        : existing.assignedTeacherId,
      permanentMeetingCode: canHaveStudentProps
        ? existing.permanentMeetingCode || generatePermanentRoomCode(existing.role === 'parent' ? 'afq-par' : 'afq-stu')
        : existing.permanentMeetingCode,
      assignedCoordinatorId:
        existing.role === 'student' || existing.role === 'teacher'
          ? typeof body.assignedCoordinatorId === 'string'
            ? assignedCoordExists
              ? assignedCoordIdRaw
              : undefined
            : existing.assignedCoordinatorId
          : existing.assignedCoordinatorId,
      assignedManagerId:
        existing.role === 'coordinator'
          ? typeof body.assignedManagerId === 'string'
            ? assignedMgrExists
              ? assignedMgrIdRaw
              : undefined
            : existing.assignedManagerId
          : existing.assignedManagerId,
      currentMilestone: canHaveStudentProps
        ? sanitizeText(body.currentMilestone, 160) || existing.currentMilestone
        : existing.currentMilestone,
      tuitionPlanName:
        existing.role === 'student'
          ? sanitizeText(body.tuitionPlanName, 80) || existing.tuitionPlanName
          : existing.tuitionPlanName,
      classDurationMinutes:
        canHaveStudentProps && body.classDurationMinutes !== undefined
          ? (Number(body.classDurationMinutes) === 40 || Number(body.classDurationMinutes) === 60
              ? (Number(body.classDurationMinutes) as 40 | 60)
              : 30)
          : existing.classDurationMinutes,
      tuitionCurrency:
        existing.role === 'student' && typeof body.tuitionCurrency === 'string'
          ? sanitizeText(body.tuitionCurrency, 10).toUpperCase() || existing.tuitionCurrency
          : existing.tuitionCurrency,
      customMonthlyFeeLocal:
        existing.role === 'student' && body.customMonthlyFeeLocal !== undefined
          ? Number.isFinite(Number(body.customMonthlyFeeLocal)) && Number(body.customMonthlyFeeLocal) > 0
            ? Math.round(Number(body.customMonthlyFeeLocal) * 100) / 100
            : undefined
          : existing.customMonthlyFeeLocal,
      customMonthlyFeeUsd:
        existing.role === 'student' && body.customMonthlyFeeLocal !== undefined && !body.customMonthlyFeeUsd
          ? Number.isFinite(Number(body.customMonthlyFeeLocal)) && Number(body.customMonthlyFeeLocal) > 0
            ? convertLocalToUsd(
                Number(body.customMonthlyFeeLocal),
                typeof body.tuitionCurrency === 'string'
                  ? sanitizeText(body.tuitionCurrency, 10).toUpperCase() || 'USD'
                  : existing.tuitionCurrency || 'USD'
              )
            : nextCustomMonthlyFeeUsd
          : nextCustomMonthlyFeeUsd,
      hourlyRateLocal:
        existing.role === 'student' && body.hourlyRateLocal !== undefined
          ? Number.isFinite(Number(body.hourlyRateLocal)) && Number(body.hourlyRateLocal) > 0
            ? Math.round(Number(body.hourlyRateLocal) * 100) / 100
            : undefined
          : existing.hourlyRateLocal,
      hourlyRateUsd:
        existing.role === 'student' && body.hourlyRateUsd !== undefined
          ? Number.isFinite(Number(body.hourlyRateUsd)) && Number(body.hourlyRateUsd) > 0
            ? Math.round(Number(body.hourlyRateUsd) * 100) / 100
            : undefined
          : existing.role === 'student' && body.hourlyRateLocal !== undefined && Number(body.hourlyRateLocal) > 0
            ? convertLocalToUsd(
                Number(body.hourlyRateLocal),
                typeof body.tuitionCurrency === 'string'
                  ? sanitizeText(body.tuitionCurrency, 10).toUpperCase() || 'USD'
                  : existing.tuitionCurrency || 'USD'
              )
            : existing.hourlyRateUsd,
      isFlexibleSchedule:
        existing.role === 'student' && typeof body.isFlexibleSchedule === 'boolean'
          ? body.isFlexibleSchedule
          : existing.isFlexibleSchedule,
      applySiblingDiscount: nextApplySiblingDiscount,
      isAdultStudent:
        existing.role === 'student' && typeof body.isAdultStudent === 'boolean'
          ? body.isAdultStudent
          : existing.role === 'parent' && nextAlsoEnrolledAsStudent
            ? true
            : existing.isAdultStudent,
      alsoEnrolledAsStudent: nextAlsoEnrolledAsStudent,
      trialClasses:
        existing.role === 'student' && tuitionStatus !== 'Trial Active' && existing.trialClasses
          ? existing.trialClasses.map((tc) => ({ ...tc, status: 'Completed' }))
          : existing.trialClasses,
      tuitionStatus: existing.role === 'student' ? tuitionStatus : existing.tuitionStatus,
      meritPoints,
      enrolledSelfPacedIds:
        canHaveStudentProps && Array.isArray(body.enrolledSelfPacedIds)
          ? body.enrolledSelfPacedIds
              .map((cid) => sanitizeText(cid, 100))
              .filter((cid) => db.selfPacedCourses.some((c) => c.id === cid))
          : validSelfPacedIds,
      enrolledInteractiveCourseIds:
        canHaveStudentProps && Array.isArray(body.enrolledInteractiveCourseIds)
          ? body.enrolledInteractiveCourseIds
              .map((cid) => sanitizeText(cid, 100))
              .filter((cid) => db.interactiveCourses.some((c) => c.id === cid))
          : validInteractiveIds,
      appSubscriptionPlan:
        existing.role === 'parent' && nextAlsoEnrolledAsStudent
          ? rawPlanEdit === 'none' || rawPlanEdit === 'monthly' || rawPlanEdit === 'yearly'
            ? rawPlanEdit
            : existing.appSubscriptionPlan || 'none'
          : nextAppPlan,
      linkedStudentIds:
        existing.role === 'parent' ? validLinkedIds : existing.linkedStudentIds,
      customPermissions: nextCustomPermissions,
      updatedAt: updatedAtIso,
    };

    if (existing.role === 'student' && tuitionStatus !== 'Trial Active') {
      db.schedules = db.schedules.map((s) =>
        s.isTrial && s.studentId === id ? { ...s, active: false } : s
      );
    }

    db.portalUsers[index] = updated;

    // Keep schedule teacher assignment & names synchronized when teacher changes
    db.schedules = db.schedules.map((sch) => {
      if (sch.studentId === id && existing.role === 'student') {
        const nextTch =
          updated.assignedTeacherId && updated.assignedTeacherId !== sch.teacherId
            ? db.portalUsers.find((t) => t.id === updated.assignedTeacherId && t.role === 'teacher')
            : undefined;
        return {
          ...sch,
          studentName: updated.fullName,
          teacherId: nextTch ? nextTch.id : sch.teacherId,
          teacherName: nextTch ? nextTch.fullName : sch.teacherName,
          active:
            nextStudentStatus && nextStudentStatus !== 'active' ? false : sch.active,
        };
      }
      return {
        ...sch,
        teacherName: sch.teacherId === id ? updated.fullName : sch.teacherName,
      };
    });

    writeDatabase(db);
    res.json({ ok: true, user: sanitizeUserForAdmin(updated) });
  });

  app.put('/api/admin/teachers/:id/salary-rate', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const rateRaw = Number(req.body?.hourlyRatePkr);
    if (!Number.isFinite(rateRaw) || rateRaw < 0 || rateRaw > 50000) {
      res.status(400).json({ ok: false, error: 'Hourly rate (PKR) must be between 0 and 50,000.' });
      return;
    }
    const db = readDatabase();
    const idx = db.portalUsers.findIndex((u) => u.id === id && u.role === 'teacher');
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Teacher account not found.' });
      return;
    }
    db.portalUsers[idx] = {
      ...db.portalUsers[idx],
      hourlyRatePkr: Math.round(rateRaw),
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json({ ok: true, user: sanitizeUserForAdmin(db.portalUsers[idx]) });
  });

  app.put('/api/admin/teachers/:id/availability', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const index = db.portalUsers.findIndex((u) => u.id === id && u.role === 'teacher');
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Teacher account not found.' });
      return;
    }
    const normalized = normalizeTeacherAvailability(req.body?.availability) || {};
    db.portalUsers[index] = {
      ...db.portalUsers[index],
      teacherWeeklyAvailability: normalized,
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json({ ok: true, user: sanitizeUserForAdmin(db.portalUsers[index]) });
  });

  app.delete('/api/admin/users/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const target = db.portalUsers.find((u) => u.id === id);
    if (!target) {
      res.status(404).json({ ok: false, error: 'Portal user not found.' });
      return;
    }

    db.portalUsers = db.portalUsers
      .filter((u) => u.id !== id)
      .map((u) => ({
        ...u,
        assignedTeacherId:
          u.assignedTeacherId === id ? undefined : u.assignedTeacherId,
        assignedCoordinatorId:
          u.assignedCoordinatorId === id ? undefined : u.assignedCoordinatorId,
        linkedStudentIds: u.linkedStudentIds
          ? u.linkedStudentIds.filter((sid) => sid !== id)
          : u.linkedStudentIds,
      }));

    db.schedules = db.schedules.filter(
      (s) => s.studentId !== id && s.teacherId !== id
    );

    writeDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/schedules', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const teacherId = sanitizeText(body.teacherId, 80);
    const timeSlot = sanitizeText(body.timeSlot, 60);
    const timezoneLabel = sanitizeText(body.timezoneLabel, 60) || 'USA EST';
    const courseTitle = sanitizeText(body.courseTitle, 120);
    const durationRaw = Number(body.durationMinutes);
    const durationMinutes: 30 | 40 | 60 =
      durationRaw === 40 || durationRaw === 60 ? durationRaw : 30;

    const daysOfWeek = Array.isArray(body.daysOfWeek)
      ? body.daysOfWeek
          .map((d) => sanitizeText(d, 10))
          .filter((d) => VALID_DAYS_OF_WEEK.includes(d))
      : [];

    const meetingCheck = validateOptionalHttpsUrl(body.meetingLink);
    if (!meetingCheck.valid) {
      res.status(400).json({
        ok: false,
        error: 'Classroom meeting link must be a valid https:// URL.',
      });
      return;
    }

    const db = readDatabase();
    const student = db.portalUsers.find(
      (u) => u.id === studentId && u.role === 'student'
    );
    const teacher = db.portalUsers.find(
      (u) => u.id === teacherId && u.role === 'teacher'
    );

    if (!student || !teacher) {
      res.status(400).json({
        ok: false,
        error: 'Both a valid Student account and Teacher account are required.',
      });
      return;
    }
    if (daysOfWeek.length === 0 || !timeSlot) {
      res.status(400).json({
        ok: false,
        error: 'Please select at least one day of the week and enter a class time.',
      });
      return;
    }

    if (body.active !== false) {
      const conflict = hasTeacherSlotConflict(db, teacher.id, daysOfWeek, timeSlot);
      if (conflict) {
        res.status(409).json({
          ok: false,
          error: `1-on-1 Slot Conflict: ${teacher.fullName} already has ${conflict.studentName} scheduled on ${conflict.daysOfWeek.join(', ')} at ${conflict.timeSlot}. Please pick another time slot or day.`,
        });
        return;
      }
    }

    // Automatically link student to assigned teacher if not yet assigned
    if (!student.assignedTeacherId) {
      student.assignedTeacherId = teacher.id;
      student.updatedAt = new Date().toISOString();
    }

    const nowIso = new Date().toISOString();
    const newSchedule: ClassSchedule = {
      id: crypto.randomUUID(),
      studentId: student.id,
      studentName: student.fullName,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      courseTitle:
        courseTitle || student.courseTitle || 'Quran Reading with Tajweed',
      daysOfWeek,
      timeSlot,
      timezoneLabel,
      teacherTimezoneLabel:
        sanitizeText(body.teacherTimezoneLabel, 60) ||
        teacher.timezone ||
        'Asia/Karachi (PKT UTC+05:00)',
      durationMinutes,
      meetingLink:
        meetingCheck.value ||
        (student.permanentMeetingCode ? `#classroom/${student.permanentMeetingCode}` : '') ||
        teacher.defaultMeetingLink ||
        '',
      active: body.active !== false,
      isTrial: Boolean(body.isTrial),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.schedules.unshift(newSchedule);
    if (!newSchedule.isTrial) {
      db.schedules = db.schedules.map((s) =>
        s.id !== newSchedule.id && s.isTrial && s.studentId === student.id
          ? { ...s, active: false }
          : s
      );
      if (student.trialClasses) {
        student.trialClasses = student.trialClasses.map((tc) => ({ ...tc, status: 'Completed' }));
      }
      if (student.tuitionStatus === 'Trial Active') {
        student.tuitionStatus = 'Active · Paid';
      }
      student.updatedAt = nowIso;
    }
    writeDatabase(db);
    res.status(201).json({ ok: true, schedule: newSchedule });
  });

  // Admin Attendance Matrix Cell Update (Daily / Monthly / Yearly — Scheduled Days Only!)
  app.post('/api/admin/attendance/cell', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const date = sanitizeText(body.date, 20);
    const statusRaw = sanitizeText(body.attendance, 20);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ ok: false, error: 'Valid YYYY-MM-DD date is required.' });
      return;
    }
    const db = readDatabase();
    const student = db.portalUsers.find((u) => u.id === studentId && u.role === 'student');
    if (!student) {
      res.status(404).json({ ok: false, error: 'Student not found.' });
      return;
    }

    if (statusRaw === 'Present' || statusRaw === 'Late' || statusRaw === 'Absent' || statusRaw === 'Clear') {
      res.status(403).json({
        ok: false,
        error:
          'Student Present, Late, and Absent attendance is 100% automatic from Live Virtual Classroom joins and cannot be manually changed.',
      });
      return;
    }

    const validAttendance: AttendanceStatus[] = ['Make-Up'];
    if (!validAttendance.includes(statusRaw as AttendanceStatus)) {
      res.status(400).json({ ok: false, error: 'Only Make-Up markers can be added here; Present/Late/Absent record automatically.' });
      return;
    }

    const weekday = parseIsoWeekdayShort(date);
    const matchingSchedule = db.schedules.find(
      (s) =>
        s.studentId === studentId &&
        s.active &&
        !s.isTrial &&
        s.daysOfWeek.some((d) => d.trim().toLowerCase().startsWith(weekday.toLowerCase()))
    );
    const matchingMakeUp = db.makeUpClasses.find(
      (m) => m.studentId === studentId && m.makeUpDate === date && m.status !== 'Cancelled'
    );
    if (!matchingSchedule && !matchingMakeUp) {
      res.status(400).json({
        ok: false,
        error: `${student.fullName} does not have a scheduled class on ${weekday} (${date}). Unscheduled days cannot be marked.`,
      });
      return;
    }

    const teacherId =
      matchingSchedule?.teacherId || matchingMakeUp?.teacherId || student.assignedTeacherId || '';
    const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
    const existingIdx = db.lessonLogs.findIndex(
      (l) => l.studentId === studentId && l.date === date
    );
    const nowIso = new Date().toISOString();
    const record: LessonLog =
      existingIdx >= 0
        ? {
            ...db.lessonLogs[existingIdx],
            attendance: statusRaw as AttendanceStatus,
            lessonCovered:
              sanitizeText(body.lessonCovered, 200) ||
              db.lessonLogs[existingIdx].lessonCovered,
            teacherNotes:
              sanitizeText(body.teacherNotes, 300) ||
              db.lessonLogs[existingIdx].teacherNotes,
          }
        : {
            id: crypto.randomUUID(),
            studentId: student.id,
            studentName: student.fullName,
            teacherId: teacher?.id || 'admin',
            teacherName: teacher?.fullName || 'Assigned Teacher',
            date,
            attendance: statusRaw as AttendanceStatus,
            lessonCovered:
              sanitizeText(body.lessonCovered, 200) ||
              student.currentMilestone ||
              student.courseTitle ||
              'Scheduled 1-on-1 Lesson',
            homework: 'Continue scheduled practice',
            teacherNotes: sanitizeText(body.teacherNotes, 300) || 'Recorded via Attendance Register',
            tajweedRating: 4,
            homeworkCompleted: false,
            createdAt: nowIso,
          };

    if (existingIdx >= 0) {
      db.lessonLogs[existingIdx] = record;
    } else {
      db.lessonLogs.unshift(record);
    }
    writeDatabase(db);
    res.json({ ok: true, log: record });
  });

  app.put('/api/admin/schedules/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const index = db.schedules.findIndex((s) => s.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Class schedule not found.' });
      return;
    }

    const existing = db.schedules[index];
    const body = (req.body ?? {}) as Record<string, unknown>;
    const meetingCheck = validateOptionalHttpsUrl(body.meetingLink);
    if (!meetingCheck.valid) {
      res.status(400).json({
        ok: false,
        error: 'Classroom meeting link must be a valid https:// URL.',
      });
      return;
    }

    const studentId = sanitizeText(body.studentId, 80) || existing.studentId;
    const teacherId = sanitizeText(body.teacherId, 80) || existing.teacherId;
    const student = db.portalUsers.find(
      (u) => u.id === studentId && u.role === 'student'
    );
    const teacher = db.portalUsers.find(
      (u) => u.id === teacherId && u.role === 'teacher'
    );

    if (!student || !teacher) {
      res.status(400).json({
        ok: false,
        error: 'Selected student or teacher account is invalid.',
      });
      return;
    }

    const daysOfWeek = Array.isArray(body.daysOfWeek)
      ? body.daysOfWeek
          .map((d) => sanitizeText(d, 10))
          .filter((d) => VALID_DAYS_OF_WEEK.includes(d))
      : existing.daysOfWeek;
    if (daysOfWeek.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'Please select at least one day of the week.',
      });
      return;
    }

    const nextActive = typeof body.active === 'boolean' ? body.active : existing.active;
    const nextTimeSlot = sanitizeText(body.timeSlot, 60) || existing.timeSlot;
    if (nextActive) {
      const conflict = hasTeacherSlotConflict(db, teacher.id, daysOfWeek, nextTimeSlot, id);
      if (conflict) {
        res.status(409).json({
          ok: false,
          error: `1-on-1 Slot Conflict: ${teacher.fullName} already has ${conflict.studentName} on ${conflict.daysOfWeek.join(', ')} at ${conflict.timeSlot}.`,
        });
        return;
      }
    }

    const durationRaw = Number(body.durationMinutes);
    const durationMinutes: 30 | 40 | 60 =
      durationRaw === 30 || durationRaw === 40 || durationRaw === 60
        ? durationRaw
        : existing.durationMinutes;

    const updated: ClassSchedule = {
      ...existing,
      studentId: student.id,
      studentName: student.fullName,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      courseTitle: sanitizeText(body.courseTitle, 120) || existing.courseTitle,
      daysOfWeek,
      timeSlot: nextTimeSlot,
      timezoneLabel: sanitizeText(body.timezoneLabel, 60) || existing.timezoneLabel,
      teacherTimezoneLabel:
        sanitizeText(body.teacherTimezoneLabel, 60) ||
        teacher.timezone ||
        existing.teacherTimezoneLabel,
      durationMinutes,
      meetingLink:
        typeof body.meetingLink === 'string'
          ? meetingCheck.value
          : existing.meetingLink,
      active: nextActive,
      isTrial: typeof body.isTrial === 'boolean' ? body.isTrial : existing.isTrial,
      updatedAt: new Date().toISOString(),
    };

    db.schedules[index] = updated;
    writeDatabase(db);
    res.json({ ok: true, schedule: updated });
  });

  app.delete('/api/admin/schedules/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const next = db.schedules.filter((s) => s.id !== id);
    if (next.length === db.schedules.length) {
      res.status(404).json({ ok: false, error: 'Class schedule not found.' });
      return;
    }
    db.schedules = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  app.delete('/api/admin/lesson-logs/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const next = db.lessonLogs.filter((l) => l.id !== id);
    if (next.length === db.lessonLogs.length) {
      res.status(404).json({ ok: false, error: 'Lesson log not found.' });
      return;
    }
    db.lessonLogs = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // ADMIN INVOICES GENERATOR & DISPATCH
  // -------------------------------------------------------------------------
  app.post('/api/admin/invoices', requireAdmin, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const db = readDatabase();
    const student = db.portalUsers.find((u) => u.id === studentId && u.role === 'student');
    if (!student) {
      res.status(400).json({ ok: false, error: 'Please select a valid student.' });
      return;
    }

    const billToSelf = Boolean(body.billToSelf);
    const linkedParent = billToSelf
      ? undefined
      : db.portalUsers.find(
          (u) => u.role === 'parent' && u.linkedStudentIds?.includes(student.id)
        );
    const recipientName =
      sanitizeText(body.recipientName, 100) ||
      (billToSelf ? student.fullName : linkedParent?.fullName || student.fullName);
    const recipientEmail =
      sanitizeText(body.recipientEmail, 160).toLowerCase() ||
      (billToSelf ? student.email : linkedParent?.email || student.email);
    if (!isValidEmail(recipientEmail)) {
      res.status(400).json({ ok: false, error: 'A valid recipient email is required.' });
      return;
    }

    const billingMode: 'package' | 'hourly' =
      body.billingMode === 'hourly' ? 'hourly' : 'package';
    const hourlyRateUsd =
      billingMode === 'hourly' && Number.isFinite(Number(body.hourlyRateUsd))
        ? Math.max(1, Math.min(500, Math.round(Number(body.hourlyRateUsd))))
        : undefined;
    const billedHours =
      billingMode === 'hourly' && Number.isFinite(Number(body.billedHours))
        ? Math.max(0.5, Math.min(500, Number(body.billedHours)))
        : undefined;

    const currency =
      sanitizeText(body.currency, 10).toUpperCase() ||
      (student.tuitionCurrency || 'USD').toUpperCase();
    const rawLineItems = Array.isArray(body.lineItems) ? body.lineItems : [];
    const lineItems: InvoiceLineItem[] = rawLineItems
      .map((item): InvoiceLineItem | null => {
        if (!item || typeof item !== 'object') return null;
        const row = item as Record<string, unknown>;
        const desc = sanitizeText(row.description, 160);
        const period = sanitizeText(row.period, 60);
        const mk = sanitizeText(row.monthKey, 10);
        const amtUsdRaw = Number(row.amountUsd);
        const amtLocalRaw = Number(row.amountLocal);
        const amountLocal =
          Number.isFinite(amtLocalRaw) && amtLocalRaw > 0
            ? Math.round(amtLocalRaw * 100) / 100
            : undefined;
        const amountUsd =
          Number.isFinite(amtUsdRaw) && amtUsdRaw > 0
            ? Math.max(1, Math.round(amtUsdRaw))
            : amountLocal !== undefined
              ? convertLocalToUsd(amountLocal, currency)
              : 0;
        if (!desc || amountUsd <= 0) return null;
        const hoursBilled =
          Number.isFinite(Number(row.hoursBilled)) && Number(row.hoursBilled) > 0
            ? Math.round(Number(row.hoursBilled) * 100) / 100
            : undefined;
        const attendedCount = Number.isFinite(Number(row.attendedCount))
          ? Math.max(0, Math.round(Number(row.attendedCount)))
          : undefined;
        const scheduledCount = Number.isFinite(Number(row.scheduledCount))
          ? Math.max(0, Math.round(Number(row.scheduledCount)))
          : undefined;
        return {
          description: desc,
          period: period || mk || 'Monthly',
          monthKey: /^\d{4}-(0[1-9]|1[0-2])$/.test(mk) ? mk : undefined,
          amountUsd,
          amountLocal,
          hoursBilled,
          attendedCount,
          scheduledCount,
        };
      })
      .filter((x): x is InvoiceLineItem => x !== null)
      .slice(0, 24);

    const includedMonthKeys = Array.isArray(body.includedMonthKeys)
      ? Array.from(
          new Set(
            body.includedMonthKeys
              .map((m) => sanitizeText(m, 10))
              .filter((m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m))
          )
        )
      : lineItems.map((l) => l.monthKey).filter((m): m is string => Boolean(m));

    const amountRaw = Number(body.amountUsd);
    const amountLocalRaw = Number(body.amountLocal);
    const computedLocalFromLines =
      lineItems.length > 0
        ? lineItems.reduce(
            (s, li) => s + (typeof li.amountLocal === 'number' && li.amountLocal > 0 ? li.amountLocal : li.amountUsd),
            0
          )
        : 0;
    const amountLocal =
      Number.isFinite(amountLocalRaw) && amountLocalRaw > 0
        ? Math.round(amountLocalRaw * 100) / 100
        : computedLocalFromLines > 0
          ? Math.round(computedLocalFromLines * 100) / 100
          : undefined;

    const computedFromLines =
      lineItems.length > 0 ? lineItems.reduce((s, li) => s + li.amountUsd, 0) : 0;
    const computedFromHourly =
      billingMode === 'hourly' && hourlyRateUsd && billedHours
        ? Math.round(hourlyRateUsd * billedHours)
        : 0;
    const amountUsd =
      computedFromLines > 0
        ? computedFromLines
        : computedFromHourly > 0
          ? computedFromHourly
          : Number.isFinite(amountRaw) && amountRaw > 0
            ? Math.max(1, Math.min(25000, Math.round(amountRaw)))
            : amountLocal !== undefined
              ? convertLocalToUsd(amountLocal, currency)
              : resolveStudentMonthlyUsd(db, student);
    const discountRaw = Number(body.discountPercent);
    const discountPercent = Number.isFinite(discountRaw)
      ? Math.max(0, Math.min(80, Math.round(discountRaw)))
      : 0;
    const finalAmountUsd = Math.max(
      1,
      Math.round(amountUsd * (1 - discountPercent / 100))
    );

    const finalAmountLocalRaw = Number(body.finalAmountLocal);
    const finalAmountLocal =
      Number.isFinite(finalAmountLocalRaw) && finalAmountLocalRaw > 0
        ? Math.round(finalAmountLocalRaw * 100) / 100
        : amountLocal !== undefined
          ? Math.round(amountLocal * (1 - discountPercent / 100) * 100) / 100
          : undefined;
    const attendanceBilled = Boolean(body.attendanceBilled);
    const attendedClassesCount = Number.isFinite(Number(body.attendedClassesCount))
      ? Math.max(0, Math.round(Number(body.attendedClassesCount)))
      : undefined;
    const scheduledClassesCount = Number.isFinite(Number(body.scheduledClassesCount))
      ? Math.max(0, Math.round(Number(body.scheduledClassesCount)))
      : undefined;
    const perClassRateUsd = Number.isFinite(Number(body.perClassRateUsd))
      ? Math.round(Number(body.perClassRateUsd) * 100) / 100
      : undefined;

    const planOrTitle =
      sanitizeText(body.planOrTitle, 140) ||
      (billingMode === 'hourly' && hourlyRateUsd && billedHours
        ? `Hourly Tuition (${billedHours} hrs @ $${hourlyRateUsd}/hr)`
        : student.tuitionPlanName || 'Monthly 1-on-1 Quran Tuition');
    const billingMonth =
      sanitizeText(body.billingMonth, 80) ||
      new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const dueDate =
      sanitizeText(body.dueDate, 30) ||
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const notes = sanitizeMultilineText(body.notes, 600);
    const sendNow = Boolean(body.sendNow);

    const nowIso = new Date().toISOString();
    const invoiceNumber = `INV-${new Date().getFullYear()}${String(
      new Date().getMonth() + 1
    ).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newInvoice: InvoiceRecord = {
      id: crypto.randomUUID(),
      invoiceNumber,
      studentId: student.id,
      studentName: student.fullName,
      parentId: linkedParent?.id,
      recipientName,
      recipientEmail,
      recipientPhone:
        sanitizeText(body.recipientPhone, 40) ||
        (billToSelf ? student.phone : linkedParent?.phone || student.phone),
      planOrTitle,
      billingMonth,
      amountUsd,
      discountPercent,
      finalAmountUsd,
      currency,
      amountLocal,
      finalAmountLocal,
      attendanceBilled,
      attendedClassesCount,
      scheduledClassesCount,
      perClassRateUsd,
      dueDate,
      notes,
      status: sendNow ? 'Sent · Due' : 'Draft',
      billingMode,
      hourlyRateUsd,
      billedHours,
      billToSelf,
      includedMonthKeys: includedMonthKeys.length > 0 ? includedMonthKeys : undefined,
      lineItems: lineItems.length > 0 ? lineItems : undefined,
      sentAt: sendNow ? nowIso : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.invoices.unshift(newInvoice);
    writeDatabase(db);

    let emailSent = false;
    if (sendNow) {
      const displayTotal = formatCurrencyAmount(
        currency !== 'USD' && finalAmountLocal ? finalAmountLocal : finalAmountUsd,
        currency
      );
      const reqBaseUrl =
        process.env.APP_URL?.trim().replace(/\/$/, '') ||
        `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
      const invoicePayLink = `${reqBaseUrl}/#invoice/${encodeURIComponent(newInvoice.id)}`;
      const emailRes = await sendRawEmail({
        to: recipientEmail,
        replyTo: process.env.OWNER_EMAIL?.trim() || 'info@myquranschool.com',
        subject: `Tuition Invoice ${invoiceNumber} (${billingMonth}) – ${ACADEMY_BRAND_NAME}`,
        text: `Assalamu Alaikum ${recipientName},\n\nHere is your tuition invoice from ${ACADEMY_BRAND_NAME}:\nInvoice #: ${invoiceNumber}\nStudent: ${student.fullName}\nPlan: ${planOrTitle}\nBilling Period: ${billingMonth}\nAmount Due: ${displayTotal}\nDue Date: ${dueDate}\n\nPay online or optionally add a Sadqa/Donation directly via this secure link:\n${invoicePayLink}\n\nJazakAllahu Khayran,\n${ACADEMY_BRAND_NAME}`,
        html: buildPayPalGradeInvoiceHtml(newInvoice, reqBaseUrl),
      }).catch(() => ({ sent: false }));
      emailSent = emailRes.sent;
    }

    res.status(201).json({ ok: true, invoice: newInvoice, emailSent });
  });

  app.post('/api/admin/invoices/:id/send', requireAdmin, async (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const index = db.invoices.findIndex((inv) => inv.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Invoice not found.' });
      return;
    }
    const inv = db.invoices[index];
    const nowIso = new Date().toISOString();
    const updated: InvoiceRecord = {
      ...inv,
      status: inv.status === 'Paid' ? 'Paid' : 'Sent · Due',
      sentAt: nowIso,
      updatedAt: nowIso,
    };
    db.invoices[index] = updated;
    writeDatabase(db);

    const reqBaseUrl =
      process.env.APP_URL?.trim().replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const invCur = (updated.currency || 'USD').toUpperCase();
    const displayAmt = formatCurrencyAmount(
      invCur !== 'USD' && updated.finalAmountLocal ? updated.finalAmountLocal : updated.finalAmountUsd,
      invCur
    );
    const invoicePayLink = `${reqBaseUrl}/#invoice/${encodeURIComponent(updated.id)}`;

    const emailRes = await sendRawEmail({
      to: updated.recipientEmail,
      replyTo: process.env.OWNER_EMAIL?.trim() || 'info@myquranschool.com',
      subject: `Tuition Invoice ${updated.invoiceNumber} (${updated.billingMonth}) – ${ACADEMY_BRAND_NAME}`,
      text: `Assalamu Alaikum ${updated.recipientName},\n\nTuition invoice ${updated.invoiceNumber} for ${updated.studentName} (${updated.planOrTitle}) is ready.\nAmount Due: ${displayAmt}\nDue Date: ${updated.dueDate}\n\nPay online or optionally include a Donation/Sadqa via link:\n${invoicePayLink}\n\nJazakAllahu Khayran.`,
      html: buildPayPalGradeInvoiceHtml(updated, reqBaseUrl),
    }).catch(() => ({ sent: false }));

    res.json({ ok: true, invoice: updated, emailSent: emailRes.sent });
  });

  app.patch('/api/admin/invoices/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const statusRaw = sanitizeText(req.body?.status, 30) as InvoiceStatus;
    if (!VALID_INVOICE_STATUSES.includes(statusRaw)) {
      res.status(400).json({ ok: false, error: 'Invalid invoice status.' });
      return;
    }
    const db = readDatabase();
    const index = db.invoices.findIndex((inv) => inv.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Invoice not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const updated: InvoiceRecord = {
      ...db.invoices[index],
      status: statusRaw,
      paidAt: statusRaw === 'Paid' ? nowIso : db.invoices[index].paidAt,
      updatedAt: nowIso,
    };
    db.invoices[index] = updated;
    if (statusRaw === 'Paid') {
      settleInvoiceLedgerMonths(db, updated, nowIso, 'Admin Invoice Marked Paid');
    }
    writeDatabase(db);
    res.json({ ok: true, invoice: updated });
  });

  app.delete('/api/admin/invoices/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const next = db.invoices.filter((inv) => inv.id !== id);
    if (next.length === db.invoices.length) {
      res.status(404).json({ ok: false, error: 'Invoice not found.' });
      return;
    }
    db.invoices = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // ADMIN MONTHLY FEE LEDGER & PROFESSIONAL FEE REMINDERS
  // -------------------------------------------------------------------------
  app.post('/api/admin/fee-ledger/mark', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const monthKey = sanitizeText(body.monthKey, 10);
    const statusRaw = sanitizeText(body.status, 30) as FeeLedgerStatus;

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) {
      res.status(400).json({ ok: false, error: 'Valid billing month (YYYY-MM) is required.' });
      return;
    }
    if (!VALID_FEE_LEDGER_STATUSES.includes(statusRaw)) {
      res.status(400).json({ ok: false, error: 'Invalid fee status value.' });
      return;
    }

    const db = readDatabase();
    const studentIdx = db.portalUsers.findIndex(
      (u) => u.id === studentId && u.role === 'student'
    );
    if (studentIdx === -1) {
      res.status(404).json({ ok: false, error: 'Student not found.' });
      return;
    }

    const amountRaw = Number(body.amountUsd);
    const amountUsd = Number.isFinite(amountRaw)
      ? Math.max(0, Math.min(5000, Math.round(amountRaw)))
      : 45;
    const paymentMethod = sanitizeText(body.paymentMethod, 80) || undefined;
    const referenceNote = sanitizeText(body.referenceNote, 240) || undefined;
    const paidAtInput = sanitizeText(body.paidAt, 40);
    const parsedPaidDate = paidAtInput && !Number.isNaN(Date.parse(paidAtInput))
      ? new Date(paidAtInput).toISOString()
      : null;
    const nowIso = new Date().toISOString();

    const existingIdx = db.feeLedger.findIndex(
      (r) => r.studentId === studentId && r.monthKey === monthKey
    );

    const nextRecord: FeeMonthRecord = {
      id: existingIdx >= 0 ? db.feeLedger[existingIdx].id : crypto.randomUUID(),
      studentId,
      monthKey,
      status: statusRaw,
      amountUsd,
      paymentMethod,
      referenceNote,
      paidAt:
        statusRaw === 'Paid'
          ? parsedPaidDate || (existingIdx >= 0 && db.feeLedger[existingIdx].paidAt) || nowIso
          : undefined,
      updatedAt: nowIso,
    };

    if (existingIdx >= 0) {
      db.feeLedger[existingIdx] = nextRecord;
    } else {
      db.feeLedger.unshift(nextRecord);
    }

    // Keep student's current tuition status synchronized when updating the current month
    const currentMonthKey = nowIso.slice(0, 7);
    if (monthKey === currentMonthKey) {
      const nextTuitionStatus: TuitionBillingStatus =
        statusRaw === 'Paid' || statusRaw === 'Waived'
          ? 'Active · Paid'
          : statusRaw === 'Pending Verification'
            ? 'Pending Verification'
            : 'Payment Due';
      db.portalUsers[studentIdx] = {
        ...db.portalUsers[studentIdx],
        tuitionStatus: nextTuitionStatus,
        updatedAt: nowIso,
      };
    }

    // If marking Paid, also settle any matching month invoice for the student
    if (statusRaw === 'Paid') {
      const monthLabel = formatMonthKeyLabel(monthKey).toLowerCase();
      db.invoices = db.invoices.map((inv) => {
        const matchesMonth =
          inv.billingMonth.trim().toLowerCase() === monthLabel ||
          inv.createdAt.startsWith(monthKey);
        if (
          inv.studentId === studentId &&
          matchesMonth &&
          inv.status !== 'Paid' &&
          inv.status !== 'Cancelled'
        ) {
          return { ...inv, status: 'Paid', paidAt: nowIso, updatedAt: nowIso };
        }
        return inv;
      });
    }

    // Notify Student & Linked Parents when fee status changes
    const stUser = db.portalUsers[studentIdx];
    const linkedParents = db.portalUsers.filter(
      (u) => u.role === 'parent' && u.linkedStudentIds?.includes(studentId)
    );
    const feeTitle = `Fee Record Updated (${formatMonthKeyLabel(monthKey)})`;
    const feeMsg = `${stUser.fullName}: Status marked as ${statusRaw} ($${amountUsd} USD).`;
    pushNotification(db, {
      recipientRole: 'student',
      recipientUserId: studentId,
      title: feeTitle,
      message: feeMsg,
      category: 'fee',
      targetTab: 'billing',
    });
    for (const pUser of linkedParents) {
      pushNotification(db, {
        recipientRole: 'parent',
        recipientUserId: pUser.id,
        title: feeTitle,
        message: feeMsg,
        category: 'fee',
        targetTab: 'billing',
      });
    }

    writeDatabase(db);
    res.json({ ok: true, record: nextRecord, feeLedger: db.feeLedger });
  });

  app.post('/api/admin/fee-reminders', requireAdmin, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const monthKey = sanitizeText(body.monthKey, 10);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) {
      res.status(400).json({ ok: false, error: 'Valid billing month (YYYY-MM) is required.' });
      return;
    }

    const rawIds = Array.isArray(body.studentIds) ? body.studentIds : [];
    const studentIds = Array.from(
      new Set(
        rawIds
          .map((id) => sanitizeText(id, 80))
          .filter(Boolean)
      )
    ).slice(0, 100);

    if (studentIds.length === 0) {
      res.status(400).json({ ok: false, error: 'Select at least one student to send a reminder.' });
      return;
    }

    const toneRaw = sanitizeText(body.tone, 20) as FeeReminderTone;
    const tone: FeeReminderTone = VALID_FEE_REMINDER_TONES.includes(toneRaw)
      ? toneRaw
      : 'friendly';
    const customNote = sanitizeMultilineText(body.customMessage, 600);
    const overrideAmountRaw = Number(body.overrideAmountUsd);
    const hasOverrideAmount =
      studentIds.length === 1 &&
      Number.isFinite(overrideAmountRaw) &&
      overrideAmountRaw > 0 &&
      overrideAmountRaw <= 5000;

    const db = readDatabase();
    const monthLabel = formatMonthKeyLabel(monthKey);
    const ownerReply = process.env.OWNER_EMAIL?.trim() || 'info@myquranschool.com';
    const createdReminders: FeeReminderRecord[] = [];
    let emailSentCount = 0;

    for (const sId of studentIds) {
      const student = db.portalUsers.find((u) => u.id === sId && u.role === 'student');
      if (!student) continue;

      const linkedParent = db.portalUsers.find(
        (u) => u.role === 'parent' && u.linkedStudentIds?.includes(student.id)
      );
      const recipientName = linkedParent?.fullName || student.fullName;
      const recipientEmail = (linkedParent?.email || student.email || '').trim().toLowerCase();
      if (!isValidEmail(recipientEmail)) continue;

      const ledgerEntry = db.feeLedger.find(
        (r) => r.studentId === student.id && r.monthKey === monthKey
      );
      const matchingInv = db.invoices.find(
        (inv) =>
          inv.studentId === student.id &&
          inv.status !== 'Cancelled' &&
          (inv.billingMonth.toLowerCase() === monthLabel.toLowerCase() ||
            inv.createdAt.startsWith(monthKey))
      );

      let amountUsd = 45;
      if (hasOverrideAmount) {
        amountUsd = Math.round(overrideAmountRaw);
      } else if (ledgerEntry && ledgerEntry.amountUsd > 0) {
        amountUsd = ledgerEntry.amountUsd;
      } else if (matchingInv && matchingInv.finalAmountUsd > 0) {
        amountUsd = matchingInv.finalAmountUsd;
      } else {
        const planMatch = /\$([0-9]{2,4})/.exec(student.tuitionPlanName || '');
        if (planMatch) {
          amountUsd = Number(planMatch[1]);
        } else {
          const matchedPlan = db.tuitionSettings.plans.find((p) =>
            (student.tuitionPlanName || '').toLowerCase().includes(p.name.toLowerCase())
          );
          if (matchedPlan) amountUsd = matchedPlan.baseMonthlyUsd30;
        }
      }

      const subjectPrefix =
        tone === 'urgent'
          ? `Action Required: Monthly Tuition Balance (${monthLabel})`
          : tone === 'formal'
            ? `Monthly Tuition Statement & Payment Reminder (${monthLabel})`
            : `Friendly Tuition Reminder for ${monthLabel}`;

      const openingParagraph =
        tone === 'urgent'
          ? `Our billing records indicate that the monthly tuition fee for <strong>${escapeHtml(student.fullName)}</strong> for <strong>${escapeHtml(monthLabel)}</strong> remains outstanding. Kindly settle the balance at your earliest convenience to prevent any interruption to scheduled 1-on-1 Quran classes.`
          : tone === 'formal'
            ? `This is a formal reminder regarding the monthly tuition fee for <strong>${escapeHtml(student.fullName)}</strong> for the billing period of <strong>${escapeHtml(monthLabel)}</strong>.`
            : `We hope you and your family are in the best of health and iman. This is a gentle reminder that the monthly tuition fee for <strong>${escapeHtml(student.fullName)}</strong> for <strong>${escapeHtml(monthLabel)}</strong> is ready for settlement.`;

      const openingText =
        tone === 'urgent'
          ? `Our billing records indicate that the monthly tuition fee for ${student.fullName} for ${monthLabel} remains outstanding. Kindly settle the balance at your earliest convenience so scheduled classes continue smoothly.`
          : tone === 'formal'
            ? `This is a formal reminder regarding the monthly tuition fee for ${student.fullName} for ${monthLabel}.`
            : `We hope you and your family are well. This is a gentle reminder regarding ${student.fullName}'s monthly tuition fee for ${monthLabel}.`;

      const emailRes = await sendRawEmail({
        to: recipientEmail,
        replyTo: ownerReply,
        subject: `${subjectPrefix} – ${ACADEMY_BRAND_NAME}`,
        text: `Assalamu Alaikum ${recipientName},\n\n${openingText}\n\nStudent: ${student.fullName}\nPlan / Course: ${student.tuitionPlanName || student.courseTitle || '1-on-1 Quran & Arabic Classes'}\nBilling Month: ${monthLabel}\nAmount Due: $${amountUsd} USD${customNote ? `\n\nNote from Coordinator:\n${customNote}` : ''}\n\nPlease sign in to your Student & Parent Portal to pay securely via PayPal, Card, or Apple Pay, or reply to this email once sent.\n\nJazakAllahu Khayran,\n${ACADEMY_BRAND_NAME}`,
        html: `<!doctype html><html><body style="margin:0;padding:24px;background:#F6F8F6;font-family:Inter,Arial,sans-serif;"><div style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #DFDCD3;"><div style="background:#0B3B2E;padding:22px 24px;border-bottom:4px solid #C28E2B;"><img src="${escapeHtml(ACADEMY_LOGO_URL)}" alt="${ACADEMY_BRAND_NAME}" style="height:38px;background:#FFFFFF;padding:4px 8px;border-radius:6px;margin-bottom:10px;display:block;"/><h2 style="color:#FFFFFF;margin:0;font-size:19px;">${ACADEMY_BRAND_NAME} · Tuition Fee Notice</h2><p style="color:#F5D68E;margin:4px 0 0 0;font-size:13px;">Billing Period: ${escapeHtml(monthLabel)}</p></div><div style="padding:22px 24px;color:#1F2D27;font-size:14px;line-height:1.65;"><p>Assalamu Alaikum <strong>${escapeHtml(recipientName)}</strong>,</p><p>${openingParagraph}</p><div style="background:#F8FAF8;border:1px solid #E3E7E3;border-radius:10px;padding:14px 16px;margin:16px 0;"><strong>Student:</strong> ${escapeHtml(student.fullName)}<br/><strong>Program / Plan:</strong> ${escapeHtml(student.tuitionPlanName || student.courseTitle || '1-on-1 Online Classes')}<br/><strong>Billing Month:</strong> ${escapeHtml(monthLabel)}<br/><strong>Amount Due:</strong> <span style="color:#0B3B2E;font-weight:700;font-size:16px;">$${amountUsd} USD</span></div>${customNote ? `<p style="background:#FFFDF7;border:1px solid #E8D59C;border-radius:10px;padding:12px 14px;font-size:13px;"><strong>Coordinator Note:</strong> ${escapeHtml(customNote)}</p>` : ''}<p style="font-size:13px;color:#41524A;">You may settle this fee directly inside your <strong>Student &amp; Parent Portal</strong> using PayPal, Debit/Credit Card, or Apple Pay, or reply to this email with your payment reference.</p><p style="margin-top:18px;font-size:13px;color:#0B3B2E;font-weight:600;">JazakAllahu Khayran,<br/>${ACADEMY_BRAND_NAME} Billing Team</p></div></div></body></html>`,
      }).catch(() => ({ sent: false }));

      if (emailRes.sent) emailSentCount += 1;

      const reminderRecord: FeeReminderRecord = {
        id: crypto.randomUUID(),
        studentId: student.id,
        studentName: student.fullName,
        recipientName,
        recipientEmail,
        monthKey,
        monthLabel,
        amountUsd,
        tone,
        customNote: customNote || undefined,
        emailSent: emailRes.sent,
        sentAt: new Date().toISOString(),
        sentBy: 'Admin',
      };
      db.feeReminders.unshift(reminderRecord);
      createdReminders.push(reminderRecord);
    }

    writeDatabase(db);
    res.json({
      ok: true,
      createdReminders,
      emailSentCount,
      feeReminders: db.feeReminders,
    });
  });

  // -------------------------------------------------------------------------
  // ADMIN TEACHER SALARIES (PKR PAYROLL + AUTO FINANCE EXPENSE SYNC)
  // -------------------------------------------------------------------------
  app.post('/api/admin/salaries/mark', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const teacherId = sanitizeText(body.teacherId, 80);
    const monthKey = sanitizeText(body.monthKey, 10);
    const statusRaw = sanitizeText(body.status, 20) as TeacherSalaryStatus;

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) {
      res.status(400).json({ ok: false, error: 'Valid billing month (YYYY-MM) is required.' });
      return;
    }
    if (statusRaw !== 'Paid' && statusRaw !== 'Unpaid') {
      res.status(400).json({ ok: false, error: 'Salary status must be Paid or Unpaid.' });
      return;
    }

    const db = readDatabase();
    const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
    if (!teacher) {
      res.status(404).json({ ok: false, error: 'Teacher account not found.' });
      return;
    }

    const earnings = computeTeacherMonthlyEarnings(db, teacher, monthKey);
    const bonusRaw = Number(body.bonusPkr);
    const deductionRaw = Number(body.deductionPkr);
    const bonusPkr = Number.isFinite(bonusRaw) ? Math.max(0, Math.min(500000, Math.round(bonusRaw))) : 0;
    const deductionPkr = Number.isFinite(deductionRaw)
      ? Math.max(0, Math.min(500000, Math.round(deductionRaw)))
      : 0;
    const customTotalRaw = Number(body.overrideTotalPkr);
    const totalSalaryPkr =
      body.overrideTotalPkr !== undefined &&
      body.overrideTotalPkr !== null &&
      body.overrideTotalPkr !== '' &&
      Number.isFinite(customTotalRaw)
        ? Math.max(0, Math.min(2000000, Math.round(customTotalRaw)))
        : Math.max(0, earnings.autoTotalPkr + bonusPkr - deductionPkr);

    const paymentMethod = sanitizeText(body.paymentMethod, 80) || 'Bank Transfer / JazzCash / EasyPaisa';
    const referenceNote = sanitizeText(body.referenceNote, 240) || undefined;
    const paidAtInput = sanitizeText(body.paidAt, 40);
    const paidAtIso =
      statusRaw === 'Paid'
        ? paidAtInput && !Number.isNaN(Date.parse(paidAtInput))
          ? new Date(paidAtInput).toISOString()
          : new Date().toISOString()
        : undefined;

    const nowIso = new Date().toISOString();
    const existingIdx = db.teacherSalaries.findIndex(
      (r) => r.teacherId === teacherId && r.monthKey === monthKey
    );
    const sourceRef = `salary:${teacherId}:${monthKey}`;
    let expenseEntryId = existingIdx >= 0 ? db.teacherSalaries[existingIdx].expenseEntryId : undefined;

    if (statusRaw === 'Paid' && totalSalaryPkr > 0) {
      const paidDateOnly = (paidAtIso || nowIso).slice(0, 10);
      const existingExpIdx = db.financeTransactions.findIndex((t) => t.sourceRef === sourceRef);
      const txId = existingExpIdx >= 0 ? db.financeTransactions[existingExpIdx].id : crypto.randomUUID();
      const txObj: FinanceTransaction = {
        id: txId,
        type: 'expense',
        category: 'Teacher Salary',
        title: `Salary Paid · ${teacher.fullName} (${formatMonthKeyLabel(monthKey)})`,
        monthKey,
        date: paidDateOnly,
        originalCurrency: 'PKR',
        originalAmount: totalSalaryPkr,
        exchangeRateToPkr: 1,
        amountPkr: totalSalaryPkr,
        notes: referenceNote || paymentMethod,
        sourceRef,
        createdAt:
          existingExpIdx >= 0 ? db.financeTransactions[existingExpIdx].createdAt : nowIso,
        updatedAt: nowIso,
      };
      if (existingExpIdx >= 0) {
        db.financeTransactions[existingExpIdx] = txObj;
      } else {
        db.financeTransactions.unshift(txObj);
      }
      expenseEntryId = txId;
    } else if (statusRaw === 'Unpaid') {
      db.financeTransactions = db.financeTransactions.filter((t) => t.sourceRef !== sourceRef);
      expenseEntryId = undefined;
    }

    const salaryRecord: TeacherSalaryRecord = {
      id: existingIdx >= 0 ? db.teacherSalaries[existingIdx].id : crypto.randomUUID(),
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      monthKey,
      attendedSessions: earnings.attendedSessions,
      loggedHours: earnings.loggedHours,
      hourlyRatePkrSnapshot: earnings.hourlyRatePkr,
      bonusPkr,
      deductionPkr,
      totalSalaryPkr,
      status: statusRaw,
      paymentMethod: statusRaw === 'Paid' ? paymentMethod : undefined,
      referenceNote,
      paidAt: paidAtIso,
      expenseEntryId,
      updatedAt: nowIso,
    };

    if (existingIdx >= 0) {
      db.teacherSalaries[existingIdx] = salaryRecord;
    } else {
      db.teacherSalaries.unshift(salaryRecord);
    }

    writeDatabase(db);
    res.json({
      ok: true,
      record: salaryRecord,
      teacherSalaries: db.teacherSalaries,
      financeTransactions: db.financeTransactions,
    });
  });

  // -------------------------------------------------------------------------
  // ADMIN FINANCE LEDGER, MULTI-CURRENCY FX RATES & SADAQAH
  // -------------------------------------------------------------------------
  app.put('/api/admin/finance/fx-rates', requireAdmin, (req: Request, res: Response) => {
    const raw = (req.body?.rates ?? req.body ?? {}) as Record<string, unknown>;
    const db = readDatabase();
    const updatedRates: FinanceFxRates = { ...DEFAULT_FINANCE_FX_RATES, ...db.financeFxRates, PKR: 1 };
    for (const code of VALID_FINANCE_CURRENCIES) {
      if (code === 'PKR') {
        updatedRates.PKR = 1;
        continue;
      }
      if (raw[code] !== undefined) {
        const num = Number(raw[code]);
        if (Number.isFinite(num) && num > 0 && num <= 5000) {
          updatedRates[code] = Math.round(num * 100) / 100;
        }
      }
    }
    db.financeFxRates = updatedRates;
    writeDatabase(db);
    res.json({ ok: true, financeFxRates: db.financeFxRates });
  });

  app.post('/api/admin/finance/transactions', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const type = body.type === 'income' ? 'income' : body.type === 'expense' ? 'expense' : null;
    const category = sanitizeText(body.category, 60) || (type === 'income' ? 'Other Income' : 'Bills');
    const title = sanitizeText(body.title, 160);
    const date = sanitizeText(body.date, 20) || new Date().toISOString().slice(0, 10);
    const monthKey = /^\d{4}-(0[1-9]|1[0-2])$/.test(sanitizeText(body.monthKey, 10))
      ? sanitizeText(body.monthKey, 10)
      : date.slice(0, 7);
    const currencyRaw = sanitizeText(body.originalCurrency, 10).toUpperCase() as FinanceCurrencyCode;
    const originalCurrency: FinanceCurrencyCode = VALID_FINANCE_CURRENCIES.includes(currencyRaw)
      ? currencyRaw
      : 'PKR';
    const amountRaw = Number(body.originalAmount);

    if (!type) {
      res.status(400).json({ ok: false, error: 'Transaction type must be income or expense.' });
      return;
    }
    if (title.length < 2) {
      res.status(400).json({ ok: false, error: 'Entry title/description is required.' });
      return;
    }
    if (!Number.isFinite(amountRaw) || amountRaw <= 0 || amountRaw > 100000000) {
      res.status(400).json({ ok: false, error: 'Please enter a valid positive amount.' });
      return;
    }

    const db = readDatabase();
    const rateRaw = Number(body.exchangeRateToPkr);
    const exchangeRateToPkr =
      originalCurrency === 'PKR'
        ? 1
        : Number.isFinite(rateRaw) && rateRaw > 0 && rateRaw <= 5000
          ? rateRaw
          : db.financeFxRates[originalCurrency] || DEFAULT_FINANCE_FX_RATES[originalCurrency] || 1;
    const amountPkr = Math.round(amountRaw * exchangeRateToPkr);
    const nowIso = new Date().toISOString();

    const newTx: FinanceTransaction = {
      id: crypto.randomUUID(),
      type,
      category,
      title,
      monthKey,
      date,
      originalCurrency,
      originalAmount: Math.round(amountRaw * 100) / 100,
      exchangeRateToPkr,
      amountPkr,
      notes: sanitizeText(body.notes, 300) || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.financeTransactions.unshift(newTx);
    writeDatabase(db);
    res.status(201).json({
      ok: true,
      transaction: newTx,
      financeTransactions: db.financeTransactions,
    });
  });

  app.delete('/api/admin/finance/transactions/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const next = db.financeTransactions.filter((t) => t.id !== id);
    if (next.length === db.financeTransactions.length) {
      res.status(404).json({ ok: false, error: 'Transaction entry not found.' });
      return;
    }
    db.financeTransactions = next;
    writeDatabase(db);
    res.json({ ok: true, financeTransactions: db.financeTransactions });
  });

  // -------------------------------------------------------------------------
  // ADMIN CERTIFICATES GENERATOR & DISPATCH
  // -------------------------------------------------------------------------
  app.post('/api/admin/certificates', requireAdmin, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const db = readDatabase();
    const student = db.portalUsers.find((u) => u.id === studentId && u.role === 'student');
    const studentName =
      student?.fullName || sanitizeText(body.studentName, 120);
    const courseTitle = sanitizeText(body.courseTitle, 160);
    const categoryLabel = sanitizeText(body.categoryLabel, 100) || 'Certificate of Achievement';
    const completionDate =
      sanitizeText(body.completionDate, 30) || new Date().toISOString().slice(0, 10);
    const gradeLabel = sanitizeText(body.gradeLabel, 80) || 'Distinction · Mumtaz';
    const issuedByName =
      sanitizeText(body.issuedByName, 120) || 'Muhammad Usman · Principal, Alfurqan Academy';
    const remarks = sanitizeMultilineText(body.remarks, 500) || undefined;
    const sendEmail = Boolean(body.sendEmail);

    if (!studentName || studentName.length < 2 || !courseTitle || courseTitle.length < 2) {
      res.status(400).json({
        ok: false,
        error: 'Student name and completed course title are required.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const serialNumber = `AFQ-CERT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const cert: CertificateRecord = {
      id: crypto.randomUUID(),
      serialNumber,
      studentId: student?.id || studentId || 'custom',
      studentName,
      courseTitle,
      categoryLabel,
      completionDate,
      gradeLabel,
      issuedByName,
      remarks,
      createdAt: nowIso,
    };

    let emailSent = false;
    if (sendEmail && student) {
      const linkedParent = db.portalUsers.find(
        (u) => u.role === 'parent' && u.linkedStudentIds?.includes(student.id)
      );
      const targetEmail = linkedParent?.email || student.email;
      if (isValidEmail(targetEmail)) {
        const resMail = await sendRawEmail({
          to: targetEmail,
          replyTo: process.env.OWNER_EMAIL?.trim() || 'info@myquranschool.com',
          subject: `Official Completion Certificate (${serialNumber}) – ${ACADEMY_BRAND_NAME}`,
          text: `Assalamu Alaikum,\n\nMubarak! ${studentName} has been awarded an official ${categoryLabel} from ${ACADEMY_BRAND_NAME} for completing "${courseTitle}" (${gradeLabel}) on ${completionDate}.\nCertificate Serial: ${serialNumber}\n\nYou can view and print this certificate from the Student & Parent Portal.\n\nJazakAllahu Khayran,\n${ACADEMY_BRAND_NAME}`,
          html: `<!doctype html><html><body style="margin:0;padding:24px;background:#F6F8F6;font-family:Inter,Arial,sans-serif;"><div style="max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:14px;overflow:hidden;border:2px solid #C28E2B;"><div style="background:#0B3B2E;padding:24px;text-align:center;border-bottom:4px solid #C28E2B;"><div style="color:#F5D68E;font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;">${escapeHtml(ACADEMY_BRAND_NAME)}</div><h1 style="color:#FFFFFF;margin:6px 0 0 0;font-size:22px;">${escapeHtml(categoryLabel)}</h1></div><div style="padding:28px;text-align:center;color:#1F2D27;"><p style="font-size:13px;color:#6B7280;margin:0;">This is proudly presented to</p><h2 style="font-size:26px;color:#0B3B2E;margin:8px 0;">${escapeHtml(studentName)}</h2><p style="font-size:14px;">for successfully completing <strong>${escapeHtml(courseTitle)}</strong></p><p style="font-size:14px;color:#8C6218;font-weight:700;">${escapeHtml(gradeLabel)} · ${escapeHtml(completionDate)}</p>${remarks ? `<p style="font-size:13px;color:#4B5563;font-style:italic;margin-top:12px;">“${escapeHtml(remarks)}”</p>` : ''}<p style="font-size:12px;color:#6B7280;margin-top:20px;">Certificate ID: <strong>${escapeHtml(serialNumber)}</strong><br/>Issued by: ${escapeHtml(issuedByName)}</p></div></div></body></html>`,
        }).catch(() => ({ sent: false }));
        emailSent = resMail.sent;
        if (emailSent) cert.emailedAt = nowIso;
      }
    }

    db.certificates.unshift(cert);
    writeDatabase(db);
    res.status(201).json({
      ok: true,
      certificate: cert,
      certificates: db.certificates,
      emailSent,
    });
  });

  app.post('/api/admin/certificates/:id/email', requireAdmin, async (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const idx = db.certificates.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Certificate not found.' });
      return;
    }
    const cert = db.certificates[idx];
    const student = db.portalUsers.find((u) => u.id === cert.studentId && u.role === 'student');
    const linkedParent = student
      ? db.portalUsers.find((u) => u.role === 'parent' && u.linkedStudentIds?.includes(student.id))
      : undefined;
    const targetEmail = sanitizeText(req.body?.email, 160).toLowerCase() || linkedParent?.email || student?.email || '';
    if (!isValidEmail(targetEmail)) {
      res.status(400).json({ ok: false, error: 'No valid student/parent email found for this certificate.' });
      return;
    }
    const mailRes = await sendRawEmail({
      to: targetEmail,
      replyTo: process.env.OWNER_EMAIL?.trim() || 'info@myquranschool.com',
      subject: `Official Completion Certificate (${cert.serialNumber}) – ${ACADEMY_BRAND_NAME}`,
      text: `Assalamu Alaikum,\n\nMubarak! ${cert.studentName} has earned an official ${cert.categoryLabel} for "${cert.courseTitle}" (${cert.gradeLabel}) dated ${cert.completionDate}.\nSerial: ${cert.serialNumber}\n\nJazakAllahu Khayran,\n${ACADEMY_BRAND_NAME}`,
    }).catch(() => ({ sent: false }));

    if (mailRes.sent) {
      db.certificates[idx] = { ...cert, emailedAt: new Date().toISOString() };
      writeDatabase(db);
    }
    res.json({ ok: true, certificate: db.certificates[idx], emailSent: mailRes.sent });
  });

  app.delete('/api/admin/certificates/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const next = db.certificates.filter((c) => c.id !== id);
    if (next.length === db.certificates.length) {
      res.status(404).json({ ok: false, error: 'Certificate not found.' });
      return;
    }
    db.certificates = next;
    writeDatabase(db);
    res.json({ ok: true, certificates: db.certificates });
  });

  // -------------------------------------------------------------------------
  // ADMIN PROGRESS REPORTS (WEEKLY / MONTHLY -> PARENT PORTAL)
  // -------------------------------------------------------------------------
  app.post('/api/admin/progress-reports', requireAdmin, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const db = readDatabase();
    const student = db.portalUsers.find((u) => u.id === studentId && u.role === 'student');
    if (!student) {
      res.status(400).json({ ok: false, error: 'Please select a valid student.' });
      return;
    }
    const teacher = student.assignedTeacherId
      ? db.portalUsers.find((u) => u.id === student.assignedTeacherId && u.role === 'teacher')
      : undefined;

    const periodType = body.periodType === 'weekly' ? 'weekly' : 'monthly';
    const periodLabel = sanitizeText(body.periodLabel, 80);
    const sabaqCovered = sanitizeMultilineText(body.sabaqCovered, 600);
    if (!periodLabel || !sabaqCovered) {
      res.status(400).json({
        ok: false,
        error: 'Report period label and Sabaq/curriculum progress are required.',
      });
      return;
    }

    const scoreRaw = Number(body.tajweedScore);
    const tajweedScore = Number.isFinite(scoreRaw)
      ? Math.max(1, Math.min(5, Math.round(scoreRaw)))
      : 5;

    const report: ProgressReportRecord = {
      id: crypto.randomUUID(),
      studentId: student.id,
      studentName: student.fullName,
      teacherId: teacher?.id,
      teacherName: teacher?.fullName,
      periodType,
      periodLabel,
      tajweedScore,
      attendanceSummary: sanitizeText(body.attendanceSummary, 160) || 'Regular Attendance',
      sabaqCovered,
      strengths: sanitizeMultilineText(body.strengths, 500),
      areasToImprove: sanitizeMultilineText(body.areasToImprove, 500),
      remarks: sanitizeMultilineText(body.remarks, 800),
      sentBy: 'Academy Administration',
      createdAt: new Date().toISOString(),
    };

    db.progressReports.unshift(report);
    writeDatabase(db);

    const linkedParent = db.portalUsers.find(
      (u) => u.role === 'parent' && u.linkedStudentIds?.includes(student.id)
    );
    if (linkedParent && isValidEmail(linkedParent.email)) {
      const rendered = buildBrandedAcademyEmail({
        headerBadge: 'Academic Progress',
        arabicGreeting: 'مَا شَاءَ اللَّهُ لَا قُوَّةَ إِلَّا بِاللَّهِ',
        headline: `${periodType === 'weekly' ? 'Weekly' : 'Monthly'} Progress Report`,
        subheadline: `${student.fullName} · ${periodLabel}`,
        recipientName: linkedParent.fullName,
        paragraphs: [
          `Alhamdulillah, a new ${periodType} progress evaluation for ${student.fullName} (${periodLabel}) is now posted in your Parent Portal.`,
        ],
        summaryTitle: 'Evaluation Highlights',
        summaryRows: [
          { label: 'Student', value: student.fullName },
          { label: 'Period', value: periodLabel },
          { label: 'Attendance', value: report.attendanceSummary },
          { label: 'Tajweed Rating', value: `${report.tajweedScore}/5`, highlight: true },
          { label: 'Sabaq Covered', value: report.sabaqCovered },
          { label: 'Strengths', value: report.strengths || 'Consistent effort' },
          { label: 'Next Focus', value: report.areasToImprove || 'Daily revision' },
        ],
        ctaLabel: 'View Full Report in Portal',
        ctaUrl: '/portal',
        closingTeam: 'Alfurqan Faculty & Supervision',
        replyToEmail: getEffectiveOwnerEmail(db),
        websiteUrl: process.env.APP_URL?.trim() || 'https://myquranschool.com',
      });
      await sendRawEmail({
        to: linkedParent.email,
        replyTo: getEffectiveOwnerEmail(db),
        subject: `${periodType === 'weekly' ? 'Weekly' : 'Monthly'} Progress Report: ${student.fullName} (${periodLabel}) – ${ACADEMY_BRAND_NAME}`,
        text: rendered.text,
        html: rendered.html,
      }).catch(() => {});
    }

    res.status(201).json({ ok: true, report });
  });

  app.delete('/api/admin/progress-reports/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const next = db.progressReports.filter((r) => r.id !== id);
    if (next.length === db.progressReports.length) {
      res.status(404).json({ ok: false, error: 'Progress report not found.' });
      return;
    }
    db.progressReports = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // ADMIN INTERACTIVE LEARNING APP COURSES & SUBSCRIPTION MANAGEMENT
  // -------------------------------------------------------------------------
  app.put('/api/admin/app-subscriptions', requireAdmin, (req: Request, res: Response) => {
    const incoming = Array.isArray(req.body?.plans) ? req.body.plans : [];
    const db = readDatabase();
    db.appSubscriptionPlans = db.appSubscriptionPlans.map((existing) => {
      const match = incoming.find(
        (p: unknown) => (p as Record<string, unknown>)?.id === existing.id
      ) as Record<string, unknown> | undefined;
      if (!match) return existing;
      const priceRaw = Number(match.priceUsd);
      const priceUsd =
        Number.isFinite(priceRaw) && priceRaw >= 1 && priceRaw <= 999
          ? Math.round(priceRaw)
          : existing.priceUsd;
      const compareRaw = Number(match.compareAtUsd);
      const compareAtUsd =
        Number.isFinite(compareRaw) && compareRaw > priceUsd
          ? Math.round(compareRaw)
          : undefined;
      return {
        ...existing,
        name: sanitizeText(match.name, 80) || existing.name,
        badgeText: sanitizeText(match.badgeText, 40) || existing.badgeText,
        priceUsd,
        compareAtUsd,
      };
    });
    writeDatabase(db);
    res.json({ ok: true, appSubscriptionPlans: db.appSubscriptionPlans });
  });

  const VALID_VOICE_PROFILES = new Set<VoiceProfileId>([
    'elder-male',
    'elder-female',
    'adult-male',
    'adult-female',
    'young-male',
    'young-female',
    'child-male',
    'child-female',
  ]);

  const normalizeVoiceProfile = (raw: unknown): VoiceProfileId | undefined => {
    const val = sanitizeText(raw, 32) as VoiceProfileId;
    return VALID_VOICE_PROFILES.has(val) ? val : undefined;
  };

  const normalizeDialogueTurn = (raw: unknown): DialogueTurn | undefined => {
    if (!raw || typeof raw !== 'object') return undefined;
    const t = raw as Record<string, unknown>;
    const arabic = sanitizeText(t.arabic, 320);
    const english = sanitizeText(t.english, 320);
    if (!arabic && !english) return undefined;
    return {
      name: sanitizeText(t.name, 40) || 'Speaker',
      voiceProfile: normalizeVoiceProfile(t.voiceProfile),
      arabic,
      transliteration: sanitizeText(t.transliteration, 260),
      english,
    };
  };

  const VALID_SCENE_THEMES = new Set<SceneThemeId>([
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
  ]);

  const normalizeSceneTheme = (raw: unknown): SceneThemeId | undefined => {
    const val = sanitizeText(raw, 30) as SceneThemeId;
    return VALID_SCENE_THEMES.has(val) ? val : undefined;
  };

  const normalizeInteractiveLevels = (rawLevels: unknown[]): InteractiveLevel[] => {
    return rawLevels
      .slice(0, 250)
      .map((lvlRaw, li) => {
        const lvl = (lvlRaw ?? {}) as Record<string, unknown>;
        const lessonsRaw = Array.isArray(lvl.lessons) ? lvl.lessons : [];
        const levelNum = Math.max(1, Math.round(Number(lvl.levelNumber) || li + 1));
        const stageNumRaw = Number(lvl.stageNumber);
        const stageNumber =
          Number.isFinite(stageNumRaw) && stageNumRaw >= 1 && stageNumRaw <= 10
            ? Math.round(stageNumRaw)
            : Math.min(10, Math.floor((levelNum - 1) / 20) + 1);
        const levelTheme = normalizeSceneTheme(lvl.sceneTheme);
        const lessons = lessonsRaw.slice(0, 25).map((lsRaw, lsi) => {
          const ls = (lsRaw ?? {}) as Record<string, unknown>;
          const cardsRaw = Array.isArray(ls.cards) ? ls.cards : [];
          const quizRaw = Array.isArray(ls.quiz) ? ls.quiz : [];
          return {
            id:
              sanitizeText(ls.id, 80) ||
              `int-l-${Date.now().toString(36)}-${li}-${lsi}`,
            title: sanitizeText(ls.title, 140) || `Lesson ${lsi + 1}`,
            subtitle: sanitizeText(ls.subtitle, 160) || 'Interactive Practice',
            durationMinutes: Math.max(
              2,
              Math.min(60, Math.round(Number(ls.durationMinutes) || 7))
            ),
            xpReward: Math.max(10, Math.min(500, Math.round(Number(ls.xpReward) || 50))),
            isFree: Boolean(ls.isFree),
            cards: cardsRaw.slice(0, 25).map((cRaw, ci) => {
              const c = (cRaw ?? {}) as Record<string, unknown>;
              const pageTypeRaw = sanitizeText(c.pageType, 30);
              const pageType: 'vocab' | 'dialogue' | 'cultural-note' | undefined =
                pageTypeRaw === 'dialogue' ||
                pageTypeRaw === 'cultural-note' ||
                pageTypeRaw === 'vocab'
                  ? pageTypeRaw
                  : undefined;
              return {
                id: sanitizeText(c.id, 80) || `c-${Date.now().toString(36)}-${ci + 1}`,
                title: sanitizeText(c.title, 140) || 'Key Concept',
                pageType,
                sceneTheme: normalizeSceneTheme(c.sceneTheme) || levelTheme,
                voiceProfile: normalizeVoiceProfile(c.voiceProfile),
                partOfSpeechTag: sanitizeText(c.partOfSpeechTag, 100) || undefined,
                arabicScript: sanitizeText(c.arabicScript, 320) || undefined,
                transliteration: sanitizeText(c.transliteration, 240) || undefined,
                translation: sanitizeMultilineText(c.translation, 500) || '',
                phoneticTip: sanitizeMultilineText(c.phoneticTip, 400) || '',
                speechText: sanitizeText(c.speechText, 280) || undefined,
                speakerA: normalizeDialogueTurn(c.speakerA),
                speakerB: normalizeDialogueTurn(c.speakerB),
              };
            }),
            quiz: quizRaw.slice(0, 15).map((qRaw, qi) => {
              const q = (qRaw ?? {}) as Record<string, unknown>;
              const opts = Array.isArray(q.options)
                ? q.options
                    .map((o) => sanitizeText(o, 180))
                    .filter(Boolean)
                    .slice(0, 4)
                : ['Option A', 'Option B'];
              const exTypeRaw = sanitizeText(q.exerciseType, 30);
              const exerciseType:
                | 'listen-pick'
                | 'meaning-pick'
                | 'picture-pick'
                | 'sentence-builder'
                | 'speak-practice'
                | undefined =
                exTypeRaw === 'listen-pick' ||
                exTypeRaw === 'meaning-pick' ||
                exTypeRaw === 'picture-pick' ||
                exTypeRaw === 'sentence-builder' ||
                exTypeRaw === 'speak-practice'
                  ? exTypeRaw
                  : undefined;
              const wordBank = Array.isArray(q.wordBank)
                ? q.wordBank
                    .map((w) => sanitizeText(w, 80))
                    .filter(Boolean)
                    .slice(0, 12)
                : undefined;
              return {
                id: sanitizeText(q.id, 80) || `q-${Date.now().toString(36)}-${qi + 1}`,
                exerciseType,
                prompt: sanitizeText(q.prompt, 280) || 'Check your understanding',
                arabicPrompt: sanitizeText(q.arabicPrompt, 240) || undefined,
                speechPrompt: sanitizeText(q.speechPrompt, 280) || undefined,
                voiceProfile: normalizeVoiceProfile(q.voiceProfile),
                pictureTheme: normalizeSceneTheme(q.pictureTheme),
                expectedSpeech: sanitizeText(q.expectedSpeech, 280) || undefined,
                options: opts.length >= 2 ? opts : ['Yes', 'No'],
                correctIndex: Math.max(
                  0,
                  Math.min(
                    (opts.length >= 2 ? opts.length : 2) - 1,
                    Math.round(Number(q.correctIndex) || 0)
                  )
                ),
                wordBank: wordBank && wordBank.length > 0 ? wordBank : undefined,
                correctSentence: sanitizeText(q.correctSentence, 280) || undefined,
                explanation: sanitizeMultilineText(q.explanation, 400) || '',
              };
            }),
          };
        });
        return {
          id:
            sanitizeText(lvl.id, 80) ||
            `lvl-${Date.now().toString(36)}-${li + 1}`,
          levelNumber: li + 1,
          title: sanitizeText(lvl.title, 140) || `Level ${li + 1}`,
          subtitle: sanitizeText(lvl.subtitle, 200) || '',
          stageNumber,
          stageTitle: sanitizeText(lvl.stageTitle, 140) || undefined,
          sceneTheme: levelTheme,
          lessons,
        };
      })
      .filter((l) => l.lessons.length > 0);
  };

  app.post('/api/admin/interactive-courses', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 140);
    const summary = sanitizeMultilineText(body.summary, 600);
    if (title.length < 4 || summary.length < 10) {
      res.status(400).json({ ok: false, error: 'Course title and summary are required.' });
      return;
    }

    const rawLevels = Array.isArray(body.levels) ? body.levels : [];
    const levels = normalizeInteractiveLevels(rawLevels);

    if (levels.length === 0) {
      res.status(400).json({ ok: false, error: 'At least one Level with 1 Lesson is required.' });
      return;
    }

    const db = readDatabase();
    const newCourse: InteractiveCourse = {
      id: `int-${slugify(title)}-${Date.now().toString(36).slice(-3)}`,
      slug: sanitizeText(body.slug, 100) || slugify(title),
      title,
      arabicTitle: sanitizeText(body.arabicTitle, 200) || 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
      category: sanitizeText(body.category, 60) || 'Quran & Arabic',
      badgeText: sanitizeText(body.badgeText, 50) || 'Interactive Path',
      summary,
      targetAudience: sanitizeText(body.targetAudience, 100) || 'All Ages',
      levels,
      comingSoon: Boolean(body.comingSoon),
    };

    db.interactiveCourses.unshift(newCourse);
    writeDatabase(db);
    res.status(201).json({ ok: true, course: newCourse });
  });

  app.put('/api/admin/interactive-courses/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const db = readDatabase();
    const idx = db.interactiveCourses.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Interactive course not found.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const existing = db.interactiveCourses[idx];
    const title = sanitizeText(body.title, 140) || existing.title;
    const summary = sanitizeMultilineText(body.summary, 600) || existing.summary;
    const rawLevels = Array.isArray(body.levels) ? body.levels : existing.levels;
    const levels = normalizeInteractiveLevels(rawLevels);

    if (title.length < 4 || summary.length < 10) {
      res.status(400).json({ ok: false, error: 'Course title and summary are required.' });
      return;
    }
    if (levels.length === 0) {
      res.status(400).json({ ok: false, error: 'Course must keep at least 1 Level with 1 Lesson.' });
      return;
    }

    const updatedCourse: InteractiveCourse = {
      ...existing,
      slug: sanitizeText(body.slug, 100) || existing.slug || slugify(title),
      title,
      arabicTitle: sanitizeText(body.arabicTitle, 200) || existing.arabicTitle,
      category: sanitizeText(body.category, 60) || existing.category,
      badgeText: sanitizeText(body.badgeText, 50) || existing.badgeText,
      summary,
      targetAudience: sanitizeText(body.targetAudience, 100) || existing.targetAudience,
      levels,
      comingSoon:
        typeof body.comingSoon === 'boolean' ? body.comingSoon : Boolean(existing.comingSoon),
    };

    db.interactiveCourses[idx] = updatedCourse;
    writeDatabase(db);
    res.json({ ok: true, course: updatedCourse });
  });

  app.patch(
    '/api/admin/interactive-courses/:id/coming-soon',
    requireAdmin,
    (req: Request, res: Response) => {
      const id = sanitizeText(req.params.id, 100);
      const db = readDatabase();
      const idx = db.interactiveCourses.findIndex((c) => c.id === id);
      if (idx === -1) {
        res.status(404).json({ ok: false, error: 'Interactive course not found.' });
        return;
      }
      const comingSoon = Boolean(req.body?.comingSoon);
      db.interactiveCourses[idx] = {
        ...db.interactiveCourses[idx],
        comingSoon,
      };
      writeDatabase(db);
      res.json({ ok: true, course: db.interactiveCourses[idx] });
    }
  );

  app.delete('/api/admin/interactive-courses/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    const next = db.interactiveCourses.filter((c) => c.id !== id);
    if (next.length === db.interactiveCourses.length) {
      res.status(404).json({ ok: false, error: 'Interactive course not found.' });
      return;
    }
    db.interactiveCourses = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // STUDENT, TEACHER & PARENT PORTAL ROUTES
  // -------------------------------------------------------------------------
  app.post('/api/portal/login', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(authRateLimitMap, clientIp, 15, 15 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Too many login attempts. Please wait 15 minutes.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = sanitizeText(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({
        ok: false,
        error: 'Please enter a valid email address and password.',
      });
      return;
    }

    const db = readDatabase();
    const user = db.portalUsers.find((u) => u.email.toLowerCase() === email);
    if (
      !user ||
      !verifyPasswordHash(password, {
        salt: user.passwordSalt,
        hash: user.passwordHash,
      })
    ) {
      res.status(401).json({
        ok: false,
        error: 'Incorrect email address or password.',
      });
      return;
    }

    if (!user.active) {
      res.status(403).json({
        ok: false,
        error: 'Your portal account is currently paused. Please contact academy support.',
      });
      return;
    }

    const token = createSessionToken({
      role: user.role,
      userId: user.id,
      fullName: user.fullName,
    });

    res.json({
      ok: true,
      token,
      user: sanitizeUserForClient(user),
    });
  });

  app.get('/api/portal/me', requirePortalAuth, (req: Request, res: Response) => {
    const user = attachPresence((req as PortalAuthenticatedRequest).portalUser!);
    const db = readDatabase();

    if (user.role === 'teacher') {
      const teacherMakeUps = db.makeUpClasses.filter(
        (m) =>
          m.teacherId === user.id &&
          m.status !== 'Cancelled' &&
          m.approvalStatus !== 'Pending Approval' &&
          m.approvalStatus !== 'Declined'
      );
      const subStudentIdSet = new Set(teacherMakeUps.map((m) => m.studentId));
      const allTeacherStudents = db.portalUsers.filter(
        (u) =>
          u.role === 'student' &&
          (u.assignedTeacherId === user.id || subStudentIdSet.has(u.id))
      );
      const allTeacherStudentIds = new Set(allTeacherStudents.map((s) => s.id));
      const assignedStudents = allTeacherStudents.filter(
        (u) => (u.studentStatus || 'active') === 'active'
      );
      const assignedIds = new Set(assignedStudents.map((s) => s.id));
      const linkedParents = db.portalUsers
        .filter(
          (p) =>
            p.role === 'parent' &&
            Array.isArray(p.linkedStudentIds) &&
            p.linkedStudentIds.some((sid) => assignedIds.has(sid))
        )
        .map((p) => {
          const pOnline = attachPresence(p);
          return {
            id: pOnline.id,
            fullName: pOnline.fullName,
            email: pOnline.email,
            phone: pOnline.phone,
            country: pOnline.country,
            timezone: pOnline.timezone,
            lastSeenAt: pOnline.lastSeenAt,
            linkedStudentIds: (pOnline.linkedStudentIds || []).filter((sid) => assignedIds.has(sid)),
          };
        });
      const assignedCoordinator = user.assignedCoordinatorId
        ? db.portalUsers.find((c) => c.id === user.assignedCoordinatorId && c.role === 'coordinator')
        : db.portalUsers.find((c) => c.role === 'coordinator' && c.active);
      const resolvedManagerId = user.assignedManagerId || assignedCoordinator?.assignedManagerId;
      const assignedManager = resolvedManagerId
        ? db.portalUsers.find((m) => m.id === resolvedManagerId && m.role === 'manager')
        : db.portalUsers.find((m) => m.role === 'manager' && m.active);
      const staffContacts: Array<{ id: string; fullName: string; role: 'admin' | 'manager' | 'coordinator'; email: string; lastSeenAt?: string }> = [
        {
          id: 'admin',
          fullName: 'Academy Administrator',
          role: 'admin',
          email: process.env.OWNER_EMAIL?.trim() || 'info@myquranschool.com',
        },
      ];
      if (assignedCoordinator) {
        staffContacts.push({
          id: assignedCoordinator.id,
          fullName: assignedCoordinator.fullName,
          role: 'coordinator',
          email: assignedCoordinator.email,
          lastSeenAt: attachPresence(assignedCoordinator).lastSeenAt,
        });
      }
      if (assignedManager) {
        staffContacts.push({
          id: assignedManager.id,
          fullName: assignedManager.fullName,
          role: 'manager',
          email: assignedManager.email,
          lastSeenAt: attachPresence(assignedManager).lastSeenAt,
        });
      }

      const directMessages = db.directMessages.filter(
        (dm) => dm.senderId === user.id || dm.recipientId === user.id
      );
      const schedules = db.schedules.filter((s) => s.teacherId === user.id && s.active !== false);
      const lessonLogs = db.lessonLogs.filter(
        (l) => l.teacherId === user.id || allTeacherStudentIds.has(l.studentId)
      );

      // Build privacy-safe monthly salary summary: ONLY total PKR, status, and paidAt date.
      // NEVER expose hourlyRatePkr, loggedHours, attendedSessions, or calculation formula!
      const salaryMonthKeys = new Set<string>();
      const currentMonthKey = new Date().toISOString().slice(0, 7);
      salaryMonthKeys.add(currentMonthKey);
      for (const rec of db.teacherSalaries) {
        if (rec.teacherId === user.id) salaryMonthKeys.add(rec.monthKey);
      }
      for (const log of lessonLogs) {
        if (log.teacherId === user.id && /^\d{4}-\d{2}/.test(log.date)) {
          salaryMonthKeys.add(log.date.slice(0, 7));
        }
      }
      const salaryHistory = Array.from(salaryMonthKeys)
        .sort((a, b) => b.localeCompare(a))
        .map((mk) => {
          const existingRec = db.teacherSalaries.find(
            (r) => r.teacherId === user.id && r.monthKey === mk
          );
          if (existingRec) {
            return {
              id: existingRec.id,
              monthKey: mk,
              monthLabel: formatMonthKeyLabel(mk),
              totalSalaryPkr: existingRec.totalSalaryPkr,
              status: existingRec.status,
              paidAt: existingRec.paidAt || null,
            };
          }
          const earnings = computeTeacherMonthlyEarnings(db, user, mk);
          return {
            id: `est-${mk}`,
            monthKey: mk,
            monthLabel: formatMonthKeyLabel(mk),
            totalSalaryPkr: earnings.autoTotalPkr,
            status: 'Unpaid' as const,
            paidAt: null,
          };
        });

      const makeUpClasses = db.makeUpClasses.filter(
        (m) =>
          (m.teacherId === user.id &&
            m.approvalStatus !== 'Pending Approval' &&
            m.approvalStatus !== 'Declined') ||
          m.originalTeacherId === user.id ||
          (assignedIds.has(m.studentId) && m.approvalStatus !== 'Pending Approval')
      );
      const notifications = db.notifications.filter(
        (n) =>
          n.recipientUserId === user.id ||
          (!n.recipientUserId && n.recipientRole === 'teacher')
      );
      const teacherLeaveRequests = (db.teacherLeaveRequests || []).filter(
        (lr) => lr.teacherId === user.id
      );
      const virtualRooms = (db.virtualRooms || []).filter(
        (r) => r.teacherId === user.id || r.createdByName === user.fullName
      );

      res.json({
        ok: true,
        user: sanitizeUserForClient(user),
        assignedStudents: assignedStudents.map((s) => ({
          ...sanitizeUserForClient(attachPresence(s)),
          isSubstituteOnly: s.assignedTeacherId !== user.id,
          meritSummary: computeStudentMeritProfile(db, s.id),
        })),
        linkedParents,
        assignedCoordinator: assignedCoordinator
          ? {
              id: assignedCoordinator.id,
              fullName: assignedCoordinator.fullName,
              email: assignedCoordinator.email,
              lastSeenAt: attachPresence(assignedCoordinator).lastSeenAt,
            }
          : null,
        staffContacts,
        directMessages,
        schedules,
        lessonLogs,
        makeUpClasses,
        notifications,
        tuitionSettings: db.tuitionSettings,
        salaryHistory,
        teacherLeaveRequests,
        virtualRooms,
      });
      return;
    }

    if (user.role === 'student') {
      const assignedTeacher = user.assignedTeacherId
        ? db.portalUsers.find(
            (u) => u.id === user.assignedTeacherId && u.role === 'teacher'
          )
        : undefined;
      const teacherWithPresence = assignedTeacher ? attachPresence(assignedTeacher) : undefined;
      const schedules = db.schedules.filter((s) => s.studentId === user.id);
      const lessonLogs = db.lessonLogs.filter((l) => l.studentId === user.id);
      const makeUpClasses = db.makeUpClasses.filter(
        (m) =>
          m.studentId === user.id &&
          m.approvalStatus !== 'Pending Approval' &&
          m.approvalStatus !== 'Declined'
      );
      const enrolledIdSet = new Set(user.enrolledSelfPacedIds || []);
      const enrolledCourses = db.selfPacedCourses.filter(
        (c) => enrolledIdSet.has(c.id) || c.priceUsd <= 0
      );
      const payments = db.payments.filter(
        (p) =>
          p.studentId === user.id ||
          (Array.isArray(p.studentIds) && p.studentIds.includes(user.id)) ||
          p.payerEmail.toLowerCase() === user.email.toLowerCase()
      );
      const invoices = db.invoices.filter((inv) => inv.studentId === user.id);
      const feeLedger = db.feeLedger.filter((f) => f.studentId === user.id);
      const directMessages = db.directMessages.filter(
        (dm) => dm.senderId === user.id || dm.recipientId === user.id
      );
      const progressReports = db.progressReports.filter((r) => r.studentId === user.id);
      const certificates = db.certificates.filter((c) => c.studentId === user.id);
      const notifications = db.notifications.filter(
        (n) =>
          n.recipientUserId === user.id ||
          (!n.recipientUserId && n.recipientRole === 'student')
      );
      const supportTickets = (db.supportTickets || []).filter(
        (st) => st.userId === user.id || st.studentId === user.id
      );
      const todayIso = new Date().toISOString().slice(0, 10);
      const teacherLeaveAlerts = (db.teacherLeaveRequests || []).filter(
        (lr) =>
          lr.status === 'Approved' &&
          lr.endDate >= todayIso &&
          (lr.teacherId === user.assignedTeacherId ||
            (lr.affectedStudentIds || []).includes(user.id))
      );
      const meritSummary = computeStudentMeritProfile(db, user.id);
      res.json({
        ok: true,
        user: sanitizeUserForClient(user),
        meritSummary,
        assignedTeacher: teacherWithPresence
          ? {
              id: teacherWithPresence.id,
              fullName: teacherWithPresence.fullName,
              specialty: teacherWithPresence.specialty,
              timezone: teacherWithPresence.timezone,
              lastSeenAt: teacherWithPresence.lastSeenAt,
              defaultMeetingLink: teacherWithPresence.defaultMeetingLink,
            }
          : null,
        schedules,
        lessonLogs,
        makeUpClasses,
        directMessages,
        feeLedger,
        notifications,
        tuitionSettings: db.tuitionSettings,
        enrolledCourses,
        catalog: {
          selfPacedCourses: db.selfPacedCourses,
          ebooks: db.ebooks,
          appSubscriptionPlans: db.appSubscriptionPlans,
          interactiveCourses: db.interactiveCourses,
          livePlans: db.tuitionSettings.plans,
          paymentConfig: {
            paypalClientId: db.integrations.paypalClientId,
            paypalBusinessEmail: db.integrations.paypalBusinessEmail,
            paypalMeHandle: db.integrations.paypalMeHandle,
            paypalSandbox: db.integrations.paypalSandbox,
          },
        },
        payments,
        invoices,
        progressReports,
        certificates,
        supportTickets,
        teacherLeaveAlerts,
      });
      return;
    }

    if (user.role === 'manager' || user.role === 'coordinator' || user.role === 'accountant') {
      const perms = resolveEffectiveStaffPermissions(db, user);
      const isManager = user.role === 'manager';
      const isCoordinator = user.role === 'coordinator';
      const isAccountant = user.role === 'accountant';
      const canSeeSalaryPayroll =
        isAccountant && (perms.view_salaries || perms.manage_salaries);

      // Manager only sees coordinators assigned to this manager
      const coordinators = isManager
        ? db.portalUsers
            .filter((u) => u.role === 'coordinator' && u.assignedManagerId === user.id)
            .map((c) => sanitizeUserForClient(attachPresence(c)))
        : [];
      const scopedCoordIds = new Set(coordinators.map((c) => c.id));

      // Strict teacher hierarchy: Coordinator sees ONLY assigned teachers; Manager sees ONLY teachers under their coordinators
      const scopedTeacherUsers = db.portalUsers.filter((u) => {
        if (u.role !== 'teacher') return false;
        if (isAccountant) return true;
        if (isCoordinator) return u.assignedCoordinatorId === user.id;
        if (isManager) {
          return (
            u.assignedManagerId === user.id ||
            (Boolean(u.assignedCoordinatorId) && scopedCoordIds.has(u.assignedCoordinatorId!))
          );
        }
        return false;
      });
      const scopedTeacherIds = new Set(scopedTeacherUsers.map((t) => t.id));
      const teachers = scopedTeacherUsers.map((t) => {
        const base = sanitizeUserForClient(attachPresence(t));
        if (canSeeSalaryPayroll) {
          return { ...base, hourlyRatePkr: t.hourlyRatePkr };
        }
        return base;
      });

      const scopedStudents = db.portalUsers.filter((u) => {
        if (u.role !== 'student') return false;
        if (isAccountant) return true;
        if (isCoordinator) {
          return (
            u.assignedCoordinatorId === user.id ||
            (Boolean(u.assignedTeacherId) && scopedTeacherIds.has(u.assignedTeacherId!))
          );
        }
        if (isManager) {
          return (
            u.assignedManagerId === user.id ||
            (Boolean(u.assignedCoordinatorId) && scopedCoordIds.has(u.assignedCoordinatorId!)) ||
            (Boolean(u.assignedTeacherId) && scopedTeacherIds.has(u.assignedTeacherId!))
          );
        }
        return false;
      });
      const scopedStudentIds = new Set(scopedStudents.map((s) => s.id));

      const parents =
        isAccountant || isManager || perms.view_students
          ? db.portalUsers
              .filter(
                (u) =>
                  u.role === 'parent' &&
                  (isAccountant ||
                    (Array.isArray(u.linkedStudentIds) &&
                      u.linkedStudentIds.some((sid) => scopedStudentIds.has(sid))))
              )
              .map((p) => sanitizeUserForClient(attachPresence(p)))
          : [];

      const scopedLeads = perms.view_leads
        ? db.leads.filter((l) => {
            if (isAccountant) return true;
            if (isCoordinator) {
              return l.assignedCoordinatorId === user.id || !l.assignedCoordinatorId;
            }
            if (isManager) {
              return (
                !l.assignedCoordinatorId ||
                scopedCoordIds.has(l.assignedCoordinatorId) ||
                (Boolean(l.assignedTeacherId) && scopedTeacherIds.has(l.assignedTeacherId!))
              );
            }
            return false;
          })
        : [];

      const scopedSchedules =
        perms.manage_schedules || perms.view_classes_monitor || perms.monitor_attendance || canSeeSalaryPayroll
          ? db.schedules.filter(
              (s) =>
                isAccountant ||
                scopedStudentIds.has(s.studentId) ||
                scopedTeacherIds.has(s.teacherId)
            )
          : [];

      const scopedLogs =
        perms.view_teacher_reports || perms.monitor_attendance || perms.view_classes_monitor || canSeeSalaryPayroll
          ? db.lessonLogs.filter(
              (l) =>
                isAccountant ||
                scopedStudentIds.has(l.studentId) ||
                scopedTeacherIds.has(l.teacherId)
            )
          : [];

      const scopedMakeUps = db.makeUpClasses.filter(
        (m) => isAccountant || scopedStudentIds.has(m.studentId) || scopedTeacherIds.has(m.teacherId)
      );

      const scopedMessages = perms.handle_parent_messages
        ? db.parentMessages.filter(
            (pm) =>
              pm.coordinatorId === user.id ||
              (isManager && pm.coordinatorId && scopedCoordIds.has(pm.coordinatorId)) ||
              (pm.studentId && scopedStudentIds.has(pm.studentId)) ||
              !pm.coordinatorId
          )
        : [];

      const directMessages = db.directMessages.filter(
        (dm) =>
          dm.senderId === user.id ||
          dm.recipientId === user.id ||
          (perms.view_direct_messages &&
            (scopedTeacherIds.has(dm.senderId) ||
              scopedTeacherIds.has(dm.recipientId) ||
              (dm.studentId && scopedStudentIds.has(dm.studentId)) ||
              scopedStudentIds.has(dm.senderId) ||
              scopedStudentIds.has(dm.recipientId)))
      );

      const supervisionReminders = perms.view_supervision
        ? db.supervisionReminders.filter(
            (sr) =>
              sr.recipientId === user.id ||
              scopedTeacherIds.has(sr.recipientId) ||
              (isManager && scopedCoordIds.has(sr.recipientId))
          )
        : [];

      const notifications = db.notifications.filter(
        (n) =>
          n.recipientUserId === user.id ||
          (!n.recipientUserId && n.recipientRole === user.role)
      );

      const scopedLeaveRequests =
        perms.monitor_attendance || perms.manage_schedules || perms.view_supervision
          ? (db.teacherLeaveRequests || []).filter(
              (lr) => isAccountant || isManager || scopedTeacherIds.has(lr.teacherId)
            )
          : [];
      const scopedSupportTickets = perms.handle_support_complaints
        ? (db.supportTickets || []).filter(
            (st) =>
              isAccountant ||
              isManager ||
              st.coordinatorId === user.id ||
              (st.studentId && scopedStudentIds.has(st.studentId)) ||
              !st.coordinatorId
          )
        : [];

      res.json({
        ok: true,
        user: sanitizeUserForClient(user),
        effectivePermissions: perms,
        teachers,
        coordinators,
        parents,
        students:
          perms.view_students || isAccountant
            ? scopedStudents.map((s) => sanitizeUserForClient(attachPresence(s)))
            : [],
        leads: scopedLeads,
        schedules: scopedSchedules,
        lessonLogs: scopedLogs,
        makeUpClasses: scopedMakeUps,
        parentMessages: scopedMessages,
        directMessages,
        supervisionReminders,
        feeLedger: perms.view_fees || perms.manage_fees ? db.feeLedger : [],
        feeReminders: perms.view_fees || perms.send_fee_reminders ? db.feeReminders : [],
        invoices: perms.view_fees || perms.view_invoices || perms.manage_invoices ? db.invoices : [],
        payments: isAccountant && perms.view_payments ? db.payments : [],
        financeTransactions:
          isAccountant && (perms.view_finance || perms.manage_finance)
            ? db.financeTransactions
            : [],
        financeFxRates:
          isAccountant && (perms.view_finance || perms.manage_finance)
            ? db.financeFxRates
            : undefined,
        donationLedger:
          isAccountant && (perms.view_finance || perms.manage_finance)
            ? db.donationLedger || []
            : [],
        teacherSalaries: canSeeSalaryPayroll ? db.teacherSalaries : [],
        notifications,
        tuitionSettings: db.tuitionSettings,
        virtualRooms: perms.view_virtual_classrooms ? db.virtualRooms || [] : [],
        liveRooms: perms.view_virtual_classrooms ? getLiveRoomsSnapshot() : [],
        teacherLeaveRequests: scopedLeaveRequests,
        supportTickets: scopedSupportTickets,
        teacherMonthlyReports:
          isManager || isCoordinator
            ? (db.teacherMonthlyReports || []).filter((r) => scopedTeacherIds.has(r.teacherId))
            : [],
      });
      return;
    }

    // Parent role (optionally also enrolled as an adult student!)
    const linkedIds = new Set(user.linkedStudentIds || []);
    const selfStudentIds = new Set<string>(linkedIds);
    if (user.alsoEnrolledAsStudent) {
      selfStudentIds.add(user.id);
    }
    const children = db.portalUsers.filter(
      (u) => u.role === 'student' && linkedIds.has(u.id)
    );
    const teachers = db.portalUsers
      .filter((u) => u.role === 'teacher')
      .map((t) => {
        const tOnline = attachPresence(t);
        return {
          id: tOnline.id,
          fullName: tOnline.fullName,
          specialty: tOnline.specialty,
          timezone: tOnline.timezone,
          lastSeenAt: tOnline.lastSeenAt,
          defaultMeetingLink: tOnline.defaultMeetingLink,
        };
      });
    const schedules = db.schedules.filter((s) => selfStudentIds.has(s.studentId));
    const lessonLogs = db.lessonLogs.filter((l) => selfStudentIds.has(l.studentId));
    const makeUpClasses = db.makeUpClasses.filter(
      (m) =>
        selfStudentIds.has(m.studentId) &&
        m.approvalStatus !== 'Pending Approval' &&
        m.approvalStatus !== 'Declined'
    );
    const parentMessages = db.parentMessages.filter((pm) => pm.parentId === user.id);
    const directMessages = db.directMessages.filter(
      (dm) => dm.senderId === user.id || dm.recipientId === user.id
    );
    const feeLedger = db.feeLedger.filter((f) => selfStudentIds.has(f.studentId));
    const payments = db.payments.filter(
      (p) =>
        p.parentId === user.id ||
        (p.studentId && selfStudentIds.has(p.studentId)) ||
        (Array.isArray(p.studentIds) && p.studentIds.some((sid) => selfStudentIds.has(sid))) ||
        p.payerEmail.toLowerCase() === user.email.toLowerCase()
    );
    const invoices = db.invoices.filter(
      (inv) =>
        inv.parentId === user.id ||
        selfStudentIds.has(inv.studentId) ||
        inv.recipientEmail.toLowerCase() === user.email.toLowerCase()
    );
    const progressReports = db.progressReports.filter((r) => selfStudentIds.has(r.studentId));
    const certificates = db.certificates.filter((c) => selfStudentIds.has(c.studentId));
    const notifications = db.notifications.filter(
      (n) =>
        n.recipientUserId === user.id ||
        (!n.recipientUserId && n.recipientRole === 'parent')
    );
    const supportTickets = (db.supportTickets || []).filter(
      (st) => st.userId === user.id || (st.studentId && selfStudentIds.has(st.studentId))
    );
    const todayIso = new Date().toISOString().slice(0, 10);
    const childTeacherIds = new Set<string>(
      children.map((c) => c.assignedTeacherId).filter((x): x is string => Boolean(x))
    );
    if (user.alsoEnrolledAsStudent && user.assignedTeacherId) {
      childTeacherIds.add(user.assignedTeacherId);
    }
    const teacherLeaveAlerts = (db.teacherLeaveRequests || []).filter(
      (lr) =>
        lr.status === 'Approved' &&
        lr.endDate >= todayIso &&
        (childTeacherIds.has(lr.teacherId) ||
          (lr.affectedStudentIds || []).some((sid) => selfStudentIds.has(sid)))
    );
    const familyCourseIds = new Set<string>(user.enrolledSelfPacedIds || []);
    for (const c of children) {
      for (const cid of c.enrolledSelfPacedIds || []) {
        familyCourseIds.add(cid);
      }
    }
    const parentEnrolledCourses = db.selfPacedCourses.filter(
      (c) => familyCourseIds.has(c.id) || (user.alsoEnrolledAsStudent && c.priceUsd <= 0)
    );

    res.json({
      ok: true,
      user: sanitizeUserForClient(user),
      children: children.map((c) => ({
        ...sanitizeUserForClient(attachPresence(c)),
        meritSummary: computeStudentMeritProfile(db, c.id),
      })),
      teachers,
      schedules,
      lessonLogs,
      makeUpClasses,
      parentMessages,
      directMessages,
      feeLedger,
      notifications,
      tuitionSettings: db.tuitionSettings,
      payments,
      invoices,
      progressReports,
      certificates,
      supportTickets,
      teacherLeaveAlerts,
      enrolledCourses: parentEnrolledCourses,
      catalog: {
        selfPacedCourses: db.selfPacedCourses,
        ebooks: db.ebooks,
        appSubscriptionPlans: db.appSubscriptionPlans,
        interactiveCourses: db.interactiveCourses,
        livePlans: db.tuitionSettings.plans,
        paymentConfig: {
          paypalClientId: db.integrations.paypalClientId,
          paypalBusinessEmail: db.integrations.paypalBusinessEmail,
          paypalMeHandle: db.integrations.paypalMeHandle,
          paypalSandbox: db.integrations.paypalSandbox,
        },
      },
    });
  });

  app.post('/api/portal/heartbeat', requirePortalAuth, (req: Request, res: Response) => {
    const user = (req as PortalAuthenticatedRequest).portalUser!;
    markUserOnline(user.id);
    const nowIso = new Date().toISOString();
    const lastMs = user.lastSeenAt ? Date.parse(user.lastSeenAt) : 0;
    if (!lastMs || Date.now() - lastMs > 60000) {
      const db = readDatabase();
      const idx = db.portalUsers.findIndex((u) => u.id === user.id);
      if (idx !== -1) {
        db.portalUsers[idx] = { ...db.portalUsers[idx], lastSeenAt: nowIso };
        writeDatabase(db);
      }
    }
    res.json({ ok: true, lastSeenAt: nowIso });
  });

  const validateSafeAvatarInput = (rawAvatar: unknown): { ok: true; value?: string } | { ok: false; error: string } => {
    if (rawAvatar === null || rawAvatar === '') return { ok: true, value: undefined };
    if (typeof rawAvatar !== 'string') return { ok: false, error: 'Invalid profile image format.' };
    const trimmed = rawAvatar.trim();
    if (!trimmed) return { ok: true, value: undefined };
    if (trimmed.length > 650000) {
      return { ok: false, error: 'Profile image is too large (max ~450 KB).' };
    }
    const lower = trimmed.toLowerCase();
    if (lower.includes('<script') || lower.startsWith('data:image/svg')) {
      return { ok: false, error: 'Unsupported or unsafe image type.' };
    }
    if (
      /^data:image\/(png|jpeg|jpg|webp);base64,[a-z0-9+/=]+$/i.test(trimmed) ||
      /^https:\/\/[^\s<>"']+$/i.test(trimmed)
    ) {
      return { ok: true, value: trimmed };
    }
    return { ok: false, error: 'Profile photo must be PNG, JPEG, WebP, or an HTTPS URL.' };
  };

  app.patch('/api/portal/profile', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const db = readDatabase();
    const idx = db.portalUsers.findIndex((u) => u.id === caller.id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'User account not found.' });
      return;
    }

    const existing = db.portalUsers[idx];
    const nextFullName =
      typeof body.fullName === 'string' && sanitizeText(body.fullName, 120).length >= 2
        ? sanitizeText(body.fullName, 120)
        : existing.fullName;
    const nextPhone =
      typeof body.phone === 'string' ? sanitizeText(body.phone, 40) : existing.phone;
    const nextTimezone =
      typeof body.timezone === 'string' && sanitizeText(body.timezone, 120)
        ? sanitizeText(body.timezone, 120)
        : existing.timezone;
    const nextSpecialty =
      existing.role === 'teacher' && typeof body.specialty === 'string'
        ? sanitizeText(body.specialty, 120)
        : existing.specialty;

    let nextAvatarUrl = existing.avatarUrl;
    if ('avatarUrl' in body) {
      const avCheck = validateSafeAvatarInput(body.avatarUrl);
      if (!avCheck.ok) {
        res.status(400).json({ ok: false, error: avCheck.error });
        return;
      }
      nextAvatarUrl = avCheck.value;
    }

    db.portalUsers[idx] = {
      ...existing,
      fullName: nextFullName,
      phone: nextPhone,
      timezone: nextTimezone,
      specialty: nextSpecialty,
      avatarUrl: nextAvatarUrl,
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json({ ok: true, user: sanitizeUserForClient(db.portalUsers[idx]) });
  });

  app.patch('/api/admin/profile', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const db = readDatabase();
    const prev: AdminProfileInfo = db.adminProfile || {
      fullName: 'Academy Administrator',
      email: process.env.ADMIN_EMAIL || 'admin@alfurqanacademy.online',
      timezone: 'Asia/Karachi (PKT)',
      phone: '',
      avatarUrl: undefined,
    };
    const nextFullName =
      typeof body.fullName === 'string' && sanitizeText(body.fullName, 120).length >= 2
        ? sanitizeText(body.fullName, 120)
        : prev.fullName;
    const nextPhone =
      typeof body.phone === 'string' ? sanitizeText(body.phone, 40) : prev.phone;
    const nextTimezone =
      typeof body.timezone === 'string' && sanitizeText(body.timezone, 120)
        ? sanitizeText(body.timezone, 120)
        : prev.timezone;

    let nextAvatarUrl = prev.avatarUrl;
    if ('avatarUrl' in body) {
      const avCheck = validateSafeAvatarInput(body.avatarUrl);
      if (!avCheck.ok) {
        res.status(400).json({ ok: false, error: avCheck.error });
        return;
      }
      nextAvatarUrl = avCheck.value;
    }

    const updated = {
      fullName: nextFullName,
      email: prev.email,
      phone: nextPhone,
      timezone: nextTimezone,
      avatarUrl: nextAvatarUrl,
      updatedAt: new Date().toISOString(),
    };
    db.adminProfile = updated;
    writeDatabase(db);
    res.json({
      ok: true,
      user: {
        id: 'admin',
        role: 'admin',
        ...updated,
      },
    });
  });

  app.post('/api/portal/substitute-requests/:id/respond', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const makeUpId = sanitizeText(req.params.id, 80);
    const decision =
      req.body?.decision === 'approve'
        ? 'approve'
        : req.body?.decision === 'decline'
          ? 'decline'
          : null;
    const reason = sanitizeText(req.body?.reason, 240);

    if (!makeUpId || !decision) {
      res.status(400).json({ ok: false, error: 'Valid request ID and decision (approve or decline) are required.' });
      return;
    }

    const db = readDatabase();
    const targetMk = db.makeUpClasses.find((m) => m.id === makeUpId);
    if (!targetMk) {
      res.status(404).json({ ok: false, error: 'Substitute arrangement request not found.' });
      return;
    }

    const isAuthorizedStaff =
      (caller.role === 'manager' || caller.role === 'coordinator') &&
      (hasStaffPermission(db, caller, 'manage_schedules') ||
        hasStaffPermission(db, caller, 'monitor_attendance'));

    if (!isAuthorizedStaff) {
      res.status(403).json({
        ok: false,
        error: 'Substitute arrangements must be approved by Admin, Manager, or Coordinator before reaching families.',
      });
      return;
    }

    const result = respondToSubstituteApproval(db, {
      makeUpId,
      responderUserId: caller.id,
      responderName: caller.fullName,
      responderRole: 'staff',
      decision,
      reason,
    });
    if (!result.ok) {
      res.status(404).json({ ok: false, error: result.error || 'Substitute arrangement not found.' });
      return;
    }

    writeDatabase(db);
    if (decision === 'approve' && result.makeUp && !result.alreadyResolved) {
      sendSubstituteConfirmedEmails(db, result.makeUp, caller.fullName, resolveServerBaseUrl(req)).catch(() => {});
    }
    res.json({
      ok: true,
      makeUp: result.makeUp,
      alreadyResolved: Boolean(result.alreadyResolved),
    });
  });

  app.post('/api/admin/substitute-requests/:id/respond', requireAdmin, (req: Request, res: Response) => {
    const makeUpId = sanitizeText(req.params.id, 80);
    const decision =
      req.body?.decision === 'approve'
        ? 'approve'
        : req.body?.decision === 'decline'
          ? 'decline'
          : null;
    const reason = sanitizeText(req.body?.reason, 240);

    if (!makeUpId || !decision) {
      res.status(400).json({ ok: false, error: 'Valid request ID and decision are required.' });
      return;
    }

    const db = readDatabase();
    const adminActorName = db.adminProfile?.fullName || 'Academy Administrator';
    const result = respondToSubstituteApproval(db, {
      makeUpId,
      responderUserId: 'admin',
      responderName: adminActorName,
      responderRole: 'admin',
      decision,
      reason,
    });
    if (!result.ok) {
      res.status(404).json({ ok: false, error: result.error || 'Substitute arrangement not found.' });
      return;
    }
    writeDatabase(db);
    if (decision === 'approve' && result.makeUp && !result.alreadyResolved) {
      sendSubstituteConfirmedEmails(db, result.makeUp, adminActorName, resolveServerBaseUrl(req)).catch(() => {});
    }
    res.json({ ok: true, makeUp: result.makeUp, alreadyResolved: Boolean(result.alreadyResolved) });
  });

  app.get('/api/portal/messages', requirePortalAuth, (req: Request, res: Response) => {
    const user = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    const list = db.directMessages.filter(
      (dm) => dm.senderId === user.id || dm.recipientId === user.id
    );
    res.json({ ok: true, directMessages: list });
  });

  app.post('/api/admin/messages', requireAdmin, (req: Request, res: Response) => {
    const db = readDatabase();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const recipientId = sanitizeText(body.recipientId, 80);
    const text = sanitizeMultilineText(body.body, 1500);
    if (!recipientId || !text) {
      res.status(400).json({ ok: false, error: 'Recipient and message text are required.' });
      return;
    }
    const recipient = db.portalUsers.find((u) => u.id === recipientId && u.active);
    if (!recipient) {
      res.status(404).json({ ok: false, error: 'Recipient account not found.' });
      return;
    }
    const dm: DirectMessageRecord = {
      id: crypto.randomUUID(),
      senderId: 'admin',
      senderName: 'Academy Administrator',
      senderRole: 'admin',
      recipientId: recipient.id,
      recipientName: recipient.fullName,
      recipientRole: recipient.role,
      body: text,
      createdAt: new Date().toISOString(),
    };
    db.directMessages.push(dm);
    if (db.directMessages.length > 5000) {
      db.directMessages = db.directMessages.slice(-5000);
    }
    pushNotification(db, {
      recipientRole: recipient.role,
      recipientUserId: recipient.id,
      title: 'Message from Academy Administrator',
      message: text.slice(0, 140),
      category: 'message',
      targetTab: 'messages',
    });
    writeDatabase(db);
    res.status(201).json({ ok: true, directMessage: dm });
  });

  app.post('/api/portal/messages', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const recipientId = sanitizeText(body.recipientId, 80);
    const studentIdHint = sanitizeText(body.studentId, 80);
    const text = sanitizeMultilineText(body.body, 1500);

    if (!recipientId || text.length < 1) {
      res.status(400).json({ ok: false, error: 'Recipient and message text are required.' });
      return;
    }

    // Special virtual recipient: Academy Administrator (reachable directly by Teachers)
    if (recipientId === 'admin') {
      if (caller.role !== 'teacher' && caller.role !== 'coordinator' && caller.role !== 'manager') {
        res.status(403).json({ ok: false, error: 'Only teachers and staff can message Admin directly here.' });
        return;
      }
      const dm: DirectMessageRecord = {
        id: crypto.randomUUID(),
        senderId: caller.id,
        senderName: caller.fullName,
        senderRole: caller.role,
        recipientId: 'admin',
        recipientName: 'Academy Administrator',
        recipientRole: 'admin',
        body: text,
        createdAt: new Date().toISOString(),
      };
      db.directMessages.push(dm);
      if (db.directMessages.length > 5000) {
        db.directMessages = db.directMessages.slice(-5000);
      }
      pushNotification(db, {
        recipientRole: 'admin',
        title: `Direct Message from ${caller.fullName} (${caller.role})`,
        message: text.slice(0, 140),
        category: 'message',
        targetTab: 'notifications',
      });
      writeDatabase(db);
      res.status(201).json({ ok: true, directMessage: dm });
      return;
    }

    const recipient = db.portalUsers.find((u) => u.id === recipientId && u.active);
    if (!recipient) {
      res.status(404).json({ ok: false, error: 'Recipient account not found or inactive.' });
      return;
    }

    let linkedStudent: PortalUser | undefined;

    if (caller.role === 'teacher') {
      const hasSubStudent = (sid: string) =>
        db.makeUpClasses.some(
          (m) =>
            m.teacherId === caller.id &&
            m.studentId === sid &&
            m.status !== 'Cancelled' &&
            m.approvalStatus !== 'Pending Approval' &&
            m.approvalStatus !== 'Declined'
        );
      if (recipient.role === 'student') {
        if (recipient.assignedTeacherId !== caller.id && !hasSubStudent(recipient.id)) {
          res.status(403).json({
            ok: false,
            error: 'You can only message students currently assigned to you.',
          });
          return;
        }
        linkedStudent = recipient;
      } else if (recipient.role === 'parent') {
        const matchStudent = db.portalUsers.find(
          (s) =>
            s.role === 'student' &&
            (s.assignedTeacherId === caller.id || hasSubStudent(s.id)) &&
            (s.studentStatus || 'active') === 'active' &&
            recipient.linkedStudentIds?.includes(s.id) &&
            (!studentIdHint || s.id === studentIdHint)
        );
        if (!matchStudent) {
          res.status(403).json({
            ok: false,
            error: 'You can only message parents of students currently assigned to you.',
          });
          return;
        }
        linkedStudent = matchStudent;
      } else if (recipient.role === 'coordinator' || recipient.role === 'manager') {
        // Allowed: teachers can message coordinators and managers directly
      } else {
        res.status(403).json({
          ok: false,
          error: 'Teachers can message Admin, Managers, Coordinators, and assigned students/parents.',
        });
        return;
      }
    } else if (caller.role === 'coordinator' || caller.role === 'manager') {
      if (recipient.role !== 'teacher' && recipient.role !== 'coordinator' && recipient.role !== 'manager') {
        res.status(403).json({
          ok: false,
          error: 'Staff direct chat supports teachers and management contacts.',
        });
        return;
      }
    } else if (caller.role === 'student') {
      const isSubTeacher = db.makeUpClasses.some(
        (m) =>
          m.teacherId === recipient.id &&
          m.studentId === caller.id &&
          m.status !== 'Cancelled' &&
          m.approvalStatus !== 'Pending Approval' &&
          m.approvalStatus !== 'Declined'
      );
      if (recipient.role !== 'teacher' || (caller.assignedTeacherId !== recipient.id && !isSubTeacher)) {
        res.status(403).json({
          ok: false,
          error: 'You can only message your currently assigned teacher.',
        });
        return;
      }
      linkedStudent = caller;
    } else if (caller.role === 'parent') {
      if (recipient.role !== 'teacher') {
        res.status(403).json({
          ok: false,
          error: 'Please select your child’s currently assigned teacher.',
        });
        return;
      }
      const matchChild = db.portalUsers.find(
        (s) =>
          s.role === 'student' &&
          caller.linkedStudentIds?.includes(s.id) &&
          (s.assignedTeacherId === recipient.id ||
            db.makeUpClasses.some(
              (m) =>
                m.teacherId === recipient.id &&
                m.studentId === s.id &&
                m.status !== 'Cancelled' &&
                m.approvalStatus !== 'Pending Approval' &&
                m.approvalStatus !== 'Declined'
            )) &&
          (!studentIdHint || s.id === studentIdHint)
      );
      if (!matchChild) {
        res.status(403).json({
          ok: false,
          error: 'This teacher is not currently assigned to your child.',
        });
        return;
      }
      linkedStudent = matchChild;
    } else {
      res.status(403).json({ ok: false, error: 'Direct portal chat is not enabled for this role.' });
      return;
    }

    const dm: DirectMessageRecord = {
      id: crypto.randomUUID(),
      senderId: caller.id,
      senderName: caller.fullName,
      senderRole: caller.role,
      recipientId: recipient.id,
      recipientName: recipient.fullName,
      recipientRole: recipient.role,
      studentId: linkedStudent?.id,
      studentName: linkedStudent?.fullName,
      body: text,
      createdAt: new Date().toISOString(),
    };
    db.directMessages.push(dm);
    if (db.directMessages.length > 5000) {
      db.directMessages = db.directMessages.slice(-5000);
    }

    pushNotification(db, {
      recipientRole: recipient.role,
      recipientUserId: recipient.id,
      title: `Message from ${caller.fullName}`,
      message: `${linkedStudent ? `[${linkedStudent.fullName}] ` : ''}${text.slice(0, 140)}`,
      category: 'message',
      targetTab: recipient.role === 'coordinator' || recipient.role === 'manager' ? 'messages' : 'messages',
    });

    writeDatabase(db);
    res.status(201).json({ ok: true, directMessage: dm });
  });

  app.put('/api/portal/teacher/availability', requirePortalAuth, (req: Request, res: Response) => {
    const teacher = (req as PortalAuthenticatedRequest).portalUser!;
    if (teacher.role !== 'teacher') {
      res.status(403).json({
        ok: false,
        error: 'Only teachers can update teaching availability.',
      });
      return;
    }
    const db = readDatabase();
    const index = db.portalUsers.findIndex((u) => u.id === teacher.id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Teacher account not found.' });
      return;
    }
    const normalized = normalizeTeacherAvailability(req.body?.availability) || {};
    db.portalUsers[index] = {
      ...db.portalUsers[index],
      teacherWeeklyAvailability: normalized,
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json({ ok: true, user: sanitizeUserForClient(db.portalUsers[index]) });
  });

  app.get('/api/portal/teacher/featured-profile', requirePortalAuth, (req: Request, res: Response) => {
    const teacher = (req as PortalAuthenticatedRequest).portalUser!;
    if (teacher.role !== 'teacher') {
      res.status(403).json({ ok: false, error: 'Only teachers can access public instructor availability.' });
      return;
    }
    const db = readDatabase();
    const matched = (db.featuredTeachers || []).find(
      (ft) =>
        ft.portalUserId === teacher.id ||
        ft.name.toLowerCase() === teacher.fullName.toLowerCase()
    );
    res.json({ ok: true, featuredProfile: matched || null });
  });

  app.put('/api/portal/teacher/featured-profile', requirePortalAuth, (req: Request, res: Response) => {
    const teacher = (req as PortalAuthenticatedRequest).portalUser!;
    if (teacher.role !== 'teacher') {
      res.status(403).json({ ok: false, error: 'Only teachers can update public instructor availability.' });
      return;
    }
    const db = readDatabase();
    const idx = (db.featuredTeachers || []).findIndex(
      (ft) =>
        ft.portalUserId === teacher.id ||
        ft.name.toLowerCase() === teacher.fullName.toLowerCase()
    );
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Your account is not linked to a Featured Teacher profile yet.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const nextTz = sanitizeText(body.timezone, 80) || db.featuredTeachers[idx].timezone;
    const rawSlots =
      body.availableSlotsByDay && typeof body.availableSlotsByDay === 'object'
        ? (body.availableSlotsByDay as Record<string, unknown>)
        : null;
    const updatedSlots: Record<string, string[]> = { ...db.featuredTeachers[idx].availableSlotsByDay };
    if (rawSlots) {
      for (const dk of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
        if (Array.isArray(rawSlots[dk])) {
          updatedSlots[dk] = Array.from(
            new Set(
              (rawSlots[dk] as unknown[])
                .map((s) => sanitizeText(s, 10))
                .filter((s) => /^\d{2}:\d{2}$/.test(s))
            )
          ).sort();
        }
      }
    }
    db.featuredTeachers[idx] = {
      ...db.featuredTeachers[idx],
      timezone: nextTz,
      availableSlotsByDay: updatedSlots,
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json({ ok: true, featuredProfile: db.featuredTeachers[idx] });
  });

  app.post('/api/portal/lesson-logs', requirePortalAuth, (req: Request, res: Response) => {
    const teacher = (req as PortalAuthenticatedRequest).portalUser!;
    if (teacher.role !== 'teacher') {
      res.status(403).json({
        ok: false,
        error: 'Only teachers can record lesson attendance and progress logs.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const date =
      sanitizeText(body.date, 24) || new Date().toISOString().slice(0, 10);
    const todayMs = Date.now();
    const dateMs = Date.parse(`${date}T12:00:00Z`);
    const diffDays = Math.round((todayMs - dateMs) / 86400000);
    if (diffDays < -1 || diffDays > 7) {
      res.status(400).json({
        ok: false,
        error: 'Attendance and lesson logs can only be recorded for today or within the past 7 days.',
      });
      return;
    }
    const attendanceRaw = sanitizeText(body.attendance, 20) as AttendanceStatus;
    const attendance: AttendanceStatus = VALID_ATTENDANCE_STATUSES.includes(
      attendanceRaw
    )
      ? attendanceRaw
      : 'Present';
    const lessonCovered = sanitizeText(body.lessonCovered, 220);
    const homework = sanitizeMultilineText(body.homework, 500);
    const dueDate = sanitizeText(body.dueDate, 24) || undefined;
    const attachmentUrl = validateSafeAttachmentUrl(body.attachmentUrl) || undefined;
    const attachmentName = sanitizeText(body.attachmentName, 120) || undefined;
    const attachmentType: 'image' | 'pdf' | undefined =
      body.attachmentType === 'pdf'
        ? 'pdf'
        : body.attachmentType === 'image'
          ? 'image'
          : undefined;
    const linkCheck = validateOptionalHttpsUrl(body.resourceLinkUrl);
    if (!linkCheck.valid) {
      res.status(400).json({
        ok: false,
        error: 'Homework video / resource link must start with https://',
      });
      return;
    }
    const resourceLinkUrl = linkCheck.value || undefined;
    const resourceLinkTitle = sanitizeText(body.resourceLinkTitle, 120) || undefined;
    const teacherNotes = sanitizeMultilineText(body.teacherNotes, 800);
    const ratingNum = Number(body.tajweedRating);
    const tajweedRating = Number.isFinite(ratingNum)
      ? Math.max(1, Math.min(5, Math.round(ratingNum)))
      : 5;
    const awardNum = Number(body.awardPoints);
    const awardPoints = Number.isFinite(awardNum)
      ? Math.max(0, Math.min(20, Math.round(awardNum)))
      : 0;
    const currentMilestone = sanitizeText(body.currentMilestone, 160);

    if (lessonCovered.length < 2) {
      res.status(400).json({
        ok: false,
        error: 'Please enter the lesson or Surah covered in class.',
      });
      return;
    }

    const db = readDatabase();
    const studentIndex = db.portalUsers.findIndex(
      (u) =>
        u.id === studentId &&
        u.role === 'student' &&
        (u.assignedTeacherId === teacher.id ||
          db.makeUpClasses.some(
            (m) => m.teacherId === teacher.id && m.studentId === studentId && m.status !== 'Cancelled'
          ))
    );
    if (studentIndex === -1) {
      res.status(403).json({
        ok: false,
        error: 'You can only record lessons for students assigned to you.',
      });
      return;
    }

    const student = db.portalUsers[studentIndex];
    if (currentMilestone || awardPoints > 0) {
      db.portalUsers[studentIndex] = {
        ...student,
        currentMilestone: currentMilestone || student.currentMilestone,
        meritPoints: Math.min(10000, (student.meritPoints || 0) + awardPoints),
        updatedAt: new Date().toISOString(),
      };
    }

    // Multiple Attachments (Images & PDFs)
    const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
    const attachments: HomeworkAttachmentItem[] = rawAttachments
      .reduce<HomeworkAttachmentItem[]>((acc, item: unknown) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const safeUrl = validateSafeAttachmentUrl(obj.url);
        if (!safeUrl) return acc;
        const name = sanitizeText(obj.name, 120) || 'Worksheet';
        const type: 'image' | 'pdf' = obj.type === 'pdf' ? 'pdf' : 'image';
        const sizeBytes = Number(obj.sizeBytes) || undefined;
        acc.push({ url: safeUrl, name, type, sizeBytes });
        return acc;
      }, [])
      .slice(0, 15);

    if (attachments.length === 0 && attachmentUrl) {
      attachments.push({
        url: attachmentUrl,
        name: attachmentName || 'Worksheet',
        type: attachmentType || 'image',
      });
    }

    // Multiple Video Links
    const rawVideoLinks = Array.isArray(body.videoLinks) ? body.videoLinks : [];
    const videoLinks: HomeworkVideoLinkItem[] = rawVideoLinks
      .reduce<HomeworkVideoLinkItem[]>((acc, item: unknown) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const check = validateOptionalHttpsUrl(obj.url);
        if (!check.valid || !check.value) return acc;
        const title = sanitizeText(obj.title, 120) || undefined;
        acc.push({ url: check.value, title });
        return acc;
      }, [])
      .slice(0, 10);

    if (videoLinks.length === 0 && resourceLinkUrl) {
      videoLinks.push({
        url: resourceLinkUrl,
        title: resourceLinkTitle,
      });
    }

    const existingAutoIdx = db.lessonLogs.findIndex(
      (l) => l.studentId === student.id && l.date === date && l.autoRecorded
    );
    let newLog: LessonLog;
    if (existingAutoIdx !== -1) {
      const existingAuto = db.lessonLogs[existingAutoIdx];
      newLog = {
        ...existingAuto,
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        lessonCovered,
        homework,
        dueDate,
        attachmentUrl: attachments[0]?.url || attachmentUrl,
        attachmentName: attachments[0]?.name || attachmentName,
        attachmentType: attachments[0]?.type || attachmentType,
        attachments,
        resourceLinkUrl: videoLinks[0]?.url || resourceLinkUrl,
        resourceLinkTitle: videoLinks[0]?.title || resourceLinkTitle,
        videoLinks,
        teacherNotes: teacherNotes || existingAuto.teacherNotes,
        tajweedRating,
      };
      db.lessonLogs[existingAutoIdx] = newLog;
    } else {
      newLog = {
        id: crypto.randomUUID(),
        studentId: student.id,
        studentName: student.fullName,
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        date,
        attendance: existingAutoIdx !== -1 ? db.lessonLogs[existingAutoIdx].attendance : 'Present',
        lessonCovered,
        homework,
        dueDate,
        attachmentUrl: attachments[0]?.url || attachmentUrl,
        attachmentName: attachments[0]?.name || attachmentName,
        attachmentType: attachments[0]?.type || attachmentType,
        attachments,
        resourceLinkUrl: videoLinks[0]?.url || resourceLinkUrl,
        resourceLinkTitle: videoLinks[0]?.title || resourceLinkTitle,
        videoLinks,
        teacherNotes,
        tajweedRating,
        homeworkCompleted: false,
        createdAt: new Date().toISOString(),
      };
      db.lessonLogs.unshift(newLog);
    }

    if (homework) {
      pushNotification(db, {
        recipientRole: 'student',
        recipientUserId: student.id,
        title: `New Homework Assigned: ${lessonCovered}`,
        message: `${teacher.fullName}: ${homework}${dueDate ? ` (Due ${dueDate})` : ''}`,
        category: 'homework',
        targetTab: 'homework',
      });
      const parents = db.portalUsers.filter(
        (u) => u.role === 'parent' && u.linkedStudentIds?.includes(student.id)
      );
      for (const p of parents) {
        pushNotification(db, {
          recipientRole: 'parent',
          recipientUserId: p.id,
          title: `Homework for ${student.fullName}`,
          message: `${lessonCovered}: ${homework}`,
          category: 'homework',
          targetTab: 'reports',
        });
      }
    }

    writeDatabase(db);
    res.status(201).json({ ok: true, log: newLog });
  });

  app.post('/api/portal/teacher/merit', requirePortalAuth, (req: Request, res: Response) => {
    const teacher = (req as PortalAuthenticatedRequest).portalUser!;
    if (teacher.role !== 'teacher') {
      res.status(403).json({
        ok: false,
        error: 'Only teachers can award or adjust student merit points.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const deltaNum = Number(body.delta);
    const delta = Number.isFinite(deltaNum)
      ? Math.max(-10, Math.min(25, Math.round(deltaNum)))
      : 0;

    if (!studentId || delta === 0) {
      res.status(400).json({ ok: false, error: 'Student ID and non-zero point delta are required.' });
      return;
    }

    const db = readDatabase();
    const index = db.portalUsers.findIndex(
      (u) =>
        u.id === studentId &&
        u.role === 'student' &&
        u.assignedTeacherId === teacher.id
    );
    if (index === -1) {
      res.status(403).json({
        ok: false,
        error: 'You can only award merit points to students assigned to you.',
      });
      return;
    }

    const student = db.portalUsers[index];
    const nextMerit = Math.max(0, Math.min(10000, (student.meritPoints || 0) + delta));
    db.portalUsers[index] = {
      ...student,
      meritPoints: nextMerit,
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json({ ok: true, user: sanitizeUserForClient(db.portalUsers[index]) });
  });

  app.post(
    '/api/portal/teacher/attendance-batch',
    requirePortalAuth,
    (req: Request, res: Response) => {
      res.status(403).json({
        ok: false,
        error:
          'Manual attendance register is disabled. Student attendance is recorded automatically when participants join Live Virtual Classrooms.',
      });
      return;
    }
  );

  app.post(
    '/api/portal/teacher/attendance-batch-legacy-disabled',
    requirePortalAuth,
    (req: Request, res: Response) => {
      const teacher = (req as PortalAuthenticatedRequest).portalUser!;
      if (teacher.role !== 'teacher') {
        res.status(403).json({
          ok: false,
          error: 'Only teachers can submit class attendance registers.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const date =
        sanitizeText(body.date, 24) || new Date().toISOString().slice(0, 10);
      const clientToday =
        sanitizeText(body.clientToday, 24) || new Date().toISOString().slice(0, 10);
      const serverTodayMs = Date.parse(new Date().toISOString().slice(0, 10));
      const clientTodayMs = Date.parse(clientToday);
      const requestedDateMs = Date.parse(date);
      const sevenDaysMs = 7 * 86400000;
      if (
        Number.isNaN(requestedDateMs) ||
        Number.isNaN(clientTodayMs) ||
        Math.abs(clientTodayMs - serverTodayMs) > 86400000 * 1.5 ||
        requestedDateMs > clientTodayMs + 3600000 ||
        clientTodayMs - requestedDateMs > sevenDaysMs + 3600000
      ) {
        res.status(400).json({
          ok: false,
          error:
            'Attendance can only be marked or updated for today or within the past 7 days.',
        });
        return;
      }

      const rawEntries = Array.isArray(body.entries) ? body.entries : [];

      if (rawEntries.length === 0 || rawEntries.length > 100) {
        res.status(400).json({
          ok: false,
          error: 'Please include between 1 and 100 attendance entries.',
        });
        return;
      }

      const weekday = getWeekdayCodeUtcOrLocal(date);
      const db = readDatabase();
      const assignedMap = new Map(
        db.portalUsers
          .filter((u) => u.role === 'student' && u.assignedTeacherId === teacher.id)
          .map((u) => [u.id, u])
      );

      let updatedCount = 0;
      for (const item of rawEntries) {
        if (!item || typeof item !== 'object') continue;
        const entry = item as Record<string, unknown>;
        const studentId = sanitizeText(entry.studentId, 80);
        const student = assignedMap.get(studentId);
        if (!student) continue;

        // Verify student actually has a scheduled class or scheduled Make-Up on this day
        const hasScheduledClassToday = db.schedules.some(
          (s) =>
            s.teacherId === teacher.id &&
            s.studentId === studentId &&
            s.active !== false &&
            s.daysOfWeek.some(
              (d) => d.trim().slice(0, 3).toLowerCase() === weekday.toLowerCase()
            )
        );
        const hasMakeUpToday = db.makeUpClasses.some(
          (m) =>
            m.teacherId === teacher.id &&
            m.studentId === studentId &&
            m.makeUpDate === date &&
            m.status !== 'Cancelled'
        );
        if (!hasScheduledClassToday && !hasMakeUpToday) {
          continue;
        }

        const attRaw = sanitizeText(entry.attendance, 20) as AttendanceStatus;
        const attendance: AttendanceStatus = VALID_ATTENDANCE_STATUSES.includes(attRaw)
          ? attRaw
          : 'Present';
        const note = sanitizeText(entry.note, 200);

        const existingIndex = db.lessonLogs.findIndex(
          (l) => l.studentId === studentId && l.teacherId === teacher.id && l.date === date
        );
        if (existingIndex !== -1) {
          db.lessonLogs[existingIndex] = {
            ...db.lessonLogs[existingIndex],
            attendance,
            teacherNotes: note || db.lessonLogs[existingIndex].teacherNotes,
          };
        } else {
          db.lessonLogs.unshift({
            id: crypto.randomUUID(),
            studentId: student.id,
            studentName: student.fullName,
            teacherId: teacher.id,
            teacherName: teacher.fullName,
            date,
            attendance,
            lessonCovered: `Daily Attendance Register (${attendance})`,
            homework: '',
            teacherNotes: note || '',
            tajweedRating: attendance === 'Present' ? 5 : attendance === 'Late' ? 4 : 3,
            homeworkCompleted: false,
            createdAt: new Date().toISOString(),
          });
        }
        updatedCount += 1;
      }

      if (updatedCount === 0) {
        res.status(400).json({
          ok: false,
          error:
            'No students matched a booked class on today’s schedule. Only students scheduled today can have attendance marked.',
        });
        return;
      }

      writeDatabase(db);
      res.json({ ok: true, updatedCount });
    }
  );

  // Automatic Make-Up Class Workflow: schedules make-up, updates Teacher & Student timetables, sends notifications & emails
  app.post(
    '/api/portal/teacher/makeup',
    requirePortalAuth,
    async (req: Request, res: Response) => {
      const teacher = (req as PortalAuthenticatedRequest).portalUser!;
      if (teacher.role !== 'teacher') {
        res.status(403).json({
          ok: false,
          error: 'Only teachers can schedule make-up classes from attendance.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const studentId = sanitizeText(body.studentId, 80);
      const originalDate =
        sanitizeText(body.originalDate, 24) || new Date().toISOString().slice(0, 10);
      const makeUpDate = sanitizeText(body.makeUpDate, 24);
      const timeSlot = sanitizeText(body.timeSlot, 40);
      const reason = sanitizeText(body.reason, 260);
      const durationRaw = Number(body.durationMinutes);
      const durationMinutes: 30 | 40 | 60 =
        durationRaw === 40 || durationRaw === 60 ? durationRaw : 30;

      if (!/^\d{4}-\d{2}-\d{2}$/.test(makeUpDate) || !timeSlot) {
        res.status(400).json({
          ok: false,
          error: 'Please choose a valid make-up class date and time slot.',
        });
        return;
      }

      const db = readDatabase();
      const student = db.portalUsers.find(
        (u) =>
          u.id === studentId &&
          u.role === 'student' &&
          u.assignedTeacherId === teacher.id
      );
      if (!student) {
        res.status(403).json({
          ok: false,
          error: 'Student is not assigned to your teacher account.',
        });
        return;
      }

      const matchingSch = db.schedules.find(
        (s) => s.teacherId === teacher.id && s.studentId === student.id && s.active !== false
      );
      const meetingLink = matchingSch?.meetingLink || teacher.defaultMeetingLink || '';
      const courseTitle =
        matchingSch?.courseTitle || student.courseTitle || 'Quran Reading with Tajweed';

      const linkedParent = db.portalUsers.find(
        (u) => u.role === 'parent' && u.linkedStudentIds?.includes(student.id)
      );

      const newMakeUp: MakeUpClassRecord = {
        id: crypto.randomUUID(),
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        studentId: student.id,
        studentName: student.fullName,
        parentId: linkedParent?.id,
        originalDate,
        makeUpDate,
        timeSlot,
        durationMinutes,
        courseTitle,
        meetingLink,
        reason: reason || 'Scheduled Make-Up Session',
        status: 'Scheduled',
        createdAt: new Date().toISOString(),
      };
      db.makeUpClasses.unshift(newMakeUp);

      // Update or create originalDate attendance log as 'Make-Up'
      const logIdx = db.lessonLogs.findIndex(
        (l) => l.studentId === student.id && l.teacherId === teacher.id && l.date === originalDate
      );
      const logNote = `Make-Up rescheduled to ${makeUpDate} at ${timeSlot}${
        reason ? ` (${reason})` : ''
      }`;
      if (logIdx !== -1) {
        db.lessonLogs[logIdx] = {
          ...db.lessonLogs[logIdx],
          attendance: 'Make-Up',
          teacherNotes: logNote,
        };
      } else {
        db.lessonLogs.unshift({
          id: crypto.randomUUID(),
          studentId: student.id,
          studentName: student.fullName,
          teacherId: teacher.id,
          teacherName: teacher.fullName,
          date: originalDate,
          attendance: 'Make-Up',
          lessonCovered: `Make-Up Scheduled for ${makeUpDate} (${timeSlot})`,
          homework: '',
          teacherNotes: logNote,
          tajweedRating: 4,
          homeworkCompleted: false,
          createdAt: new Date().toISOString(),
        });
      }

      const noticeTitle = `Make-Up Class Scheduled: ${makeUpDate} at ${timeSlot}`;
      const noticeMsg = `${teacher.fullName} scheduled a ${durationMinutes}-min Make-Up class for ${student.fullName} (${courseTitle}) on ${makeUpDate} at ${timeSlot}.`;

      pushNotification(db, {
        recipientRole: 'student',
        recipientUserId: student.id,
        title: noticeTitle,
        message: noticeMsg,
        category: 'makeup',
        targetTab: 'overview',
      });
      if (linkedParent) {
        pushNotification(db, {
          recipientRole: 'parent',
          recipientUserId: linkedParent.id,
          title: noticeTitle,
          message: noticeMsg,
          category: 'makeup',
          targetTab: 'overview',
        });
      }
      if (student.assignedCoordinatorId) {
        pushNotification(db, {
          recipientRole: 'coordinator',
          recipientUserId: student.assignedCoordinatorId,
          title: noticeTitle,
          message: noticeMsg,
          category: 'makeup',
          targetTab: 'schedules',
        });
      }
      pushNotification(db, {
        recipientRole: 'admin',
        title: noticeTitle,
        message: noticeMsg,
        category: 'makeup',
        targetTab: 'schedules',
      });

      writeDatabase(db);

      // Best-effort email notice to student and parent
      const recipients = Array.from(
        new Set([student.email, linkedParent?.email].filter((e): e is string => Boolean(e && isValidEmail(e))))
      );
      const renderedMakeup = buildBrandedAcademyEmail({
        headerBadge: 'Schedule Update',
        arabicGreeting: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
        headline: 'Make-Up Class Scheduled',
        subheadline: `${student.fullName} · ${makeUpDate} at ${timeSlot}`,
        recipientName: linkedParent?.fullName || student.fullName,
        paragraphs: [noticeMsg],
        summaryTitle: 'Make-Up Class Details',
        summaryRows: [
          { label: 'Student', value: student.fullName },
          { label: 'Date', value: makeUpDate },
          { label: 'Time Slot', value: timeSlot, highlight: true },
        ],
        ctaLabel: meetingLink ? 'Join Make-Up Classroom' : 'Open Student Portal',
        ctaUrl: meetingLink || '/portal',
        closingTeam: 'Alfurqan Academic Coordination Desk',
        replyToEmail: getEffectiveOwnerEmail(db),
        websiteUrl: process.env.APP_URL?.trim() || 'https://myquranschool.com',
      });
      await Promise.all(
        recipients.map((to) =>
          sendRawEmail({
            to,
            replyTo: getEffectiveOwnerEmail(db),
            subject: `Make-Up Class Scheduled (${makeUpDate} at ${timeSlot}) – ${ACADEMY_BRAND_NAME}`,
            text: renderedMakeup.text,
            html: renderedMakeup.html,
          }).catch(() => ({ sent: false }))
        )
      );

      res.status(201).json({ ok: true, makeUpClass: newMakeUp });
    }
  );

  // Parent Direct Message / Support Inquiry to Coordinator & Academy Team
  app.post(
    '/api/portal/parent/messages',
    requirePortalAuth,
    (req: Request, res: Response) => {
      const caller = (req as PortalAuthenticatedRequest).portalUser!;
      if (caller.role !== 'parent' && caller.role !== 'student') {
        res.status(403).json({ ok: false, error: 'Only parents or students can send support messages.' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const subject = sanitizeText(body.subject, 140);
      const message = sanitizeMultilineText(body.message, 1500);
      const studentId = sanitizeText(body.studentId, 80);

      if (subject.length < 3 || message.length < 5) {
        res.status(400).json({ ok: false, error: 'Subject and message are required.' });
        return;
      }

      const db = readDatabase();
      const targetStudent = studentId
        ? db.portalUsers.find(
            (u) =>
              u.id === studentId &&
              u.role === 'student' &&
              (caller.role === 'student'
                ? u.id === caller.id
                : caller.linkedStudentIds?.includes(u.id))
          )
        : undefined;

      const coordinatorId = targetStudent?.assignedCoordinatorId;
      const nowIso = new Date().toISOString();
      const newMsg: ParentMessageRecord = {
        id: crypto.randomUUID(),
        parentId: caller.id,
        parentName: caller.fullName,
        parentEmail: caller.email,
        studentId: targetStudent?.id,
        studentName: targetStudent?.fullName,
        coordinatorId,
        subject,
        message,
        status: 'Open',
        replies: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.parentMessages.unshift(newMsg);

      if (coordinatorId) {
        pushNotification(db, {
          recipientRole: 'coordinator',
          recipientUserId: coordinatorId,
          title: `Parent Message: ${subject}`,
          message: `From ${caller.fullName}${targetStudent ? ` (${targetStudent.fullName})` : ''}: ${message.slice(0, 120)}`,
          category: 'message',
          targetTab: 'messages',
        });
      } else {
        pushNotification(db, {
          recipientRole: 'coordinator',
          title: `Parent Message: ${subject}`,
          message: `From ${caller.fullName}: ${message.slice(0, 120)}`,
          category: 'message',
          targetTab: 'messages',
        });
      }
      for (const rRole of ['manager', 'admin'] as const) {
        pushNotification(db, {
          recipientRole: rRole,
          title: `Parent Message: ${subject}`,
          message: `From ${caller.fullName}: ${message.slice(0, 120)}`,
          category: 'message',
          targetTab: 'messages',
        });
      }

      writeDatabase(db);
      void notifySupervisorsPush({
        title: `New Parent Inquiry: ${subject}`,
        body: `${caller.fullName}${targetStudent ? ` (${targetStudent.fullName})` : ''}: ${message.slice(0, 110)}`,
        url: coordinatorId ? '/#coordinator' : '/#admin',
        tag: `parent-msg-${newMsg.id}`,
        coordinatorId,
        managerId: targetStudent?.assignedManagerId,
      });
      res.status(201).json({ ok: true, parentMessage: newMsg });
    }
  );

  // Unified Notifications Read/List Endpoints (Admin & Any Portal Role)
  app.get('/api/notifications', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const session = verifySessionToken(authHeader.slice(7).trim());
    if (!session) {
      res.status(401).json({ ok: false, error: 'Invalid or expired session.' });
      return;
    }

    const db = readDatabase();
    if (session.role === 'admin') {
      const list = db.notifications.filter((n) => n.recipientRole === 'admin');
      res.json({ ok: true, notifications: list, viewerId: 'admin' });
      return;
    }

    const user = db.portalUsers.find(
      (u) => u.id === session.userId && u.role === session.role && u.active
    );
    if (!user) {
      res.status(401).json({ ok: false, error: 'Account unavailable.' });
      return;
    }
    const list = db.notifications.filter(
      (n) =>
        n.recipientUserId === user.id ||
        (!n.recipientUserId && n.recipientRole === user.role)
    );
    res.json({ ok: true, notifications: list, viewerId: user.id });
  });

  app.post('/api/notifications/read', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const session = verifySessionToken(authHeader.slice(7).trim());
    if (!session) {
      res.status(401).json({ ok: false, error: 'Invalid or expired session.' });
      return;
    }
    const viewerId = session.role === 'admin' ? 'admin' : session.userId;
    const notifId = sanitizeText(req.body?.notificationId, 80);
    const markAll = Boolean(req.body?.markAll);

    const db = readDatabase();
    db.notifications = db.notifications.map((n) => {
      const relevant =
        session.role === 'admin'
          ? n.recipientRole === 'admin'
          : n.recipientUserId === viewerId ||
            (!n.recipientUserId && n.recipientRole === session.role);
      if (!relevant) return n;
      if (markAll || (notifId && n.id === notifId)) {
        if (!n.readByUserIds.includes(viewerId)) {
          return { ...n, readByUserIds: [...n.readByUserIds, viewerId] };
        }
      }
      return n;
    });
    writeDatabase(db);
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // STAFF (MANAGER & COORDINATOR) RBAC-ENFORCED ROUTES
  // -------------------------------------------------------------------------
  app.patch('/api/staff/leads/:id', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'view_leads')) {
      res.status(403).json({ ok: false, error: 'Access disabled by Administrator.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const lead = db.leads.find((l) => l.id === id);
    if (!lead) {
      res.status(404).json({ ok: false, error: 'Lead not found.' });
      return;
    }
    if (
      caller.role === 'coordinator' &&
      lead.assignedCoordinatorId &&
      lead.assignedCoordinatorId !== caller.id
    ) {
      res.status(403).json({ ok: false, error: 'Lead is assigned to another coordinator.' });
      return;
    }
    if (typeof req.body?.status === 'string' && VALID_LEAD_STATUSES.includes(req.body.status as LeadStatus)) {
      lead.status = req.body.status as LeadStatus;
    }
    if (typeof req.body?.adminNotes === 'string') {
      lead.adminNotes = sanitizeMultilineText(req.body.adminNotes, 1000);
    }
    if (caller.role === 'manager' && typeof req.body?.assignedCoordinatorId === 'string') {
      const coordId = sanitizeText(req.body.assignedCoordinatorId, 80);
      const coord = db.portalUsers.find((u) => u.id === coordId && u.role === 'coordinator');
      lead.assignedCoordinatorId = coord ? coord.id : undefined;
      lead.assignedCoordinatorName = coord ? coord.fullName : undefined;
    }
    lead.updatedAt = new Date().toISOString();
    writeDatabase(db);
    res.json({ ok: true, lead });
  });

  app.post('/api/staff/leads/:id/assign-trial', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'assign_trials')) {
      res.status(403).json({ ok: false, error: 'Trial assignment access is disabled by Administrator.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const lead = db.leads.find((l) => l.id === id);
    if (!lead) {
      res.status(404).json({ ok: false, error: 'Lead not found.' });
      return;
    }
    if (
      caller.role === 'coordinator' &&
      lead.assignedCoordinatorId &&
      lead.assignedCoordinatorId !== caller.id
    ) {
      res.status(403).json({ ok: false, error: 'Lead belongs to another coordinator.' });
      return;
    }
    const teacherId = sanitizeText(req.body?.teacherId, 80);
    const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
    if (!teacher) {
      res.status(400).json({ ok: false, error: 'Please select a valid teacher.' });
      return;
    }
    const trialTimeSlot = sanitizeText(req.body?.trialTimeSlot, 60) || lead.preferredSlot || '5:00 PM';
    const trialDays = Array.isArray(req.body?.trialDaysOfWeek)
      ? (req.body.trialDaysOfWeek as unknown[])
          .map((d) => sanitizeText(d, 10))
          .filter((d) => VALID_DAYS_OF_WEEK.includes(d))
      : [VALID_DAYS_OF_WEEK[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1] || 'Mon'];
    const effectiveTrialDays = trialDays.length > 0 ? trialDays : ['Mon'];

    const conflict = hasTeacherSlotConflict(db, teacher.id, effectiveTrialDays, trialTimeSlot);
    if (conflict) {
      res.status(409).json({
        ok: false,
        error: `1-on-1 Slot Conflict: ${teacher.fullName} already has ${conflict.studentName} on ${conflict.daysOfWeek.join(', ')} at ${conflict.timeSlot}. Please pick a different time or teacher.`,
      });
      return;
    }

    const noteText = sanitizeMultilineText(req.body?.note, 400);
    lead.assignedTeacherId = teacher.id;
    lead.assignedTeacherName = teacher.fullName;
    if (caller.role === 'coordinator' && !lead.assignedCoordinatorId) {
      lead.assignedCoordinatorId = caller.id;
      lead.assignedCoordinatorName = caller.fullName;
    }
    lead.status = 'scheduled';
    if (noteText) {
      lead.adminNotes = noteText;
    }
    const nowIso = new Date().toISOString();
    lead.updatedAt = nowIso;

    const trialStudent = db.portalUsers.find(
      (u) => u.role === 'student' && u.email.toLowerCase() === lead.email.toLowerCase()
    );
    if (!lead.permanentMeetingCode) {
      lead.permanentMeetingCode =
        trialStudent?.permanentMeetingCode || generatePermanentRoomCode('afq-trl');
    }
    const permRoomCode = trialStudent?.permanentMeetingCode || lead.permanentMeetingCode;
    const trialSch: ClassSchedule = {
      id: `trial-${lead.id}-${Date.now().toString(36)}`,
      studentId: trialStudent?.id || `lead-${lead.id}`,
      studentName: `${lead.fullName} (Trial)`,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      courseTitle: lead.courseTitle || 'Free 1-on-1 Trial Assessment',
      daysOfWeek: effectiveTrialDays,
      timeSlot: trialTimeSlot,
      timezoneLabel: lead.preferredTimezone || lead.regionOrCountry || 'Student Time',
      teacherTimezoneLabel: teacher.timezone || 'Asia/Karachi (PKT UTC+05:00)',
      durationMinutes: 30,
      meetingLink: `#classroom/${permRoomCode}`,
      active: true,
      isTrial: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.schedules = [
      trialSch,
      ...db.schedules.filter((s) => !(s.isTrial && s.studentId === trialSch.studentId)),
    ];

    pushNotification(db, {
      recipientRole: 'teacher',
      recipientUserId: teacher.id,
      title: `Trial Assigned: ${lead.fullName}`,
      message: `${caller.fullName} assigned a trial with ${lead.fullName} (${trialTimeSlot}). ${noteText || ''}`,
      category: 'trial',
      targetTab: 'timetable',
    });
    pushNotification(db, {
      recipientRole: 'admin',
      title: `Trial Assigned by ${caller.fullName}`,
      message: `${lead.fullName} matched with ${teacher.fullName} at ${trialTimeSlot}.`,
      category: 'trial',
      targetTab: 'leads',
    });

    writeDatabase(db);
    res.json({ ok: true, lead, schedule: trialSch });
  });

  app.post('/api/staff/leads/:id/assign-trials', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'assign_trials')) {
      res.status(403).json({ ok: false, error: 'Trial assignment access is disabled by Administrator.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const lead = db.leads.find((l) => l.id === id);
    if (!lead) {
      res.status(404).json({ ok: false, error: 'Lead not found.' });
      return;
    }
    if (
      caller.role === 'coordinator' &&
      lead.assignedCoordinatorId &&
      lead.assignedCoordinatorId !== caller.id
    ) {
      res.status(403).json({ ok: false, error: 'Lead belongs to another coordinator.' });
      return;
    }
    const teacherId = sanitizeText(req.body?.teacherId, 80);
    const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
    if (!teacher) {
      res.status(400).json({ ok: false, error: 'Please select a valid teacher.' });
      return;
    }
    if (caller.role === 'coordinator' && teacher.assignedCoordinatorId !== caller.id) {
      res.status(403).json({ ok: false, error: 'Please select a teacher assigned to your team.' });
      return;
    }
    const tzLabel =
      sanitizeText(req.body?.timezoneLabel, 80) ||
      lead.preferredTimezone ||
      lead.regionOrCountry ||
      'Student Local Time';
    const trials = sanitizeTrialClassesInput(req.body?.trials, teacher, tzLabel);
    if (trials.length === 0) {
      res.status(400).json({ ok: false, error: 'Please specify Trial Class 1 date and time.' });
      return;
    }
    for (const tr of trials) {
      const conflict = hasTeacherSlotConflict(db, teacher.id, [tr.dayOfWeek], tr.timeSlot);
      if (conflict && !conflict.isTrial) {
        res.status(409).json({
          ok: false,
          error: `Teacher conflict on Trial ${tr.trialNumber} (${tr.dayOfWeek} at ${tr.timeSlot}): ${teacher.fullName} teaches ${conflict.studentName}.`,
        });
        return;
      }
    }

    if (caller.role === 'coordinator' && !lead.assignedCoordinatorId) {
      lead.assignedCoordinatorId = caller.id;
      lead.assignedCoordinatorName = caller.fullName;
    }
    const nowIso = new Date().toISOString();
    syncTrialsForLeadAndStudent(db, { lead, teacher, trials, nowIso });
    if (typeof req.body?.adminNotes === 'string') {
      lead.adminNotes = sanitizeMultilineText(req.body.adminNotes, 1000);
    }

    pushNotification(db, {
      recipientRole: 'teacher',
      recipientUserId: teacher.id,
      title: `2 Free Trials Scheduled: ${lead.fullName}`,
      message: `${caller.fullName} scheduled ${trials.length} trial(s) for ${lead.fullName}.`,
      category: 'trial',
      targetTab: 'timetable',
    });

    writeDatabase(db);
    res.json({ ok: true, lead, trials });
  });

  app.post('/api/staff/users', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const role = sanitizeText(body.role, 20) as PortalRole;

    if (role === 'teacher' && !hasStaffPermission(db, caller, 'manage_teachers')) {
      res.status(403).json({ ok: false, error: 'Managing teachers is disabled by Administrator.' });
      return;
    }
    if (role === 'coordinator' && !hasStaffPermission(db, caller, 'manage_coordinators')) {
      res.status(403).json({ ok: false, error: 'Managing coordinators is disabled by Administrator.' });
      return;
    }
    if (role === 'manager') {
      res.status(403).json({ ok: false, error: 'Only Admin can create Manager accounts.' });
      return;
    }
    if (
      (role === 'student' || role === 'parent') &&
      !hasStaffPermission(db, caller, 'view_students') &&
      !hasStaffPermission(db, caller, 'assign_trials')
    ) {
      res.status(403).json({ ok: false, error: 'Student creation access is disabled.' });
      return;
    }

    const fullName = sanitizeText(body.fullName, 100);
    const email = sanitizeText(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    if (fullName.length < 2 || !isValidEmail(email) || password.length < 6 || password.length > 128) {
      res.status(400).json({ ok: false, error: 'Valid name, email, and 6+ character password required.' });
      return;
    }
    if (db.portalUsers.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ ok: false, error: 'Account with this email already exists.' });
      return;
    }

    const country = sanitizeText(body.country, 80) || 'United States';
    const timezone = sanitizeText(body.timezone, 80) || 'America/New_York (EST UTC-05:00)';
    const cred = hashPassword(password);
    const nowIso = new Date().toISOString();
    const assignedTeacherId = sanitizeText(body.assignedTeacherId, 80);
    const assignedTeacherUser = db.portalUsers.find((u) => u.id === assignedTeacherId && u.role === 'teacher');
    const validTeacher = Boolean(assignedTeacherUser);

    const assignedCoordRaw = sanitizeText(body.assignedCoordinatorId, 80);
    const autoCoordFromTeacher =
      role === 'student' && !assignedCoordRaw && assignedTeacherUser?.assignedCoordinatorId
        ? assignedTeacherUser.assignedCoordinatorId
        : assignedCoordRaw;
    const validCoord = db.portalUsers.some((u) => u.id === autoCoordFromTeacher && u.role === 'coordinator');
    const assignedMgrRaw = sanitizeText(body.assignedManagerId, 80);
    const validMgr = db.portalUsers.some((u) => u.id === assignedMgrRaw && u.role === 'manager');
    const customFeeRaw = Number(body.customMonthlyFeeUsd);
    const classDurationRaw = Number(body.classDurationMinutes);
    const classDurationMinutes: 30 | 40 | 60 =
      classDurationRaw === 40 || classDurationRaw === 60 ? classDurationRaw : 30;
    const tuitionCurrency = sanitizeText(body.tuitionCurrency, 10).toUpperCase() || 'USD';
    const customFeeLocalRaw = Number(body.customMonthlyFeeLocal);
    const customMonthlyFeeLocal =
      role === 'student' && Number.isFinite(customFeeLocalRaw) && customFeeLocalRaw > 0
        ? Math.round(customFeeLocalRaw * 100) / 100
        : undefined;
    const customMonthlyFeeUsd =
      role === 'student'
        ? Number.isFinite(customFeeRaw) && customFeeRaw > 0 && customFeeRaw <= 5000
          ? Math.round(customFeeRaw)
          : customMonthlyFeeLocal !== undefined
            ? convertLocalToUsd(customMonthlyFeeLocal, tuitionCurrency)
            : undefined
        : undefined;

    const alsoEnrolledAsStudent =
      role === 'parent' ? Boolean(body.alsoEnrolledAsStudent) : undefined;
    const canHaveStudentProps =
      role === 'student' || (role === 'parent' && Boolean(alsoEnrolledAsStudent));

    const matchingLeadForStaffUser =
      role === 'student'
        ? db.leads.find((l) => l.email.toLowerCase() === email)
        : undefined;

    const newUser: PortalUser = {
      id: crypto.randomUUID(),
      role,
      fullName,
      email,
      phone: sanitizeText(body.phone, 40) || undefined,
      country,
      timezone,
      countryOrTimezone: `${country} · ${timezone}`,
      passwordSalt: cred.salt,
      passwordHash: cred.hash,
      visiblePassword: password,
      active: body.active !== false,
      specialty: role === 'teacher' ? sanitizeText(body.specialty, 140) || 'Quran Reading & Tajweed' : undefined,
      defaultMeetingLink: role === 'teacher' ? validateOptionalHttpsUrl(body.defaultMeetingLink).value || undefined : undefined,
      personalMeetingCode: role === 'teacher' ? generatePermanentRoomCode('afq-tch') : undefined,
      allowPersonalMeetingLink:
        role === 'teacher'
          ? typeof body.allowPersonalMeetingLink === 'boolean'
            ? body.allowPersonalMeetingLink
            : true
          : undefined,
      allowScheduleMakeUpShift:
        role === 'teacher' ? Boolean(body.allowScheduleMakeUpShift) : undefined,
      allowEditRegularSchedule:
        role === 'teacher' ? Boolean(body.allowEditRegularSchedule) : undefined,
      hourlyRatePkr: role === 'teacher' ? 1000 : undefined,
      enrolledLiveClasses: canHaveStudentProps ? true : undefined,
      courseTitle: canHaveStudentProps ? sanitizeText(body.courseTitle, 120) || 'Quran Reading with Tajweed' : undefined,
      tuitionPlanName: role === 'student' ? sanitizeText(body.tuitionPlanName, 80) || 'Standard Plan · 3 Days/Week' : undefined,
      classDurationMinutes: canHaveStudentProps ? classDurationMinutes : undefined,
      tuitionCurrency: role === 'student' ? tuitionCurrency : undefined,
      customMonthlyFeeLocal,
      customMonthlyFeeUsd,
      hourlyRateLocal:
        role === 'student' && Number.isFinite(Number(body.hourlyRateLocal)) && Number(body.hourlyRateLocal) > 0
          ? Math.round(Number(body.hourlyRateLocal) * 100) / 100
          : undefined,
      hourlyRateUsd:
        role === 'student' && Number.isFinite(Number(body.hourlyRateUsd)) && Number(body.hourlyRateUsd) > 0
          ? Math.round(Number(body.hourlyRateUsd) * 100) / 100
          : role === 'student' && Number.isFinite(Number(body.hourlyRateLocal)) && Number(body.hourlyRateLocal) > 0
            ? convertLocalToUsd(Number(body.hourlyRateLocal), tuitionCurrency)
            : undefined,
      isFlexibleSchedule: role === 'student' ? Boolean(body.isFlexibleSchedule) : undefined,
      applySiblingDiscount: role === 'student' || role === 'parent' ? Boolean(body.applySiblingDiscount) : undefined,
      isAdultStudent: role === 'student' ? Boolean(body.isAdultStudent) : alsoEnrolledAsStudent ? true : undefined,
      alsoEnrolledAsStudent,
      assignedTeacherId: canHaveStudentProps && validTeacher ? assignedTeacherId : undefined,
      assignedCoordinatorId:
        role === 'student'
          ? caller.role === 'coordinator'
            ? caller.id
            : validCoord
              ? autoCoordFromTeacher
              : undefined
          : role === 'teacher' && validCoord
            ? autoCoordFromTeacher
            : undefined,
      assignedManagerId:
        role === 'coordinator'
          ? caller.role === 'manager'
            ? caller.id
            : validMgr
              ? assignedMgrRaw
              : undefined
          : undefined,
      permanentMeetingCode: canHaveStudentProps
        ? matchingLeadForStaffUser?.permanentMeetingCode ||
          generatePermanentRoomCode(role === 'parent' ? 'afq-par' : 'afq-stu')
        : undefined,
      currentMilestone: canHaveStudentProps ? sanitizeText(body.currentMilestone, 160) || 'Starting Assessment & Qaida' : undefined,
      tuitionStatus: role === 'student' ? 'Trial Active' : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.portalUsers.unshift(newUser);
    writeDatabase(db);
    sendPortalWelcomeEmail(newUser, password, resolveServerBaseUrl(req)).catch(() => {});
    res.status(201).json({ ok: true, user: sanitizeUserForClient(newUser) });
  });

  app.put('/api/staff/users/:id', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    const id = sanitizeText(req.params.id, 80);
    const idx = db.portalUsers.findIndex((u) => u.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Account not found.' });
      return;
    }
    const target = db.portalUsers[idx];
    if (target.role === 'teacher' && !hasStaffPermission(db, caller, 'manage_teachers')) {
      res.status(403).json({ ok: false, error: 'Managing teachers is disabled.' });
      return;
    }
    if (target.role === 'coordinator' && !hasStaffPermission(db, caller, 'manage_coordinators')) {
      res.status(403).json({ ok: false, error: 'Managing coordinators is disabled.' });
      return;
    }
    if (target.role === 'manager') {
      res.status(403).json({ ok: false, error: 'Only Admin can modify Manager accounts.' });
      return;
    }
    if (target.role === 'student') {
      if (caller.role === 'coordinator' && target.assignedCoordinatorId !== caller.id) {
        res.status(403).json({ ok: false, error: 'You can only manage students assigned to you.' });
        return;
      }
      if (!hasStaffPermission(db, caller, 'view_students') && !hasStaffPermission(db, caller, 'assign_trials')) {
        res.status(403).json({ ok: false, error: 'Student edit access is disabled.' });
        return;
      }
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const assignedTeacherId = sanitizeText(body.assignedTeacherId, 80);
    const teacherExists = db.portalUsers.some((u) => u.id === assignedTeacherId && u.role === 'teacher');

    const rawStaffStudentStatus = sanitizeText(body.studentStatus, 20);
    const nextStaffStudentStatus: 'active' | 'completed' | 'left' | undefined =
      target.role === 'student'
        ? rawStaffStudentStatus === 'active' ||
          rawStaffStudentStatus === 'completed' ||
          rawStaffStudentStatus === 'left'
          ? rawStaffStudentStatus
          : target.studentStatus || 'active'
        : target.studentStatus;
    const staffStatusChanged =
      target.role === 'student' &&
      nextStaffStudentStatus !== (target.studentStatus || 'active');
    const nowStaffIso = new Date().toISOString();

    const teacherRecord = teacherExists
      ? db.portalUsers.find((u) => u.id === assignedTeacherId && u.role === 'teacher')
      : undefined;
    const staffClassDuration: 30 | 40 | 60 | undefined =
      body.classDurationMinutes === 30 ||
      body.classDurationMinutes === 40 ||
      body.classDurationMinutes === 60
        ? body.classDurationMinutes
        : target.classDurationMinutes;
    const staffCustomFeeUsd =
      typeof body.customMonthlyFeeUsd === 'number' && Number.isFinite(body.customMonthlyFeeUsd) && body.customMonthlyFeeUsd >= 0
        ? Math.round(body.customMonthlyFeeUsd)
        : target.customMonthlyFeeUsd;
    const staffCustomFeeLocal =
      typeof body.customMonthlyFeeLocal === 'number' && Number.isFinite(body.customMonthlyFeeLocal) && body.customMonthlyFeeLocal >= 0
        ? Math.round(body.customMonthlyFeeLocal * 100) / 100
        : target.customMonthlyFeeLocal;
    const nextStaffAlsoStudent =
      target.role === 'parent' && typeof body.alsoEnrolledAsStudent === 'boolean'
        ? body.alsoEnrolledAsStudent
        : target.alsoEnrolledAsStudent;
    const staffCanBeStudent =
      target.role === 'student' || (target.role === 'parent' && Boolean(nextStaffAlsoStudent));
    const nextTuitionCurrency =
      typeof body.tuitionCurrency === 'string'
        ? sanitizeText(body.tuitionCurrency, 12).toUpperCase() || target.tuitionCurrency
        : target.tuitionCurrency;

    db.portalUsers[idx] = {
      ...target,
      fullName: sanitizeText(body.fullName, 100) || target.fullName,
      phone: typeof body.phone === 'string' ? sanitizeText(body.phone, 40) || undefined : target.phone,
      country: typeof body.country === 'string' ? sanitizeText(body.country, 80) || target.country : target.country,
      timezone: typeof body.timezone === 'string' ? sanitizeText(body.timezone, 80) || target.timezone : target.timezone,
      courseTitle: staffCanBeStudent
        ? typeof body.courseTitle === 'string'
          ? sanitizeText(body.courseTitle, 120) || target.courseTitle || 'Quran Reading with Tajweed'
          : target.courseTitle || 'Quran Reading with Tajweed'
        : target.courseTitle,
      tuitionPlanName:
        typeof body.tuitionPlanName === 'string'
          ? sanitizeText(body.tuitionPlanName, 120) || target.tuitionPlanName
          : target.tuitionPlanName,
      classDurationMinutes: staffClassDuration,
      tuitionCurrency: nextTuitionCurrency,
      customMonthlyFeeLocal: staffCustomFeeLocal,
      customMonthlyFeeUsd:
        target.role === 'student' &&
        typeof body.customMonthlyFeeLocal === 'number' &&
        body.customMonthlyFeeLocal > 0 &&
        body.customMonthlyFeeUsd === undefined
          ? convertLocalToUsd(body.customMonthlyFeeLocal, nextTuitionCurrency || 'USD')
          : staffCustomFeeUsd,
      hourlyRateLocal:
        target.role === 'student' && typeof body.hourlyRateLocal === 'number' && Number.isFinite(body.hourlyRateLocal) && body.hourlyRateLocal >= 0
          ? Math.round(body.hourlyRateLocal * 100) / 100
          : target.hourlyRateLocal,
      hourlyRateUsd:
        target.role === 'student' && typeof body.hourlyRateUsd === 'number' && Number.isFinite(body.hourlyRateUsd) && body.hourlyRateUsd >= 0
          ? Math.round(body.hourlyRateUsd * 100) / 100
          : target.role === 'student' && typeof body.hourlyRateLocal === 'number' && body.hourlyRateLocal > 0
            ? convertLocalToUsd(body.hourlyRateLocal, nextTuitionCurrency || 'USD')
            : target.hourlyRateUsd,
      isFlexibleSchedule:
        target.role === 'student' && typeof body.isFlexibleSchedule === 'boolean'
          ? body.isFlexibleSchedule
          : target.isFlexibleSchedule,
      isAdultStudent:
        target.role === 'student' && typeof body.isAdultStudent === 'boolean'
          ? body.isAdultStudent
          : target.role === 'parent' && nextStaffAlsoStudent
            ? true
            : target.isAdultStudent,
      alsoEnrolledAsStudent: nextStaffAlsoStudent,
      permanentMeetingCode: staffCanBeStudent
        ? target.permanentMeetingCode ||
          generatePermanentRoomCode(target.role === 'parent' ? 'afq-par' : 'afq-stu')
        : target.permanentMeetingCode,
      active:
        target.role === 'student' && staffStatusChanged
          ? nextStaffStudentStatus === 'active'
          : typeof body.active === 'boolean'
            ? body.active
            : target.active,
      enrolledLiveClasses:
        staffCanBeStudent
          ? target.role === 'student' && staffStatusChanged
            ? nextStaffStudentStatus === 'active'
            : target.enrolledLiveClasses ?? true
          : target.enrolledLiveClasses,
      studentStatus: nextStaffStudentStatus,
      statusReason:
        target.role === 'student'
          ? nextStaffStudentStatus === 'active' && staffStatusChanged
            ? undefined
            : typeof body.statusReason === 'string'
              ? sanitizeText(body.statusReason, 240) || undefined
              : target.statusReason
          : target.statusReason,
      statusChangedAt:
        target.role === 'student'
          ? staffStatusChanged
            ? nowStaffIso
            : target.statusChangedAt
          : target.statusChangedAt,
      completedCourseTitle:
        target.role === 'student'
          ? nextStaffStudentStatus === 'completed'
            ? (typeof body.completedCourseTitle === 'string'
                ? sanitizeText(body.completedCourseTitle, 140)
                : target.completedCourseTitle) || target.courseTitle
            : nextStaffStudentStatus === 'active' && staffStatusChanged
              ? undefined
              : target.completedCourseTitle
          : target.completedCourseTitle,
      specialty: target.role === 'teacher' ? sanitizeText(body.specialty, 140) || target.specialty : target.specialty,
      assignedTeacherId:
        staffCanBeStudent && typeof body.assignedTeacherId === 'string'
          ? teacherExists
            ? assignedTeacherId
            : undefined
          : target.assignedTeacherId,
      assignedCoordinatorId:
        (target.role === 'student' || target.role === 'teacher') &&
        caller.role === 'manager' &&
        typeof body.assignedCoordinatorId === 'string'
          ? sanitizeText(body.assignedCoordinatorId, 80) || teacherRecord?.assignedCoordinatorId || undefined
          : target.role === 'student' && teacherRecord?.assignedCoordinatorId
            ? teacherRecord.assignedCoordinatorId
            : target.assignedCoordinatorId,
      assignedManagerId:
        target.role === 'coordinator' &&
        caller.role === 'manager' &&
        typeof body.assignedManagerId === 'string'
          ? sanitizeText(body.assignedManagerId, 80) || undefined
          : target.assignedManagerId,
      updatedAt: nowStaffIso,
    };

    const updatedStaffUser = db.portalUsers[idx];
    if (target.role === 'student') {
      db.schedules = db.schedules.map((sch) => {
        if (sch.studentId !== id) return sch;
        const nextTch =
          updatedStaffUser.assignedTeacherId && updatedStaffUser.assignedTeacherId !== sch.teacherId
            ? db.portalUsers.find((t) => t.id === updatedStaffUser.assignedTeacherId && t.role === 'teacher')
            : undefined;
        return {
          ...sch,
          studentName: updatedStaffUser.fullName,
          teacherId: nextTch ? nextTch.id : sch.teacherId,
          teacherName: nextTch ? nextTch.fullName : sch.teacherName,
          active:
            nextStaffStudentStatus && nextStaffStudentStatus !== 'active' ? false : sch.active,
        };
      });
    }

    writeDatabase(db);
    res.json({ ok: true, user: sanitizeUserForClient(db.portalUsers[idx]) });
  });

  app.post('/api/staff/schedules', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_schedules')) {
      res.status(403).json({ ok: false, error: 'Schedule management is disabled by Administrator.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const teacherId = sanitizeText(body.teacherId, 80);
    const timeSlot = sanitizeText(body.timeSlot, 60);
    const timezoneLabel = sanitizeText(body.timezoneLabel, 60) || 'USA EST';
    const courseTitle = sanitizeText(body.courseTitle, 120);
    const durationRaw = Number(body.durationMinutes);
    const durationMinutes: 30 | 40 | 60 = durationRaw === 40 || durationRaw === 60 ? durationRaw : 30;
    const daysOfWeek = Array.isArray(body.daysOfWeek)
      ? body.daysOfWeek.map((d) => sanitizeText(d, 10)).filter((d) => VALID_DAYS_OF_WEEK.includes(d))
      : [];
    const student = db.portalUsers.find((u) => u.id === studentId && u.role === 'student');
    const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');

    if (!student || !teacher || daysOfWeek.length === 0 || !timeSlot) {
      res.status(400).json({ ok: false, error: 'Student, Teacher, Days, and Time Slot are required.' });
      return;
    }
    if (caller.role === 'coordinator' && student.assignedCoordinatorId !== caller.id) {
      res.status(403).json({ ok: false, error: 'You can only schedule your own assigned students.' });
      return;
    }
    const meetingCheck = validateOptionalHttpsUrl(body.meetingLink);
    if (!meetingCheck.valid) {
      res.status(400).json({ ok: false, error: 'Classroom URL must start with https://' });
      return;
    }
    const conflict = hasTeacherSlotConflict(db, teacher.id, daysOfWeek, timeSlot);
    if (conflict) {
      res.status(409).json({
        ok: false,
        error: `1-on-1 Slot Conflict: ${teacher.fullName} already has ${conflict.studentName} on ${conflict.daysOfWeek.join(', ')} at ${conflict.timeSlot}. Choose another slot.`,
      });
      return;
    }

    if (!student.assignedTeacherId) {
      student.assignedTeacherId = teacher.id;
    }
    const nowIso = new Date().toISOString();
    const newSchedule: ClassSchedule = {
      id: crypto.randomUUID(),
      studentId: student.id,
      studentName: student.fullName,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      courseTitle: courseTitle || student.courseTitle || 'Quran Reading with Tajweed',
      daysOfWeek,
      timeSlot,
      timezoneLabel,
      teacherTimezoneLabel:
        sanitizeText(body.teacherTimezoneLabel, 60) ||
        teacher.timezone ||
        'Asia/Karachi (PKT UTC+05:00)',
      durationMinutes,
      meetingLink:
        meetingCheck.value ||
        (student.permanentMeetingCode ? `#classroom/${student.permanentMeetingCode}` : '') ||
        teacher.defaultMeetingLink ||
        '',
      active: true,
      isTrial: Boolean(body.isTrial),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.schedules.unshift(newSchedule);
    if (!newSchedule.isTrial) {
      db.schedules = db.schedules.map((s) =>
        s.id !== newSchedule.id && s.isTrial && s.studentId === student.id
          ? { ...s, active: false }
          : s
      );
      if (student.trialClasses) {
        student.trialClasses = student.trialClasses.map((tc) => ({ ...tc, status: 'Completed' }));
      }
      if (student.tuitionStatus === 'Trial Active') {
        student.tuitionStatus = 'Active · Paid';
      }
      student.updatedAt = nowIso;
    }
    pushNotification(db, {
      recipientRole: 'teacher',
      recipientUserId: teacher.id,
      title: `New Class Schedule: ${student.fullName}`,
      message: `${daysOfWeek.join(', ')} at ${timeSlot} (${durationMinutes} min)`,
      category: 'trial',
      targetTab: 'timetable',
    });
    pushNotification(db, {
      recipientRole: 'student',
      recipientUserId: student.id,
      title: `Class Schedule Updated`,
      message: `${courseTitle || '1-on-1 Class'} with ${teacher.fullName}: ${daysOfWeek.join(', ')} at ${timeSlot}`,
      category: 'trial',
      targetTab: 'overview',
    });
    writeDatabase(db);
    res.status(201).json({ ok: true, schedule: newSchedule });
  });

  // Staff (Manager / Coordinator) Attendance Matrix Cell Edit (Scheduled Days Only)
  app.post('/api/staff/attendance/cell', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'monitor_attendance')) {
      res.status(403).json({ ok: false, error: 'Attendance management is disabled by Administrator.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const date = sanitizeText(body.date, 20);
    const statusRaw = sanitizeText(body.attendance, 20);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ ok: false, error: 'Valid YYYY-MM-DD date is required.' });
      return;
    }
    const student = db.portalUsers.find((u) => u.id === studentId && u.role === 'student');
    if (!student) {
      res.status(404).json({ ok: false, error: 'Student not found.' });
      return;
    }
    if (caller.role === 'coordinator' && student.assignedCoordinatorId !== caller.id) {
      res.status(403).json({ ok: false, error: 'You can only edit attendance for your assigned students.' });
      return;
    }
    if (statusRaw === 'Present' || statusRaw === 'Late' || statusRaw === 'Absent' || statusRaw === 'Clear') {
      res.status(403).json({
        ok: false,
        error:
          'Student Present, Late, and Absent attendance is automatically tracked via Live Virtual Classrooms.',
      });
      return;
    }
    const validAttendance: AttendanceStatus[] = ['Make-Up'];
    if (!validAttendance.includes(statusRaw as AttendanceStatus)) {
      res.status(400).json({ ok: false, error: 'Only Make-Up adjustments are allowed here.' });
      return;
    }
    const weekday = parseIsoWeekdayShort(date);
    const matchingSchedule = db.schedules.find(
      (s) =>
        s.studentId === studentId &&
        s.active &&
        !s.isTrial &&
        s.daysOfWeek.some((d) => d.trim().toLowerCase().startsWith(weekday.toLowerCase()))
    );
    const matchingMakeUp = db.makeUpClasses.find(
      (m) => m.studentId === studentId && m.makeUpDate === date && m.status !== 'Cancelled'
    );
    if (!matchingSchedule && !matchingMakeUp) {
      res.status(400).json({
        ok: false,
        error: `${student.fullName} does not have a scheduled class on ${weekday} (${date}).`,
      });
      return;
    }
    const teacherId =
      matchingSchedule?.teacherId || matchingMakeUp?.teacherId || student.assignedTeacherId || '';
    const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
    const existingIdx = db.lessonLogs.findIndex(
      (l) => l.studentId === studentId && l.date === date
    );
    const nowIso = new Date().toISOString();
    const record: LessonLog =
      existingIdx >= 0
        ? {
            ...db.lessonLogs[existingIdx],
            attendance: statusRaw as AttendanceStatus,
          }
        : {
            id: crypto.randomUUID(),
            studentId: student.id,
            studentName: student.fullName,
            teacherId: teacher?.id || caller.id,
            teacherName: teacher?.fullName || 'Assigned Teacher',
            date,
            attendance: statusRaw as AttendanceStatus,
            lessonCovered: student.currentMilestone || student.courseTitle || 'Scheduled 1-on-1 Lesson',
            homework: 'Continue scheduled practice',
            teacherNotes: `Updated by ${caller.fullName}`,
            tajweedRating: 4,
            homeworkCompleted: false,
            createdAt: nowIso,
          };
    if (existingIdx >= 0) {
      db.lessonLogs[existingIdx] = record;
    } else {
      db.lessonLogs.unshift(record);
    }
    writeDatabase(db);
    res.json({ ok: true, log: record });
  });

  app.post('/api/staff/parent-messages/:id/reply', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'handle_parent_messages')) {
      res.status(403).json({ ok: false, error: 'Parent message handling is disabled by Administrator.' });
      return;
    }
    const msgId = sanitizeText(req.params.id, 80);
    const idx = db.parentMessages.findIndex((pm) => pm.id === msgId);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Message not found.' });
      return;
    }
    const msg = db.parentMessages[idx];
    const replyBody = sanitizeMultilineText(req.body?.reply, 1200);
    const markResolved = Boolean(req.body?.resolve);

    if (replyBody) {
      msg.replies.push({
        id: crypto.randomUUID(),
        senderId: caller.id,
        senderName: caller.fullName,
        senderRole: caller.role,
        body: replyBody,
        createdAt: new Date().toISOString(),
      });
      msg.status = markResolved ? 'Resolved' : 'Replied';
      pushNotification(db, {
        recipientRole: 'parent',
        recipientUserId: msg.parentId,
        title: `Reply from ${caller.fullName}: ${msg.subject}`,
        message: replyBody.slice(0, 140),
        category: 'message',
        targetTab: 'overview',
      });
    } else if (markResolved) {
      msg.status = 'Resolved';
    }
    msg.updatedAt = new Date().toISOString();
    writeDatabase(db);
    res.json({ ok: true, parentMessage: msg });
  });

  app.post('/api/admin/parent-messages/:id/reply', requireAdmin, (req: Request, res: Response) => {
    const db = readDatabase();
    const msgId = sanitizeText(req.params.id, 80);
    const idx = db.parentMessages.findIndex((pm) => pm.id === msgId);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Message not found.' });
      return;
    }
    const msg = db.parentMessages[idx];
    const replyBody = sanitizeMultilineText(req.body?.reply, 1200);
    const markResolved = Boolean(req.body?.resolve);

    if (replyBody) {
      msg.replies.push({
        id: crypto.randomUUID(),
        senderId: 'admin',
        senderName: 'Academy Principal & Admin',
        senderRole: 'admin',
        body: replyBody,
        createdAt: new Date().toISOString(),
      });
      msg.status = markResolved ? 'Resolved' : 'Replied';
      pushNotification(db, {
        recipientRole: 'parent',
        recipientUserId: msg.parentId,
        title: `Reply from Academy Admin: ${msg.subject}`,
        message: replyBody.slice(0, 140),
        category: 'message',
        targetTab: 'overview',
      });
    } else if (markResolved) {
      msg.status = 'Resolved';
    }
    msg.updatedAt = new Date().toISOString();
    writeDatabase(db);
    res.json({ ok: true, parentMessage: msg });
  });

  app.put('/api/staff/teachers/:id/availability', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_teachers')) {
      res.status(403).json({ ok: false, error: 'Managing teacher availability is disabled by Administrator.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const index = db.portalUsers.findIndex((u) => u.id === id && u.role === 'teacher');
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Teacher account not found.' });
      return;
    }
    const normalized = normalizeTeacherAvailability(req.body?.availability) || {};
    db.portalUsers[index] = {
      ...db.portalUsers[index],
      teacherWeeklyAvailability: normalized,
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json({ ok: true, user: sanitizeUserForClient(db.portalUsers[index]) });
  });

  app.put('/api/staff/schedules/:id', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_schedules')) {
      res.status(403).json({ ok: false, error: 'Schedule management is disabled by Administrator.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const index = db.schedules.findIndex((s) => s.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Class schedule not found.' });
      return;
    }
    const existing = db.schedules[index];
    const student = db.portalUsers.find((u) => u.id === existing.studentId && u.role === 'student');
    if (caller.role === 'coordinator' && student?.assignedCoordinatorId !== caller.id) {
      res.status(403).json({ ok: false, error: 'You can only edit schedules for your assigned students.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const meetingCheck = validateOptionalHttpsUrl(body.meetingLink);
    if (!meetingCheck.valid) {
      res.status(400).json({ ok: false, error: 'Classroom URL must start with https://' });
      return;
    }
    const daysOfWeek = Array.isArray(body.daysOfWeek)
      ? body.daysOfWeek.map((d) => sanitizeText(d, 10)).filter((d) => VALID_DAYS_OF_WEEK.includes(d))
      : existing.daysOfWeek;
    if (daysOfWeek.length === 0) {
      res.status(400).json({ ok: false, error: 'Please select at least one day of the week.' });
      return;
    }
    const durationRaw = Number(body.durationMinutes);
    const durationMinutes: 30 | 40 | 60 = durationRaw === 40 || durationRaw === 60 ? durationRaw : existing.durationMinutes;
    const teacherId = sanitizeText(body.teacherId, 80) || existing.teacherId;
    const teacherUser = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
    const teacher = teacherUser || {
      id: existing.teacherId,
      fullName: existing.teacherName,
      timezone: existing.teacherTimezoneLabel,
    };
    const nextActive = typeof body.active === 'boolean' ? body.active : existing.active;
    const nextTimeSlot = sanitizeText(body.timeSlot, 60) || existing.timeSlot;
    if (nextActive) {
      const conflict = hasTeacherSlotConflict(db, teacher.id, daysOfWeek, nextTimeSlot, id);
      if (conflict) {
        res.status(409).json({
          ok: false,
          error: `1-on-1 Slot Conflict: ${teacher.fullName} already has ${conflict.studentName} on ${conflict.daysOfWeek.join(', ')} at ${conflict.timeSlot}.`,
        });
        return;
      }
    }

    const updated: ClassSchedule = {
      ...existing,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      courseTitle: sanitizeText(body.courseTitle, 120) || existing.courseTitle,
      daysOfWeek,
      timeSlot: nextTimeSlot,
      timezoneLabel: sanitizeText(body.timezoneLabel, 60) || existing.timezoneLabel,
      teacherTimezoneLabel:
        sanitizeText(body.teacherTimezoneLabel, 60) ||
        teacher.timezone ||
        existing.teacherTimezoneLabel,
      durationMinutes,
      meetingLink: typeof body.meetingLink === 'string' ? meetingCheck.value : existing.meetingLink,
      active: nextActive,
      updatedAt: new Date().toISOString(),
    };
    db.schedules[index] = updated;
    writeDatabase(db);
    res.json({ ok: true, schedule: updated });
  });

  app.post('/api/staff/fee-ledger/mark', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_fees')) {
      res.status(403).json({ ok: false, error: 'Editing fee statuses is disabled by Administrator.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const monthKey = sanitizeText(body.monthKey, 10);
    const statusRaw = sanitizeText(body.status, 30) as FeeLedgerStatus;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey) || !VALID_FEE_LEDGER_STATUSES.includes(statusRaw)) {
      res.status(400).json({ ok: false, error: 'Valid billing month (YYYY-MM) and status are required.' });
      return;
    }
    const studentIdx = db.portalUsers.findIndex((u) => u.id === studentId && u.role === 'student');
    if (studentIdx === -1) {
      res.status(404).json({ ok: false, error: 'Student not found.' });
      return;
    }
    const amountRaw = Number(body.amountUsd);
    const amountUsd = Number.isFinite(amountRaw) ? Math.max(0, Math.min(5000, Math.round(amountRaw))) : 45;
    const nowIso = new Date().toISOString();
    const existingIdx = db.feeLedger.findIndex((r) => r.studentId === studentId && r.monthKey === monthKey);
    const nextRecord: FeeMonthRecord = {
      id: existingIdx >= 0 ? db.feeLedger[existingIdx].id : crypto.randomUUID(),
      studentId,
      monthKey,
      status: statusRaw,
      amountUsd,
      paymentMethod: sanitizeText(body.paymentMethod, 80) || undefined,
      referenceNote: sanitizeText(body.referenceNote, 240) || `Updated by ${caller.fullName}`,
      paidAt: statusRaw === 'Paid' ? nowIso : undefined,
      updatedAt: nowIso,
    };
    if (existingIdx >= 0) db.feeLedger[existingIdx] = nextRecord;
    else db.feeLedger.unshift(nextRecord);

    if (monthKey === nowIso.slice(0, 7)) {
      db.portalUsers[studentIdx] = {
        ...db.portalUsers[studentIdx],
        tuitionStatus:
          statusRaw === 'Paid' || statusRaw === 'Waived'
            ? 'Active · Paid'
            : statusRaw === 'Pending Verification'
              ? 'Pending Verification'
              : 'Payment Due',
        updatedAt: nowIso,
      };
    }
    writeDatabase(db);
    res.json({ ok: true, record: nextRecord, feeLedger: db.feeLedger });
  });

  // -------------------------------------------------------------------------
  // SUPERVISION REMINDERS (ADMIN, MANAGER & COORDINATOR)
  // -------------------------------------------------------------------------
  app.post('/api/supervision/remind', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (
      caller.role !== 'manager' &&
      caller.role !== 'coordinator' &&
      !hasStaffPermission(db, caller, 'send_duty_reminders')
    ) {
      res.status(403).json({ ok: false, error: 'Sending duty reminders is disabled.' });
      return;
    }
    if (caller.role === 'coordinator' && !hasStaffPermission(db, caller, 'send_duty_reminders')) {
      res.status(403).json({ ok: false, error: 'Duty reminder permission is disabled by Admin.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const recipientId = sanitizeText(body.recipientId, 80);
    const categoryRaw = sanitizeText(body.category, 30);
    const category: SupervisionReminderRecord['category'] =
      categoryRaw === 'attendance' ||
      categoryRaw === 'homework' ||
      categoryRaw === 'online-presence'
        ? categoryRaw
        : 'general';
    const message = sanitizeMultilineText(body.message, 500);
    const recipient = db.portalUsers.find(
      (u) =>
        u.id === recipientId &&
        (u.role === 'teacher' || u.role === 'coordinator' || u.role === 'manager')
    );
    if (!recipient || !message) {
      res.status(400).json({ ok: false, error: 'Valid staff recipient and message required.' });
      return;
    }
    if (
      caller.role === 'coordinator' &&
      (recipient.role !== 'teacher' || recipient.assignedCoordinatorId !== caller.id)
    ) {
      res.status(403).json({
        ok: false,
        error: 'Coordinators can only send duty reminders to teachers assigned to them.',
      });
      return;
    }
    const rec: SupervisionReminderRecord = {
      id: crypto.randomUUID(),
      senderId: caller.id,
      senderName: caller.fullName,
      senderRole: caller.role,
      recipientId: recipient.id,
      recipientName: recipient.fullName,
      recipientRole: recipient.role,
      category,
      message,
      createdAt: new Date().toISOString(),
    };
    db.supervisionReminders.unshift(rec);
    pushNotification(db, {
      recipientRole: recipient.role,
      recipientUserId: recipient.id,
      title: `Duty Reminder (${category.replace('-', ' ')}): ${caller.fullName}`,
      message,
      category: 'system',
      targetTab: recipient.role === 'teacher' ? 'attendance' : 'supervision',
    });
    writeDatabase(db);
    res.status(201).json({ ok: true, reminder: rec });
  });

  app.post('/api/admin/supervision/remind', requireAdmin, (req: Request, res: Response) => {
    const db = readDatabase();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const recipientId = sanitizeText(body.recipientId, 80);
    const categoryRaw = sanitizeText(body.category, 30);
    const category: SupervisionReminderRecord['category'] =
      categoryRaw === 'attendance' ||
      categoryRaw === 'homework' ||
      categoryRaw === 'online-presence'
        ? categoryRaw
        : 'general';
    const message = sanitizeMultilineText(body.message, 500);
    const recipient = db.portalUsers.find(
      (u) =>
        u.id === recipientId &&
        (u.role === 'teacher' || u.role === 'coordinator' || u.role === 'manager' || u.role === 'accountant')
    );
    if (!recipient || !message) {
      res.status(400).json({ ok: false, error: 'Valid staff recipient and message required.' });
      return;
    }
    const rec: SupervisionReminderRecord = {
      id: crypto.randomUUID(),
      senderId: 'admin',
      senderName: 'Academy Principal & Admin',
      senderRole: 'admin',
      recipientId: recipient.id,
      recipientName: recipient.fullName,
      recipientRole: recipient.role,
      category,
      message,
      createdAt: new Date().toISOString(),
    };
    db.supervisionReminders.unshift(rec);
    pushNotification(db, {
      recipientRole: recipient.role,
      recipientUserId: recipient.id,
      title: `Admin Duty Reminder (${category.replace('-', ' ')})`,
      message,
      category: 'system',
      targetTab: recipient.role === 'teacher' ? 'attendance' : 'supervision',
    });
    writeDatabase(db);
    res.status(201).json({ ok: true, reminder: rec, supervisionReminders: db.supervisionReminders });
  });

  // -------------------------------------------------------------------------
  // ACCOUNTANT & AUTHORIZED STAFF FINANCIAL ROUTES (RBAC-GATED)
  // -------------------------------------------------------------------------
  app.post('/api/staff/fee-reminders', requirePortalAuth, async (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'send_fee_reminders')) {
      res.status(403).json({ ok: false, error: 'Sending fee reminders is disabled by Administrator.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const monthKey = sanitizeText(body.monthKey, 10);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) {
      res.status(400).json({ ok: false, error: 'Valid billing month (YYYY-MM) is required.' });
      return;
    }
    const rawIds = Array.isArray(body.studentIds) ? body.studentIds : [];
    const studentIds = Array.from(
      new Set(rawIds.map((id) => sanitizeText(id, 80)).filter(Boolean))
    ).slice(0, 100);
    if (studentIds.length === 0) {
      res.status(400).json({ ok: false, error: 'Select at least one student to send a reminder.' });
      return;
    }
    const toneRaw = sanitizeText(body.tone, 20) as FeeReminderTone;
    const tone: FeeReminderTone = VALID_FEE_REMINDER_TONES.includes(toneRaw) ? toneRaw : 'friendly';
    const customNote = sanitizeMultilineText(body.customMessage, 600);
    const overrideAmountRaw = Number(body.overrideAmountUsd);
    const hasOverrideAmount =
      studentIds.length === 1 &&
      Number.isFinite(overrideAmountRaw) &&
      overrideAmountRaw > 0 &&
      overrideAmountRaw <= 5000;

    const monthLabel = formatMonthKeyLabel(monthKey);
    const ownerReply = process.env.OWNER_EMAIL?.trim() || 'info@myquranschool.com';
    const createdReminders: FeeReminderRecord[] = [];
    let emailSentCount = 0;

    for (const sId of studentIds) {
      const student = db.portalUsers.find((u) => u.id === sId && u.role === 'student');
      if (!student) continue;
      const linkedParent = db.portalUsers.find(
        (u) => u.role === 'parent' && u.linkedStudentIds?.includes(student.id)
      );
      const recipientName = linkedParent?.fullName || student.fullName;
      const recipientEmail = (linkedParent?.email || student.email || '').trim().toLowerCase();
      if (!isValidEmail(recipientEmail)) continue;
      const ledgerEntry = db.feeLedger.find(
        (r) => r.studentId === student.id && r.monthKey === monthKey
      );
      const amountUsd = hasOverrideAmount
        ? Math.round(overrideAmountRaw)
        : ledgerEntry && ledgerEntry.amountUsd > 0
          ? ledgerEntry.amountUsd
          : resolveStudentMonthlyUsd(db, student);
      const renderedFee = buildBrandedAcademyEmail({
        headerBadge: 'Billing & Accounts',
        arabicGreeting: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
        headline: `Monthly Tuition Reminder — ${monthLabel}`,
        subheadline: 'Alfurqan Academy Accounts & Billing Office',
        recipientName,
        paragraphs: [
          `This is a kind reminder regarding ${student.fullName}'s monthly tuition fee for ${monthLabel}.`,
          'You may complete payment securely inside your Student & Parent Portal via PayPal, Card, or Apple Pay, or reply to this email with your payment reference.',
        ],
        summaryTitle: 'Tuition Notice Summary',
        summaryRows: [
          { label: 'Student Name', value: student.fullName },
          { label: 'Billing Period', value: monthLabel },
          { label: 'Amount Due', value: `$${amountUsd} USD`, highlight: true },
        ],
        calloutTitle: customNote ? 'Note from Accounts Team' : undefined,
        calloutBody: customNote || undefined,
        ctaLabel: 'Open Parent Portal to Pay',
        ctaUrl: '/portal',
        closingTeam: 'Alfurqan Academy Accounts Office',
        replyToEmail: ownerReply,
        websiteUrl: process.env.APP_URL?.trim() || 'https://myquranschool.com',
      });
      const emailRes = await sendRawEmail({
        to: recipientEmail,
        replyTo: ownerReply,
        subject: `Tuition Reminder (${monthLabel}) – ${ACADEMY_BRAND_NAME}`,
        text: renderedFee.text,
        html: renderedFee.html,
      }).catch(() => ({ sent: false }));
      if (emailRes.sent) emailSentCount += 1;
      const reminderRecord: FeeReminderRecord = {
        id: crypto.randomUUID(),
        studentId: student.id,
        studentName: student.fullName,
        recipientName,
        recipientEmail,
        monthKey,
        monthLabel,
        amountUsd,
        tone,
        customNote: customNote || undefined,
        emailSent: emailRes.sent,
        sentAt: new Date().toISOString(),
        sentBy: caller.fullName,
      };
      db.feeReminders.unshift(reminderRecord);
      createdReminders.push(reminderRecord);
    }
    writeDatabase(db);
    res.json({ ok: true, createdReminders, emailSentCount, feeReminders: db.feeReminders });
  });

  app.post('/api/staff/invoices', requirePortalAuth, async (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_invoices')) {
      res.status(403).json({ ok: false, error: 'Creating invoices is disabled by Administrator.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = sanitizeText(body.studentId, 80);
    const student = db.portalUsers.find((u) => u.id === studentId && u.role === 'student');
    if (!student) {
      res.status(400).json({ ok: false, error: 'Please select a valid student.' });
      return;
    }
    const billToSelf = Boolean(body.billToSelf);
    const linkedParent = billToSelf
      ? undefined
      : db.portalUsers.find((u) => u.role === 'parent' && u.linkedStudentIds?.includes(student.id));
    const recipientName =
      sanitizeText(body.recipientName, 100) ||
      (billToSelf ? student.fullName : linkedParent?.fullName || student.fullName);
    const recipientEmail =
      sanitizeText(body.recipientEmail, 160).toLowerCase() ||
      (billToSelf ? student.email : linkedParent?.email || student.email);
    if (!isValidEmail(recipientEmail)) {
      res.status(400).json({ ok: false, error: 'A valid recipient email is required.' });
      return;
    }
    const billingMode: 'package' | 'hourly' = body.billingMode === 'hourly' ? 'hourly' : 'package';
    const hourlyRateUsd =
      billingMode === 'hourly' && Number.isFinite(Number(body.hourlyRateUsd))
        ? Math.max(1, Math.min(500, Math.round(Number(body.hourlyRateUsd))))
        : undefined;
    const billedHours =
      billingMode === 'hourly' && Number.isFinite(Number(body.billedHours))
        ? Math.max(0.5, Math.min(500, Number(body.billedHours)))
        : undefined;
    const currency =
      sanitizeText(body.currency, 10).toUpperCase() ||
      (student.tuitionCurrency || 'USD').toUpperCase();
    const rawLineItems = Array.isArray(body.lineItems) ? body.lineItems : [];
    const lineItems: InvoiceLineItem[] = rawLineItems
      .map((item): InvoiceLineItem | null => {
        if (!item || typeof item !== 'object') return null;
        const row = item as Record<string, unknown>;
        const desc = sanitizeText(row.description, 160);
        const period = sanitizeText(row.period, 60);
        const mk = sanitizeText(row.monthKey, 10);
        const amtUsdRaw = Number(row.amountUsd);
        const amtLocalRaw = Number(row.amountLocal);
        const amountLocal =
          Number.isFinite(amtLocalRaw) && amtLocalRaw > 0
            ? Math.round(amtLocalRaw * 100) / 100
            : undefined;
        const amountUsd =
          Number.isFinite(amtUsdRaw) && amtUsdRaw > 0
            ? Math.max(1, Math.round(amtUsdRaw))
            : amountLocal !== undefined
              ? convertLocalToUsd(amountLocal, currency)
              : 0;
        if (!desc || amountUsd <= 0) return null;
        const hoursBilled =
          Number.isFinite(Number(row.hoursBilled)) && Number(row.hoursBilled) > 0
            ? Math.round(Number(row.hoursBilled) * 100) / 100
            : undefined;
        const attendedCount = Number.isFinite(Number(row.attendedCount))
          ? Math.max(0, Math.round(Number(row.attendedCount)))
          : undefined;
        const scheduledCount = Number.isFinite(Number(row.scheduledCount))
          ? Math.max(0, Math.round(Number(row.scheduledCount)))
          : undefined;
        return {
          description: desc,
          period: period || mk || 'Monthly',
          monthKey: /^\d{4}-(0[1-9]|1[0-2])$/.test(mk) ? mk : undefined,
          amountUsd,
          amountLocal,
          hoursBilled,
          attendedCount,
          scheduledCount,
        };
      })
      .filter((x): x is InvoiceLineItem => x !== null)
      .slice(0, 24);
    const includedMonthKeys = Array.isArray(body.includedMonthKeys)
      ? Array.from(
          new Set(
            body.includedMonthKeys
              .map((m) => sanitizeText(m, 10))
              .filter((m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m))
          )
        )
      : lineItems.map((l) => l.monthKey).filter((m): m is string => Boolean(m));
    const amountLocalRaw = Number(body.amountLocal);
    const computedLocalFromLines =
      lineItems.length > 0
        ? lineItems.reduce(
            (s, li) => s + (typeof li.amountLocal === 'number' && li.amountLocal > 0 ? li.amountLocal : li.amountUsd),
            0
          )
        : 0;
    const amountLocal =
      Number.isFinite(amountLocalRaw) && amountLocalRaw > 0
        ? Math.round(amountLocalRaw * 100) / 100
        : computedLocalFromLines > 0
          ? Math.round(computedLocalFromLines * 100) / 100
          : undefined;
    const computedFromLines =
      lineItems.length > 0 ? lineItems.reduce((s, li) => s + li.amountUsd, 0) : 0;
    const computedFromHourly =
      billingMode === 'hourly' && hourlyRateUsd && billedHours
        ? Math.round(hourlyRateUsd * billedHours)
        : 0;
    const amountRaw = Number(body.amountUsd);
    const amountUsd =
      computedFromLines > 0
        ? computedFromLines
        : computedFromHourly > 0
          ? computedFromHourly
          : Number.isFinite(amountRaw) && amountRaw > 0
            ? Math.max(1, Math.min(25000, Math.round(amountRaw)))
            : amountLocal !== undefined
              ? convertLocalToUsd(amountLocal, currency)
              : resolveStudentMonthlyUsd(db, student);
    const discountRaw = Number(body.discountPercent);
    const discountPercent = Number.isFinite(discountRaw)
      ? Math.max(0, Math.min(80, Math.round(discountRaw)))
      : 0;
    const finalAmountUsd = Math.max(1, Math.round(amountUsd * (1 - discountPercent / 100)));
    const finalAmountLocalRaw = Number(body.finalAmountLocal);
    const finalAmountLocal =
      Number.isFinite(finalAmountLocalRaw) && finalAmountLocalRaw > 0
        ? Math.round(finalAmountLocalRaw * 100) / 100
        : amountLocal !== undefined
          ? Math.round(amountLocal * (1 - discountPercent / 100) * 100) / 100
          : undefined;
    const attendanceBilled = Boolean(body.attendanceBilled);
    const attendedClassesCount = Number.isFinite(Number(body.attendedClassesCount))
      ? Math.max(0, Math.round(Number(body.attendedClassesCount)))
      : undefined;
    const scheduledClassesCount = Number.isFinite(Number(body.scheduledClassesCount))
      ? Math.max(0, Math.round(Number(body.scheduledClassesCount)))
      : undefined;
    const perClassRateUsd = Number.isFinite(Number(body.perClassRateUsd))
      ? Math.round(Number(body.perClassRateUsd) * 100) / 100
      : undefined;

    const planOrTitle =
      sanitizeText(body.planOrTitle, 140) ||
      (billingMode === 'hourly' && hourlyRateUsd && billedHours
        ? `Hourly Tuition (${billedHours} hrs)`
        : student.tuitionPlanName || 'Monthly 1-on-1 Quran Tuition');
    const billingMonth =
      sanitizeText(body.billingMonth, 80) ||
      new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const dueDate =
      sanitizeText(body.dueDate, 30) ||
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const sendNow = Boolean(body.sendNow);
    const nowIso = new Date().toISOString();
    const invoiceNumber = `INV-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const newInvoice: InvoiceRecord = {
      id: crypto.randomUUID(),
      invoiceNumber,
      studentId: student.id,
      studentName: student.fullName,
      parentId: linkedParent?.id,
      recipientName,
      recipientEmail,
      recipientPhone:
        sanitizeText(body.recipientPhone, 40) ||
        (billToSelf ? student.phone : linkedParent?.phone || student.phone),
      planOrTitle,
      billingMonth,
      amountUsd,
      discountPercent,
      finalAmountUsd,
      currency,
      amountLocal,
      finalAmountLocal,
      attendanceBilled,
      attendedClassesCount,
      scheduledClassesCount,
      perClassRateUsd,
      dueDate,
      notes: sanitizeMultilineText(body.notes, 600),
      status: sendNow ? 'Sent · Due' : 'Draft',
      billingMode,
      hourlyRateUsd,
      billedHours,
      billToSelf,
      includedMonthKeys: includedMonthKeys.length > 0 ? includedMonthKeys : undefined,
      lineItems: lineItems.length > 0 ? lineItems : undefined,
      sentAt: sendNow ? nowIso : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.invoices.unshift(newInvoice);
    writeDatabase(db);
    let emailSent = false;
    if (sendNow) {
      const displayTotal = formatCurrencyAmount(
        currency !== 'USD' && finalAmountLocal ? finalAmountLocal : finalAmountUsd,
        currency
      );
      const reqBaseUrl =
        process.env.APP_URL?.trim().replace(/\/$/, '') ||
        `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
      const invoicePayLink = `${reqBaseUrl}/#invoice/${encodeURIComponent(newInvoice.id)}`;
      const emailRes = await sendRawEmail({
        to: recipientEmail,
        subject: `Tuition Invoice ${invoiceNumber} (${billingMonth}) – ${ACADEMY_BRAND_NAME}`,
        text: `Invoice ${invoiceNumber} for ${student.fullName}: ${displayTotal} due ${dueDate}.\nPay or add optional Donation/Sadqa via link:\n${invoicePayLink}`,
        html: buildPayPalGradeInvoiceHtml(newInvoice, reqBaseUrl),
      }).catch(() => ({ sent: false }));
      emailSent = emailRes.sent;
    }
    res.status(201).json({ ok: true, invoice: newInvoice, emailSent });
  });

  app.post('/api/staff/invoices/:id/send', requirePortalAuth, async (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_invoices')) {
      res.status(403).json({ ok: false, error: 'Sending invoices is disabled by Administrator.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const index = db.invoices.findIndex((inv) => inv.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Invoice not found.' });
      return;
    }
    const inv = db.invoices[index];
    const nowIso = new Date().toISOString();
    const updated: InvoiceRecord = {
      ...inv,
      status: inv.status === 'Paid' ? 'Paid' : 'Sent · Due',
      sentAt: nowIso,
      updatedAt: nowIso,
    };
    db.invoices[index] = updated;
    writeDatabase(db);
    const reqBaseUrl =
      process.env.APP_URL?.trim().replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const invCur = (updated.currency || 'USD').toUpperCase();
    const displayAmt = formatCurrencyAmount(
      invCur !== 'USD' && updated.finalAmountLocal ? updated.finalAmountLocal : updated.finalAmountUsd,
      invCur
    );
    const invoicePayLink = `${reqBaseUrl}/#invoice/${encodeURIComponent(updated.id)}`;
    const emailRes = await sendRawEmail({
      to: updated.recipientEmail,
      subject: `Tuition Invoice ${updated.invoiceNumber} – ${ACADEMY_BRAND_NAME}`,
      text: `Invoice ${updated.invoiceNumber}: ${displayAmt} due ${updated.dueDate}.\nPay online or optionally add Donation/Sadqa:\n${invoicePayLink}`,
      html: buildPayPalGradeInvoiceHtml(updated, reqBaseUrl),
    }).catch(() => ({ sent: false }));
    res.json({ ok: true, invoice: updated, emailSent: emailRes.sent });
  });

  app.patch('/api/staff/invoices/:id', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_invoices')) {
      res.status(403).json({ ok: false, error: 'Updating invoices is disabled by Administrator.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const statusRaw = sanitizeText(req.body?.status, 30) as InvoiceStatus;
    if (!VALID_INVOICE_STATUSES.includes(statusRaw)) {
      res.status(400).json({ ok: false, error: 'Invalid invoice status.' });
      return;
    }
    const index = db.invoices.findIndex((inv) => inv.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Invoice not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const updated: InvoiceRecord = {
      ...db.invoices[index],
      status: statusRaw,
      paidAt: statusRaw === 'Paid' ? nowIso : db.invoices[index].paidAt,
      updatedAt: nowIso,
    };
    db.invoices[index] = updated;
    if (statusRaw === 'Paid') {
      settleInvoiceLedgerMonths(db, updated, nowIso, `${caller.fullName} Marked Paid`);
    }
    writeDatabase(db);
    res.json({ ok: true, invoice: updated });
  });

  app.patch('/api/staff/payments/:id', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'view_payments')) {
      res.status(403).json({ ok: false, error: 'Managing payments is disabled by Administrator.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const statusRaw = sanitizeText(req.body?.status, 40) as PaymentRecordStatus;
    if (!VALID_PAYMENT_STATUSES.includes(statusRaw)) {
      res.status(400).json({ ok: false, error: 'Invalid payment status.' });
      return;
    }
    const index = db.payments.findIndex((p) => p.id === id);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Payment record not found.' });
      return;
    }
    const updated: PaymentRecord = {
      ...db.payments[index],
      status: statusRaw,
      updatedAt: new Date().toISOString(),
    };
    db.payments[index] = updated;
    if (statusRaw === 'Paid · Verified') {
      const prov = provisionBuyerPortalAccountAndFulfill(db, updated);
      const baseAppUrl = resolveServerBaseUrl(req);
      if (
        updated.itemType === 'self-paced-course' ||
        updated.itemType === 'app-subscription' ||
        updated.itemType === 'ebook'
      ) {
        sendPurchaseAccessAndReceiptEmail(updated, {
          user: prov.user,
          tempPassword: prov.tempPassword,
          isNewAccount: prov.isNewAccount,
          baseAppUrl,
        }).catch(() => {});
      } else {
        sendPaymentReceiptEmail(updated);
      }
    }
    writeDatabase(db);
    res.json({ ok: true, payment: updated });
  });

  app.put('/api/staff/teachers/:id/salary-rate', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_salaries')) {
      res.status(403).json({ ok: false, error: 'Updating teacher salary rates is disabled by Administrator.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const rateRaw = Number(req.body?.hourlyRatePkr);
    if (!Number.isFinite(rateRaw) || rateRaw < 0 || rateRaw > 50000) {
      res.status(400).json({ ok: false, error: 'Hourly rate (PKR) must be between 0 and 50,000.' });
      return;
    }
    const idx = db.portalUsers.findIndex((u) => u.id === id && u.role === 'teacher');
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Teacher account not found.' });
      return;
    }
    db.portalUsers[idx] = {
      ...db.portalUsers[idx],
      hourlyRatePkr: Math.round(rateRaw),
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json({
      ok: true,
      user: { ...sanitizeUserForClient(db.portalUsers[idx]), hourlyRatePkr: db.portalUsers[idx].hourlyRatePkr },
    });
  });

  app.post('/api/staff/salaries/mark', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_salaries')) {
      res.status(403).json({ ok: false, error: 'Managing payroll is disabled by Administrator.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const teacherId = sanitizeText(body.teacherId, 80);
    const monthKey = sanitizeText(body.monthKey, 10);
    const statusRaw = sanitizeText(body.status, 20) as TeacherSalaryStatus;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey) || (statusRaw !== 'Paid' && statusRaw !== 'Unpaid')) {
      res.status(400).json({ ok: false, error: 'Valid billing month (YYYY-MM) and status (Paid/Unpaid) required.' });
      return;
    }
    const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
    if (!teacher) {
      res.status(404).json({ ok: false, error: 'Teacher account not found.' });
      return;
    }
    const earnings = computeTeacherMonthlyEarnings(db, teacher, monthKey);
    const bonusPkr = Number.isFinite(Number(body.bonusPkr)) ? Math.max(0, Math.min(500000, Math.round(Number(body.bonusPkr)))) : 0;
    const deductionPkr = Number.isFinite(Number(body.deductionPkr)) ? Math.max(0, Math.min(500000, Math.round(Number(body.deductionPkr)))) : 0;
    const customTotalRaw = Number(body.overrideTotalPkr);
    const totalSalaryPkr =
      body.overrideTotalPkr !== undefined && body.overrideTotalPkr !== null && body.overrideTotalPkr !== '' && Number.isFinite(customTotalRaw)
        ? Math.max(0, Math.min(2000000, Math.round(customTotalRaw)))
        : Math.max(0, earnings.autoTotalPkr + bonusPkr - deductionPkr);
    const paymentMethod = sanitizeText(body.paymentMethod, 80) || 'Bank Transfer / JazzCash / EasyPaisa';
    const referenceNote = sanitizeText(body.referenceNote, 240) || `Processed by ${caller.fullName}`;
    const paidAtIso = statusRaw === 'Paid' ? new Date().toISOString() : undefined;
    const nowIso = new Date().toISOString();
    const existingIdx = db.teacherSalaries.findIndex((r) => r.teacherId === teacherId && r.monthKey === monthKey);
    const sourceRef = `salary:${teacherId}:${monthKey}`;
    let expenseEntryId = existingIdx >= 0 ? db.teacherSalaries[existingIdx].expenseEntryId : undefined;
    if (statusRaw === 'Paid' && totalSalaryPkr > 0) {
      const existingExpIdx = db.financeTransactions.findIndex((t) => t.sourceRef === sourceRef);
      const txId = existingExpIdx >= 0 ? db.financeTransactions[existingExpIdx].id : crypto.randomUUID();
      const txObj: FinanceTransaction = {
        id: txId,
        type: 'expense',
        category: 'Teacher Salary',
        title: `Salary Paid · ${teacher.fullName} (${formatMonthKeyLabel(monthKey)})`,
        monthKey,
        date: (paidAtIso || nowIso).slice(0, 10),
        originalCurrency: 'PKR',
        originalAmount: totalSalaryPkr,
        exchangeRateToPkr: 1,
        amountPkr: totalSalaryPkr,
        notes: referenceNote || paymentMethod,
        sourceRef,
        createdAt: existingExpIdx >= 0 ? db.financeTransactions[existingExpIdx].createdAt : nowIso,
        updatedAt: nowIso,
      };
      if (existingExpIdx >= 0) db.financeTransactions[existingExpIdx] = txObj;
      else db.financeTransactions.unshift(txObj);
      expenseEntryId = txId;
    } else if (statusRaw === 'Unpaid') {
      db.financeTransactions = db.financeTransactions.filter((t) => t.sourceRef !== sourceRef);
      expenseEntryId = undefined;
    }
    const salaryRecord: TeacherSalaryRecord = {
      id: existingIdx >= 0 ? db.teacherSalaries[existingIdx].id : crypto.randomUUID(),
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      monthKey,
      attendedSessions: earnings.attendedSessions,
      loggedHours: earnings.loggedHours,
      hourlyRatePkrSnapshot: earnings.hourlyRatePkr,
      bonusPkr,
      deductionPkr,
      totalSalaryPkr,
      status: statusRaw,
      paymentMethod: statusRaw === 'Paid' ? paymentMethod : undefined,
      referenceNote,
      paidAt: paidAtIso,
      expenseEntryId,
      updatedAt: nowIso,
    };
    if (existingIdx >= 0) db.teacherSalaries[existingIdx] = salaryRecord;
    else db.teacherSalaries.unshift(salaryRecord);
    writeDatabase(db);
    res.json({ ok: true, record: salaryRecord, teacherSalaries: db.teacherSalaries, financeTransactions: db.financeTransactions });
  });

  app.put('/api/staff/finance/fx-rates', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_finance')) {
      res.status(403).json({ ok: false, error: 'Managing finance rates is disabled by Administrator.' });
      return;
    }
    const raw = (req.body?.rates ?? req.body ?? {}) as Record<string, unknown>;
    const updatedRates: FinanceFxRates = { ...DEFAULT_FINANCE_FX_RATES, ...db.financeFxRates, PKR: 1 };
    for (const code of VALID_FINANCE_CURRENCIES) {
      if (code === 'PKR') {
        updatedRates.PKR = 1;
        continue;
      }
      if (raw[code] !== undefined) {
        const num = Number(raw[code]);
        if (Number.isFinite(num) && num > 0 && num <= 5000) {
          updatedRates[code] = Math.round(num * 100) / 100;
        }
      }
    }
    db.financeFxRates = updatedRates;
    writeDatabase(db);
    res.json({ ok: true, financeFxRates: db.financeFxRates });
  });

  app.post('/api/staff/finance/transactions', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_finance')) {
      res.status(403).json({ ok: false, error: 'Adding finance entries is disabled by Administrator.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const type = body.type === 'income' ? 'income' : body.type === 'expense' ? 'expense' : null;
    const category = sanitizeText(body.category, 60) || (type === 'income' ? 'Other Income' : 'Bills');
    const title = sanitizeText(body.title, 160);
    const date = sanitizeText(body.date, 20) || new Date().toISOString().slice(0, 10);
    const monthKey = /^\d{4}-(0[1-9]|1[0-2])$/.test(sanitizeText(body.monthKey, 10))
      ? sanitizeText(body.monthKey, 10)
      : date.slice(0, 7);
    const currencyRaw = sanitizeText(body.originalCurrency, 10).toUpperCase() as FinanceCurrencyCode;
    const originalCurrency: FinanceCurrencyCode = VALID_FINANCE_CURRENCIES.includes(currencyRaw) ? currencyRaw : 'PKR';
    const amountRaw = Number(body.originalAmount);
    if (!type || title.length < 2 || !Number.isFinite(amountRaw) || amountRaw <= 0) {
      res.status(400).json({ ok: false, error: 'Valid transaction type, title, and positive amount required.' });
      return;
    }
    const rateRaw = Number(body.exchangeRateToPkr);
    const exchangeRateToPkr =
      originalCurrency === 'PKR'
        ? 1
        : Number.isFinite(rateRaw) && rateRaw > 0 && rateRaw <= 5000
          ? rateRaw
          : db.financeFxRates[originalCurrency] || DEFAULT_FINANCE_FX_RATES[originalCurrency] || 1;
    const amountPkr = Math.round(amountRaw * exchangeRateToPkr);
    const nowIso = new Date().toISOString();
    const newTx: FinanceTransaction = {
      id: crypto.randomUUID(),
      type,
      category,
      title,
      monthKey,
      date,
      originalCurrency,
      originalAmount: Math.round(amountRaw * 100) / 100,
      exchangeRateToPkr,
      amountPkr,
      notes: sanitizeText(body.notes, 300) || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.financeTransactions.unshift(newTx);
    writeDatabase(db);
    res.status(201).json({ ok: true, transaction: newTx, financeTransactions: db.financeTransactions });
  });

  app.delete('/api/staff/finance/transactions/:id', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_finance')) {
      res.status(403).json({ ok: false, error: 'Deleting finance entries is disabled by Administrator.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    const next = db.financeTransactions.filter((t) => t.id !== id);
    if (next.length === db.financeTransactions.length) {
      res.status(404).json({ ok: false, error: 'Transaction entry not found.' });
      return;
    }
    db.financeTransactions = next;
    writeDatabase(db);
    res.json({ ok: true, financeTransactions: db.financeTransactions });
  });

  app.patch(
    '/api/portal/teacher/schedule/:id',
    requirePortalAuth,
    (req: Request, res: Response) => {
      const teacher = (req as PortalAuthenticatedRequest).portalUser!;
      if (teacher.role !== 'teacher') {
        res.status(403).json({
          ok: false,
          error: 'Only teachers can update their schedules.',
        });
        return;
      }

      const id = sanitizeText(req.params.id, 80);
      const db = readDatabase();
      const dbTeacher = db.portalUsers.find((u) => u.id === teacher.id && u.role === 'teacher');
      const index = db.schedules.findIndex(
        (s) => s.id === id && s.teacherId === teacher.id
      );
      if (index === -1) {
        res.status(404).json({
          ok: false,
          error: 'Schedule not found for your teacher account.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const existing = db.schedules[index];
      const isChangingTimingOrDays =
        (typeof body.timeSlot === 'string' && body.timeSlot.trim() !== existing.timeSlot) ||
        (typeof body.timezoneLabel === 'string' && body.timezoneLabel.trim() !== existing.timezoneLabel) ||
        Array.isArray(body.daysOfWeek) ||
        body.durationMinutes !== undefined;

      if (isChangingTimingOrDays && !dbTeacher?.allowEditRegularSchedule) {
        res.status(403).json({
          ok: false,
          error:
            'Regular schedule editing requires Admin permission. Ask Administrator to enable "Allow Regular Schedule Edit" on your teacher profile.',
        });
        return;
      }

      const meetingCheck = validateOptionalHttpsUrl(body.meetingLink);
      if (!meetingCheck.valid) {
        res.status(400).json({
          ok: false,
          error: 'Classroom meeting link must be a valid https:// URL.',
        });
        return;
      }

      const nextDays = Array.isArray(body.daysOfWeek)
        ? body.daysOfWeek.map((d) => sanitizeText(d, 10)).filter(Boolean)
        : existing.daysOfWeek;
      const durNum = Number(body.durationMinutes);
      const nextDuration: 30 | 40 | 60 =
        durNum === 40 || durNum === 60 || durNum === 30 ? durNum : existing.durationMinutes;

      const updated: ClassSchedule = {
        ...existing,
        daysOfWeek: nextDays.length > 0 ? nextDays : existing.daysOfWeek,
        durationMinutes: nextDuration,
        meetingLink:
          typeof body.meetingLink === 'string'
            ? meetingCheck.value
            : existing.meetingLink,
        timeSlot: sanitizeText(body.timeSlot, 60) || existing.timeSlot,
        timezoneLabel:
          sanitizeText(body.timezoneLabel, 60) || existing.timezoneLabel,
        updatedAt: new Date().toISOString(),
      };
      db.schedules[index] = updated;

      if (isChangingTimingOrDays) {
        const student = db.portalUsers.find((u) => u.id === existing.studentId);
        const noticeTitle = `Schedule Updated by Teacher: ${updated.studentName}`;
        const noticeMsg = `${teacher.fullName} updated ${updated.studentName}'s regular weekly schedule (${updated.courseTitle}) to ${updated.daysOfWeek.join(', ')} at ${updated.timeSlot} (${updated.timezoneLabel}, ${updated.durationMinutes} min).`;
        if (student) {
          pushNotification(db, {
            recipientRole: 'student',
            recipientUserId: student.id,
            title: noticeTitle,
            message: noticeMsg,
            category: 'system',
            targetTab: 'timetable',
          });
          const parents = db.portalUsers.filter(
            (u) => u.role === 'parent' && u.linkedStudentIds?.includes(student.id)
          );
          for (const p of parents) {
            pushNotification(db, {
              recipientRole: 'parent',
              recipientUserId: p.id,
              title: noticeTitle,
              message: noticeMsg,
              category: 'system',
              targetTab: 'timetable',
            });
          }
          if (student.assignedCoordinatorId) {
            pushNotification(db, {
              recipientRole: 'coordinator',
              recipientUserId: student.assignedCoordinatorId,
              title: noticeTitle,
              message: noticeMsg,
              category: 'system',
              targetTab: 'schedules',
            });
          }
        }
        pushNotification(db, {
          recipientRole: 'admin',
          title: noticeTitle,
          message: noticeMsg,
          category: 'system',
          targetTab: 'schedules',
        });
      }

      writeDatabase(db);
      res.json({ ok: true, schedule: updated });
    }
  );

  // Teacher Self-Shift Class -> Automatic Make-Up (gated by Admin permission allowScheduleMakeUpShift)
  app.post(
    '/api/portal/teacher/shift-class-makeup',
    requirePortalAuth,
    async (req: Request, res: Response) => {
      const teacher = (req as PortalAuthenticatedRequest).portalUser!;
      if (teacher.role !== 'teacher') {
        res.status(403).json({ ok: false, error: 'Only teachers can shift classes.' });
        return;
      }
      const db = readDatabase();
      const dbTeacher = db.portalUsers.find((u) => u.id === teacher.id && u.role === 'teacher');
      if (!dbTeacher?.allowScheduleMakeUpShift) {
        res.status(403).json({
          ok: false,
          error:
            'Timetable Make-Up shifting is disabled. Ask Administrator to enable "Allow Schedule Make-Up Shift" for your account.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const studentId = sanitizeText(body.studentId, 80);
      const scheduleId = sanitizeText(body.scheduleId, 80);
      const originalDate = sanitizeText(body.originalDate, 24) || new Date().toISOString().slice(0, 10);
      const newDate = sanitizeText(body.newDate, 24);
      const newTimeSlot = sanitizeText(body.newTimeSlot, 40);
      const newTimezoneLabel =
        sanitizeText(body.newTimezoneLabel, 80) ||
        dbTeacher.timezone ||
        dbTeacher.countryOrTimezone ||
        'Asia/Karachi (PKT)';
      const reason = sanitizeText(body.reason, 240) || 'Shifted by Teacher to alternative slot';

      if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate) || !newTimeSlot) {
        res.status(400).json({ ok: false, error: 'Target date and new time slot are required.' });
        return;
      }

      const scheduleObj = scheduleId
        ? db.schedules.find((s) => s.id === scheduleId && s.teacherId === teacher.id)
        : db.schedules.find((s) => s.studentId === studentId && s.teacherId === teacher.id && s.active !== false);
      const student = db.portalUsers.find((u) => u.id === (studentId || scheduleObj?.studentId) && u.role === 'student');
      if (!student) {
        res.status(404).json({ ok: false, error: 'Student not found on your timetable.' });
        return;
      }

      const durRaw = Number(body.durationMinutes);
      const durationMinutes: 30 | 40 | 60 =
        durRaw === 40 || durRaw === 60 || durRaw === 30
          ? durRaw
          : scheduleObj?.durationMinutes || student.classDurationMinutes || 30;

      // Convert target slot from teacher's chosen timezone into UTC & verify zero blocked-hour or class overlap
      const targetWin = classWallTimeToUtcInterval(newDate, newTimeSlot, durationMinutes, newTimezoneLabel);
      if (targetWin) {
        const covered = getCoveredLocalHoursForTeacher(
          targetWin.startMs,
          durationMinutes,
          dbTeacher.timezone || newTimezoneLabel
        );
        if (
          covered.some((c) =>
            isHourBlockedInAvailability(dbTeacher.teacherWeeklyAvailability, c.weekdayShort, c.hourSlotKey)
          )
        ) {
          res.status(400).json({
            ok: false,
            error: 'The chosen make-up slot falls on a blocked hour in your 24-hour availability.',
          });
          return;
        }
        const surrounding = [addDaysToIso(newDate, -1), newDate, addDaysToIso(newDate, 1)];
        for (const dIso of surrounding) {
          for (const existingCls of getScheduledTeacherClassesForDate(db, teacher.id, dIso)) {
            const exSch = existingCls.scheduleId ? db.schedules.find((s) => s.id === existingCls.scheduleId) : undefined;
            const exStu = db.portalUsers.find((u) => u.id === existingCls.studentId);
            const exWin = classWallTimeToUtcInterval(
              dIso,
              existingCls.timeSlot,
              existingCls.durationMinutes || 30,
              exSch?.timezoneLabel || exStu?.timezone || dbTeacher.timezone
            );
            if (exWin && targetWin.startMs < exWin.endMs && exWin.startMs < targetWin.endMs) {
              res.status(400).json({
                ok: false,
                error: `Conflict detected: you already have ${existingCls.studentName} at ${existingCls.timeSlot}.`,
              });
              return;
            }
          }
        }
      }

      // Convert target UTC start into student's local timezone so student & parent see accurate student wall time
      const stuTz = student.timezone || scheduleObj?.timezoneLabel || newTimezoneLabel;
      const stuParts = targetWin ? utcMsToZonedParts(targetWin.startMs, stuTz) : null;
      const makeUpDateForStudent = stuParts ? stuParts.dateIso : newDate;
      const makeUpSlotForStudent = stuParts ? stuParts.time12 : newTimeSlot;

      const linkedParents = db.portalUsers.filter(
        (u) => u.role === 'parent' && u.linkedStudentIds?.includes(student.id)
      );
      const courseTitle = scheduleObj?.courseTitle || student.courseTitle || '1-on-1 Quran Class';
      const meetingLink =
        scheduleObj?.meetingLink ||
        (student.permanentMeetingCode ? `#classroom/${student.permanentMeetingCode}` : dbTeacher.defaultMeetingLink || '');

      const newMakeUp: MakeUpClassRecord = {
        id: crypto.randomUUID(),
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        studentId: student.id,
        studentName: student.fullName,
        parentId: linkedParents[0]?.id,
        originalDate,
        makeUpDate: makeUpDateForStudent,
        timeSlot: makeUpSlotForStudent,
        durationMinutes,
        courseTitle,
        meetingLink,
        reason,
        status: 'Scheduled',
        createdAt: new Date().toISOString(),
      };
      db.makeUpClasses.unshift(newMakeUp);

      const logIdx = db.lessonLogs.findIndex(
        (l) => l.studentId === student.id && l.teacherId === teacher.id && l.date === originalDate
      );
      const shiftNote = `Class shifted to Make-Up slot ${makeUpDateForStudent} at ${makeUpSlotForStudent} (${stuTz}) · Teacher time: ${newDate} ${newTimeSlot}`;
      if (logIdx !== -1) {
        db.lessonLogs[logIdx] = {
          ...db.lessonLogs[logIdx],
          attendance: 'Make-Up',
          teacherNotes: shiftNote,
        };
      } else {
        db.lessonLogs.unshift({
          id: crypto.randomUUID(),
          studentId: student.id,
          studentName: student.fullName,
          teacherId: teacher.id,
          teacherName: teacher.fullName,
          date: originalDate,
          attendance: 'Make-Up',
          lessonCovered: `Shifted to Make-Up on ${makeUpDateForStudent} (${makeUpSlotForStudent})`,
          homework: '',
          teacherNotes: shiftNote,
          tajweedRating: 4,
          homeworkCompleted: false,
          createdAt: new Date().toISOString(),
        });
      }

      const title = `Class Shifted · Make-Up Scheduled (${makeUpDateForStudent} ${makeUpSlotForStudent})`;
      const stuMsg = `Assalamu Alaikum ${student.fullName}, your ${courseTitle} class originally on ${originalDate} has been shifted by ${teacher.fullName} as a Make-Up session on ${makeUpDateForStudent} at ${makeUpSlotForStudent} (${stuTz}). Your permanent classroom link remains the same.`;

      pushNotification(db, {
        recipientRole: 'student',
        recipientUserId: student.id,
        title,
        message: stuMsg,
        category: 'makeup',
        targetTab: 'timetable',
      });
      db.directMessages.push({
        id: crypto.randomUUID(),
        senderId: teacher.id,
        senderName: teacher.fullName,
        senderRole: 'teacher',
        recipientId: student.id,
        recipientName: student.fullName,
        recipientRole: 'student',
        studentId: student.id,
        studentName: student.fullName,
        body: stuMsg,
        createdAt: new Date().toISOString(),
      });

      for (const p of linkedParents) {
        pushNotification(db, {
          recipientRole: 'parent',
          recipientUserId: p.id,
          title: `${student.fullName}: ${title}`,
          message: stuMsg,
          category: 'makeup',
          targetTab: 'timetable',
        });
        db.directMessages.push({
          id: crypto.randomUUID(),
          senderId: teacher.id,
          senderName: teacher.fullName,
          senderRole: 'teacher',
          recipientId: p.id,
          recipientName: p.fullName,
          recipientRole: 'parent',
          studentId: student.id,
          studentName: student.fullName,
          body: stuMsg,
          createdAt: new Date().toISOString(),
        });
      }

      const adminMsg = `${teacher.fullName} shifted ${student.fullName}'s class (${originalDate}) to Make-Up ${makeUpDateForStudent} at ${makeUpSlotForStudent} (${stuTz}) [Teacher: ${newDate} ${newTimeSlot}].`;
      if (student.assignedCoordinatorId) {
        pushNotification(db, {
          recipientRole: 'coordinator',
          recipientUserId: student.assignedCoordinatorId,
          title,
          message: adminMsg,
          category: 'makeup',
          targetTab: 'schedules',
        });
      }
      if (student.assignedManagerId) {
        pushNotification(db, {
          recipientRole: 'manager',
          recipientUserId: student.assignedManagerId,
          title,
          message: adminMsg,
          category: 'makeup',
          targetTab: 'schedules',
        });
      }
      pushNotification(db, {
        recipientRole: 'admin',
        title,
        message: adminMsg,
        category: 'makeup',
        targetTab: 'schedules',
      });

      writeDatabase(db);

      const emailTargets = Array.from(
        new Set([student.email, ...linkedParents.map((p) => p.email)].filter((e): e is string => Boolean(e && isValidEmail(e))))
      );
      const renderedShift = buildBrandedAcademyEmail({
        headerBadge: 'Class Schedule Update',
        arabicGreeting: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
        headline: title,
        subheadline: `${student.fullName} · ${courseTitle}`,
        recipientName: student.fullName,
        paragraphs: [stuMsg],
        summaryTitle: 'Updated Session Time',
        summaryRows: [
          { label: 'Teacher', value: teacher.fullName },
          { label: 'Original Date', value: originalDate },
          { label: 'Make-Up Date', value: makeUpDateForStudent, highlight: true },
          { label: 'Make-Up Time', value: `${makeUpSlotForStudent} (${stuTz})`, highlight: true },
        ],
        ctaLabel: 'Open Student Portal',
        ctaUrl: '/portal',
        closingTeam: 'Alfurqan Academy Scheduling Desk',
        replyToEmail: getEffectiveOwnerEmail(db),
        websiteUrl: process.env.APP_URL?.trim() || 'https://myquranschool.com',
      });
      await Promise.all(
        emailTargets.map((to) =>
          sendRawEmail({
            to,
            replyTo: getEffectiveOwnerEmail(db),
            subject: `${title} – ${ACADEMY_BRAND_NAME}`,
            text: renderedShift.text,
            html: renderedShift.html,
          }).catch(() => ({ sent: false }))
        )
      );

      res.status(201).json({ ok: true, makeUpClass: newMakeUp });
    }
  );

  app.patch(
    '/api/portal/student/homework/:logId',
    requirePortalAuth,
    (req: Request, res: Response) => {
      const caller = (req as PortalAuthenticatedRequest).portalUser!;
      const logId = sanitizeText(req.params.logId, 80);
      const db = readDatabase();
      const index = db.lessonLogs.findIndex((l) => l.id === logId);
      if (index === -1) {
        res.status(404).json({ ok: false, error: 'Lesson log not found.' });
        return;
      }

      const targetLog = db.lessonLogs[index];
      const isOwningStudent =
        caller.role === 'student' && targetLog.studentId === caller.id;
      const isLinkedParent =
        caller.role === 'parent' &&
        Array.isArray(caller.linkedStudentIds) &&
        caller.linkedStudentIds.includes(targetLog.studentId);

      if (!isOwningStudent && !isLinkedParent) {
        res.status(403).json({
          ok: false,
          error: 'You are not authorized to update this homework item.',
        });
        return;
      }

      const nextDone = Boolean(req.body?.homeworkCompleted);
      const studentNote = sanitizeText(req.body?.studentNote, 300) || undefined;
      const nowIso = new Date().toISOString();
      const firstTimeDone = !targetLog.homeworkCompleted && nextDone;

      db.lessonLogs[index] = {
        ...targetLog,
        homeworkCompleted: nextDone,
        homeworkCompletedAt: nextDone ? targetLog.homeworkCompletedAt || nowIso : undefined,
        homeworkStudentNote: studentNote ?? targetLog.homeworkStudentNote,
      };

      if (firstTimeDone && targetLog.teacherId) {
        pushNotification(db, {
          recipientRole: 'teacher',
          recipientUserId: targetLog.teacherId,
          title: `Homework Completed: ${targetLog.studentName}`,
          message: `${targetLog.studentName} marked "${targetLog.lessonCovered}" homework completed${
            studentNote ? ` — "${studentNote}"` : '.'
          }`,
          category: 'homework',
          targetTab: 'homework',
        });
        emitPortalLiveAlert(activeClassroomIo, {
          userIds: [targetLog.teacherId],
          payload: {
            title: `Homework Completed: ${targetLog.studentName}`,
            message: `${targetLog.studentName} completed homework for ${targetLog.lessonCovered}.`,
            category: 'homework',
            kind: 'homework',
          },
        });
      }

      writeDatabase(db);
      res.json({
        ok: true,
        log: db.lessonLogs[index],
        meritSummary: computeStudentMeritProfile(db, targetLog.studentId),
      });
    }
  );

  // -------------------------------------------------------------------------
  // PUBLIC INVOICE PAYMENT LINK & OPTIONAL SADQA / DONATION ROUTES
  // -------------------------------------------------------------------------
  app.get('/api/public/invoice/:id', (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    if (!id) {
      res.status(400).json({ ok: false, error: 'Invoice ID is required.' });
      return;
    }
    const db = readDatabase();
    const inv = db.invoices.find(
      (i) => i.id === id || i.invoiceNumber.toLowerCase() === id.toLowerCase()
    );
    if (!inv) {
      res.status(404).json({ ok: false, error: 'Invoice not found or expired.' });
      return;
    }
    res.json({
      ok: true,
      invoice: {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        studentName: inv.studentName,
        recipientName: inv.recipientName,
        recipientEmail: inv.recipientEmail,
        planOrTitle: inv.planOrTitle,
        billingMonth: inv.billingMonth,
        amountUsd: inv.amountUsd,
        discountPercent: inv.discountPercent,
        finalAmountUsd: inv.finalAmountUsd,
        currency: inv.currency || 'USD',
        amountLocal: inv.amountLocal,
        finalAmountLocal: inv.finalAmountLocal,
        donationAmount: inv.donationAmount,
        donationAmountUsd: inv.donationAmountUsd,
        attendanceBilled: inv.attendanceBilled,
        attendedClassesCount: inv.attendedClassesCount,
        scheduledClassesCount: inv.scheduledClassesCount,
        billingMode: inv.billingMode,
        billedHours: inv.billedHours,
        dueDate: inv.dueDate,
        notes: inv.notes,
        status: inv.status,
        lineItems: inv.lineItems,
        paidAt: inv.paidAt,
        createdAt: inv.createdAt,
      },
      paymentConfig: {
        paypalClientId: db.integrations.paypalClientId,
        paypalBusinessEmail: db.integrations.paypalBusinessEmail,
        paypalMeHandle: db.integrations.paypalMeHandle,
        paypalSandbox: db.integrations.paypalSandbox,
      },
    });
  });

  app.post('/api/public/invoice/:id/pay', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(leadRateLimitMap, clientIp, 25, 15 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'Too many submissions. Please wait a few minutes.' });
      return;
    }
    const id = sanitizeText(req.params.id, 100);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const payerName = sanitizeText(body.payerName, 100);
    const payerEmail = sanitizeText(body.payerEmail, 160).toLowerCase();
    const transactionRef = sanitizeText(body.transactionRef, 120);
    const rawMethod = sanitizeText(body.paymentMethod, 40) as PaymentMethodChoice;
    const paymentMethod: PaymentMethodChoice = VALID_PAYMENT_METHODS.includes(rawMethod)
      ? rawMethod
      : 'PayPal Wallet';
    const rawDonation = Number(body.donationAmount);
    const donationAmount =
      Number.isFinite(rawDonation) && rawDonation > 0 && rawDonation <= 50000
        ? Math.round(rawDonation * 100) / 100
        : 0;

    if (payerName.length < 2 || !isValidEmail(payerEmail) || transactionRef.length < 4) {
      res.status(400).json({
        ok: false,
        error: 'Please enter valid payer name, email, and payment transaction reference (min 4 characters).',
      });
      return;
    }

    const db = readDatabase();
    const invIdx = db.invoices.findIndex(
      (i) => i.id === id || i.invoiceNumber.toLowerCase() === id.toLowerCase()
    );
    if (invIdx === -1) {
      res.status(404).json({ ok: false, error: 'Invoice not found.' });
      return;
    }
    const inv = db.invoices[invIdx];
    if (inv.status === 'Paid' || inv.status === 'Cancelled') {
      res.status(400).json({ ok: false, error: 'This invoice is already settled or cancelled.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const cur = (inv.currency || 'USD').toUpperCase();
    const donationAmountUsd = donationAmount > 0 ? convertLocalToUsd(donationAmount, cur) : 0;
    const referenceId = `AFQ-PAY-${Math.floor(100000 + Math.random() * 900000)}`;

    const payment: PaymentRecord = {
      id: crypto.randomUUID(),
      referenceId,
      itemType: 'invoice',
      itemId: inv.id,
      itemTitle: `Invoice ${inv.invoiceNumber} — ${inv.planOrTitle} (${inv.studentName})${donationAmount > 0 ? ' + Optional Donation' : ''}`,
      payerName,
      payerEmail,
      studentId: inv.studentId,
      parentId: inv.parentId,
      amountUsd: inv.finalAmountUsd + donationAmountUsd,
      currency: cur,
      amountLocal: inv.finalAmountLocal,
      donationAmount: donationAmount > 0 ? donationAmount : undefined,
      donationAmountUsd: donationAmountUsd > 0 ? donationAmountUsd : undefined,
      method: 'PayPal',
      paymentMethod,
      paypalTransactionRef: transactionRef,
      status: 'Pending Verification',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.payments.unshift(payment);
    db.invoices[invIdx] = {
      ...inv,
      donationAmount: donationAmount > 0 ? donationAmount : inv.donationAmount,
      donationAmountUsd: donationAmountUsd > 0 ? donationAmountUsd : inv.donationAmountUsd,
      updatedAt: nowIso,
    };

    pushNotification(db, {
      recipientRole: 'admin',
      title: `Invoice Link Payment Submitted (${inv.invoiceNumber})`,
      message: `${payerName} submitted payment reference "${transactionRef}" for ${inv.studentName}${donationAmount > 0 ? ` including ${formatCurrencyAmount(donationAmount, cur)} optional donation` : ''}. Please verify & mark Paid.`,
      category: 'fee',
      targetTab: 'invoices',
    });

    writeDatabase(db);
    sendPaymentReceiptEmail(payment);
    res.json({ ok: true, payment, invoice: db.invoices[invIdx] });
  });

  // -------------------------------------------------------------------------
  // TEACHER ATTENDANCE, CLASS-START MONITORING & LEAVE/SUBSTITUTE WORKFLOW
  // -------------------------------------------------------------------------
  app.get('/api/staff/teacher-attendance', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (
      !hasStaffPermission(db, caller, 'monitor_attendance') &&
      !hasStaffPermission(db, caller, 'manage_schedules') &&
      !hasStaffPermission(db, caller, 'view_supervision')
    ) {
      res.status(403).json({ ok: false, error: 'Teacher attendance permission is disabled.' });
      return;
    }

    const viewRaw = sanitizeText(req.query.view, 16);
    const view: 'daily' | 'weekly' | 'monthly' | 'yearly' =
      viewRaw === 'weekly' || viewRaw === 'monthly' || viewRaw === 'yearly' ? viewRaw : 'daily';
    const dateIso = sanitizeText(req.query.date, 16) || new Date().toISOString().slice(0, 10);

    let allowedIds: Set<string> | undefined;
    if (caller.role === 'coordinator') {
      allowedIds = new Set(
        db.portalUsers
          .filter((u) => u.role === 'teacher' && u.assignedCoordinatorId === caller.id)
          .map((t) => t.id)
      );
    } else if (caller.role === 'manager') {
      const coordIds = new Set(
        db.portalUsers
          .filter((u) => u.role === 'coordinator' && u.assignedManagerId === caller.id)
          .map((c) => c.id)
      );
      allowedIds = new Set(
        db.portalUsers
          .filter(
            (u) =>
              u.role === 'teacher' &&
              (u.assignedManagerId === caller.id ||
                (u.assignedCoordinatorId && coordIds.has(u.assignedCoordinatorId)))
          )
          .map((t) => t.id)
      );
    }

    res.json({
      ok: true,
      data: buildTeacherAttendanceView(db, {
        view,
        dateIso,
        teacherIdsAllowed: allowedIds,
      }),
    });
  });

  const handleTeacherAttendanceDayUpdate = (
    req: Request,
    res: Response,
    actorName: string
  ) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const teacherId = sanitizeText(body.teacherId, 80);
    const dateIso = sanitizeText(body.date, 16);
    const status = sanitizeText(body.status, 20) as TeacherAttendanceDayStatus;
    const reason = sanitizeText(body.reason, 240) || undefined;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
      res.status(400).json({ ok: false, error: 'Valid YYYY-MM-DD date is required.' });
      return;
    }
    if (!['Present', 'Absent', 'Leave', 'Sick'].includes(status)) {
      res.status(400).json({ ok: false, error: 'Status must be Present, Absent, Leave, or Sick.' });
      return;
    }

    const db = readDatabase();
    const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
    if (!teacher) {
      res.status(404).json({ ok: false, error: 'Teacher not found.' });
      return;
    }

    const dayClasses = getScheduledTeacherClassesForDate(db, teacherId, dateIso);
    if (dayClasses.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'Teacher has no scheduled classes on this date; off-days remain blank and locked.',
      });
      return;
    }

    if (!Array.isArray(db.teacherAttendanceDays)) db.teacherAttendanceDays = [];
    const nowIso = new Date().toISOString();
    const idx = db.teacherAttendanceDays.findIndex(
      (d) => d.teacherId === teacherId && d.date === dateIso
    );
    const record = {
      id: idx >= 0 ? db.teacherAttendanceDays[idx].id : crypto.randomUUID(),
      teacherId,
      date: dateIso,
      status,
      reason,
      updatedBy: actorName,
      updatedAt: nowIso,
    };
    if (idx >= 0) db.teacherAttendanceDays[idx] = record;
    else db.teacherAttendanceDays.unshift(record);

    if (status === 'Leave' || status === 'Sick' || status === 'Absent') {
      const baseAppUrl =
        process.env.APP_URL?.trim().replace(/\/$/, '') ||
        `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
      autoAssignSubstitutesForTeacherLeave(db, {
        teacherId,
        teacherName: teacher.fullName,
        leaveType: status,
        dates: [dateIso],
        reason: reason || '',
        baseAppUrl,
      });
    }

    writeDatabase(db);
    res.json({ ok: true, record, teacherAttendanceDays: db.teacherAttendanceDays });
  };

  app.put('/api/admin/teacher-attendance/day', requireAdmin, (req: Request, res: Response) => {
    handleTeacherAttendanceDayUpdate(req, res, 'Admin');
  });

  app.put('/api/staff/teacher-attendance/day', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (
      !hasStaffPermission(db, caller, 'monitor_attendance') &&
      !hasStaffPermission(db, caller, 'manage_schedules')
    ) {
      res.status(403).json({ ok: false, error: 'Updating teacher attendance is disabled.' });
      return;
    }
    handleTeacherAttendanceDayUpdate(req, res, caller.fullName);
  });

  const handleTeacherSessionUpdate = (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const teacherId = sanitizeText(body.teacherId, 80);
    const dateIso = sanitizeText(body.date, 16);
    const studentId = sanitizeText(body.studentId, 80);
    const timeSlot = sanitizeText(body.timeSlot, 40);
    const scheduleId = sanitizeText(body.scheduleId, 80) || undefined;
    const makeUpId = sanitizeText(body.makeUpId, 80) || undefined;
    const status = sanitizeText(body.status, 24) as TeacherClassSessionStatus;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || !teacherId || !studentId) {
      res.status(400).json({ ok: false, error: 'Valid teacher, student, and date required.' });
      return;
    }
    if (!['Scheduled', 'On Time', 'Late', 'Missed', 'Make-Up'].includes(status)) {
      res.status(400).json({ ok: false, error: 'Invalid class session status.' });
      return;
    }

    const db = readDatabase();
    if (!Array.isArray(db.teacherClassLogs)) db.teacherClassLogs = [];
    const student = db.portalUsers.find((u) => u.id === studentId);
    const nowIso = new Date().toISOString();
    const idx = db.teacherClassLogs.findIndex(
      (l) =>
        l.teacherId === teacherId &&
        l.date === dateIso &&
        ((scheduleId && l.scheduleId === scheduleId) ||
          (makeUpId && l.makeUpId === makeUpId) ||
          (l.studentId === studentId && l.timeSlot === timeSlot))
    );
    const prev = idx >= 0 ? db.teacherClassLogs[idx] : undefined;
    const log = {
      id: prev?.id || crypto.randomUUID(),
      teacherId,
      date: dateIso,
      scheduleId: scheduleId || prev?.scheduleId,
      makeUpId: makeUpId || prev?.makeUpId,
      studentId,
      studentName: prev?.studentName || student?.fullName || sanitizeText(body.studentName, 100) || 'Student',
      courseTitle: prev?.courseTitle || sanitizeText(body.courseTitle, 120) || student?.courseTitle || 'Quran Class',
      timeSlot: timeSlot || prev?.timeSlot || 'Scheduled',
      durationMinutes: prev?.durationMinutes || Number(body.durationMinutes) || 30,
      status,
      joinedAt: prev?.joinedAt,
      lateMinutes: status === 'Late' ? (Number(body.lateMinutes) || prev?.lateMinutes || 6) : undefined,
      arrangedAction: prev?.arrangedAction,
      arrangedNote: prev?.arrangedNote,
      substituteTeacherId: prev?.substituteTeacherId,
      substituteTeacherName: prev?.substituteTeacherName,
      createdMakeUpId: prev?.createdMakeUpId,
      parentPreference: prev?.parentPreference,
      updatedAt: nowIso,
    };
    if (idx >= 0) db.teacherClassLogs[idx] = log;
    else db.teacherClassLogs.unshift(log);
    writeDatabase(db);
    res.json({ ok: true, log, teacherClassLogs: db.teacherClassLogs });
  };

  app.put('/api/admin/teacher-attendance/session', requireAdmin, handleTeacherSessionUpdate);
  app.put('/api/staff/teacher-attendance/session', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (
      !hasStaffPermission(db, caller, 'monitor_attendance') &&
      !hasStaffPermission(db, caller, 'manage_schedules')
    ) {
      res.status(403).json({ ok: false, error: 'Updating session status is disabled.' });
      return;
    }
    handleTeacherSessionUpdate(req, res);
  });

  app.get('/api/admin/teacher-attendance', requireAdmin, (req: Request, res: Response) => {
    const viewRaw = sanitizeText(req.query.view, 16);
    const view: 'daily' | 'weekly' | 'monthly' | 'yearly' =
      viewRaw === 'weekly' || viewRaw === 'monthly' || viewRaw === 'yearly' ? viewRaw : 'daily';
    const dateIso = sanitizeText(req.query.date, 16) || new Date().toISOString().slice(0, 10);
    const db = readDatabase();
    res.json({
      ok: true,
      data: buildTeacherAttendanceView(db, { view, dateIso }),
    });
  });

  app.post('/api/teacher/leave-request', requirePortalAuth, (req: Request, res: Response) => {
    const teacher = (req as PortalAuthenticatedRequest).portalUser!;
    if (teacher.role !== 'teacher') {
      res.status(403).json({ ok: false, error: 'Only teachers can submit leave or sick reports.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const type: 'Leave' | 'Sick' = body.type === 'Sick' ? 'Sick' : 'Leave';
    const startDate = sanitizeText(body.startDate, 16);
    const endDate = sanitizeText(body.endDate, 16) || startDate;
    const durationLabel = sanitizeText(body.durationLabel, 40) || undefined;
    const reason = sanitizeMultilineText(body.reason, 400);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      res.status(400).json({ ok: false, error: 'Valid start and end dates (YYYY-MM-DD) are required.' });
      return;
    }
    if (endDate < startDate) {
      res.status(400).json({ ok: false, error: 'End date cannot be earlier than start date.' });
      return;
    }
    if (reason.length < 3) {
      res.status(400).json({ ok: false, error: 'Please write a short reason or note.' });
      return;
    }

    const db = readDatabase();
    if (!Array.isArray(db.teacherLeaveRequests)) db.teacherLeaveRequests = [];
    if (!Array.isArray(db.teacherAttendanceDays)) db.teacherAttendanceDays = [];
    const dates = enumerateDatesInclusive(startDate, endDate, 30);
    const nowIso = new Date().toISOString();
    const leaveId = crypto.randomUUID();
    const baseAppUrl = resolveServerBaseUrl(req);

    const subResult = autoAssignSubstitutesForTeacherLeave(db, {
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      leaveType: type,
      dates,
      reason,
      leaveRequestId: leaveId,
      baseAppUrl,
      notifyMode: 'admin-approval-first',
    });

    const leaveReq = {
      id: leaveId,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      type,
      startDate,
      endDate,
      durationLabel,
      reason,
      status: 'Pending' as const,
      reviewNote: subResult.summaryText,
      affectedStudentIds: subResult.affectedStudentIds,
      substituteSummary: subResult.summaryText,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.teacherLeaveRequests.unshift(leaveReq);

    for (const rRole of ['admin', 'manager'] as const) {
      pushNotification(db, {
        recipientRole: rRole,
        title: `Leave & Substitute Approval Needed: ${teacher.fullName}`,
        message: `${teacher.fullName} requested ${type} (${startDate} to ${endDate}). ${subResult.summaryText} Review & approve before Student/Parent notification.`,
        category: 'system',
        targetTab: 'teacher-attendance',
      });
    }
    if (teacher.assignedCoordinatorId) {
      pushNotification(db, {
        recipientRole: 'coordinator',
        recipientUserId: teacher.assignedCoordinatorId,
        title: `Leave Approval Needed: ${teacher.fullName}`,
        message: `${teacher.fullName} requested ${type} (${startDate} to ${endDate}). ${subResult.summaryText}`,
        category: 'system',
        targetTab: 'teacher-attendance',
      });
    }

    writeDatabase(db);
    res.status(201).json({ ok: true, leaveRequest: leaveReq, autoSubstitute: subResult });
  });

  const handleLeaveReview = (req: Request, res: Response, reviewerName: string, reviewerRole: 'admin' | 'staff' = 'admin') => {
    const id = sanitizeText(req.params.id, 80);
    const status = req.body?.status === 'Approved' ? 'Approved' : req.body?.status === 'Rejected' ? 'Rejected' : null;
    const reviewNote = sanitizeText(req.body?.reviewNote, 240) || undefined;
    if (!status) {
      res.status(400).json({ ok: false, error: 'Status must be Approved or Rejected.' });
      return;
    }
    const db = readDatabase();
    if (!Array.isArray(db.teacherLeaveRequests)) db.teacherLeaveRequests = [];
    const idx = db.teacherLeaveRequests.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Leave request not found.' });
      return;
    }

    const existing = db.teacherLeaveRequests[idx];
    const nowIso = new Date().toISOString();
    const dates = enumerateDatesInclusive(existing.startDate, existing.endDate, 30);
    const baseAppUrl = resolveServerBaseUrl(req);
    const dateSet = new Set(dates);

    let notifiedStudents = existing.affectedStudentIds || [];
    let substituteSummary = existing.substituteSummary;
    if (status === 'Approved') {
      if (!Array.isArray(db.teacherAttendanceDays)) db.teacherAttendanceDays = [];
      for (const dIso of dates) {
        const classes = getScheduledTeacherClassesForDate(db, existing.teacherId, dIso);
        if (classes.length === 0) continue;
        const dayIdx = db.teacherAttendanceDays.findIndex(
          (d) => d.teacherId === existing.teacherId && d.date === dIso
        );
        const dayRec = {
          id: dayIdx >= 0 ? db.teacherAttendanceDays[dayIdx].id : crypto.randomUUID(),
          teacherId: existing.teacherId,
          date: dIso,
          status: existing.type,
          reason: existing.reason,
          leaveRequestId: existing.id,
          updatedBy: reviewerName,
          updatedAt: nowIso,
        };
        if (dayIdx >= 0) db.teacherAttendanceDays[dayIdx] = dayRec;
        else db.teacherAttendanceDays.unshift(dayRec);
      }

      const subResult = autoAssignSubstitutesForTeacherLeave(db, {
        teacherId: existing.teacherId,
        teacherName: existing.teacherName,
        leaveType: existing.type,
        dates,
        reason: existing.reason,
        leaveRequestId: existing.id,
        baseAppUrl,
        notifyMode: 'admin-approval-first',
      });
      notifiedStudents = subResult.affectedStudentIds;
      substituteSummary = subResult.summaryText;

      // Now approve pending substitutes created for this teacher/date range and notify & email Student, Parent, and Substitute Teacher
      const pendingSubMakeUps = db.makeUpClasses.filter(
        (m) =>
          m.originalTeacherId === existing.teacherId &&
          m.approvalStatus === 'Pending Approval' &&
          dateSet.has(m.makeUpDate)
      );
      for (const pendingMk of pendingSubMakeUps) {
        const approvedRes = respondToSubstituteApproval(db, {
          makeUpId: pendingMk.id,
          responderUserId: reviewerRole === 'admin' ? 'admin' : reviewerName,
          responderName: reviewerName,
          responderRole: reviewerRole,
          decision: 'approve',
        });
        if (approvedRes.ok && approvedRes.makeUp && !approvedRes.alreadyResolved) {
          sendSubstituteConfirmedEmails(db, approvedRes.makeUp, reviewerName, baseAppUrl).catch(() => {});
        }
      }
      if (pendingSubMakeUps.length > 0) {
        substituteSummary = `Approved & notified families for ${pendingSubMakeUps.length} substitute class(es).`;
      }
    } else {
      // Rejected: cancel pending substitute proposals linked to this leave
      const cancelledIds = new Set<string>();
      db.makeUpClasses = db.makeUpClasses.map((m) => {
        if (
          m.originalTeacherId === existing.teacherId &&
          m.approvalStatus === 'Pending Approval' &&
          dateSet.has(m.makeUpDate)
        ) {
          cancelledIds.add(m.id);
          return {
            ...m,
            status: 'Cancelled' as const,
            approvalStatus: 'Declined' as const,
            declinedByName: reviewerName,
            declinedByRole: reviewerRole,
            declinedAt: nowIso,
            declineReason: reviewNote || 'Leave request rejected by Administration.',
          };
        }
        return m;
      });
      if (cancelledIds.size > 0 && Array.isArray(db.teacherClassLogs)) {
        db.teacherClassLogs = db.teacherClassLogs.filter(
          (l) => !(l.createdMakeUpId && cancelledIds.has(l.createdMakeUpId))
        );
      }
      if (Array.isArray(db.teacherAttendanceDays)) {
        db.teacherAttendanceDays = db.teacherAttendanceDays.filter(
          (d) => d.leaveRequestId !== existing.id
        );
      }
    }

    db.teacherLeaveRequests[idx] = {
      ...existing,
      status,
      reviewedBy: reviewerName,
      reviewedAt: nowIso,
      reviewNote: reviewNote || substituteSummary,
      affectedStudentIds: notifiedStudents,
      substituteSummary,
      updatedAt: nowIso,
    };

    pushNotification(db, {
      recipientRole: 'teacher',
      recipientUserId: existing.teacherId,
      title: `Your ${existing.type} Request was ${status}`,
      message: `${reviewerName} ${status.toLowerCase()} your ${existing.type} request (${existing.startDate} to ${existing.endDate}).${substituteSummary ? ` ${substituteSummary}` : ''}`,
      category: 'system',
      targetTab: 'overview',
    });

    writeDatabase(db);
    res.json({
      ok: true,
      leaveRequest: db.teacherLeaveRequests[idx],
      teacherLeaveRequests: db.teacherLeaveRequests,
      teacherAttendanceDays: db.teacherAttendanceDays,
    });
  };

  app.patch('/api/admin/teacher-leave-requests/:id', requireAdmin, (req: Request, res: Response) => {
    handleLeaveReview(req, res, 'Admin', 'admin');
  });

  app.patch('/api/staff/teacher-leave-requests/:id', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (
      !hasStaffPermission(db, caller, 'monitor_attendance') &&
      !hasStaffPermission(db, caller, 'manage_schedules')
    ) {
      res.status(403).json({ ok: false, error: 'Reviewing teacher leave requests is disabled.' });
      return;
    }
    handleLeaveReview(req, res, caller.fullName, 'staff');
  });

  // -------------------------------------------------------------------------
  // MONTHLY TEACHER PERFORMANCE REPORTS (ADMIN + MANAGER + COORDINATOR)
  // -------------------------------------------------------------------------
  app.get('/api/admin/teacher-monthly-reports', requireAdmin, (req: Request, res: Response) => {
    const db = readDatabase();
    const monthKey = sanitizeText(req.query.monthKey, 10);
    const reports = (db.teacherMonthlyReports || []).filter(
      (r) => !monthKey || r.monthKey === monthKey
    );
    res.json({ ok: true, reports });
  });

  app.post('/api/admin/teacher-monthly-reports/generate', requireAdmin, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const now = new Date();
    const fallbackMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const rawMonth = sanitizeText(body.monthKey, 10);
    const monthKey = /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth) ? rawMonth : fallbackMonth;
    const db = readDatabase();
    const result = await dispatchMonthlyPerformanceReportsAndEmails(db, monthKey, {
      generatedBy: db.adminProfile?.fullName || 'Academy Administrator',
      overwriteExisting: true,
      baseAppUrl: resolveServerBaseUrl(req),
    });
    writeDatabase(db);
    res.json({
      ok: true,
      monthKey,
      reports: result.reports,
      allReports: db.teacherMonthlyReports || [],
      emailedCount: result.emailedCount,
    });
  });

  app.get('/api/staff/teacher-monthly-reports', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    if (caller.role !== 'manager' && caller.role !== 'coordinator') {
      res.status(403).json({ ok: false, error: 'Only Managers and Coordinators can access teacher monthly performance reports.' });
      return;
    }
    const db = readDatabase();
    const monthKey = sanitizeText(req.query.monthKey, 10);
    let scopedTeacherIds: Set<string>;
    if (caller.role === 'coordinator') {
      scopedTeacherIds = new Set(
        db.portalUsers.filter((u) => u.role === 'teacher' && u.assignedCoordinatorId === caller.id).map((t) => t.id)
      );
    } else {
      const cIds = new Set(
        db.portalUsers.filter((u) => u.role === 'coordinator' && u.assignedManagerId === caller.id).map((c) => c.id)
      );
      scopedTeacherIds = new Set(
        db.portalUsers
          .filter(
            (u) =>
              u.role === 'teacher' &&
              (u.assignedManagerId === caller.id || (u.assignedCoordinatorId && cIds.has(u.assignedCoordinatorId)))
          )
          .map((t) => t.id)
      );
    }
    const reports = (db.teacherMonthlyReports || []).filter(
      (r) => scopedTeacherIds.has(r.teacherId) && (!monthKey || r.monthKey === monthKey)
    );
    res.json({ ok: true, reports });
  });

  app.post('/api/staff/teacher-monthly-reports/generate', requirePortalAuth, async (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    if (caller.role !== 'manager' && caller.role !== 'coordinator') {
      res.status(403).json({ ok: false, error: 'Only Managers and Coordinators can generate monthly performance reports.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const now = new Date();
    const fallbackMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const rawMonth = sanitizeText(body.monthKey, 10);
    const monthKey = /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth) ? rawMonth : fallbackMonth;
    const db = readDatabase();
    const result = await dispatchMonthlyPerformanceReportsAndEmails(db, monthKey, {
      generatedBy: caller.fullName,
      overwriteExisting: true,
      baseAppUrl: resolveServerBaseUrl(req),
    });
    writeDatabase(db);
    res.json({
      ok: true,
      monthKey,
      reports: db.teacherMonthlyReports || [],
      emailedCount: result.emailedCount,
    });
  });

  const handleStaffCreateTeacherLeave = (req: Request, res: Response, actorName: string) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const teacherId = sanitizeText(body.teacherId, 80);
    const type: 'Leave' | 'Sick' = body.type === 'Sick' ? 'Sick' : 'Leave';
    const startDate = sanitizeText(body.startDate, 16);
    const endDate = sanitizeText(body.endDate, 16) || startDate;
    const reason = sanitizeMultilineText(body.reason, 400);

    if (!teacherId || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      res.status(400).json({ ok: false, error: 'Teacher and valid start/end dates (YYYY-MM-DD) are required.' });
      return;
    }
    if (endDate < startDate || reason.length < 3) {
      res.status(400).json({ ok: false, error: 'Valid date range and reason (at least 3 chars) are required.' });
      return;
    }

    const db = readDatabase();
    const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
    if (!teacher) {
      res.status(404).json({ ok: false, error: 'Teacher not found.' });
      return;
    }
    if (!Array.isArray(db.teacherLeaveRequests)) db.teacherLeaveRequests = [];
    if (!Array.isArray(db.teacherAttendanceDays)) db.teacherAttendanceDays = [];

    const nowIso = new Date().toISOString();
    const dates = enumerateDatesInclusive(startDate, endDate, 30);
    const leaveId = crypto.randomUUID();
    const baseAppUrl =
      process.env.APP_URL?.trim().replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;

    for (const dIso of dates) {
      const classes = getScheduledTeacherClassesForDate(db, teacher.id, dIso);
      if (classes.length === 0) continue;
      const dayIdx = db.teacherAttendanceDays.findIndex(
        (d) => d.teacherId === teacher.id && d.date === dIso
      );
      const dayRec = {
        id: dayIdx >= 0 ? db.teacherAttendanceDays[dayIdx].id : crypto.randomUUID(),
        teacherId: teacher.id,
        date: dIso,
        status: type,
        reason,
        leaveRequestId: leaveId,
        updatedBy: actorName,
        updatedAt: nowIso,
      };
      if (dayIdx >= 0) db.teacherAttendanceDays[dayIdx] = dayRec;
      else db.teacherAttendanceDays.unshift(dayRec);
    }

    const subResult = autoAssignSubstitutesForTeacherLeave(db, {
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      leaveType: type,
      dates,
      reason,
      leaveRequestId: leaveId,
      baseAppUrl,
    });

    const leaveReq = {
      id: leaveId,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      type,
      startDate,
      endDate,
      reason,
      status: 'Approved' as const,
      reviewedBy: actorName,
      reviewedAt: nowIso,
      reviewNote: subResult.summaryText,
      affectedStudentIds: subResult.affectedStudentIds,
      substituteSummary: subResult.summaryText,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.teacherLeaveRequests.unshift(leaveReq);
    writeDatabase(db);
    res.status(201).json({ ok: true, leaveRequest: leaveReq, autoSubstitute: subResult });
  };

  app.post('/api/admin/teacher-leave-requests', requireAdmin, (req: Request, res: Response) => {
    handleStaffCreateTeacherLeave(req, res, 'Admin');
  });

  app.post('/api/staff/teacher-leave-requests', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (
      !hasStaffPermission(db, caller, 'monitor_attendance') &&
      !hasStaffPermission(db, caller, 'manage_schedules')
    ) {
      res.status(403).json({ ok: false, error: 'Recording teacher absence is disabled.' });
      return;
    }
    handleStaffCreateTeacherLeave(req, res, caller.fullName);
  });

  const handleLeaveArrangement = (req: Request, res: Response, actorName: string) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const action = body.action === 'substitute' ? 'substitute' : body.action === 'same-teacher-makeup' ? 'same-teacher-makeup' : null;
    const originalTeacherId = sanitizeText(body.teacherId, 80);
    const studentId = sanitizeText(body.studentId, 80);
    const dateIso = sanitizeText(body.date, 16);
    const timeSlot = sanitizeText(body.timeSlot, 40) || 'Scheduled Slot';
    const makeUpDate = sanitizeText(body.makeUpDate, 16) || dateIso;
    const makeUpTimeSlot = sanitizeText(body.makeUpTimeSlot, 40) || timeSlot;
    const substituteTeacherId = sanitizeText(body.substituteTeacherId, 80);
    const scheduleId = sanitizeText(body.scheduleId, 80) || undefined;
    const reason = sanitizeText(body.reason, 240) || 'Arranged due to teacher leave/sick coverage';

    if (!action || !originalTeacherId || !studentId || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
      res.status(400).json({ ok: false, error: 'Action, teacher, student, and date are required.' });
      return;
    }

    const db = readDatabase();
    const origTeacher = db.portalUsers.find((u) => u.id === originalTeacherId && u.role === 'teacher');
    const student = db.portalUsers.find((u) => u.id === studentId && u.role === 'student');
    if (!origTeacher || !student) {
      res.status(404).json({ ok: false, error: 'Teacher or student not found.' });
      return;
    }

    let targetTeacher = origTeacher;
    if (action === 'substitute') {
      const sub = db.portalUsers.find((u) => u.id === substituteTeacherId && u.role === 'teacher');
      if (!sub) {
        res.status(400).json({ ok: false, error: 'Please choose a valid substitute teacher.' });
        return;
      }
      targetTeacher = sub;
    }

    const baseAppUrl =
      process.env.APP_URL?.trim().replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const roomLink = student.permanentMeetingCode
      ? `${baseAppUrl}/#classroom/${student.permanentMeetingCode}`
      : targetTeacher.defaultMeetingLink || `${baseAppUrl}/#classroom/afq-room`;

    const nowIso = new Date().toISOString();
    const linkedParent = db.portalUsers.find(
      (p) => p.role === 'parent' && p.linkedStudentIds?.includes(student.id)
    );

    const makeUp: MakeUpClassRecord = {
      id: crypto.randomUUID(),
      teacherId: targetTeacher.id,
      teacherName: targetTeacher.fullName,
      studentId: student.id,
      studentName: student.fullName,
      parentId: linkedParent?.id,
      originalDate: dateIso,
      makeUpDate: action === 'substitute' ? dateIso : makeUpDate,
      timeSlot: action === 'substitute' ? timeSlot : makeUpTimeSlot,
      durationMinutes: (student.classDurationMinutes as 30 | 40 | 60) || 30,
      courseTitle: student.courseTitle || '1-on-1 Quran Class',
      meetingLink: roomLink,
      reason:
        action === 'substitute'
          ? `Substitute coverage by ${targetTeacher.fullName} (covering ${origTeacher.fullName}) · Arranged by ${actorName}`
          : `Same-teacher make-up with ${origTeacher.fullName} · Arranged by ${actorName}`,
      status: 'Scheduled',
      createdAt: nowIso,
    };
    db.makeUpClasses.unshift(makeUp);

    if (!Array.isArray(db.teacherClassLogs)) db.teacherClassLogs = [];
    const logIdx = db.teacherClassLogs.findIndex(
      (l) =>
        l.teacherId === originalTeacherId &&
        l.date === dateIso &&
        ((scheduleId && l.scheduleId === scheduleId) ||
          (l.studentId === studentId && l.timeSlot === timeSlot))
    );
    const nextLog = {
      id: logIdx >= 0 ? db.teacherClassLogs[logIdx].id : crypto.randomUUID(),
      teacherId: originalTeacherId,
      date: dateIso,
      scheduleId,
      studentId: student.id,
      studentName: student.fullName,
      courseTitle: student.courseTitle || '1-on-1 Quran Class',
      timeSlot,
      durationMinutes: student.classDurationMinutes || 30,
      status: (action === 'same-teacher-makeup' ? 'Make-Up' : db.teacherClassLogs[logIdx]?.status || 'Scheduled') as TeacherClassSessionStatus,
      arrangedAction: action as 'substitute' | 'same-teacher-makeup',
      arrangedNote: makeUp.reason,
      substituteTeacherId: action === 'substitute' ? targetTeacher.id : undefined,
      substituteTeacherName: action === 'substitute' ? targetTeacher.fullName : undefined,
      createdMakeUpId: makeUp.id,
      updatedAt: nowIso,
    };
    if (logIdx >= 0) db.teacherClassLogs[logIdx] = { ...db.teacherClassLogs[logIdx], ...nextLog };
    else db.teacherClassLogs.unshift(nextLog);

    const summaryMsg =
      action === 'substitute'
        ? `Substitute teacher ${targetTeacher.fullName} is scheduled for ${student.fullName} on ${dateIso} at ${timeSlot} (${reason}).`
        : `Make-up class with ${origTeacher.fullName} is scheduled for ${student.fullName} on ${makeUpDate} at ${makeUpTimeSlot}.`;

    pushNotification(db, {
      recipientRole: 'student',
      recipientUserId: student.id,
      title: action === 'substitute' ? `Substitute Teacher Assigned (${targetTeacher.fullName})` : `Make-Up Class Scheduled (${makeUpDate})`,
      message: summaryMsg,
      category: 'makeup',
      targetTab: 'overview',
    });
    if (linkedParent) {
      pushNotification(db, {
        recipientRole: 'parent',
        recipientUserId: linkedParent.id,
        title: action === 'substitute' ? `Substitute Teacher Assigned for ${student.fullName}` : `Make-Up Class Scheduled for ${student.fullName}`,
        message: summaryMsg,
        category: 'makeup',
        targetTab: 'overview',
      });
    }
    pushNotification(db, {
      recipientRole: 'teacher',
      recipientUserId: targetTeacher.id,
      title: action === 'substitute' ? `Substitute Class Assigned: ${student.fullName}` : `Make-Up Class Scheduled: ${student.fullName}`,
      message: summaryMsg,
      category: 'makeup',
      targetTab: 'timetable',
    });

    writeDatabase(db);
    res.status(201).json({ ok: true, makeUp, makeUpClasses: db.makeUpClasses, teacherClassLogs: db.teacherClassLogs });
  };

  app.post('/api/admin/teacher-leave-arrangement', requireAdmin, (req: Request, res: Response) => {
    handleLeaveArrangement(req, res, 'Admin');
  });

  app.post('/api/staff/teacher-leave-arrangement', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (
      !hasStaffPermission(db, caller, 'monitor_attendance') &&
      !hasStaffPermission(db, caller, 'manage_schedules')
    ) {
      res.status(403).json({ ok: false, error: 'Arranging substitutes or make-ups is disabled.' });
      return;
    }
    handleLeaveArrangement(req, res, caller.fullName);
  });

  app.post('/api/portal/student-leave-preference', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId =
      caller.role === 'student'
        ? caller.id
        : sanitizeText(body.studentId, 80);
    const teacherId = sanitizeText(body.teacherId, 80);
    const makeUpDate = sanitizeText(body.makeUpDate, 16);
    const timeSlot = sanitizeText(body.timeSlot, 40) || 'Regular Slot';
    const leaveDate = sanitizeText(body.leaveDate, 16) || new Date().toISOString().slice(0, 10);

    const db = readDatabase();
    const isAllowed =
      caller.role === 'student' ||
      (caller.role === 'parent' &&
        (caller.linkedStudentIds?.includes(studentId) || (caller.alsoEnrolledAsStudent && studentId === caller.id)));
    if (!isAllowed) {
      res.status(403).json({ ok: false, error: 'Not authorized for this student.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(makeUpDate)) {
      res.status(400).json({ ok: false, error: 'Please select a valid upcoming make-up date (YYYY-MM-DD).' });
      return;
    }
    const student = db.portalUsers.find((u) => u.id === studentId);
    const teacher = db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher');
    if (!student || !teacher) {
      res.status(404).json({ ok: false, error: 'Student or teacher not found.' });
      return;
    }

    const baseAppUrl =
      process.env.APP_URL?.trim().replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const roomLink = student.permanentMeetingCode
      ? `${baseAppUrl}/#classroom/${student.permanentMeetingCode}`
      : teacher.defaultMeetingLink || `${baseAppUrl}/#classroom/afq-room`;

    const nowIso = new Date().toISOString();
    const makeUp: MakeUpClassRecord = {
      id: crypto.randomUUID(),
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      studentId: student.id,
      studentName: student.fullName,
      parentId: caller.role === 'parent' ? caller.id : undefined,
      originalDate: leaveDate,
      makeUpDate,
      timeSlot,
      durationMinutes: (student.classDurationMinutes as 30 | 40 | 60) || 30,
      courseTitle: student.courseTitle || '1-on-1 Quran Class',
      meetingLink: roomLink,
      reason: `Student/Parent requested Make-Up with Same Teacher (${teacher.fullName}) instead of substitute`,
      status: 'Scheduled',
      createdAt: nowIso,
    };
    db.makeUpClasses.unshift(makeUp);

    pushNotification(db, {
      recipientRole: 'admin',
      title: `Make-Up With Same Teacher Chosen (${student.fullName})`,
      message: `${caller.fullName} opted for a Make-Up class with ${teacher.fullName} on ${makeUpDate} (${timeSlot}) instead of a substitute.`,
      category: 'makeup',
      targetTab: 'teacher-attendance',
    });
    pushNotification(db, {
      recipientRole: 'teacher',
      recipientUserId: teacher.id,
      title: `Same-Teacher Make-Up Scheduled (${student.fullName})`,
      message: `${student.fullName} selected a make-up session with you on ${makeUpDate} at ${timeSlot}.`,
      category: 'makeup',
      targetTab: 'timetable',
    });

    writeDatabase(db);
    res.status(201).json({ ok: true, makeUp, makeUpClasses: db.makeUpClasses });
  });

  // -------------------------------------------------------------------------
  // SUPPORT & COMPLAINTS CENTER (PARENT, ADULT STUDENT, ADMIN & COORDINATORS)
  // -------------------------------------------------------------------------
  app.post('/api/portal/support-tickets', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    if (caller.role !== 'parent' && caller.role !== 'student') {
      res.status(403).json({ ok: false, error: 'Only parents and students can submit support tickets.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const topic = sanitizeText(body.topic, 80) || 'General Support';
    const subject = sanitizeText(body.subject, 140);
    const message = sanitizeMultilineText(body.message, 1500);
    const studentIdInput = sanitizeText(body.studentId, 80);

    if (subject.length < 3 || message.length < 5) {
      res.status(400).json({ ok: false, error: 'Please provide both a subject and detailed message.' });
      return;
    }

    const db = readDatabase();
    let targetStudent: PortalUser | undefined;
    if (caller.role === 'student') {
      targetStudent = caller;
    } else if (studentIdInput && caller.linkedStudentIds?.includes(studentIdInput)) {
      targetStudent = db.portalUsers.find((u) => u.id === studentIdInput && u.role === 'student');
    } else if (caller.alsoEnrolledAsStudent && (!studentIdInput || studentIdInput === caller.id)) {
      targetStudent = caller;
    }
    const teacher = targetStudent?.assignedTeacherId
      ? db.portalUsers.find((u) => u.id === targetStudent!.assignedTeacherId && u.role === 'teacher')
      : undefined;

    const nowIso = new Date().toISOString();
    const ticket: SupportComplaintTicket = {
      id: crypto.randomUUID(),
      userId: caller.id,
      userName: caller.fullName,
      userEmail: caller.email,
      userRole: caller.role,
      studentId: targetStudent?.id,
      studentName: targetStudent?.fullName,
      topic,
      subject,
      message,
      assignedTeacherName: teacher?.fullName,
      coordinatorId: targetStudent?.assignedCoordinatorId,
      status: 'Open',
      replies: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (!Array.isArray(db.supportTickets)) db.supportTickets = [];
    db.supportTickets.unshift(ticket);

    pushNotification(db, {
      recipientRole: 'admin',
      title: `New Support Ticket: ${topic}`,
      message: `${caller.fullName} (${caller.role}): "${subject}"`,
      category: 'message',
      targetTab: 'support-complaints',
    });
    if (targetStudent?.assignedCoordinatorId) {
      pushNotification(db, {
        recipientRole: 'coordinator',
        recipientUserId: targetStudent.assignedCoordinatorId,
        title: `New Support Ticket: ${topic}`,
        message: `${caller.fullName}: "${subject}"`,
        category: 'message',
        targetTab: 'support-complaints',
      });
    }

    writeDatabase(db);
    void notifySupervisorsPush({
      title: `Pending Support Ticket: ${topic}`,
      body: `${caller.fullName} (${caller.role}): "${subject}"`,
      url: targetStudent?.assignedCoordinatorId ? '/#coordinator' : '/#admin',
      tag: `support-ticket-${ticket.id}`,
      coordinatorId: targetStudent?.assignedCoordinatorId,
      managerId: targetStudent?.assignedManagerId,
    });
    res.status(201).json({ ok: true, ticket });
  });

  const handleSupportTicketUpdate = (req: Request, res: Response, actor: { id: string; name: string; role: string }) => {
    const id = sanitizeText(req.params.id, 80);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const replyBody = sanitizeMultilineText(body.reply, 1500);
    const statusRaw = sanitizeText(body.status, 30);

    const db = readDatabase();
    if (!Array.isArray(db.supportTickets)) db.supportTickets = [];
    const idx = db.supportTickets.findIndex((t) => t.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Support ticket not found.' });
      return;
    }

    const existing = db.supportTickets[idx];
    const nowIso = new Date().toISOString();
    const nextReplies = [...existing.replies];
    if (replyBody.length >= 2) {
      nextReplies.push({
        id: crypto.randomUUID(),
        senderId: actor.id,
        senderName: actor.name,
        senderRole: actor.role,
        body: replyBody,
        createdAt: nowIso,
      });
    }
    const nextStatus: 'Open' | 'In Review' | 'Resolved' =
      statusRaw === 'Open' || statusRaw === 'In Review' || statusRaw === 'Resolved'
        ? statusRaw
        : replyBody
          ? 'In Review'
          : existing.status;

    db.supportTickets[idx] = {
      ...existing,
      status: nextStatus,
      replies: nextReplies,
      updatedAt: nowIso,
    };

    pushNotification(db, {
      recipientRole: existing.userRole,
      recipientUserId: existing.userId,
      title: `Support Ticket Update: ${existing.subject}`,
      message: replyBody ? `${actor.name}: "${replyBody}"` : `Status updated to ${nextStatus}.`,
      category: 'message',
      targetTab: 'support',
    });

    writeDatabase(db);
    res.json({ ok: true, ticket: db.supportTickets[idx], supportTickets: db.supportTickets });
  };

  app.get('/api/staff/support-tickets', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'handle_support_complaints')) {
      res.status(403).json({ ok: false, error: 'Handling support tickets is disabled by Administrator.' });
      return;
    }
    res.json({ ok: true, supportTickets: db.supportTickets || [] });
  });

  app.patch('/api/staff/support-tickets/:id', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'handle_support_complaints')) {
      res.status(403).json({ ok: false, error: 'Handling support tickets is disabled by Administrator.' });
      return;
    }
    handleSupportTicketUpdate(req, res, { id: caller.id, name: caller.fullName, role: caller.role });
  });

  app.patch('/api/admin/support-tickets/:id', requireAdmin, (req: Request, res: Response) => {
    handleSupportTicketUpdate(req, res, { id: 'admin', name: 'Academy Administrator', role: 'admin' });
  });

  // -------------------------------------------------------------------------
  // SEPARATE DONATIONS & SADQA LEDGER (EXCLUDED FROM TUITION INCOME / EXPENSES)
  // -------------------------------------------------------------------------
  const handleAddDonationEntry = (req: Request, res: Response, createdBy: string) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const type = body.type === 'disbursed' ? 'disbursed' : body.type === 'received' ? 'received' : null;
    const amountRaw = Number(body.amount);
    const currency = sanitizeText(body.currency, 10).toUpperCase() || 'USD';
    const recipientOrPurpose = sanitizeText(body.recipientOrPurpose, 160);
    const donorName = sanitizeText(body.donorName, 120) || undefined;
    const date = sanitizeText(body.date, 20) || new Date().toISOString().slice(0, 10);
    const notes = sanitizeText(body.notes, 300) || undefined;

    if (!type || !Number.isFinite(amountRaw) || amountRaw <= 0 || recipientOrPurpose.length < 2) {
      res.status(400).json({ ok: false, error: 'Valid entry type, positive amount, and purpose/recipient are required.' });
      return;
    }

    const db = readDatabase();
    if (!Array.isArray(db.donationLedger)) db.donationLedger = [];
    const usdEquiv = convertLocalToUsd(amountRaw, currency);
    const directFx = (db.financeFxRates as Record<string, number>)?.[currency];
    const amountPkr =
      currency === 'PKR'
        ? Math.round(amountRaw)
        : directFx && directFx > 0
          ? Math.round(amountRaw * directFx)
          : Math.round(usdEquiv * (db.financeFxRates?.USD || 278));

    const entry: DonationLedgerEntry = {
      id: crypto.randomUUID(),
      type,
      amount: Math.round(amountRaw * 100) / 100,
      currency,
      amountPkr: Math.max(1, amountPkr),
      donorName,
      recipientOrPurpose,
      date,
      notes,
      createdBy,
      createdAt: new Date().toISOString(),
    };
    db.donationLedger.unshift(entry);
    writeDatabase(db);
    res.status(201).json({ ok: true, entry, donationLedger: db.donationLedger });
  };

  app.post('/api/admin/donations', requireAdmin, (req: Request, res: Response) => {
    handleAddDonationEntry(req, res, 'Admin');
  });

  app.delete('/api/admin/donations/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    db.donationLedger = (db.donationLedger || []).filter((d) => d.id !== id);
    writeDatabase(db);
    res.json({ ok: true, donationLedger: db.donationLedger });
  });

  app.post('/api/staff/donations', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_finance')) {
      res.status(403).json({ ok: false, error: 'Managing finance & donations is disabled by Administrator.' });
      return;
    }
    handleAddDonationEntry(req, res, caller.fullName);
  });

  app.delete('/api/staff/donations/:id', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'manage_finance')) {
      res.status(403).json({ ok: false, error: 'Managing finance & donations is disabled by Administrator.' });
      return;
    }
    const id = sanitizeText(req.params.id, 80);
    db.donationLedger = (db.donationLedger || []).filter((d) => d.id !== id);
    writeDatabase(db);
    res.json({ ok: true, donationLedger: db.donationLedger });
  });

  // -------------------------------------------------------------------------
  // ADMIN DATABASE STORAGE STATS, YEAR/MONTH ZIP ARCHIVE & PREVIOUS-YEAR PURGE
  // -------------------------------------------------------------------------
  app.get('/api/admin/storage-stats', requireAdmin, (_req: Request, res: Response) => {
    const db = readDatabase();
    const dbFilePath = path.join(getDataBaseDir(), 'academy-db.json');
    res.json({
      ok: true,
      stats: getDatabaseStorageStats(db, dbFilePath, uploadsDir),
    });
  });

  app.get('/api/admin/export-zip', requireAdmin, async (req: Request, res: Response) => {
    const scopeRaw = sanitizeText(req.query.scope, 12);
    const scope: 'all' | 'year' | 'month' =
      scopeRaw === 'year' || scopeRaw === 'month' ? scopeRaw : 'all';
    const year = sanitizeText(req.query.year, 6) || String(new Date().getFullYear());
    const month = sanitizeText(req.query.month, 10) || new Date().toISOString().slice(0, 7);

    if (scope === 'year' && !/^\d{4}$/.test(year)) {
      res.status(400).json({ ok: false, error: 'Valid 4-digit year is required.' });
      return;
    }
    if (scope === 'month' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      res.status(400).json({ ok: false, error: 'Valid YYYY-MM month is required.' });
      return;
    }

    const db = readDatabase();
    const zipBuffer = await buildDatabaseZipArchive(db, uploadsDir, { scope, year, month });
    const fileLabel =
      scope === 'month'
        ? `alfurqan-backup-${month}.zip`
        : scope === 'year'
          ? `alfurqan-backup-${year}.zip`
          : `alfurqan-full-backup-${new Date().toISOString().slice(0, 10)}.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${fileLabel}"`);
    res.send(zipBuffer);
  });

  app.post('/api/admin/export-content-zip', requireAdmin, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      categories?: unknown;
      selectedIds?: Record<string, unknown>;
    };
    const validCategories: ContentPackCategoryKey[] = [
      'blogs',
      'selfPacedCourses',
      'ebooks',
      'interactiveCourses',
      'videos',
      'featuredTeachers',
      'customPages',
    ];
    const categories = Array.isArray(body.categories)
      ? body.categories.filter((c): c is ContentPackCategoryKey =>
          validCategories.includes(c as ContentPackCategoryKey)
        )
      : undefined;

    const selectedIds: Partial<Record<ContentPackCategoryKey, string[]>> = {};
    if (body.selectedIds && typeof body.selectedIds === 'object') {
      for (const cat of validCategories) {
        const list = body.selectedIds[cat];
        if (Array.isArray(list)) {
          selectedIds[cat] = list.map((id) => sanitizeText(id, 160)).filter(Boolean);
        }
      }
    }

    const db = readDatabase();
    const zipBuffer = await buildContentOnlyZipArchive(db, uploadsDir, {
      categories,
      selectedIds,
    });
    const fileLabel = `alfurqan-content-pack-${new Date().toISOString().slice(0, 10)}.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${fileLabel}"`);
    res.send(zipBuffer);
  });

  app.post('/api/admin/import-content-zip', requireAdmin, async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        zipBase64?: unknown;
        conflictMode?: unknown;
      };
      const rawB64 = typeof body.zipBase64 === 'string' ? body.zipBase64.trim() : '';
      const cleanedB64 = rawB64.replace(/^data:[^;]+;base64,/, '');
      if (!cleanedB64) {
        res.status(400).json({ ok: false, error: 'Please select a Content Pack .zip file.' });
        return;
      }
      const zipBuffer = Buffer.from(cleanedB64, 'base64');
      const conflictMode: ContentMergeConflictMode =
        body.conflictMode === 'update_matching' ? 'update_matching' : 'skip_existing';

      const db = readDatabase();
      const result = await mergeContentPackZipArchive(db, uploadsDir, zipBuffer, conflictMode);
      writeDatabase(db);
      const dbFilePath = path.join(getDataBaseDir(), 'academy-db.json');
      res.json({
        ok: true,
        result,
        stats: getDatabaseStorageStats(db, dbFilePath, uploadsDir),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to import content pack.';
      res.status(400).json({ ok: false, error: msg });
    }
  });

  app.post('/api/admin/purge-year', requireAdmin, (req: Request, res: Response) => {
    const targetYear = sanitizeText(req.body?.year, 6);
    const currentYear = new Date().getFullYear();
    const targetNum = Number(targetYear);
    if (!/^\d{4}$/.test(targetYear) || !Number.isFinite(targetNum) || targetNum >= currentYear) {
      res.status(400).json({
        ok: false,
        error: `Only previous years (before ${currentYear}) can be deleted after downloading a backup.`,
      });
      return;
    }

    const db = readDatabase();
    const result = purgePreviousYearData(db, targetYear);
    writeDatabase(db);
    const dbFilePath = path.join(getDataBaseDir(), 'academy-db.json');
    res.json({
      ok: true,
      year: targetYear,
      ...result,
      stats: getDatabaseStorageStats(db, dbFilePath, uploadsDir),
    });
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl =
      process.env.APP_URL?.trim().replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /admin',
        'Disallow: /portal',
        'Disallow: /manager',
        'Disallow: /coordinator',
        'Disallow: /accountant',
        '',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  // -------------------------------------------------------------------------
  // VIRTUAL CLASSROOM ROOM METADATA & ADMIN/STAFF MEETING HUB ENDPOINTS
  // -------------------------------------------------------------------------
  app.get('/api/classroom/room/:roomCode', (req: Request, res: Response) => {
    const roomCode = sanitizeText(req.params.roomCode, 80);
    if (!roomCode) {
      res.status(400).json({ ok: false, error: 'Invalid room code.' });
      return;
    }

    const db = readDatabase();
    let verifiedIdentity: {
      authenticated: boolean;
      role?: PortalRole | 'admin';
      userId?: string;
      fullName?: string;
      avatarUrl?: string;
      timezone?: string;
      canJoinVirtualClassrooms?: boolean;
      deniedReason?: string;
    } = { authenticated: false };

    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const session = verifySessionToken(token);
      if (session) {
        if (session.role === 'admin') {
          verifiedIdentity = {
            authenticated: true,
            role: 'admin',
            userId: session.userId,
            fullName: db.adminProfile?.fullName || 'Academy Administrator',
            avatarUrl: db.adminProfile?.avatarUrl,
            timezone: db.adminProfile?.timezone || 'Asia/Karachi (PKT)',
            canJoinVirtualClassrooms: true,
          };
        } else {
          const pUser = db.portalUsers.find(
            (u) => u.id === session.userId && u.role === session.role && u.active
          );
          if (pUser) {
            const isStaffRole =
              pUser.role === 'manager' ||
              pUser.role === 'coordinator' ||
              pUser.role === 'accountant';
            const canJoin = isStaffRole
              ? hasStaffPermission(db, pUser, 'join_virtual_classrooms')
              : true;
            verifiedIdentity = {
              authenticated: true,
              role: pUser.role,
              userId: pUser.id,
              fullName: pUser.fullName,
              avatarUrl: pUser.avatarUrl,
              timezone: pUser.timezone,
              canJoinVirtualClassrooms: canJoin,
              deniedReason: canJoin
                ? undefined
                : 'Joining virtual classrooms is disabled for your role by Administrator.',
            };
          }
        }
      }
    }

    const customRoom = (db.virtualRooms || []).find((r) => r.roomCode === roomCode);
    const teacherPersonal = db.portalUsers.find(
      (u) =>
        u.role === 'teacher' &&
        u.active &&
        u.personalMeetingCode === roomCode &&
        u.allowPersonalMeetingLink !== false
    );
    const student = db.portalUsers.find(
      (u) =>
        (u.role === 'student' || (u.role === 'parent' && u.alsoEnrolledAsStudent)) &&
        u.permanentMeetingCode === roomCode
    );
    const lead = db.leads.find((l) => l.permanentMeetingCode === roomCode);
    const resolvedStudentId = student?.id || customRoom?.studentId;
    const resolvedStudent = resolvedStudentId
      ? db.portalUsers.find((u) => u.id === resolvedStudentId)
      : undefined;
    const teacher = teacherPersonal
      ? teacherPersonal
      : resolvedStudent?.assignedTeacherId
        ? db.portalUsers.find((u) => u.id === resolvedStudent.assignedTeacherId && u.role === 'teacher')
        : customRoom?.teacherId
          ? db.portalUsers.find((u) => u.id === customRoom.teacherId && u.role === 'teacher')
          : lead?.assignedTeacherId
            ? db.portalUsers.find((u) => u.id === lead.assignedTeacherId && u.role === 'teacher')
            : undefined;

    const title =
      customRoom?.title ||
      (teacherPersonal
        ? `${teacherPersonal.fullName} · Personal Open Meeting Room`
        : student
          ? `${student.fullName} · ${student.courseTitle || '1-on-1 Live Quran Class'}`
          : lead
            ? `${lead.fullName} · Free Trial Classroom`
            : `Alfurqan Live Classroom (${roomCode})`);

    // Safe non-PII upcoming schedule summary for unique student link / Hub Schedule view
    const roomStudentSchedules = resolvedStudentId
      ? db.schedules.filter((s) => s.studentId === resolvedStudentId && s.active !== false)
      : lead
        ? db.schedules.filter((s) => s.studentId === `lead-${lead.id}` && s.active !== false)
        : [];
    const roomMakeUps = resolvedStudentId
      ? db.makeUpClasses.filter(
          (m) =>
            m.studentId === resolvedStudentId &&
            m.status !== 'Cancelled' &&
            m.approvalStatus !== 'Pending Approval' &&
            m.approvalStatus !== 'Declined'
        )
      : [];

    const isOpenCustomRoom = Boolean(
      customRoom && customRoom.active !== false && customRoom.allowDirectGuestJoin === true
    );
    const isOpenRoom = Boolean(teacherPersonal || isOpenCustomRoom);

    res.json({
      ok: true,
      room: {
        roomCode,
        title,
        studentName: customRoom?.studentName || student?.fullName || lead?.fullName || undefined,
        studentTimezone: resolvedStudent?.timezone || lead?.preferredTimezone || undefined,
        teacherName: customRoom?.teacherName || teacher?.fullName || undefined,
        teacherTimezone: teacher?.timezone || undefined,
        courseTitle:
          teacherPersonal
            ? teacherPersonal.specialty || 'Live Meeting & 1-on-1 Quran Class'
            : student?.courseTitle || lead?.courseTitle || 'Live 1-on-1 Class',
        isPermanentStudentRoom: Boolean(student || lead || customRoom?.isPermanentStudentRoom),
        isOpenPersonalRoom: isOpenRoom,
        isOpenGuestRoom: isOpenCustomRoom,
        activeParticipantsCount: getRoomParticipantCount(roomCode),
        schedules: roomStudentSchedules,
        makeUpClasses: roomMakeUps,
      },
      viewer: verifiedIdentity,
      allowedRoles:
        verifiedIdentity.authenticated && verifiedIdentity.role
          ? [verifiedIdentity.role]
          : isOpenRoom
            ? ['student', 'guest']
            : ['student'],
    });
  });

  app.get('/api/admin/classrooms', requireAdmin, (_req: Request, res: Response) => {
    const db = readDatabase();
    res.json({
      ok: true,
      virtualRooms: db.virtualRooms || [],
      liveRooms: getLiveRoomsSnapshot(),
    });
  });

  app.post('/api/admin/classrooms', requireAdmin, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 140) || 'Alfurqan Academy Live Meeting';
    const studentId = sanitizeText(body.studentId, 80);
    const teacherId = sanitizeText(body.teacherId, 80);
    const allowDirectGuestJoin = Boolean(body.allowDirectGuestJoin);
    const db = readDatabase();
    const student = studentId
      ? db.portalUsers.find((u) => u.id === studentId && u.role === 'student')
      : undefined;
    const teacher = teacherId
      ? db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher')
      : undefined;

    const roomCode = generatePermanentRoomCode('afq-mtg');
    const nowIso = new Date().toISOString();
    const room: VirtualMeetingRoom = {
      id: crypto.randomUUID(),
      roomCode,
      title,
      hostName: 'Academy Administrator',
      studentId: student?.id,
      studentName: student?.fullName,
      teacherId: teacher?.id,
      teacherName: teacher?.fullName,
      createdByRole: 'admin',
      createdByName: 'Academy Administrator',
      isPermanentStudentRoom: false,
      allowDirectGuestJoin,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.virtualRooms = [room, ...(db.virtualRooms || [])];
    writeDatabase(db);
    res.status(201).json({ ok: true, room, virtualRooms: db.virtualRooms });
  });

  app.delete('/api/admin/classrooms/:id', requireAdmin, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 80);
    const db = readDatabase();
    db.virtualRooms = (db.virtualRooms || []).filter((r) => r.id !== id);
    writeDatabase(db);
    res.json({ ok: true, virtualRooms: db.virtualRooms });
  });

  app.get('/api/staff/classrooms', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'view_virtual_classrooms')) {
      res.status(403).json({
        ok: false,
        error: 'Virtual Classroom access is disabled by Administrator.',
      });
      return;
    }
    res.json({
      ok: true,
      virtualRooms: db.virtualRooms || [],
      liveRooms: getLiveRoomsSnapshot(),
    });
  });

  app.post('/api/staff/classrooms', requirePortalAuth, (req: Request, res: Response) => {
    const caller = (req as PortalAuthenticatedRequest).portalUser!;
    const db = readDatabase();
    if (!hasStaffPermission(db, caller, 'create_meeting_links')) {
      res.status(403).json({
        ok: false,
        error: 'Creating new meeting links is disabled for your role by Administrator.',
      });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 140) || `${caller.fullName}'s Meeting Room`;
    const studentId = sanitizeText(body.studentId, 80);
    const teacherId = sanitizeText(body.teacherId, 80);
    const allowDirectGuestJoin = Boolean(body.allowDirectGuestJoin);
    const student = studentId
      ? db.portalUsers.find((u) => u.id === studentId && u.role === 'student')
      : undefined;
    const teacher = teacherId
      ? db.portalUsers.find((u) => u.id === teacherId && u.role === 'teacher')
      : undefined;

    const roomCode = generatePermanentRoomCode('afq-mtg');
    const nowIso = new Date().toISOString();
    const room: VirtualMeetingRoom = {
      id: crypto.randomUUID(),
      roomCode,
      title,
      hostName: caller.fullName,
      studentId: student?.id,
      studentName: student?.fullName,
      teacherId: teacher?.id,
      teacherName: teacher?.fullName,
      coordinatorId: caller.role === 'coordinator' ? caller.id : undefined,
      createdByRole: caller.role === 'manager' ? 'manager' : 'coordinator',
      createdByName: caller.fullName,
      isPermanentStudentRoom: false,
      allowDirectGuestJoin,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.virtualRooms = [room, ...(db.virtualRooms || [])];
    writeDatabase(db);
    res.status(201).json({ ok: true, room, virtualRooms: db.virtualRooms });
  });

  app.get('/api/classroom/hub-data', (req: Request, res: Response) => {
    const liveRooms = getLiveRoomsSnapshot();
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.json({ ok: true, authenticated: false, liveRoomCount: liveRooms.length });
      return;
    }
    const token = authHeader.slice(7).trim();
    const session = verifySessionToken(token);
    if (!session) {
      res.json({ ok: true, authenticated: false, liveRoomCount: liveRooms.length });
      return;
    }

    const db = readDatabase();
    if (session.role === 'admin') {
      res.json({
        ok: true,
        authenticated: true,
        role: 'admin',
        user: {
          id: 'admin',
          role: 'admin',
          fullName: db.adminProfile?.fullName || 'Academy Administrator',
          email: db.adminProfile?.email || process.env.ADMIN_EMAIL || 'admin@alfurqanacademy.online',
          phone: db.adminProfile?.phone || '',
          timezone: db.adminProfile?.timezone || 'Asia/Karachi (PKT)',
          avatarUrl: db.adminProfile?.avatarUrl,
        },
        schedules: db.schedules.filter((s) => s.active !== false).slice(0, 60),
        makeUpClasses: db.makeUpClasses
          .filter((m) => m.status !== 'Cancelled' && m.approvalStatus !== 'Declined')
          .slice(0, 40),
        virtualRooms: (db.virtualRooms || []).slice(0, 40),
        students: db.portalUsers
          .filter((u) => u.role === 'student' && u.active)
          .map((u) => sanitizeUserForClient(u)),
        liveRooms,
      });
      return;
    }

    const pUser = db.portalUsers.find(
      (u) => u.id === session.userId && u.role === session.role && u.active
    );
    if (!pUser) {
      res.json({ ok: true, authenticated: false, liveRoomCount: liveRooms.length });
      return;
    }

    const safeUser = sanitizeUserForClient(pUser);
    let scopedSchedules: ClassSchedule[] = [];
    let scopedMakeUps: MakeUpClassRecord[] = [];
    let scopedStudents: ReturnType<typeof sanitizeUserForClient>[] = [];

    if (pUser.role === 'student') {
      scopedSchedules = db.schedules.filter((s) => s.studentId === pUser.id && s.active !== false);
      scopedMakeUps = db.makeUpClasses.filter(
        (m) =>
          m.studentId === pUser.id &&
          m.status !== 'Cancelled' &&
          m.approvalStatus !== 'Pending Approval' &&
          m.approvalStatus !== 'Declined'
      );
    } else if (pUser.role === 'parent') {
      const childIds = new Set(pUser.linkedStudentIds || []);
      if (pUser.alsoEnrolledAsStudent) childIds.add(pUser.id);
      scopedSchedules = db.schedules.filter((s) => childIds.has(s.studentId) && s.active !== false);
      scopedMakeUps = db.makeUpClasses.filter(
        (m) =>
          childIds.has(m.studentId) &&
          m.status !== 'Cancelled' &&
          m.approvalStatus !== 'Pending Approval' &&
          m.approvalStatus !== 'Declined'
      );
      scopedStudents = db.portalUsers
        .filter((u) => childIds.has(u.id))
        .map((u) => sanitizeUserForClient(u));
    } else if (pUser.role === 'teacher') {
      scopedSchedules = db.schedules.filter((s) => s.teacherId === pUser.id && s.active !== false);
      scopedMakeUps = db.makeUpClasses.filter(
        (m) =>
          m.teacherId === pUser.id &&
          m.status !== 'Cancelled' &&
          m.approvalStatus !== 'Pending Approval' &&
          m.approvalStatus !== 'Declined'
      );
      const stuIds = new Set([
        ...db.portalUsers.filter((u) => u.role === 'student' && u.assignedTeacherId === pUser.id).map((u) => u.id),
        ...scopedMakeUps.map((m) => m.studentId),
      ]);
      scopedStudents = db.portalUsers
        .filter((u) => stuIds.has(u.id))
        .map((u) => sanitizeUserForClient(u));
    } else {
      scopedSchedules = db.schedules.filter((s) => s.active !== false).slice(0, 60);
      scopedMakeUps = db.makeUpClasses
        .filter((m) => m.status !== 'Cancelled' && m.approvalStatus !== 'Declined')
        .slice(0, 40);
      scopedStudents = db.portalUsers
        .filter((u) => u.role === 'student' && u.active)
        .map((u) => sanitizeUserForClient(u));
    }

    const canCreateRooms =
      pUser.role === 'manager' || pUser.role === 'coordinator' || pUser.role === 'accountant'
        ? hasStaffPermission(db, pUser, 'create_meeting_links')
        : false;

    const myRooms = (db.virtualRooms || []).filter(
      (r) =>
        pUser.role === 'manager' ||
        pUser.role === 'coordinator' ||
        r.teacherId === pUser.id ||
        r.studentId === pUser.id ||
        (pUser.linkedStudentIds || []).includes(r.studentId || '')
    );

    res.json({
      ok: true,
      authenticated: true,
      role: pUser.role,
      canCreateRooms,
      user: safeUser,
      schedules: scopedSchedules,
      makeUpClasses: scopedMakeUps,
      students: scopedStudents,
      virtualRooms: myRooms.slice(0, 40),
      liveRooms,
    });
  });

  app.post('/api/teacher/classrooms', requirePortalAuth, (_req: Request, res: Response) => {
    res.status(403).json({
      ok: false,
      error:
        'Teachers are not permitted to generate new meeting links. Use your assigned student classroom rooms or request a room from Coordination/Admin.',
    });
  });

  // -------------------------------------------------------------------------
  // LIVE CLASS AI TRANSCRIPTION, ANALYSIS & PDF REPORTING AGENT ENDPOINTS
  // -------------------------------------------------------------------------
  function resolveAnyAuthenticatedActor(req: Request):
    | { kind: 'admin'; userId: string; fullName: string; role: 'admin' }
    | { kind: 'portal'; user: PortalUser }
    | null {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    const session = verifySessionToken(token);
    if (!session) return null;
    if (session.role === 'admin') {
      return {
        kind: 'admin',
        userId: session.userId || 'admin',
        fullName: 'Academy Administrator',
        role: 'admin',
      };
    }
    const db = readDatabase();
    const user = db.portalUsers.find(
      (u) => u.id === session.userId && u.role === session.role && u.active
    );
    if (!user) return null;
    markUserOnline(user.id);
    return { kind: 'portal', user };
  }

  function getScopedReportsForPortalUser(
    db: AcademyDatabase,
    user: PortalUser
  ): LiveClassAiReportRecord[] {
    const all = db.liveClassReports || [];
    if (user.role === 'teacher') {
      const assignedIds = new Set(
        db.portalUsers
          .filter((u) => u.role === 'student' && u.assignedTeacherId === user.id)
          .map((s) => s.id)
      );
      return all.filter(
        (r) =>
          r.teacherId === user.id ||
          r.createdByUserId === user.id ||
          (r.studentId && assignedIds.has(r.studentId))
      );
    }
    if (user.role === 'student') {
      return all.filter((r) => r.studentId === user.id);
    }
    if (user.role === 'parent') {
      const linkedIds = new Set<string>(user.linkedStudentIds || []);
      if (user.alsoEnrolledAsStudent) linkedIds.add(user.id);
      return all.filter(
        (r) =>
          (r.studentId && linkedIds.has(r.studentId)) ||
          (Array.isArray(r.parentIds) && r.parentIds.includes(user.id))
      );
    }
    if (user.role === 'coordinator') {
      const scopedTeacherIds = new Set(
        db.portalUsers
          .filter((u) => u.role === 'teacher' && u.assignedCoordinatorId === user.id)
          .map((t) => t.id)
      );
      const scopedStudentIds = new Set(
        db.portalUsers
          .filter(
            (u) =>
              u.role === 'student' &&
              (u.assignedCoordinatorId === user.id ||
                (Boolean(u.assignedTeacherId) && scopedTeacherIds.has(u.assignedTeacherId!)))
          )
          .map((s) => s.id)
      );
      return all.filter(
        (r) =>
          r.coordinatorId === user.id ||
          (r.teacherId && scopedTeacherIds.has(r.teacherId)) ||
          (r.studentId && scopedStudentIds.has(r.studentId)) ||
          (!r.coordinatorId && !r.teacherId && !r.studentId)
      );
    }
    if (user.role === 'manager') {
      const scopedCoordIds = new Set(
        db.portalUsers
          .filter((u) => u.role === 'coordinator' && u.assignedManagerId === user.id)
          .map((c) => c.id)
      );
      const scopedTeacherIds = new Set(
        db.portalUsers
          .filter(
            (u) =>
              u.role === 'teacher' &&
              (u.assignedManagerId === user.id ||
                (Boolean(u.assignedCoordinatorId) && scopedCoordIds.has(u.assignedCoordinatorId!)))
          )
          .map((t) => t.id)
      );
      const scopedStudentIds = new Set(
        db.portalUsers
          .filter(
            (u) =>
              u.role === 'student' &&
              (u.assignedManagerId === user.id ||
                (Boolean(u.assignedCoordinatorId) && scopedCoordIds.has(u.assignedCoordinatorId!)) ||
                (Boolean(u.assignedTeacherId) && scopedTeacherIds.has(u.assignedTeacherId!)))
          )
          .map((s) => s.id)
      );
      return all.filter(
        (r) =>
          r.managerId === user.id ||
          (r.coordinatorId && scopedCoordIds.has(r.coordinatorId)) ||
          (r.teacherId && scopedTeacherIds.has(r.teacherId)) ||
          (r.studentId && scopedStudentIds.has(r.studentId)) ||
          (!r.managerId && !r.teacherId && !r.studentId)
      );
    }
    return [];
  }

  function actorCanAccessReport(
    db: AcademyDatabase,
    actor: NonNullable<ReturnType<typeof resolveAnyAuthenticatedActor>>,
    report: LiveClassAiReportRecord
  ): boolean {
    if (actor.kind === 'admin') return true;
    return getScopedReportsForPortalUser(db, actor.user).some((r) => r.id === report.id);
  }

  function actorCanManageReport(
    db: AcademyDatabase,
    actor: NonNullable<ReturnType<typeof resolveAnyAuthenticatedActor>>,
    report: LiveClassAiReportRecord
  ): boolean {
    if (actor.kind === 'admin') return true;
    const role = actor.user.role;
    if (role !== 'teacher' && role !== 'coordinator' && role !== 'manager') {
      return false;
    }
    return actorCanAccessReport(db, actor, report);
  }

  app.post('/api/classroom/ai-session/start', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required for AI class capture.' });
      return;
    }
    const actorRole = actor.kind === 'admin' ? 'admin' : actor.user.role;
    if (!['admin', 'teacher', 'coordinator', 'manager'].includes(actorRole)) {
      res.status(403).json({
        ok: false,
        error: 'Only Teachers, Coordinators, Managers, and Admin can initiate AI class recording.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const roomCode = sanitizeText(body.roomCode, 80);
    if (!roomCode) {
      res.status(400).json({ ok: false, error: 'roomCode is required.' });
      return;
    }

    const validTemplates = new Set<LiveClassReportTemplateId>([
      'tajweed_nazra',
      'hifz',
      'arabic_grammar',
      'spoken_arabic',
      'islamic_studies',
      'urdu_english',
      'general',
    ]);
    const requestedTpl = sanitizeText(body.templateId, 40) as LiveClassReportTemplateId;

    const participantsRaw = Array.isArray(body.participants)
      ? body.participants
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
          .slice(0, 30)
          .map((p) => ({
            name: sanitizeText(p.name, 80) || 'Participant',
            role: sanitizeText(p.role, 30) || 'student',
            userId: p.userId ? sanitizeText(p.userId, 64) : undefined,
          }))
      : [];

    try {
      const rec = startLiveClassAiSession({
        roomCode,
        title: sanitizeText(body.title, 160) || undefined,
        courseTitle: sanitizeText(body.courseTitle, 120) || undefined,
        templateId: validTemplates.has(requestedTpl) ? requestedTpl : undefined,
        scheduleId: sanitizeText(body.scheduleId, 80) || undefined,
        teacherId:
          actor.kind === 'portal' && actor.user.role === 'teacher'
            ? actor.user.id
            : sanitizeText(body.teacherId, 80) || undefined,
        teacherName:
          actor.kind === 'portal' && actor.user.role === 'teacher'
            ? actor.user.fullName
            : sanitizeText(body.teacherName, 100) || undefined,
        studentId: sanitizeText(body.studentId, 80) || undefined,
        studentName: sanitizeText(body.studentName, 100) || undefined,
        participants: participantsRaw,
        createdByUserId: actor.kind === 'admin' ? actor.userId : actor.user.id,
        createdByRole: actorRole,
        audioMimeType: sanitizeText(body.audioMimeType, 80) || undefined,
      });

      res.json({
        ok: true,
        sessionId: rec.sessionId,
        reportId: rec.id,
        report: rec,
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to start AI capture session.',
      });
    }
  });

  app.post('/api/classroom/ai-session/:sessionId/chunk', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const actorRole = actor.kind === 'admin' ? 'admin' : actor.user.role;
    if (!['admin', 'teacher', 'coordinator', 'manager'].includes(actorRole)) {
      res.status(403).json({ ok: false, error: 'Permission denied.' });
      return;
    }

    const db = readDatabase();
    const sessionRec = db.liveClassReports.find((r) => r.sessionId === req.params.sessionId);
    if (!sessionRec) {
      res.status(404).json({ ok: false, error: 'Recording session not found.' });
      return;
    }
    if (!actorCanManageReport(db, actor, sessionRec)) {
      res.status(403).json({ ok: false, error: 'Not authorized to upload audio for this class.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const base64Audio = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
    const chunkIndex = Number(body.chunkIndex ?? 0);
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType : undefined;

    try {
      const result = appendLiveClassAudioChunk({
        sessionId: req.params.sessionId,
        chunkIndex,
        base64Audio,
        mimeType,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to store audio chunk.',
      });
    }
  });

  app.post('/api/classroom/ai-session/:sessionId/finalize', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const actorRole = actor.kind === 'admin' ? 'admin' : actor.user.role;
    if (!['admin', 'teacher', 'coordinator', 'manager'].includes(actorRole)) {
      res.status(403).json({ ok: false, error: 'Permission denied.' });
      return;
    }

    const db = readDatabase();
    const existing = db.liveClassReports.find((r) => r.sessionId === req.params.sessionId);
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Recording session not found.' });
      return;
    }
    if (!actorCanManageReport(db, actor, existing)) {
      res.status(403).json({ ok: false, error: 'Not authorized to finalize this session.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const validTemplates = new Set<LiveClassReportTemplateId>([
      'tajweed_nazra',
      'hifz',
      'arabic_grammar',
      'spoken_arabic',
      'islamic_studies',
      'urdu_english',
      'general',
    ]);
    const requestedTpl = sanitizeText(body.templateId, 40) as LiveClassReportTemplateId;

    const participantsRaw = Array.isArray(body.participants)
      ? body.participants
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
          .slice(0, 30)
          .map((p) => ({
            name: sanitizeText(p.name, 80) || 'Participant',
            role: sanitizeText(p.role, 30) || 'student',
            userId: p.userId ? sanitizeText(p.userId, 64) : undefined,
          }))
      : undefined;

    try {
      const updated = finalizeLiveClassAiSession({
        sessionId: req.params.sessionId,
        durationMinutes:
          typeof body.durationMinutes === 'number' ? body.durationMinutes : undefined,
        participants: participantsRaw,
        templateId: validTemplates.has(requestedTpl) ? requestedTpl : undefined,
        courseTitle: sanitizeText(body.courseTitle, 120) || undefined,
      });
      res.json({ ok: true, report: updated });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to finalize recording session.',
      });
    }
  });

  app.get('/api/class-reports', requirePortalAuth, (req: Request, res: Response) => {
    const user = (req as PortalAuthenticatedRequest).portalUser;
    if (!user) {
      res.status(401).json({ ok: false, error: 'Portal login required.' });
      return;
    }
    const db = readDatabase();
    const reports = getScopedReportsForPortalUser(db, user);
    res.json({
      ok: true,
      reports,
      templates: db.liveClassReportTemplates || [],
    });
  });

  app.get('/api/admin/class-reports', requireAdmin, (_req: Request, res: Response) => {
    const db = readDatabase();
    res.json({
      ok: true,
      reports: db.liveClassReports || [],
      templates: db.liveClassReportTemplates || [],
    });
  });

  app.get('/api/class-report-templates', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const db = readDatabase();
    res.json({
      ok: true,
      templates: db.liveClassReportTemplates || [],
    });
  });

  app.put('/api/admin/class-report-templates/:templateId', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const db = readDatabase();
    const canEdit =
      actor.kind === 'admin' ||
      ((actor.user.role === 'manager' || actor.user.role === 'coordinator') &&
        (hasStaffPermission(db, actor.user, 'view_teacher_reports') ||
          hasStaffPermission(db, actor.user, 'manage_schedules')));
    if (!canEdit) {
      res.status(403).json({
        ok: false,
        error: 'Only Admin, Managers, or Coordinators can customize course report templates.',
      });
      return;
    }

    const templateId = sanitizeText(req.params.templateId, 50) as LiveClassReportTemplateId;
    const idx = (db.liveClassReportTemplates || []).findIndex((t) => t.id === templateId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: 'Template not found.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const existing = db.liveClassReportTemplates[idx];
    const next: LiveClassPromptTemplate = {
      ...existing,
      name: sanitizeText(body.name, 120) || existing.name,
      description: sanitizeText(body.description, 300) || existing.description,
      focusInstructions:
        sanitizeText(body.focusInstructions, 1800) || existing.focusInstructions,
      preserveArabicTerms:
        typeof body.preserveArabicTerms === 'boolean'
          ? body.preserveArabicTerms
          : existing.preserveArabicTerms,
      includeTajweedBreakdown:
        typeof body.includeTajweedBreakdown === 'boolean'
          ? body.includeTajweedBreakdown
          : existing.includeTajweedBreakdown,
      updatedAt: new Date().toISOString(),
    };
    db.liveClassReportTemplates[idx] = next;
    writeDatabase(db);
    res.json({ ok: true, template: next, templates: db.liveClassReportTemplates });
  });

  app.post('/api/class-reports/:id/retry', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const db = readDatabase();
    const existing = (db.liveClassReports || []).find((r) => r.id === req.params.id);
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Class report not found.' });
      return;
    }
    if (!actorCanManageReport(db, actor, existing)) {
      res.status(403).json({
        ok: false,
        error: 'Only the class teacher, coordinator, manager, or admin can retry report generation.',
      });
      return;
    }
    try {
      const updated = retryLiveClassReportJob(existing.id);
      res.json({ ok: true, report: updated });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to retry report job.',
      });
    }
  });

  app.get('/api/class-reports/:id/pdf', async (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required to download class PDF.' });
      return;
    }
    const db = readDatabase();
    const report = (db.liveClassReports || []).find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ ok: false, error: 'Class report not found.' });
      return;
    }
    if (!actorCanAccessReport(db, actor, report)) {
      res.status(403).json({ ok: false, error: 'You do not have permission to access this report PDF.' });
      return;
    }

    try {
      const pdfPath = resolveReportPdfPath(report.id);
      let pdfBuffer: Buffer;
      if (fs.existsSync(pdfPath)) {
        pdfBuffer = fs.readFileSync(pdfPath);
      } else if (report.summary || report.topicsCovered.length > 0 || report.transcriptText) {
        pdfBuffer = await generateLiveClassReportPdfBuffer(report);
        fs.writeFileSync(pdfPath, pdfBuffer);
      } else {
        res.status(409).json({
          ok: false,
          error: 'PDF is not ready yet. Current status: ' + report.status,
        });
        return;
      }

      const filename = report.pdfFileName || `Alfurqan-Class-Report-${report.id}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename.replace(/"/g, '')}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.send(pdfBuffer);
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to serve report PDF.',
      });
    }
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl =
      process.env.APP_URL?.trim().replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const db = readDatabase();
    const escapeXml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');

    const hreflangs = [
      'en-US',
      'en-GB',
      'en-CA',
      'en-AU',
      'en-DE',
      'en-FR',
      'en-NL',
      'en',
      'x-default',
    ];
    const todayIso = new Date().toISOString().slice(0, 10);

    const staticPaths: Array<{ loc: string; priority: string; changefreq: string }> = [
      { loc: `${baseUrl}/`, priority: '1.0', changefreq: 'weekly' },
      { loc: `${baseUrl}/live-courses`, priority: '0.9', changefreq: 'weekly' },
      { loc: `${baseUrl}/book-trial`, priority: '0.9', changefreq: 'weekly' },
      { loc: `${baseUrl}/self-paced`, priority: '0.8', changefreq: 'weekly' },
      { loc: `${baseUrl}/learning-app`, priority: '0.8', changefreq: 'weekly' },
      { loc: `${baseUrl}/videos`, priority: '0.7', changefreq: 'weekly' },
      { loc: `${baseUrl}/ebooks`, priority: '0.7', changefreq: 'weekly' },
      { loc: `${baseUrl}/blog`, priority: '0.8', changefreq: 'weekly' },
      { loc: `${baseUrl}/about`, priority: '0.7', changefreq: 'monthly' },
      { loc: `${baseUrl}/contact`, priority: '0.7', changefreq: 'monthly' },
    ];

    const courseUrls = COURSES.map((c) => ({
      loc: `${baseUrl}/course/${encodeURIComponent(c.id)}`,
      priority: '0.8',
      changefreq: 'monthly',
    }));

    const teacherUrls = (db.featuredTeachers || [])
      .filter((t) => t.active !== false)
      .map((t) => ({
        loc: `${baseUrl}/tutor/${encodeURIComponent(t.slug)}`,
        priority: '0.7',
        changefreq: 'monthly',
      }));

    const customUrls = (db.customPages || [])
      .filter((p) => p.visible)
      .map((p) => ({
        loc: `${baseUrl}/page/${encodeURIComponent(p.slug)}`,
        priority: '0.6',
        changefreq: 'monthly',
      }));

    const blogUrls = (db.blogArticles || []).slice(0, 100).map((a) => ({
      loc: `${baseUrl}/blog/${encodeURIComponent(a.slug || a.id)}`,
      priority: '0.7',
      changefreq: 'monthly',
    }));

    const allEntries = [
      ...staticPaths,
      ...courseUrls,
      ...teacherUrls,
      ...customUrls,
      ...blogUrls,
    ];
    const xmlNodes = allEntries
      .map((entry) => {
        const alts =
          entry.loc === `${baseUrl}/`
            ? hreflangs
                .map(
                  (hl) =>
                    `    <xhtml:link rel="alternate" hreflang="${hl}" href="${escapeXml(
                      entry.loc
                    )}" />`
                )
                .join('\n')
            : '';
        return [
          '  <url>',
          `    <loc>${escapeXml(entry.loc)}</loc>`,
          `    <lastmod>${todayIso}</lastmod>`,
          `    <changefreq>${entry.changefreq}</changefreq>`,
          `    <priority>${entry.priority}</priority>`,
          alts,
          '  </url>',
        ]
          .filter(Boolean)
          .join('\n');
      })
      .join('\n');

    res
      .type('application/xml')
      .send(
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
          xmlNodes,
          '</urlset>',
        ].join('\n')
      );
  });

  // ---------------------------------------------------------------------------
  // Voice Blueprint Studio & Multilingual Classroom Translation RBAC Endpoints
  // ---------------------------------------------------------------------------
  app.get('/api/translation/languages', (_req: Request, res: Response) => {
    res.json({ ok: true, languages: getSupportedTranslationLanguages() });
  });

  function getActorAuthDetails(actor: NonNullable<ReturnType<typeof resolveAnyAuthenticatedActor>>) {
    if (actor.kind === 'admin') {
      return {
        role: 'admin' as const,
        userId: actor.userId,
        name: actor.fullName,
      };
    }
    return {
      role: actor.user.role,
      userId: actor.user.id,
      name: actor.user.fullName,
    };
  }

  app.get('/api/portal/voice-blueprint', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role, userId } = getActorAuthDetails(actor);
    if (!isTranslationControllerRole(role)) {
      res.status(403).json({
        ok: false,
        error: 'Students and parents cannot access teacher voice blueprints.',
      });
      return;
    }
    const db = readDatabase();
    const targetTeacherId =
      role === 'teacher'
        ? userId
        : sanitizeText(req.query.teacherId, 80) || userId;
    const blueprint =
      (db.voiceBlueprints || []).find((b) => b.teacherId === targetTeacherId) || null;
    res.json({ ok: true, blueprint });
  });

  app.put('/api/portal/voice-blueprint', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role, userId, name } = getActorAuthDetails(actor);
    if (!isTranslationControllerRole(role)) {
      res.status(403).json({
        ok: false,
        error: 'Only teachers and authorized staff can enroll a voice blueprint.',
      });
      return;
    }

    const consentAccepted = Boolean(req.body?.consentAccepted);
    if (!consentAccepted) {
      res.status(400).json({
        ok: false,
        error: 'Explicit voice ownership & cloning consent must be accepted before saving.',
      });
      return;
    }

    const db = readDatabase();
    const targetTeacherId =
      role === 'teacher'
        ? userId || 'teacher-self'
        : sanitizeText(req.body?.teacherId, 80) || userId || 'admin';
    const matchedTeacher = db.portalUsers.find((u) => u.id === targetTeacherId);
    const fundamentalHz = Math.max(
      75,
      Math.min(480, Math.round(Number(req.body?.fundamentalHz) || 155))
    );
    const genderRaw = sanitizeText(
      req.body?.voiceGenderHint || matchedTeacher?.gender,
      20
    ).toLowerCase();
    const voiceGenderHint: 'male' | 'female' | 'neutral' =
      genderRaw === 'female' || fundamentalHz >= 185
        ? 'female'
        : genderRaw === 'male' || fundamentalHz < 165
          ? 'male'
          : 'neutral';

    const nowIso = new Date().toISOString();
    const record: TeacherVoiceBlueprintRecord = {
      id: sanitizeText(req.body?.id, 60) || `vbp-${targetTeacherId}`,
      teacherId: targetTeacherId,
      teacherName:
        matchedTeacher?.fullName ||
        sanitizeText(req.body?.teacherName, 80) ||
        name ||
        'Instructor',
      label:
        sanitizeText(req.body?.label, 90) || 'Multilingual Classroom Voice Blueprint',
      voiceGenderHint,
      fundamentalHz,
      minFundamentalHz: Number(req.body?.minFundamentalHz) || undefined,
      maxFundamentalHz: Number(req.body?.maxFundamentalHz) || undefined,
      spectralCentroidHz: Number(req.body?.spectralCentroidHz) || undefined,
      timbreDescriptor:
        sanitizeText(req.body?.timbreDescriptor, 140) ||
        (voiceGenderHint === 'female'
          ? 'Warm clear female instructor cadence'
          : 'Steady calm Ustad teaching timbre'),
      languagesCovered: Array.isArray(req.body?.languagesCovered)
        ? req.body.languagesCovered
            .map((x: unknown) => sanitizeText(x, 40))
            .filter(Boolean)
            .slice(0, 8)
        : ['English', 'Arabic', 'Quranic Tilawat', 'Urdu'],
      consentAccepted: true,
      consentTextVersion: 'alfurqan-voice-consent-v1',
      consentAcceptedAt: sanitizeText(req.body?.consentAcceptedAt, 40) || nowIso,
      sampleDurationSec: Math.max(1, Math.round(Number(req.body?.sampleDurationSec) || 12)),
      preferredTtsVoiceName: selectTtsVoiceName({
        id: '',
        teacherId: targetTeacherId,
        teacherName: '',
        label: '',
        voiceGenderHint,
        fundamentalHz,
        timbreDescriptor: '',
        languagesCovered: [],
        consentAccepted: true,
        consentTextVersion: 'v1',
        consentAcceptedAt: nowIso,
        sampleDurationSec: 12,
        updatedAt: nowIso,
      }),
      updatedAt: nowIso,
    };

    const existingIdx = (db.voiceBlueprints || []).findIndex(
      (b) => b.teacherId === targetTeacherId
    );
    if (existingIdx >= 0) {
      db.voiceBlueprints[existingIdx] = record;
    } else {
      db.voiceBlueprints.push(record);
    }
    writeDatabase(db);
    res.json({ ok: true, blueprint: record });
  });

  app.delete('/api/portal/voice-blueprint', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role, userId } = getActorAuthDetails(actor);
    if (!isTranslationControllerRole(role)) {
      res.status(403).json({ ok: false, error: 'Forbidden.' });
      return;
    }
    const db = readDatabase();
    const targetTeacherId =
      role === 'teacher'
        ? userId
        : sanitizeText(req.query.teacherId, 80) || userId;
    db.voiceBlueprints = (db.voiceBlueprints || []).filter(
      (b) => b.teacherId !== targetTeacherId
    );
    writeDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/portal/voice-blueprint/test-clone', async (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role, userId, name } = getActorAuthDetails(actor);
    if (!isTranslationControllerRole(role)) {
      res.status(403).json({
        ok: false,
        error: 'Students cannot test or manage teacher voice cloning.',
      });
      return;
    }
    const targetLanguageCode = sanitizeText(req.body?.targetLanguageCode, 20) || 'fr';
    const sampleText = sanitizeText(req.body?.sampleText, 400);
    const db = readDatabase();
    const savedBp = (db.voiceBlueprints || []).find((b) => b.teacherId === userId);
    const inlineHz = Number(req.body?.fundamentalHz);
    const effectiveBp: TeacherVoiceBlueprintRecord | null = savedBp
      ? savedBp
      : Number.isFinite(inlineHz) && inlineHz > 0
        ? {
            id: 'preview-bp',
            teacherId: userId || 'preview',
            teacherName: name || 'Instructor',
            label: 'Preview Voice Blueprint',
            voiceGenderHint:
              inlineHz >= 185 ? 'female' : inlineHz <= 165 ? 'male' : 'neutral',
            fundamentalHz: Math.round(inlineHz),
            timbreDescriptor: sanitizeText(req.body?.timbreDescriptor, 100) || 'Natural teaching tone',
            languagesCovered: ['English', 'Arabic', 'Quranic Tilawat', 'Urdu'],
            consentAccepted: Boolean(req.body?.consentAccepted),
            consentTextVersion: 'alfurqan-voice-consent-v1',
            consentAcceptedAt: new Date().toISOString(),
            sampleDurationSec: 12,
            updatedAt: new Date().toISOString(),
          }
        : null;

    const preview = await testVoiceCloneSample({
      sampleText: sampleText || undefined,
      targetLanguageCode,
      trainingConfig: db.translationTraining || createDefaultTranslationAiTrainingConfig(),
      voiceBlueprint: effectiveBp,
      aiTextClient,
      ttsAi,
    });
    res.status(preview.ok ? 200 : 500).json(preview);
  });

  app.get('/api/admin/translation-audit', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role } = getActorAuthDetails(actor);
    if (!['admin', 'manager', 'coordinator'].includes(role)) {
      res.status(403).json({
        ok: false,
        error: 'Only Admin, Manager, or Coordinator can inspect translation audit logs.',
      });
      return;
    }
    const db = readDatabase();
    res.json({
      ok: true,
      voiceBlueprints: db.voiceBlueprints || [],
      auditLogs: [...(db.translationAuditLogs || [])].reverse().slice(0, 150),
      languages: getSupportedTranslationLanguages(),
    });
  });

  app.get('/api/admin/translation-training', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role } = getActorAuthDetails(actor);
    if (!['admin', 'manager', 'coordinator'].includes(role)) {
      res.status(403).json({
        ok: false,
        error: 'Only Admin, Manager, or Coordinator can access AI translation training.',
      });
      return;
    }
    const db = readDatabase();
    const config = db.translationTraining || createDefaultTranslationAiTrainingConfig();
    res.json({
      ok: true,
      config,
      languages: getSupportedTranslationLanguages(),
      voiceBlueprints: db.voiceBlueprints || [],
      auditLogs: [...(db.translationAuditLogs || [])].reverse().slice(0, 100),
    });
  });

  app.post('/api/admin/translation-training/voice', async (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role, userId, name } = getActorAuthDetails(actor);
    if (!['admin', 'manager', 'coordinator'].includes(role)) {
      res.status(403).json({
        ok: false,
        error: 'Only Admin, Manager, or Coordinator can train the AI translation agent.',
      });
      return;
    }

    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const audioMimeType = sanitizeText(req.body?.audioMimeType, 80) || 'audio/webm';
    const instructionText = sanitizeText(req.body?.instructionText, 2000);
    if (!audioBase64 && !instructionText) {
      res.status(400).json({
        ok: false,
        error: 'Please record a voice training instruction or type a rule first.',
      });
      return;
    }

    const extraction = await trainAiWithVoiceOrText({
      audioBase64: audioBase64 || undefined,
      audioMimeType,
      instructionText: instructionText || undefined,
      aiTextClient,
    });
    if (!extraction.ok) {
      res.status(500).json({ ok: false, error: extraction.error || 'Voice training analysis failed.' });
      return;
    }

    const db = readDatabase();
    const cfg = db.translationTraining || createDefaultTranslationAiTrainingConfig();
    const nowIso = new Date().toISOString();

    const existingTermsLower = new Set(
      cfg.protectedTerms.map((t) => t.term.trim().toLowerCase())
    );
    for (const termItem of extraction.protectedTerms) {
      const cleanTerm = String(termItem.term || '').trim().slice(0, 100);
      if (!cleanTerm || existingTermsLower.has(cleanTerm.toLowerCase())) continue;
      existingTermsLower.add(cleanTerm.toLowerCase());
      const validCat: ProtectedTermCategory = ['letter', 'harakaat', 'tajweed_rule', 'quran_phrase', 'phonetic_sound'].includes(
        termItem.category
      )
        ? termItem.category
        : 'tajweed_rule';
      cfg.protectedTerms.unshift({
        id: `pt-${crypto.randomBytes(4).toString('hex')}`,
        term: cleanTerm,
        phoneticHint: termItem.phoneticHint ? String(termItem.phoneticHint).trim().slice(0, 80) : undefined,
        category: validCat,
        source: audioBase64 ? 'voice_trained' : 'manual',
        note: termItem.note ? String(termItem.note).trim().slice(0, 140) : undefined,
        createdAt: nowIso,
      });
    }

    const newRule: TranslationTrainingRule = {
      id: `rule-${crypto.randomBytes(4).toString('hex')}`,
      title: extraction.ruleTitle || 'Voice-Trained Tajweed Rule',
      instruction: extraction.ruleInstruction || extraction.transcript,
      protectedExamples: extraction.protectedExamples.slice(0, 15),
      translateExamples: extraction.translateExamples.slice(0, 15),
      audioTranscript: extraction.transcript,
      inputMode: audioBase64 ? 'voice' : 'text',
      active: true,
      createdAt: nowIso,
    };
    cfg.trainingRules.unshift(newRule);

    if (extraction.sampleExample && extraction.sampleExample.sampleSentence) {
      const newExample: TranslationTrainingExample = {
        id: `ex-${crypto.randomBytes(4).toString('hex')}`,
        sampleSentence: extraction.sampleExample.sampleSentence,
        protectedTokens: extraction.sampleExample.protectedTokens,
        expectedSegments: extraction.sampleExample.expectedSegments,
        note: extraction.ruleTitle,
        inputMode: audioBase64 ? 'voice' : 'text',
        createdAt: nowIso,
      };
      cfg.trainingExamples.unshift(newExample);
    }

    cfg.updatedAt = nowIso;
    db.translationTraining = cfg;
    db.translationAuditLogs.push({
      id: `txa-${crypto.randomBytes(4).toString('hex')}`,
      roomCode: 'admin-training-studio',
      actorUserId: userId,
      actorName: name,
      actorRole: role,
      action: 'UPDATE_TRAINING',
      detail: `${name} added ${audioBase64 ? 'voice' : 'text'} training rule "${newRule.title}" (+${extraction.protectedTerms.length} protected term candidates).`,
      createdAt: nowIso,
    });
    if (db.translationAuditLogs.length > 500) {
      db.translationAuditLogs = db.translationAuditLogs.slice(-500);
    }
    writeDatabase(db);

    res.json({
      ok: true,
      extraction,
      newRule,
      config: db.translationTraining,
    });
  });

  app.post('/api/admin/translation-training/terms', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role, userId, name } = getActorAuthDetails(actor);
    if (!['admin', 'manager', 'coordinator'].includes(role)) {
      res.status(403).json({ ok: false, error: 'Forbidden.' });
      return;
    }

    const term = String(req.body?.term || '').trim().slice(0, 120);
    if (!term) {
      res.status(400).json({ ok: false, error: 'Arabic / Tajweed term is required.' });
      return;
    }
    const phoneticHint = sanitizeText(req.body?.phoneticHint, 100) || undefined;
    const rawCat = sanitizeText(req.body?.category, 40) as ProtectedTermCategory;
    const category: ProtectedTermCategory = [
      'letter',
      'harakaat',
      'tajweed_rule',
      'quran_phrase',
      'phonetic_sound',
    ].includes(rawCat)
      ? rawCat
      : 'tajweed_rule';
    const note = sanitizeText(req.body?.note, 180) || undefined;

    const db = readDatabase();
    const cfg = db.translationTraining || createDefaultTranslationAiTrainingConfig();
    const exists = cfg.protectedTerms.some(
      (t) => t.term.trim().toLowerCase() === term.toLowerCase()
    );
    if (exists) {
      res.status(409).json({ ok: false, error: `"${term}" is already in the protected Tajweed memory bank.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const entry: ProtectedTajweedTermEntry = {
      id: `pt-${crypto.randomBytes(4).toString('hex')}`,
      term,
      phoneticHint,
      category,
      source: 'manual',
      note,
      createdAt: nowIso,
    };
    cfg.protectedTerms.unshift(entry);
    cfg.updatedAt = nowIso;
    db.translationTraining = cfg;
    db.translationAuditLogs.push({
      id: `txa-${crypto.randomBytes(4).toString('hex')}`,
      roomCode: 'admin-training-studio',
      actorUserId: userId,
      actorName: name,
      actorRole: role,
      action: 'UPDATE_TRAINING',
      detail: `${name} added protected term "${term}" (${category}).`,
      createdAt: nowIso,
    });
    writeDatabase(db);
    res.json({ ok: true, entry, config: cfg });
  });

  app.delete('/api/admin/translation-training/terms/:id', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role } = getActorAuthDetails(actor);
    if (!['admin', 'manager', 'coordinator'].includes(role)) {
      res.status(403).json({ ok: false, error: 'Forbidden.' });
      return;
    }
    const termId = String(req.params.id || '').trim();
    const db = readDatabase();
    const cfg = db.translationTraining || createDefaultTranslationAiTrainingConfig();
    cfg.protectedTerms = cfg.protectedTerms.filter((t) => t.id !== termId);
    cfg.updatedAt = new Date().toISOString();
    db.translationTraining = cfg;
    writeDatabase(db);
    res.json({ ok: true, config: cfg });
  });

  app.put('/api/admin/translation-training/directives', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role, userId, name } = getActorAuthDetails(actor);
    if (!['admin', 'manager', 'coordinator'].includes(role)) {
      res.status(403).json({ ok: false, error: 'Forbidden.' });
      return;
    }
    const db = readDatabase();
    const cfg = db.translationTraining || createDefaultTranslationAiTrainingConfig();
    const nowIso = new Date().toISOString();

    if (typeof req.body?.strictArabicAndTajweedLock === 'boolean') {
      cfg.strictArabicAndTajweedLock = req.body.strictArabicAndTajweedLock;
    }
    if (typeof req.body?.strictContextAwareness === 'boolean') {
      cfg.strictContextAwareness = req.body.strictContextAwareness;
    }
    if (typeof req.body?.customSystemDirective === 'string') {
      const cleaned = req.body.customSystemDirective.trim().slice(0, 2500);
      if (cleaned) cfg.customSystemDirective = cleaned;
    }
    if (typeof req.body?.toggleRuleId === 'string') {
      cfg.trainingRules = cfg.trainingRules.map((r) =>
        r.id === req.body.toggleRuleId ? { ...r, active: !r.active } : r
      );
    }
    if (typeof req.body?.deleteRuleId === 'string') {
      cfg.trainingRules = cfg.trainingRules.filter((r) => r.id !== req.body.deleteRuleId);
    }
    if (typeof req.body?.deleteExampleId === 'string') {
      cfg.trainingExamples = cfg.trainingExamples.filter((ex) => ex.id !== req.body.deleteExampleId);
    }
    if (req.body?.addExample && typeof req.body.addExample === 'object') {
      const exObj = req.body.addExample as {
        sampleSentence?: string;
        protectedTokens?: string[];
        note?: string;
      };
      const sentence = String(exObj.sampleSentence || '').trim();
      const tokens = Array.isArray(exObj.protectedTokens)
        ? exObj.protectedTokens.map((t) => String(t).trim()).filter(Boolean)
        : [];
      if (sentence && tokens.length > 0) {
        const expectedSegments: TranslationTrainingExample['expectedSegments'] = [];
        let cursor = 0;
        const sortedPositions = tokens
          .map((tok) => ({ tok, idx: sentence.indexOf(tok) }))
          .filter((item) => item.idx >= 0)
          .sort((a, b) => a.idx - b.idx);
        for (const item of sortedPositions) {
          const foundIdx = sentence.indexOf(item.tok, cursor);
          if (foundIdx < 0) continue;
          if (foundIdx > cursor) {
            const expSpan = sentence.slice(cursor, foundIdx).trim();
            if (expSpan) {
              expectedSegments.push({ kind: 'EXPLANATION_TEXT', originalText: expSpan });
            }
          }
          expectedSegments.push({
            kind: 'PROTECTED_ARABIC_TAJWEED',
            originalText: item.tok,
            translatedText: item.tok,
          });
          cursor = foundIdx + item.tok.length;
        }
        if (cursor < sentence.length) {
          const tail = sentence.slice(cursor).trim();
          if (tail) {
            expectedSegments.push({ kind: 'EXPLANATION_TEXT', originalText: tail });
          }
        }
        if (expectedSegments.length > 0) {
          cfg.trainingExamples.unshift({
            id: `ex-${crypto.randomBytes(4).toString('hex')}`,
            sampleSentence: sentence,
            protectedTokens: tokens,
            expectedSegments,
            note: sanitizeText(exObj.note, 180) || undefined,
            inputMode: 'text',
            createdAt: nowIso,
          });
        }
      }
    }

    cfg.updatedAt = nowIso;
    db.translationTraining = cfg;
    db.translationAuditLogs.push({
      id: `txa-${crypto.randomBytes(4).toString('hex')}`,
      roomCode: 'admin-training-studio',
      actorUserId: userId,
      actorName: name,
      actorRole: role,
      action: 'UPDATE_TRAINING',
      detail: `${name} updated AI translation rules/directives.`,
      createdAt: nowIso,
    });
    writeDatabase(db);
    res.json({ ok: true, config: cfg });
  });

  app.post('/api/admin/translation-training/test', async (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role, userId } = getActorAuthDetails(actor);
    if (!['admin', 'manager', 'coordinator'].includes(role)) {
      res.status(403).json({ ok: false, error: 'Forbidden.' });
      return;
    }

    const db = readDatabase();
    const cfg = db.translationTraining || createDefaultTranslationAiTrainingConfig();
    const targetLanguageCode = sanitizeText(req.body?.targetLanguageCode, 20) || 'en';
    const sourceLanguage = sanitizeText(req.body?.sourceLanguage, 20) || 'auto';
    const sampleText = typeof req.body?.sampleText === 'string' ? req.body.sampleText.trim().slice(0, 1200) : '';
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const audioMimeType = sanitizeText(req.body?.audioMimeType, 80) || 'audio/webm';
    const savedBp = (db.voiceBlueprints || []).find((b) => b.teacherId === userId) || (db.voiceBlueprints || [])[0] || null;

    const result = await testTrainedTranslation({
      audioBase64: audioBase64 || undefined,
      audioMimeType,
      sampleText: sampleText || undefined,
      sourceLanguage,
      targetLanguageCode,
      trainingConfig: cfg,
      voiceBlueprint: req.body?.useVoiceBlueprint !== false ? savedBp : null,
      aiTextClient,
      ttsAi,
    });
    res.status(result.ok ? 200 : 500).json(result);
  });

  app.post('/api/classroom/translation-control', (req: Request, res: Response) => {
    const actor = resolveAnyAuthenticatedActor(req);
    if (!actor) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const { role, userId, name } = getActorAuthDetails(actor);
    const roomCode = sanitizeText(req.body?.roomCode, 80) || 'default-room';
    const actionType = sanitizeText(req.body?.action, 40) || 'TOGGLE';
    if (!isTranslationControllerRole(role)) {
      const db = readDatabase();
      const deniedEntry: TranslationAuditLogEntry = {
        id: `txa-${crypto.randomBytes(4).toString('hex')}`,
        roomCode,
        actorUserId: userId,
        actorName: name,
        actorRole: role,
        action: 'DENIED_STUDENT_ATTEMPT',
        detail: `HTTP RBAC blocked ${role} attempt (${actionType}).`,
        createdAt: new Date().toISOString(),
      };
      db.translationAuditLogs.push(deniedEntry);
      if (db.translationAuditLogs.length > 500) {
        db.translationAuditLogs = db.translationAuditLogs.slice(-500);
      }
      writeDatabase(db);
      res.status(403).json({
        ok: false,
        error:
          'Forbidden: Students and parents do not have permission to toggle translation or assign languages.',
      });
      return;
    }
    const langDef = getTranslationLanguageByCode(sanitizeText(req.body?.languageCode, 20));
    res.json({
      ok: true,
      allowedRole: role,
      language: langDef,
    });
  });

  // -------------------------------------------------------------------------
  // PWA MANIFEST.JSON ALIAS & WEB PUSH SUBSCRIPTION ENDPOINTS (VAPID)
  // -------------------------------------------------------------------------
  app.get('/manifest.json', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.json({
      id: '/',
      name: 'Al-Furqan Academy Portal',
      short_name: 'Alfurqan',
      description:
        'Al-Furqan Academy Student, Parent, Teacher & Admin Portal with Live 1-on-1 Virtual Classroom & Class Reminders.',
      theme_color: '#0B3B2E',
      background_color: '#0B3B2E',
      display: 'standalone',
      orientation: 'any',
      start_url: '/#portal',
      scope: '/',
      categories: ['education', 'productivity'],
      icons: [
        { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        {
          src: '/pwa-maskable-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    });
  });

  const resolveAnyPushCaller = (
    req: Request
  ): { userId: string; role: 'admin' | PortalRole; userName: string } | null => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) return null;
    const session = verifySessionToken(authHeader.slice(7).trim());
    if (!session) return null;
    if (session.role === 'admin') {
      return { userId: 'admin', role: 'admin', userName: 'Academy Administrator' };
    }
    const db = readDatabase();
    const user = db.portalUsers.find(
      (u) => u.id === session.userId && u.role === session.role && u.active
    );
    if (!user) return null;
    return { userId: user.id, role: user.role, userName: user.fullName };
  };

  app.get('/api/push/vapid-public-key', (_req: Request, res: Response) => {
    res.json({ ok: true, publicKey: getVapidPublicKey() });
  });

  app.get('/api/push/status', (req: Request, res: Response) => {
    const caller = resolveAnyPushCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const subs = getSubscriptionsForUser(caller.userId, caller.role);
    res.json({
      ok: true,
      deviceCount: subs.length,
      subscribedEndpoints: subs.map((s) => s.endpoint),
    });
  });

  app.post('/api/push/subscribe', (req: Request, res: Response) => {
    const caller = resolveAnyPushCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Authentication required to enable alerts.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawSub = (body.subscription ?? body) as Record<string, unknown>;
    const endpoint = typeof rawSub.endpoint === 'string' ? rawSub.endpoint.trim() : '';
    const keysObj =
      rawSub.keys && typeof rawSub.keys === 'object'
        ? (rawSub.keys as Record<string, unknown>)
        : {};
    const p256dh = typeof keysObj.p256dh === 'string' ? keysObj.p256dh.trim() : '';
    const auth = typeof keysObj.auth === 'string' ? keysObj.auth.trim() : '';

    if (!endpoint.startsWith('https://') || !p256dh || !auth) {
      res.status(400).json({ ok: false, error: 'Invalid PushSubscription payload.' });
      return;
    }

    const saved = upsertPushSubscription({
      userId: caller.userId,
      role: caller.role,
      userName: caller.userName,
      endpoint: endpoint.slice(0, 1200),
      keys: { p256dh: p256dh.slice(0, 400), auth: auth.slice(0, 200) },
      deviceLabel: sanitizeText(body.deviceLabel, 80) || undefined,
      userAgent: sanitizeText(req.headers['user-agent'], 200) || undefined,
    });
    res.json({ ok: true, subscriptionId: saved.id });
  });

  app.post('/api/push/unsubscribe', (req: Request, res: Response) => {
    const caller = resolveAnyPushCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';
    if (!endpoint) {
      res.status(400).json({ ok: false, error: 'Endpoint is required.' });
      return;
    }
    const removed = removePushSubscription({ endpoint, userId: caller.userId });
    res.json({ ok: true, removed });
  });

  app.post('/api/push/test', async (req: Request, res: Response) => {
    const caller = resolveAnyPushCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const targetUrl =
      caller.role === 'admin'
        ? '/#admin'
        : caller.role === 'manager' || caller.role === 'coordinator' || caller.role === 'accountant'
          ? `/#${caller.role}`
          : '/#portal';
    const result = await sendWebPushToRecipients({
      userIds: [caller.userId],
      payload: {
        title: 'Al-Furqan Academy Alerts Active',
        body: `Assalamu Alaikum ${caller.userName}! Push reminders & native mobile bar notifications are active for your ${caller.role} account.`,
        url: targetUrl,
        tag: `afq-test-${caller.userId}`,
        renotify: true,
        actions: [{ action: 'open-portal', title: 'Open Portal' }],
        actionUrls: { 'open-portal': targetUrl },
      },
    });
    res.json({ ok: true, ...result });
  });

  const httpServer = createHttpServer(app);
  const verifyClassroomToken = (token?: string): VerifiedClassroomSession => {
    if (!token || !token.trim()) {
      return { authenticated: false, role: 'student' };
    }
    const session = verifySessionToken(token.trim());
    if (!session) {
      return { authenticated: false, role: 'student' };
    }
    if (session.role === 'admin') {
      return {
        authenticated: true,
        role: 'admin',
        userId: session.userId,
        fullName: 'Academy Administrator',
      };
    }
    const db = readDatabase();
    const pUser = db.portalUsers.find(
      (u) => u.id === session.userId && u.role === session.role
    );
    if (!pUser || !pUser.active) {
      return {
        authenticated: false,
        role: 'student',
        deniedReason: 'Your portal account session is unavailable or paused.',
      };
    }
    if (
      (pUser.role === 'manager' || pUser.role === 'coordinator' || pUser.role === 'accountant') &&
      !hasStaffPermission(db, pUser, 'join_virtual_classrooms')
    ) {
      return {
        authenticated: false,
        role: pUser.role,
        deniedReason: 'Joining virtual classrooms is disabled for your role by Administrator.',
      };
    }
    return {
      authenticated: true,
      role: pUser.role,
      userId: pUser.id,
      fullName: pUser.fullName,
    };
  };
  activeClassroomIo = attachClassroomSocketServer(httpServer, verifyClassroomToken, {
    onTeacherJoined: (info) => {
      const db = readDatabase();
      if (
        recordTeacherLiveClassJoin(db, {
          roomCode: info.roomCode,
          teacherId: info.userId,
          joinedAtIso: info.joinedAt,
        })
      ) {
        writeDatabase(db);
      }
      const studentByRoom = db.portalUsers.find(
        (u) =>
          (u.role === 'student' || (u.role === 'parent' && u.alsoEnrolledAsStudent)) &&
          u.permanentMeetingCode === info.roomCode
      );
      const customRoom = (db.virtualRooms || []).find((r) => r.roomCode === info.roomCode);
      const targetStudentId = studentByRoom?.id || customRoom?.studentId;
      if (targetStudentId) {
        emitPortalLiveAlert(activeClassroomIo, {
          userIds: [targetStudentId],
          payload: {
            title: `Class Live Now with ${info.fullName}`,
            message: `${info.fullName} is live in your virtual classroom right now. Click Join Meeting to enter directly.`,
            roomCode: info.roomCode,
            category: 'classroom',
            kind: 'teacher-joined',
          },
        });
        const classroomUrl = `/#classroom/${encodeURIComponent(info.roomCode)}`;
        const familyIds = Array.from(
          new Set([targetStudentId, ...getLinkedParentIdsForStudent(db, targetStudentId)])
        );
        void sendWebPushToRecipients({
          userIds: familyIds,
          payload: {
            title: `Teacher Live Now: ${info.fullName}`,
            body: `${info.fullName} entered classroom ${info.roomCode}. Tap Join Class to enter immediately.`,
            url: classroomUrl,
            roomCode: info.roomCode,
            tag: `teacher-checkin-${info.roomCode}`,
            renotify: true,
            actions: [{ action: 'join-class', title: 'Join Class' }],
            actionUrls: { 'join-class': classroomUrl },
          },
        });
      }
      void notifySupervisorsPush({
        title: `Teacher Check-In: ${info.fullName}`,
        body: `${info.fullName} started live classroom ${info.roomCode}${studentByRoom ? ` with ${studentByRoom.fullName}` : ''}.`,
        url: '/#coordinator',
        tag: `sup-teacher-checkin-${info.userId}-${info.roomCode}`,
        coordinatorId: studentByRoom?.assignedCoordinatorId,
        managerId: studentByRoom?.assignedManagerId,
      });
    },
    onParticipantJoined: (info) => {
      const db = readDatabase();
      if (
        recordParticipantJoinedClassroom(db, {
          roomCode: info.roomCode,
          userId: info.userId,
          name: info.name,
          role: info.role,
          joinedAtIso: info.joinedAt,
        })
      ) {
        writeDatabase(db);
      }
      if (info.role === 'student' || info.role === 'parent') {
        const roomStudent = db.portalUsers.find(
          (u) =>
            (u.role === 'student' || (u.role === 'parent' && u.alsoEnrolledAsStudent)) &&
            u.permanentMeetingCode === info.roomCode
        );
        const customRoom = (db.virtualRooms || []).find((r) => r.roomCode === info.roomCode);
        const teacherPersonal = db.portalUsers.find(
          (u) => u.role === 'teacher' && u.personalMeetingCode === info.roomCode
        );
        const studentObj =
          (info.userId ? db.portalUsers.find((u) => u.id === info.userId) : undefined) ||
          roomStudent ||
          (customRoom?.studentId ? db.portalUsers.find((u) => u.id === customRoom.studentId) : undefined);
        const notifyTeacherId =
          customRoom?.teacherId || teacherPersonal?.id || studentObj?.assignedTeacherId;
        const classroomUrl = `/#classroom/${encodeURIComponent(info.roomCode)}`;
        const studentDisplay = studentObj?.fullName || info.name;
        if (notifyTeacherId) {
          emitPortalLiveAlert(activeClassroomIo, {
            userIds: [notifyTeacherId],
            payload: {
              title: `Student Joined Class: ${studentDisplay}`,
              message: `${studentDisplay} entered classroom ${info.roomCode}.`,
              roomCode: info.roomCode,
              category: 'classroom',
              kind: 'student-joined',
            },
          });
          void sendWebPushToRecipients({
            userIds: [notifyTeacherId],
            payload: {
              title: `Student Waiting in Class: ${studentDisplay}`,
              body: `${studentDisplay} joined classroom ${info.roomCode}.`,
              url: classroomUrl,
              roomCode: info.roomCode,
              tag: `student-checkin-${info.roomCode}`,
              renotify: true,
              actions: [{ action: 'join-class', title: 'Join Classroom' }],
              actionUrls: { 'join-class': classroomUrl },
            },
          });
        }
        void notifySupervisorsPush({
          title: `Live Attendance: ${studentDisplay}`,
          body: `${studentDisplay} joined live classroom ${info.roomCode}. Auto-attendance status updated.`,
          url: '/#coordinator',
          tag: `sup-stu-att-${studentObj?.id || info.roomCode}`,
          coordinatorId: studentObj?.assignedCoordinatorId,
          managerId: studentObj?.assignedManagerId,
        });
      }
    },
    onParticipantLeft: (info) => {
      const db = readDatabase();
      if (
        recordParticipantLeftClassroom(db, {
          roomCode: info.roomCode,
          userId: info.userId,
          name: info.name,
          role: info.role,
          joinedAtIso: info.joinedAt,
          leftAtIso: info.leftAt,
          durationMinutes: info.durationMinutes,
          withTeacherMinutes: info.withTeacherMinutes,
          teacherUserId: info.teacherUserId,
          teacherName: info.teacherName,
        })
      ) {
        writeDatabase(db);
      }
      if (getRoomParticipantCount(info.roomCode) === 0) {
        setTimeout(() => {
          if (getRoomParticipantCount(info.roomCode) === 0) {
            autoFinalizeOpenSessionsForRoom(info.roomCode);
          }
        }, 3500);
      }
    },
    onMeetingEnded: (info) => {
      setTimeout(() => {
        autoFinalizeOpenSessionsForRoom(info.roomCode);
      }, 2500);
    },
    isOpenPersonalRoom: (roomCode) => {
      const db = readDatabase();
      const isTeacherOpen = db.portalUsers.some(
        (u) =>
          u.role === 'teacher' &&
          u.active &&
          u.personalMeetingCode === roomCode &&
          u.allowPersonalMeetingLink !== false
      );
      if (isTeacherOpen) return true;
      return (db.virtualRooms || []).some(
        (r) =>
          r.roomCode === roomCode &&
          r.active !== false &&
          r.allowDirectGuestJoin === true
      );
    },
    getRoomPersistedTranslationConfig: (roomCode) => {
      const db = readDatabase();
      return db.roomTranslationConfigs?.[roomCode] || {};
    },
    getRoomTranslationPreferences: (roomCode) => {
      const db = readDatabase();
      return db.roomTranslationPreferences?.[roomCode] || null;
    },
    onSaveRoomTranslationPreferences: (roomCode, prefs) => {
      const db = readDatabase();
      if (!db.roomTranslationPreferences) db.roomTranslationPreferences = {};
      db.roomTranslationPreferences[roomCode] = {
        teacherSpokenLanguage: prefs.teacherSpokenLanguage,
        studentToTeacherEnabled: prefs.studentToTeacherEnabled,
        teacherTargetLanguageCode: prefs.teacherTargetLanguageCode,
        updatedBy: prefs.updatedBy,
        updatedByRole: prefs.updatedByRole,
        updatedAt: prefs.updatedAt,
      };
      writeDatabase(db);
    },
    getTeacherVoiceBlueprint: (teacherUserId) => {
      if (!teacherUserId) return null;
      const db = readDatabase();
      return (db.voiceBlueprints || []).find((b) => b.teacherId === teacherUserId) || null;
    },
    onSaveStudentLanguageConfig: (roomCode, assignment) => {
      const db = readDatabase();
      if (!db.roomTranslationConfigs) db.roomTranslationConfigs = {};
      if (!db.roomTranslationConfigs[roomCode]) db.roomTranslationConfigs[roomCode] = {};
      db.roomTranslationConfigs[roomCode][assignment.studentKey] = {
        enabled: assignment.enabled,
        languageCode: assignment.languageCode,
        spokenLanguageCode: assignment.spokenLanguageCode,
        studentName: assignment.studentName,
        assignedBy: assignment.assignedBy,
        assignedByRole: assignment.assignedByRole,
        updatedAt: assignment.updatedAt,
      };
      writeDatabase(db);
    },
    onTranslationAudit: (entry) => {
      const db = readDatabase();
      const logEntry: TranslationAuditLogEntry = {
        ...entry,
        id: `txa-${crypto.randomBytes(4).toString('hex')}`,
        createdAt: new Date().toISOString(),
      };
      db.translationAuditLogs.push(logEntry);
      if (db.translationAuditLogs.length > 500) {
        db.translationAuditLogs = db.translationAuditLogs.slice(-500);
      }
      writeDatabase(db);
    },
    processLiveAudioTranslation: async ({
      roomCode,
      direction,
      speakerName,
      speakerRole,
      teacherName,
      sourceLanguageHint,
      audioBase64,
      audioMimeType,
      targetLanguageCodes,
      voiceBlueprint,
    }) => {
      const db = readDatabase();
      return processLiveSpeechChunk({
        roomCode,
        direction,
        speakerName: speakerName || teacherName,
        speakerRole,
        teacherName,
        sourceLanguageHint,
        audioBase64,
        audioMimeType,
        targetLanguageCodes,
        voiceBlueprint,
        trainingConfig: db.translationTraining || createDefaultTranslationAiTrainingConfig(),
        aiTextClient,
        ttsAi,
      });
    },
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '365d',
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const runAutoPreviousMonthTeacherReportsCheck = async () => {
    try {
      const db = readDatabase();
      if (!db.portalUsers.some((u) => u.role === 'teacher' && u.active)) return;
      const now = new Date();
      const prevDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15));
      const prevMonthKey = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, '0')}`;
      const alreadyExists = (db.teacherMonthlyReports || []).some((r) => r.monthKey === prevMonthKey);
      if (alreadyExists) return;
      await dispatchMonthlyPerformanceReportsAndEmails(db, prevMonthKey, {
        generatedBy: 'Auto Monthly Scheduler',
        overwriteExisting: false,
      });
      writeDatabase(db);
    } catch {
      // Non-fatal background check
    }
  };
  setTimeout(() => {
    void runAutoPreviousMonthTeacherReportsCheck();
  }, 8000);
  setInterval(() => {
    void runAutoPreviousMonthTeacherReportsCheck();
  }, 12 * 60 * 60 * 1000);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`${ACADEMY_BRAND_NAME} server running on http://0.0.0.0:${PORT}`);
    startPushReminderScheduler(() => activeClassroomIo);
  });
}

startServer();
