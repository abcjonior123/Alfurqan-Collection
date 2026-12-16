import {
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  History,
  Loader2,
  Mail,
  MessageCircle,
  Printer,
  Receipt,
  Search,
  Send,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  AdminPortalUser,
  FeeLedgerStatus,
  FeeMonthRecord,
  FeeReminderRecord,
  FeeReminderTone,
  InvoiceRecord,
  PaymentRecord,
} from '../../server/store';
import { ACADEMY_BRAND_NAME, ACADEMY_LOGO_URL } from '../data/catalogData';
import { printHtmlDocument } from '../utils/printDocument';
import type { TuitionSettings } from './AdminPortalPage';
import PaginationBar from './PaginationBar';
import type { LessonLog } from './PortalPage';
import { SearchableSelect } from './SearchableSelect';
import StickyHorizontalScroll from './StickyHorizontalScroll';

interface AdminFeeDetailsPanelProps {
  token: string;
  students: AdminPortalUser[];
  parents: AdminPortalUser[];
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  lessonLogs: LessonLog[];
  feeLedger: FeeMonthRecord[];
  feeReminders: FeeReminderRecord[];
  tuitionSettings: TuitionSettings | null;
  onRefreshDashboard: () => Promise<void>;
  onStatusMessage: (msg: string) => void;
  onOpenInvoiceForStudent: (studentId: string, billingMonthLabel: string, amountUsd: number) => void;
}

type FeeViewMode = 'monthly' | 'matrix' | 'reminders';
type FeeStatusFilter = 'all' | 'paid' | 'unpaid' | 'overdue' | 'pending' | 'waived' | 'off';

interface ResolvedStudentFeeRow {
  student: AdminPortalUser;
  linkedParent?: AdminPortalUser;
  recipientName: string;
  recipientEmail: string;
  recipientPhone: string;
  monthKey: string;
  monthLabel: string;
  status: FeeLedgerStatus;
  amountUsd: number;
  methodLabel: string;
  referenceNote: string;
  paidAt?: string;
  attendanceCount: number;
  remindersSentCount: number;
  lastReminderAt?: string;
  source: 'ledger' | 'payment' | 'invoice' | 'profile';
}

function getMonthKeyFromDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return d.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatShortMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return d.toLocaleDateString('en-US', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });
}

function getRecentMonthKeys(count: number, anchorMonthKey: string): string[] {
  const match = /^(\d{4})-(\d{2})$/.exec(anchorMonthKey);
  const year = match ? Number(match[1]) : new Date().getFullYear();
  const monthIdx = match ? Number(match[2]) - 1 : new Date().getMonth();
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(year, monthIdx - i, 1));
    keys.push(getMonthKeyFromDate(d));
  }
  return keys;
}

function inferMonthlyAmountUsd(
  student: AdminPortalUser,
  tuitionSettings: TuitionSettings | null
): number {
  const planStr = student.tuitionPlanName || '';
  const priceMatch = /\$([0-9]{2,4})/.exec(planStr);
  if (priceMatch) return Number(priceMatch[1]);
  if (tuitionSettings?.plans?.length) {
    const matched = tuitionSettings.plans.find((p) =>
      planStr.toLowerCase().includes(p.name.toLowerCase())
    );
    if (matched) return matched.baseMonthlyUsd30;
  }
  return 45;
}

function csvSafeCell(value: string | number): string {
  const str = String(value ?? '');
  const guarded = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export default function AdminFeeDetailsPanel({
  token,
  students,
  parents,
  invoices,
  payments,
  lessonLogs,
  feeLedger,
  feeReminders,
  tuitionSettings,
  onRefreshDashboard,
  onStatusMessage,
  onOpenInvoiceForStudent,
}: AdminFeeDetailsPanelProps) {
  const currentMonthKey = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(currentMonthKey);
  const [viewMode, setViewMode] = useState<FeeViewMode>('monthly');
  const [statusFilter, setStatusFilter] = useState<FeeStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [monthlyPage, setMonthlyPage] = useState(1);
  const [matrixPage, setMatrixPage] = useState(1);
  const [remindersPage, setRemindersPage] = useState(1);
  const FEE_PAGE_SIZE = 20;

  useEffect(() => {
    setMonthlyPage(1);
    setMatrixPage(1);
    setRemindersPage(1);
  }, [searchQuery, statusFilter, selectedMonthKey, viewMode]);

  // Payment / Mark Paid Quick Modal
  const [markPaidModal, setMarkPaidModal] = useState<{
    student: AdminPortalUser;
    monthKey: string;
    amountUsd: number;
    status: FeeLedgerStatus;
    paymentMethod: string;
    referenceNote: string;
    paidAt: string;
  } | null>(null);

  // Professional Reminder Modal (Single or Bulk)
  const [reminderModal, setReminderModal] = useState<{
    studentIds: string[];
    title: string;
    recipientSummary: string;
    monthKey: string;
    tone: FeeReminderTone;
    overrideAmountUsd?: number;
    customMessage: string;
    isBulk: boolean;
  } | null>(null);
  const [isSendingReminder, setIsSendingReminder] = useState(false);

  const quickMonths = useMemo(() => {
    const base = getRecentMonthKeys(6, currentMonthKey);
    if (!base.includes(selectedMonthKey)) {
      return [...base.slice(0, 5), selectedMonthKey];
    }
    return base;
  }, [currentMonthKey, selectedMonthKey]);

  const matrixMonths = useMemo(
    () => getRecentMonthKeys(12, currentMonthKey),
    [currentMonthKey]
  );

  const resolveStudentFeeForMonth = (
    student: AdminPortalUser,
    monthKey: string
  ): ResolvedStudentFeeRow => {
    const monthLabel = formatMonthLabel(monthKey);
    const linkedParent = parents.find((p) => p.linkedStudentIds?.includes(student.id));
    const recipientName = linkedParent?.fullName || student.fullName;
    const recipientEmail = linkedParent?.email || student.email;
    const recipientPhone = linkedParent?.phone || student.phone || '';
    const defaultPlanFee = inferMonthlyAmountUsd(student, tuitionSettings);

    const attendanceCount = lessonLogs.filter(
      (log) =>
        log.studentId === student.id &&
        log.date.startsWith(monthKey) &&
        (log.attendance === 'Present' || log.attendance === 'Late' || log.attendance === 'Make-Up')
    ).length;

    const studentMonthReminders = feeReminders.filter(
      (r) => r.studentId === student.id && r.monthKey === monthKey
    );

    const ledgerEntry = feeLedger.find(
      (r) => r.studentId === student.id && r.monthKey === monthKey
    );

    const monthPayments = payments.filter(
      (p) =>
        p.studentId === student.id &&
        (p.itemType === 'tuition' || p.itemType === 'invoice') &&
        p.createdAt.startsWith(monthKey) &&
        p.status !== 'Cancelled'
    );
    const verifiedPayment = monthPayments.find((p) => p.status === 'Paid · Verified');
    const pendingPayment = monthPayments.find((p) => p.status === 'Pending Verification');

    const matchingInvoice = invoices.find(
      (inv) =>
        inv.studentId === student.id &&
        inv.status !== 'Cancelled' &&
        (inv.billingMonth.trim().toLowerCase() === monthLabel.toLowerCase() ||
          inv.createdAt.startsWith(monthKey))
    );

    let status: FeeLedgerStatus = 'Unpaid · Due';
    let amountUsd = defaultPlanFee;
    let methodLabel = '—';
    let referenceNote = '';
    let paidAt: string | undefined;
    let source: ResolvedStudentFeeRow['source'] = 'profile';

    if (ledgerEntry) {
      status = ledgerEntry.status;
      amountUsd =
        status === 'Off' || status === 'Waived'
          ? 0
          : ledgerEntry.amountUsd > 0
            ? ledgerEntry.amountUsd
            : defaultPlanFee;
      methodLabel =
        ledgerEntry.paymentMethod ||
        (status === 'Paid' ? 'Recorded by Admin' : status === 'Off' ? '0 Classes Taken' : '—');
      referenceNote = ledgerEntry.referenceNote || (status === 'Off' ? '0 classes taken' : '');
      paidAt = ledgerEntry.paidAt;
      source = 'ledger';
    } else if (verifiedPayment) {
      status = 'Paid';
      amountUsd = verifiedPayment.amountUsd;
      methodLabel = verifiedPayment.paymentMethod || verifiedPayment.method;
      referenceNote = verifiedPayment.referenceId;
      paidAt = verifiedPayment.createdAt;
      source = 'payment';
    } else if (matchingInvoice) {
      amountUsd = matchingInvoice.finalAmountUsd;
      source = 'invoice';
      if (matchingInvoice.status === 'Paid') {
        status = 'Paid';
        methodLabel = 'Invoice Settled';
        referenceNote = matchingInvoice.invoiceNumber;
        paidAt = matchingInvoice.paidAt || matchingInvoice.updatedAt;
      } else if (matchingInvoice.status === 'Overdue') {
        status = 'Overdue';
        referenceNote = matchingInvoice.invoiceNumber;
      } else {
        status = 'Unpaid · Due';
        referenceNote = matchingInvoice.invoiceNumber;
      }
    } else if (pendingPayment) {
      status = 'Pending Verification';
      amountUsd = pendingPayment.amountUsd;
      methodLabel = pendingPayment.paymentMethod || pendingPayment.method;
      referenceNote = pendingPayment.referenceId;
      source = 'payment';
    } else if (
      monthKey <= currentMonthKey &&
      attendanceCount === 0 &&
      (!student.createdAt || monthKey >= student.createdAt.slice(0, 7))
    ) {
      status = 'Off';
      amountUsd = 0;
      methodLabel = '—';
      referenceNote = '0 classes taken';
    } else if (monthKey === currentMonthKey) {
      if (student.tuitionStatus === 'Active · Paid') {
        status = 'Paid';
        methodLabel = 'Active Plan';
      } else if (student.tuitionStatus === 'Pending Verification') {
        status = 'Pending Verification';
      } else {
        status = 'Unpaid · Due';
      }
    } else if (monthKey < currentMonthKey) {
      // Past months without a recorded payment default to Unpaid · Due only if the student already existed in that month
      const createdMonth = student.createdAt?.slice(0, 7);
      if (createdMonth && monthKey < createdMonth) {
        status = 'Waived';
        amountUsd = 0;
        referenceNote = 'Pre-enrollment';
      } else {
        status = 'Unpaid · Due';
      }
    }

    return {
      student,
      linkedParent,
      recipientName,
      recipientEmail,
      recipientPhone,
      monthKey,
      monthLabel,
      status,
      amountUsd,
      methodLabel,
      referenceNote,
      paidAt,
      attendanceCount,
      remindersSentCount: studentMonthReminders.length,
      lastReminderAt: studentMonthReminders[0]?.sentAt,
      source,
    };
  };

  const monthlyRows = useMemo(
    () => students.map((st) => resolveStudentFeeForMonth(st, selectedMonthKey)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [students, parents, invoices, payments, lessonLogs, feeLedger, feeReminders, tuitionSettings, selectedMonthKey, currentMonthKey]
  );

  const summary = useMemo(() => {
    let paidCount = 0;
    let collectedUsd = 0;
    let unpaidCount = 0;
    let overdueCount = 0;
    let dueUsd = 0;
    let pendingCount = 0;
    let offCount = 0;

    for (const row of monthlyRows) {
      if (row.status === 'Paid') {
        paidCount += 1;
        collectedUsd += row.amountUsd;
      } else if (row.status === 'Unpaid · Due') {
        unpaidCount += 1;
        dueUsd += row.amountUsd;
      } else if (row.status === 'Overdue') {
        overdueCount += 1;
        dueUsd += row.amountUsd;
      } else if (row.status === 'Pending Verification') {
        pendingCount += 1;
        dueUsd += row.amountUsd;
      } else if (row.status === 'Off') {
        offCount += 1;
      }
    }

    const remindersThisMonth = feeReminders.filter(
      (r) => r.monthKey === selectedMonthKey
    ).length;

    return {
      totalStudents: monthlyRows.length,
      paidCount,
      collectedUsd,
      unpaidTotalCount: unpaidCount + overdueCount,
      overdueCount,
      pendingCount,
      offCount,
      dueUsd,
      remindersThisMonth,
    };
  }, [monthlyRows, feeReminders, selectedMonthKey]);

  const filteredMonthlyRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthlyRows.filter((row) => {
      if (statusFilter === 'paid' && row.status !== 'Paid') return false;
      if (
        statusFilter === 'unpaid' &&
        row.status !== 'Unpaid · Due' &&
        row.status !== 'Overdue'
      ) {
        return false;
      }
      if (statusFilter === 'overdue' && row.status !== 'Overdue') return false;
      if (statusFilter === 'pending' && row.status !== 'Pending Verification') return false;
      if (statusFilter === 'waived' && row.status !== 'Waived') return false;
      if (statusFilter === 'off' && row.status !== 'Off') return false;

      if (!q) return true;
      return (
        row.student.fullName.toLowerCase().includes(q) ||
        row.recipientName.toLowerCase().includes(q) ||
        row.recipientEmail.toLowerCase().includes(q) ||
        (row.student.courseTitle || '').toLowerCase().includes(q) ||
        (row.student.tuitionPlanName || '').toLowerCase().includes(q)
      );
    });
  }, [monthlyRows, statusFilter, searchQuery]);

  const filteredReminders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return feeReminders.filter((rem) => {
      if (!q) return true;
      return (
        rem.studentName.toLowerCase().includes(q) ||
        rem.recipientName.toLowerCase().includes(q) ||
        rem.recipientEmail.toLowerCase().includes(q) ||
        rem.monthLabel.toLowerCase().includes(q)
      );
    });
  }, [feeReminders, searchQuery]);

  const filteredMatrixStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((st) => {
      if (!q) return true;
      return (
        st.fullName.toLowerCase().includes(q) ||
        st.email.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery]);

  const paginatedMonthlyRows = useMemo(() => {
    const start = (monthlyPage - 1) * FEE_PAGE_SIZE;
    return filteredMonthlyRows.slice(start, start + FEE_PAGE_SIZE);
  }, [filteredMonthlyRows, monthlyPage]);

  const paginatedMatrixStudents = useMemo(() => {
    const start = (matrixPage - 1) * FEE_PAGE_SIZE;
    return filteredMatrixStudents.slice(start, start + FEE_PAGE_SIZE);
  }, [filteredMatrixStudents, matrixPage]);

  const paginatedReminders = useMemo(() => {
    const start = (remindersPage - 1) * FEE_PAGE_SIZE;
    return filteredReminders.slice(start, start + FEE_PAGE_SIZE);
  }, [filteredReminders, remindersPage]);

  const submitMarkLedger = async (payload: {
    studentId: string;
    monthKey: string;
    status: FeeLedgerStatus;
    amountUsd: number;
    paymentMethod?: string;
    referenceNote?: string;
    paidAt?: string;
  }) => {
    const actionKey = `${payload.studentId}:${payload.monthKey}`;
    setUpdatingKey(actionKey);
    try {
      const res = await fetch('/api/admin/fee-ledger/mark', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onStatusMessage(data.error || 'Could not update student fee record.');
        return;
      }
      await onRefreshDashboard();
      setMarkPaidModal(null);
      onStatusMessage(
        `Fee record updated (${formatMonthLabel(payload.monthKey)} · ${payload.status}).`
      );
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleSendReminders = async () => {
    if (!reminderModal || reminderModal.studentIds.length === 0) return;
    setIsSendingReminder(true);
    try {
      const res = await fetch('/api/admin/fee-reminders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentIds: reminderModal.studentIds,
          monthKey: reminderModal.monthKey,
          tone: reminderModal.tone,
          customMessage: reminderModal.customMessage,
          overrideAmountUsd: reminderModal.overrideAmountUsd,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        emailSentCount?: number;
        createdReminders?: FeeReminderRecord[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onStatusMessage(data.error || 'Could not send fee reminder.');
        return;
      }
      await onRefreshDashboard();
      const totalLogged = data.createdReminders?.length || 0;
      const emailed = data.emailSentCount || 0;
      setReminderModal(null);
      onStatusMessage(
        emailed > 0
          ? `Fee reminder logged for ${totalLogged} student(s) and ${emailed} email(s) delivered.`
          : `Fee reminder logged for ${totalLogged} student(s). Configure SMTP/Resend in Secrets for automatic email dispatch, or share the WhatsApp message directly.`
      );
    } finally {
      setIsSendingReminder(false);
    }
  };

  const buildReminderMessageText = (
    studentName: string,
    recipientName: string,
    monthLabel: string,
    amountUsd: number,
    tone: FeeReminderTone,
    customMessage?: string
  ) => {
    const intro =
      tone === 'urgent'
        ? `Our billing records show an overdue tuition balance for ${studentName} (${monthLabel}). Kindly settle the fee today so scheduled 1-on-1 Quran classes continue without interruption.`
        : tone === 'formal'
          ? `This is a formal tuition payment notice for ${studentName} for the billing month of ${monthLabel}.`
          : `We hope you and your family are well. This is a polite reminder regarding ${studentName}'s monthly tuition fee for ${monthLabel}.`;

    return `Assalamu Alaikum ${recipientName},\n\n${intro}\n\n• Student: ${studentName}\n• Billing Month: ${monthLabel}\n• Amount Due: $${amountUsd} USD\n${customMessage?.trim() ? `• Note: ${customMessage.trim()}\n` : ''}\nPlease sign in to your Alfurqan Academy Student & Parent Portal to pay via PayPal, Card, or Apple Pay, or reply once sent.\n\nJazakAllahu Khayran,\nAlfurqan Academy Billing Team`;
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onStatusMessage('Professional fee reminder message copied to clipboard.');
    } catch {
      onStatusMessage('Could not copy automatically. Please copy from the preview box.');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Billing Month',
      'Student Name',
      'Parent / Recipient',
      'Email',
      'Phone',
      'Plan / Course',
      'Amount (USD)',
      'Status',
      'Payment Method',
      'Reference / Invoice',
      'Attendance Count',
      'Reminders Sent',
    ];
    const rows = filteredMonthlyRows.map((row) => [
      csvSafeCell(row.monthLabel),
      csvSafeCell(row.student.fullName),
      csvSafeCell(row.recipientName),
      csvSafeCell(row.recipientEmail),
      csvSafeCell(row.recipientPhone),
      csvSafeCell(row.student.tuitionPlanName || row.student.courseTitle || ''),
      csvSafeCell(row.amountUsd),
      csvSafeCell(row.status),
      csvSafeCell(row.methodLabel),
      csvSafeCell(row.referenceNote),
      csvSafeCell(row.attendanceCount),
      csvSafeCell(row.remindersSentCount),
    ]);
    const csvContent = [headers.map(csvSafeCell).join(','), ...rows.map((r) => r.join(','))].join(
      '\n'
    );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `alfurqan-fee-details-${selectedMonthKey}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onStatusMessage(`Exported fee ledger CSV for ${formatMonthLabel(selectedMonthKey)}.`);
  };

  const handlePrintLedger = () => {
    const escHtml = (raw: unknown) =>
      String(raw ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const monthTitle = formatMonthLabel(selectedMonthKey);
    const rowsHtml = filteredMonthlyRows
      .map(
        (r) => `
      <tr style="border-bottom:1px solid #E5EAE8;">
        <td style="padding:8px 10px;font-weight:700;color:#0F241E;">${escHtml(r.student.fullName)}</td>
        <td style="padding:8px 10px;color:#4A6B62;">${escHtml(r.recipientName)}<br/><span style="font-size:10px;color:#64748B;">${escHtml(r.recipientEmail)}</span></td>
        <td style="padding:8px 10px;color:#0F241E;">${escHtml(r.student.tuitionPlanName || r.student.courseTitle || '1-on-1 Quran')}</td>
        <td style="padding:8px 10px;font-weight:700;text-align:right;">$${escHtml(r.amountUsd)} USD</td>
        <td style="padding:8px 10px;font-weight:700;">${escHtml(r.status)}</td>
        <td style="padding:8px 10px;font-size:11px;color:#4A6B62;">${escHtml(r.methodLabel)}${r.paidAt ? ` (${new Date(r.paidAt).toLocaleDateString()})` : ''}</td>
      </tr>`
      )
      .join('');

    printHtmlDocument({
      title: `Fee Ledger — ${monthTitle}`,
      landscape: true,
      html: `
        <div style="border:1px solid #D9E2DF;border-radius:14px;overflow:hidden;">
          <div style="background:#0B3B2E;color:#FFFFFF;padding:18px 22px;border-bottom:3px solid #C28E2B;display:flex;justify-content:space-between;align-items:center;">
            <div style="display:flex;align-items:center;gap:12px;">
              <img src="${escHtml(ACADEMY_LOGO_URL)}" alt="${escHtml(ACADEMY_BRAND_NAME)}" style="height:38px;background:#FFFFFF;padding:4px 8px;border-radius:8px;object-fit:contain;" />
              <div>
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#F5D68E;font-weight:700;">Monthly Tuition Fee Ledger</div>
                <div style="font-size:18px;font-weight:800;">${escHtml(ACADEMY_BRAND_NAME)}</div>
              </div>
            </div>
            <div style="text-align:right;font-size:12px;">
              <div style="font-weight:800;color:#F5D68E;">${escHtml(monthTitle)}</div>
              <div>Collected: $${summary.collectedUsd} · Due: $${summary.dueUsd}</div>
            </div>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:12px;">
            <thead>
              <tr style="background:#F8FAF8;border-bottom:2px solid #D9E2DF;">
                <th style="padding:9px 10px;text-align:left;">Student</th>
                <th style="padding:9px 10px;text-align:left;">Parent / Billing</th>
                <th style="padding:9px 10px;text-align:left;">Plan / Program</th>
                <th style="padding:9px 10px;text-align:right;">Fee</th>
                <th style="padding:9px 10px;text-align:left;">Status</th>
                <th style="padding:9px 10px;text-align:left;">Method / Date</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `,
    });
  };

  const openBulkUnpaidReminderModal = () => {
    const unpaidRows = monthlyRows.filter(
      (r) => r.status === 'Unpaid · Due' || r.status === 'Overdue'
    );
    if (unpaidRows.length === 0) {
      onStatusMessage(`All students are already marked Paid or Waived for ${formatMonthLabel(selectedMonthKey)}.`);
      return;
    }
    setReminderModal({
      studentIds: unpaidRows.map((r) => r.student.id),
      title: `Send Fee Reminders to ${unpaidRows.length} Unpaid Student(s)`,
      recipientSummary: unpaidRows.map((r) => r.student.fullName).join(', '),
      monthKey: selectedMonthKey,
      tone: 'friendly',
      customMessage: '',
      isBulk: true,
    });
  };

  const statusTextStyle = (status: FeeLedgerStatus) => {
    if (status === 'Paid') return 'text-emerald-800 bg-emerald-50 border-emerald-200';
    if (status === 'Overdue') return 'text-red-800 bg-red-50 border-red-200';
    if (status === 'Pending Verification') return 'text-blue-800 bg-blue-50 border-blue-200';
    if (status === 'Waived') return 'text-slate-700 bg-slate-100 border-slate-200';
    if (status === 'Off') return 'text-slate-600 bg-slate-100 border-slate-300';
    return 'text-amber-900 bg-amber-50 border-amber-200';
  };

  return (
    <div className="space-y-6">
      {/* Reminder Composer Modal */}
      {reminderModal && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Send Professional Fee Reminder"
        >
          <div className="w-full max-w-xl my-auto rounded-2xl bg-white border border-[var(--border)] shadow-2xl overflow-hidden">
            <div className="bg-[var(--primary)] text-white px-6 py-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#F5D68E]">
                  {formatMonthLabel(reminderModal.monthKey)} · Professional Billing Notice
                </p>
                <h3 className="text-lg font-bold text-white">{reminderModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setReminderModal(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                aria-label="Close reminder composer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="rounded-xl bg-[var(--background)] border border-[var(--border)] px-4 py-3 text-xs text-[var(--muted-foreground)]">
                <span className="font-semibold text-[var(--foreground)]">Recipient(s): </span>
                {reminderModal.recipientSummary}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                    Reminder Tone
                  </label>
                  <SearchableSelect
                    ariaLabel="Reminder Tone"
                    value={reminderModal.tone}
                    onChange={(val) =>
                      setReminderModal({
                        ...reminderModal,
                        tone: val as FeeReminderTone,
                      })
                    }
                    searchPlaceholder="Filter tone..."
                    options={[
                      { value: 'friendly', label: 'Friendly Reminder' },
                      { value: 'formal', label: 'Formal Notice' },
                      { value: 'urgent', label: 'Urgent · Overdue Notice' },
                    ]}
                  />
                </div>
                {!reminderModal.isBulk && (
                  <div>
                    <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                      Amount Due (USD $)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={reminderModal.overrideAmountUsd ?? 45}
                      onChange={(e) =>
                        setReminderModal({
                          ...reminderModal,
                          overrideAmountUsd: Number(e.target.value) || 45,
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                  Optional Personal Note for Family
                </label>
                <textarea
                  rows={2}
                  value={reminderModal.customMessage}
                  onChange={(e) =>
                    setReminderModal({ ...reminderModal, customMessage: e.target.value })
                  }
                  placeholder="e.g., Sibling 10% discount included. Kindly settle before the 10th."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>

              {/* Message Preview */}
              {!reminderModal.isBulk && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--foreground)]">
                      Message Preview (Email &amp; WhatsApp Ready)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const targetStudent = students.find(
                          (s) => s.id === reminderModal.studentIds[0]
                        );
                        if (!targetStudent) return;
                        const row = resolveStudentFeeForMonth(
                          targetStudent,
                          reminderModal.monthKey
                        );
                        void handleCopyText(
                          buildReminderMessageText(
                            row.student.fullName,
                            row.recipientName,
                            row.monthLabel,
                            reminderModal.overrideAmountUsd ?? row.amountUsd,
                            reminderModal.tone,
                            reminderModal.customMessage
                          )
                        );
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      <span>Copy Message</span>
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-[#2D3B34] bg-[#F8FAF8] border border-[var(--border)] rounded-xl p-3.5 leading-relaxed">
                    {(() => {
                      const targetStudent = students.find(
                        (s) => s.id === reminderModal.studentIds[0]
                      );
                      if (!targetStudent) return '';
                      const row = resolveStudentFeeForMonth(
                        targetStudent,
                        reminderModal.monthKey
                      );
                      return buildReminderMessageText(
                        row.student.fullName,
                        row.recipientName,
                        row.monthLabel,
                        reminderModal.overrideAmountUsd ?? row.amountUsd,
                        reminderModal.tone,
                        reminderModal.customMessage
                      );
                    })()}
                  </pre>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setReminderModal(null)}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold border border-[var(--border)] rounded-xl hover:bg-[var(--secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSendingReminder}
                  onClick={handleSendReminders}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                >
                  {isSendingReminder ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {isSendingReminder
                      ? 'Sending...'
                      : reminderModal.isBulk
                        ? `Send Reminder Emails (${reminderModal.studentIds.length})`
                        : 'Send Professional Email Reminder'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mark Paid / Update Fee Modal */}
      {markPaidModal && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Update Student Monthly Fee Record"
        >
          <div className="w-full max-w-md my-auto rounded-2xl bg-white border border-[var(--border)] shadow-2xl overflow-hidden">
            <div className="bg-[var(--primary)] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#F5D68E]">
                  {formatMonthLabel(markPaidModal.monthKey)}
                </p>
                <h3 className="text-lg font-bold text-white">
                  Record Fee Status · {markPaidModal.student.fullName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMarkPaidModal(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Fee Status</label>
                  <SearchableSelect
                    ariaLabel="Fee Status"
                    value={markPaidModal.status}
                    onChange={(val) =>
                      setMarkPaidModal({
                        ...markPaidModal,
                        status: val as FeeLedgerStatus,
                      })
                    }
                    searchPlaceholder="Filter status..."
                    options={[
                      { value: 'Paid', label: 'Paid' },
                      { value: 'Unpaid · Due', label: 'Unpaid · Due' },
                      { value: 'Overdue', label: 'Overdue' },
                      { value: 'Pending Verification', label: 'Pending Verification' },
                      { value: 'Off', label: 'Off (0 Classes · $0)' },
                      { value: 'Waived', label: 'Waived' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Amount (USD $)</label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={markPaidModal.amountUsd}
                    onChange={(e) =>
                      setMarkPaidModal({
                        ...markPaidModal,
                        amountUsd: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Payment Method (e.g., PayPal, Bank Transfer, Zelle, Cash)
                </label>
                <input
                  type="text"
                  value={markPaidModal.paymentMethod}
                  onChange={(e) =>
                    setMarkPaidModal({ ...markPaidModal, paymentMethod: e.target.value })
                  }
                  placeholder="PayPal / Card / Bank Transfer"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>
              {markPaidModal.status === 'Paid' && (
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Fee Submission / Paid Date
                  </label>
                  <input
                    type="date"
                    value={markPaidModal.paidAt}
                    onChange={(e) =>
                      setMarkPaidModal({ ...markPaidModal, paidAt: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Reference / Receipt Note (Optional)
                </label>
                <input
                  type="text"
                  value={markPaidModal.referenceNote}
                  onChange={(e) =>
                    setMarkPaidModal({ ...markPaidModal, referenceNote: e.target.value })
                  }
                  placeholder="Transaction ID or receipt note"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setMarkPaidModal(null)}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={updatingKey !== null}
                  onClick={() =>
                    submitMarkLedger({
                      studentId: markPaidModal.student.id,
                      monthKey: markPaidModal.monthKey,
                      status: markPaidModal.status,
                      amountUsd: markPaidModal.amountUsd,
                      paymentMethod: markPaidModal.paymentMethod,
                      referenceNote: markPaidModal.referenceNote,
                      paidAt:
                        markPaidModal.status === 'Paid' && markPaidModal.paidAt
                          ? `${markPaidModal.paidAt}T12:00:00.000Z`
                          : undefined,
                    })
                  }
                  className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
                >
                  {updatingKey ? 'Saving...' : 'Save Fee Record'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header & Top Action Toolbar */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
          <div>
            <p className="text-xs font-semibold text-[#8C6218]">
              Complete Monthly Tuition Ledger &amp; Automated Collection Reminders
            </p>
            <h2 className="mt-0.5 text-xl sm:text-2xl font-bold text-[var(--foreground)] flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[var(--primary)]" aria-hidden="true" />
              <span>Fee Details &amp; Monthly Payment Records</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 bg-[var(--background)] hover:bg-[var(--secondary)] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handlePrintLedger}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--foreground)] border border-[var(--border)] bg-white hover:bg-[var(--secondary)] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print Ledger</span>
            </button>
            <button
              type="button"
              onClick={openBulkUnpaidReminderModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5 text-[#F5D68E]" aria-hidden="true" />
              <span>Send Reminders to All Unpaid ({summary.unpaidTotalCount})</span>
            </button>
          </div>
        </div>

        {/* 4 Summary Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4">
            <p className="text-xs font-medium text-[var(--muted-foreground)]">
              Enrolled Students
            </p>
            <p className="mt-1 text-2xl font-bold text-[var(--foreground)] tabular-nums">
              {summary.totalStudents}
            </p>
            <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
              {formatMonthLabel(selectedMonthKey)}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <p className="text-xs font-medium text-emerald-800">Fees Collected (Paid)</p>
            <p className="mt-1 text-2xl font-bold text-emerald-900 tabular-nums">
              ${summary.collectedUsd}
            </p>
            <p className="mt-0.5 text-xs text-emerald-800 tabular-nums">
              {summary.paidCount} student(s) paid
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4">
            <p className="text-xs font-medium text-amber-900">Unpaid / Overdue Balance</p>
            <p className="mt-1 text-2xl font-bold text-amber-950 tabular-nums">
              ${summary.dueUsd}
            </p>
            <p className="mt-0.5 text-xs text-amber-900 tabular-nums">
              {summary.unpaidTotalCount} due
              {summary.overdueCount > 0 ? ` (${summary.overdueCount} overdue)` : ''}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4">
            <p className="text-xs font-medium text-[var(--muted-foreground)]">
              Reminders Sent ({formatShortMonthLabel(selectedMonthKey)})
            </p>
            <p className="mt-1 text-2xl font-bold text-[var(--primary)] tabular-nums">
              {summary.remindersThisMonth}
            </p>
            <p className="mt-0.5 text-xs text-[var(--muted-foreground)] tabular-nums">
              Total logged: {feeReminders.length}
            </p>
          </div>
        </div>

        {/* Sub-View Tabs + Month Picker */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[var(--primary-tint)] rounded-xl border border-[var(--primary)]/20">
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                viewMode === 'monthly'
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Monthly Fee Ledger</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                viewMode === 'matrix'
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>12-Month Matrix</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('reminders')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                viewMode === 'reminders'
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reminder Log ({feeReminders.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 sm:flex-none">
              <Search
                className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student, parent, plan..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[var(--input)] bg-[var(--background)] sm:w-56"
              />
            </div>

            {viewMode === 'monthly' && (
              <input
                type="month"
                value={selectedMonthKey}
                onChange={(e) => {
                  if (e.target.value) setSelectedMonthKey(e.target.value);
                }}
                aria-label="Select billing month"
                className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
              />
            )}
          </div>
        </div>

        {/* Quick Month Chips + Status Filter (Monthly View) */}
        {viewMode === 'monthly' && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1 border-t border-[var(--border)]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--muted-foreground)] mr-1">
                Quick Month:
              </span>
              {quickMonths.map((mk) => (
                <button
                  key={mk}
                  type="button"
                  onClick={() => setSelectedMonthKey(mk)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer tabular-nums ${
                    selectedMonthKey === mk
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-white text-[var(--foreground)] border-[var(--border)] hover:border-[#C28E2B]'
                  }`}
                >
                  {formatShortMonthLabel(mk)}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'paid', label: `Paid (${summary.paidCount})` },
                  { id: 'unpaid', label: `Unpaid / Due (${summary.unpaidTotalCount})` },
                  { id: 'overdue', label: `Overdue (${summary.overdueCount})` },
                  { id: 'pending', label: `Pending (${summary.pendingCount})` },
                  { id: 'off', label: `Off (${summary.offCount})` },
                  { id: 'waived', label: 'Waived' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer tabular-nums ${
                    statusFilter === tab.id
                      ? 'bg-[#C28E2B] text-white border-[#C28E2B]'
                      : 'bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* VIEW 1: MONTHLY STUDENT FEE LEDGER TABLE */}
      {viewMode === 'monthly' && (
        <div className="rounded-2xl border border-[var(--border)] bg-white overflow-x-clip">
          {students.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--muted-foreground)]">
              No students found yet. Add students inside People Directory to track monthly fees.
            </div>
          ) : filteredMonthlyRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--muted-foreground)]">
              No student fee records match this filter for {formatMonthLabel(selectedMonthKey)}.
            </div>
          ) : (
            <StickyHorizontalScroll className="p-0">
              <table className="w-full min-w-[980px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--background)] text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                    <th className="py-3 px-4">Student &amp; Guardian</th>
                    <th className="py-3 px-4">Plan &amp; Course</th>
                    <th className="py-3 px-4">Fee</th>
                    <th className="py-3 px-4">Attendance</th>
                    <th className="py-3 px-4">Month Status</th>
                    <th className="py-3 px-4">Method &amp; Ref</th>
                    <th className="py-3 px-4">Reminders</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-xs sm:text-sm">
                  {paginatedMonthlyRows.map((row) => {
                    const rowKey = `${row.student.id}:${row.monthKey}`;
                    const isUpdating = updatingKey === rowKey;
                    const waPhone = row.recipientPhone.replace(/\D/g, '');
                    const waUrl =
                      waPhone.length >= 7
                        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
                            buildReminderMessageText(
                              row.student.fullName,
                              row.recipientName,
                              row.monthLabel,
                              row.amountUsd,
                              'friendly'
                            )
                          )}`
                        : null;

                    return (
                      <tr key={row.student.id} className="hover:bg-[var(--background)]/60">
                        <td className="py-3.5 px-4 align-top">
                          <p className="font-bold text-[var(--foreground)]">
                            {row.student.fullName}
                          </p>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            {row.linkedParent
                              ? `Parent: ${row.linkedParent.fullName}`
                              : 'Direct Student Account'}
                          </p>
                          <p className="text-[11px] text-[var(--muted-foreground)]">
                            {row.recipientEmail}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <p className="font-medium text-[var(--foreground)]">
                            {row.student.tuitionPlanName || 'Standard Plan'}
                          </p>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            {row.student.courseTitle || '1-on-1 Quran Classes'}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 align-top font-bold text-[var(--foreground)] tabular-nums">
                          ${row.amountUsd}
                        </td>

                        <td className="py-3.5 px-4 align-top tabular-nums">
                          <span className="font-semibold text-[var(--primary)]">
                            {row.attendanceCount}
                          </span>{' '}
                          <span className="text-xs text-[var(--muted-foreground)]">classes</span>
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <span
                            className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-lg border whitespace-nowrap ${statusTextStyle(
                              row.status
                            )}`}
                          >
                            {row.status}
                          </span>
                          {row.paidAt && row.status === 'Paid' && (
                            <p className="mt-1 text-[11px] text-[var(--muted-foreground)] tabular-nums">
                              {new Date(row.paidAt).toLocaleDateString()}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top text-xs">
                          <p className="font-medium text-[var(--foreground)]">
                            {row.methodLabel}
                          </p>
                          {row.referenceNote && (
                            <p className="text-[11px] text-[var(--muted-foreground)]">
                              {row.referenceNote}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top text-xs tabular-nums">
                          <p className="font-semibold text-[var(--foreground)]">
                            {row.remindersSentCount} sent
                          </p>
                          {row.lastReminderAt && (
                            <p className="text-[11px] text-[var(--muted-foreground)]">
                              Last: {new Date(row.lastReminderAt).toLocaleDateString()}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {row.status !== 'Paid' ? (
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() =>
                                  setMarkPaidModal({
                                    student: row.student,
                                    monthKey: row.monthKey,
                                    amountUsd: row.amountUsd,
                                    status: 'Paid',
                                    paymentMethod: 'PayPal / Card',
                                    referenceNote: '',
                                    paidAt: row.paidAt
                                      ? row.paidAt.slice(0, 10)
                                      : new Date().toISOString().slice(0, 10),
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer whitespace-nowrap"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Mark Paid</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() =>
                                  submitMarkLedger({
                                    studentId: row.student.id,
                                    monthKey: row.monthKey,
                                    status: 'Unpaid · Due',
                                    amountUsd: row.amountUsd,
                                  })
                                }
                                className="px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg cursor-pointer whitespace-nowrap"
                              >
                                Edit / Unpaid
                              </button>
                            )}

                            {row.status !== 'Paid' && row.status !== 'Waived' && row.status !== 'Off' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReminderModal({
                                    studentIds: [row.student.id],
                                    title: `Send Fee Reminder · ${row.student.fullName}`,
                                    recipientSummary: `${row.recipientName} <${row.recipientEmail}>`,
                                    monthKey: row.monthKey,
                                    tone: row.status === 'Overdue' ? 'urgent' : 'friendly',
                                    overrideAmountUsd: row.amountUsd,
                                    customMessage: '',
                                    isBulk: false,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/35 bg-white hover:bg-[var(--primary-tint)] rounded-lg cursor-pointer whitespace-nowrap"
                              >
                                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Send Reminder</span>
                              </button>
                            )}

                            {waUrl && row.status !== 'Paid' && row.status !== 'Waived' && row.status !== 'Off' && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Send reminder via WhatsApp"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#8C6218] border border-[#C28E2B]/40 bg-[#FFFDF7] hover:bg-[#FFF5DF] rounded-lg whitespace-nowrap"
                              >
                                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>WhatsApp</span>
                              </a>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                onOpenInvoiceForStudent(
                                  row.student.id,
                                  row.monthLabel,
                                  row.amountUsd
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--foreground)] border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--secondary)] rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Invoice</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </StickyHorizontalScroll>
          )}
          <div className="px-4 pb-4">
            <PaginationBar
              currentPage={monthlyPage}
              totalItems={filteredMonthlyRows.length}
              pageSize={FEE_PAGE_SIZE}
              onPageChange={setMonthlyPage}
            />
          </div>
        </div>
      )}

      {/* VIEW 2: 12-MONTH MATRIX OVERVIEW */}
      {viewMode === 'matrix' && (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[var(--foreground)]">
                12-Month Fee Status Overview
              </h3>
              <p className="text-xs text-[var(--muted-foreground)]">
                Click any month cell to edit payment status or inspect that billing month.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-semibold text-emerald-800">Paid</span>
              <span className="text-[var(--muted-foreground)]">·</span>
              <span className="font-semibold text-amber-800">Due</span>
              <span className="text-[var(--muted-foreground)]">·</span>
              <span className="font-semibold text-red-700">Overdue</span>
              <span className="text-[var(--muted-foreground)]">·</span>
              <span className="font-semibold text-slate-600">Off / Waived</span>
            </div>
          </div>

          <StickyHorizontalScroll>
            <table className="w-full min-w-[1040px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] font-bold text-[var(--muted-foreground)]">
                  <th className="py-2.5 px-2.5 sm:px-3 min-w-[125px] sm:min-w-[175px] sticky left-0 z-10 bg-white border-r border-[var(--border)]">Student</th>
                  {matrixMonths.map((mk) => (
                    <th key={mk} className="py-2.5 px-2 text-center tabular-nums whitespace-nowrap">
                      {formatShortMonthLabel(mk)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-xs">
                {paginatedMatrixStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-[var(--background)]/50">
                      <td className="py-2.5 px-2.5 sm:px-3 font-semibold text-[var(--foreground)] sticky left-0 z-10 bg-white border-r border-[var(--border)] max-w-[135px] sm:max-w-[185px] break-words">
                        {st.fullName}
                      </td>
                      {matrixMonths.map((mk) => {
                        const cell = resolveStudentFeeForMonth(st, mk);
                        const cellClass =
                          cell.status === 'Paid'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : cell.status === 'Overdue'
                              ? 'bg-red-50 text-red-800 border-red-200'
                              : cell.status === 'Waived' || cell.status === 'Off'
                                ? 'bg-slate-100 text-slate-600 border-slate-200'
                                : cell.status === 'Pending Verification'
                                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                                  : 'bg-amber-50 text-amber-900 border-amber-200';
                        const shortLabel =
                          cell.status === 'Paid'
                            ? `Paid $${cell.amountUsd}`
                            : cell.status === 'Overdue'
                              ? 'Overdue'
                              : cell.status === 'Off'
                                ? 'Off ($0)'
                                : cell.status === 'Waived'
                                  ? '—'
                                  : cell.status === 'Pending Verification'
                                    ? 'Pending'
                                    : `Due $${cell.amountUsd}`;
                        return (
                          <td key={mk} className="py-2 px-1.5 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setMarkPaidModal({
                                  student: st,
                                  monthKey: mk,
                                  amountUsd: cell.amountUsd || 45,
                                  status: cell.status,
                                  paymentMethod:
                                    cell.methodLabel !== '—' ? cell.methodLabel : 'PayPal / Card',
                                  referenceNote: cell.referenceNote,
                                  paidAt: cell.paidAt
                                    ? cell.paidAt.slice(0, 10)
                                    : new Date().toISOString().slice(0, 10),
                                })
                              }
                              className={`w-full px-2 py-1.5 rounded-lg border text-[11px] font-semibold tabular-nums cursor-pointer hover:opacity-85 whitespace-nowrap ${cellClass}`}
                            >
                              {shortLabel}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </StickyHorizontalScroll>
          <PaginationBar
            currentPage={matrixPage}
            totalItems={filteredMatrixStudents.length}
            pageSize={FEE_PAGE_SIZE}
            onPageChange={setMatrixPage}
          />
        </div>
      )}

      {/* VIEW 3: FEE REMINDER AUDIT LOG */}
      {viewMode === 'reminders' && (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
          <h3 className="text-base font-bold text-[var(--foreground)]">
            Fee Reminder Dispatch History ({filteredReminders.length})
          </h3>
          {filteredReminders.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] py-6 text-center">
              No fee reminders have been dispatched yet. Use &ldquo;Send Reminder&rdquo; on any
              unpaid student row to notify parents professionally.
            </p>
          ) : (
            <>
              <div className="divide-y divide-[var(--border)]">
                {paginatedReminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[var(--primary)]">{rem.monthLabel}</span>
                        <span className="text-[var(--muted-foreground)]">·</span>
                        <span className="font-bold tabular-nums text-[var(--foreground)]">
                          ${rem.amountUsd} USD
                        </span>
                        <span className="text-[var(--muted-foreground)]">·</span>
                        <span className="capitalize font-semibold text-[#8C6218]">
                          {rem.tone} tone
                        </span>
                        <span className="text-[var(--muted-foreground)]">·</span>
                        <span
                          className={
                            rem.emailSent
                              ? 'text-emerald-700 font-semibold'
                              : 'text-[var(--muted-foreground)]'
                          }
                        >
                          {rem.emailSent ? 'Email Delivered' : 'Logged (SMTP not configured)'}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-[var(--foreground)]">
                        {rem.studentName}{' '}
                        <span className="font-normal text-xs text-[var(--muted-foreground)]">
                          → {rem.recipientName} ({rem.recipientEmail})
                        </span>
                      </p>
                      {rem.customNote && (
                        <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                          Note: {rem.customNote}
                        </p>
                      )}
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)] tabular-nums shrink-0">
                      {new Date(rem.sentAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
              <PaginationBar
                currentPage={remindersPage}
                totalItems={filteredReminders.length}
                pageSize={FEE_PAGE_SIZE}
                onPageChange={setRemindersPage}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
