import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  MessageCircle,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { InvoiceRecord } from '../../server/store';
import { ACADEMY_CONTACT } from '../data/academyData';
import { ACADEMY_BRAND_NAME, ACADEMY_LOGO_URL } from '../data/catalogData';
import { convertUsdToCurrency, formatCurrencyAmount } from '../data/worldCurrencies';
import { buildInvoicePrintHtml, printHtmlDocument } from '../utils/printDocument';

interface InvoiceDocumentModalProps {
  invoice: InvoiceRecord | null;
  onClose: () => void;
  onMarkPaid?: (invoiceId: string) => void;
}

function formatMoneySingle(
  amountUsd: number,
  amountLocal: number | undefined,
  currencyCode?: string
): string {
  const cur = (currencyCode || 'USD').toUpperCase();
  if (cur === 'USD') return formatCurrencyAmount(amountUsd, 'USD');
  const val =
    typeof amountLocal === 'number' && !Number.isNaN(amountLocal)
      ? amountLocal
      : convertUsdToCurrency(amountUsd, cur);
  return formatCurrencyAmount(val, cur);
}

export default function InvoiceDocumentModal({
  invoice,
  onClose,
  onMarkPaid,
}: InvoiceDocumentModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  if (!invoice) return null;

  const cur = (invoice.currency || 'USD').toUpperCase();
  const isPaid = invoice.status === 'Paid';
  const isOverdue = invoice.status === 'Overdue';
  const discountUsd = Math.max(0, invoice.amountUsd - invoice.finalAmountUsd);
  const discountLocal =
    cur !== 'USD' &&
    typeof invoice.amountLocal === 'number' &&
    typeof invoice.finalAmountLocal === 'number'
      ? Math.max(0, invoice.amountLocal - invoice.finalAmountLocal)
      : undefined;

  const subtotalText = formatMoneySingle(invoice.amountUsd, invoice.amountLocal, cur);
  const discountText = formatMoneySingle(discountUsd, discountLocal, cur);
  const finalTuitionText = formatMoneySingle(
    invoice.finalAmountUsd,
    invoice.finalAmountLocal,
    cur
  );
  const hasDonation = typeof invoice.donationAmount === 'number' && invoice.donationAmount > 0;
  const grandTotalLocal =
    cur !== 'USD'
      ? (typeof invoice.finalAmountLocal === 'number'
          ? invoice.finalAmountLocal
          : convertUsdToCurrency(invoice.finalAmountUsd, cur)) +
        (invoice.donationAmount || 0)
      : undefined;
  const grandTotalText = hasDonation
    ? formatMoneySingle(
        invoice.finalAmountUsd + (invoice.donationAmountUsd || 0),
        grandTotalLocal,
        cur
      )
    : finalTuitionText;

  const paymentUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/#invoice/${encodeURIComponent(invoice.id)}`
      : `/#invoice/${encodeURIComponent(invoice.id)}`;

  const waPhone = (invoice.recipientPhone || '').replace(/\D/g, '');
  const waHref = `https://wa.me/${waPhone.length >= 7 ? waPhone : ''}?text=${encodeURIComponent(
    `Assalamu Alaikum ${invoice.recipientName}, here is your Alfurqan Academy invoice ${invoice.invoiceNumber} for ${invoice.studentName} (${invoice.billingMonth}): ${grandTotalText} due on ${invoice.dueDate}.\n\nView & pay online (including optional Sadqa donation):\n${paymentUrl}`
  )}`;

  const handlePrint = () => {
    printHtmlDocument({
      title: `Invoice ${invoice.invoiceNumber} – ${ACADEMY_BRAND_NAME}`,
      html: buildInvoicePrintHtml(invoice),
      landscape: false,
    });
  };

  const handleCopyPayLink = async () => {
    try {
      await navigator.clipboard.writeText(paymentUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice ${invoice.invoiceNumber}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl rounded-2xl bg-white border border-[var(--border)] shadow-2xl overflow-hidden my-auto">
        {/* Top Action Toolbar (Hidden on Print) */}
        <div className="no-print bg-[#F8FAFC] border-b border-[var(--border)] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#475569]">
            <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
            <span>Official Billing · {invoice.invoiceNumber}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPayLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#0F241E] bg-white border border-[#C28E2B]/60 hover:bg-[#FFFDF7] rounded-lg cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#8C6218]" />
              )}
              <span>{copiedLink ? 'Link Copied' : 'Copy Pay Link'}</span>
            </button>
            <a
              href={`#invoice/${encodeURIComponent(invoice.id)}`}
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#0B3B2E] bg-[#E8F4EF] hover:bg-[#D5ECE3] rounded-lg"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Pay Page</span>
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-lg"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
            {onMarkPaid && invoice.status !== 'Paid' && invoice.status !== 'Cancelled' && (
              <button
                type="button"
                onClick={() => onMarkPaid(invoice.id)}
                className="px-3 py-1.5 text-xs font-bold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 rounded-lg cursor-pointer"
              >
                Mark Paid
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#0070BA] hover:bg-[#005EA6] rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg border border-[var(--border)] bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
              aria-label="Close invoice preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corporate Invoice Canvas */}
        <div className="print-document-root bg-white p-6 sm:p-10 space-y-7 text-[#111827]">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b-2 border-[#0B3B2E]">
            <div className="flex items-start gap-3.5">
              <img
                src={ACADEMY_LOGO_URL}
                alt={ACADEMY_BRAND_NAME}
                className="h-12 w-auto object-contain rounded-lg border border-[var(--border)] bg-white p-1"
              />
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-[#0B3B2E]">
                  {ACADEMY_BRAND_NAME}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Online Quran, Tajweed &amp; Arabic Tuition Academy
                </p>
                <p className="text-xs text-[#6B7280]">
                  {ACADEMY_CONTACT.email} · {ACADEMY_CONTACT.whatsappDisplay}
                </p>
              </div>
            </div>

            <div className="sm:text-right space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-extrabold uppercase tracking-wider border tabular-nums bg-slate-50">
                {isPaid ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="text-emerald-800">PAID</span>
                  </>
                ) : (
                  <>
                    <Clock className={`w-3.5 h-3.5 ${isOverdue ? 'text-red-700' : 'text-[#8C6218]'}`} />
                    <span className={isOverdue ? 'text-red-800' : 'text-[#8C6218]'}>
                      {invoice.status.toUpperCase()}
                    </span>
                  </>
                )}
              </div>
              <p className="text-2xl font-extrabold text-[#111827] tracking-tight tabular-nums">
                INVOICE
              </p>
              <p className="text-xs font-bold text-[#0070BA] tabular-nums">
                # {invoice.invoiceNumber}
              </p>
            </div>
          </div>

          {/* Bill To + Invoice Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                {invoice.billToSelf ? 'Bill To (Student Self-Pay)' : 'Bill To'}
              </p>
              <p className="text-base font-bold text-[#0F172A]">{invoice.recipientName}</p>
              <p className="text-xs text-[#475569]">{invoice.recipientEmail}</p>
              {invoice.recipientPhone && (
                <p className="text-xs text-[#475569] tabular-nums">{invoice.recipientPhone}</p>
              )}
              <p className="text-xs font-semibold text-[#0B3B2E] pt-1">
                Student: {invoice.studentName}
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-1.5 text-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Billing Summary
              </p>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Invoice Date:</span>
                <span className="font-semibold tabular-nums">
                  {new Date(invoice.createdAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Billing Period:</span>
                <span className="font-semibold text-right">{invoice.billingMonth}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Due Date:</span>
                <span className="font-bold text-[#0F172A] tabular-nums">{invoice.dueDate}</span>
              </div>
              {invoice.paidAt && (
                <div className="flex justify-between gap-2 text-emerald-700 font-bold">
                  <span>Paid Date:</span>
                  <span className="tabular-nums">
                    {new Date(invoice.paidAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Line Items Table */}
          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F1F5F9] border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                  <th className="py-3 px-4">Item Description</th>
                  <th className="py-3 px-4">Month / Period</th>
                  <th className="py-3 px-4 text-right">Details</th>
                  <th className="py-3 px-4 text-right">Amount ({cur})</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lineItems && invoice.lineItems.length > 0 ? (
                  invoice.lineItems.map((li, idx) => {
                    const lineText = formatMoneySingle(li.amountUsd, li.amountLocal, cur);
                    const detailBits: string[] = [];
                    if (typeof li.hoursBilled === 'number' && li.hoursBilled > 0) {
                      detailBits.push(`${li.hoursBilled} hrs`);
                    }
                    if (typeof li.attendedCount === 'number') {
                      detailBits.push(
                        `${li.attendedCount}${typeof li.scheduledCount === 'number' ? `/${li.scheduledCount}` : ''} classes`
                      );
                    }
                    return (
                      <tr key={`${li.period}-${idx}`} className="border-b border-[#E2E8F0] last:border-b-0">
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-[#0F172A]">{li.description}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-[#0B3B2E]">
                          {li.period || li.monthKey || invoice.billingMonth}
                        </td>
                        <td className="py-3.5 px-4 text-right text-xs text-[#475569] tabular-nums">
                          {detailBits.length > 0 ? detailBits.join(' · ') : '1 mo'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold tabular-nums">
                          {lineText}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr className="border-b border-[#E2E8F0] last:border-b-0">
                    <td className="py-4 px-4">
                      <p className="font-bold text-[#0F172A]">{invoice.planOrTitle}</p>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        1-on-1 Live Instruction &amp; Portal Access · {invoice.studentName}
                      </p>
                    </td>
                    <td className="py-4 px-4 text-xs font-medium text-[#475569]">
                      {invoice.billingMonth}
                    </td>
                    <td className="py-4 px-4 text-right tabular-nums text-xs text-[#475569]">
                      {invoice.billingMode === 'hourly' && invoice.billedHours
                        ? `${invoice.billedHours} hrs`
                        : '1'}
                    </td>
                    <td className="py-4 px-4 text-right font-bold tabular-nums">
                      {subtotalText}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Totals Section */}
          <div className="flex flex-col sm:flex-row justify-between gap-6 items-start sm:items-end">
            <div className="flex-1 text-xs text-[#64748B] space-y-2 max-w-md">
              {invoice.attendanceBilled && (
                <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-blue-950">
                  <span className="font-bold">Attendance-Prorated Tuition ({invoice.billingMonth}): </span>
                  {invoice.attendedClassesCount ?? 0} of {invoice.scheduledClassesCount ?? 0} scheduled classes attended = {finalTuitionText}.
                </div>
              )}
              {invoice.notes && (
                <div className="rounded-xl bg-[#FFFDF7] border border-[#E8D59C] p-3 text-[#334155]">
                  <span className="font-bold text-[#8C6218]">Invoice Note: </span>
                  {invoice.notes}
                </div>
              )}
              <p className="text-[11px]">
                Direct Pay Link: <span className="font-mono text-[#0070BA] break-all">{paymentUrl}</span>
              </p>
            </div>

            <div className="w-full sm:w-80 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2 text-sm">
              <div className="flex justify-between text-xs text-[#64748B]">
                <span>Subtotal</span>
                <span className="font-semibold tabular-nums">{subtotalText}</span>
              </div>
              {discountUsd > 0 && (
                <div className="flex justify-between text-xs text-emerald-700 font-semibold">
                  <span>Sibling / Fee Discount ({invoice.discountPercent}%)</span>
                  <span className="tabular-nums">-{discountText}</span>
                </div>
              )}
              {hasDonation && (
                <div className="flex justify-between text-xs text-[#8C6218] font-semibold">
                  <span>Charity / Sadqa Donation</span>
                  <span className="tabular-nums">
                    +{formatCurrencyAmount(invoice.donationAmount || 0, cur)}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-[#CBD5E1] flex justify-between items-baseline">
                <span className="font-extrabold text-[#0B3B2E]">
                  {isPaid ? 'Total Paid' : 'Amount Due'}
                </span>
                <span className="text-xl font-extrabold text-[#0B3B2E] tabular-nums">
                  {grandTotalText}
                </span>
              </div>
            </div>
          </div>

          {/* Footer Disclaimer */}
          <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span>Generated by {ACADEMY_BRAND_NAME} Billing System</span>
            <span>JazakAllahu Khayran for choosing Alfurqan Academy</span>
          </div>
        </div>
      </div>
    </div>
  );
}
