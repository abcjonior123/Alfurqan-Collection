import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  HeartHandshake,
  Loader2,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import type { InvoiceRecord, PaymentMethodChoice } from '../../server/store';
import { ACADEMY_CONTACT } from '../data/academyData';
import { ACADEMY_BRAND_NAME, ACADEMY_LOGO_URL } from '../data/catalogData';
import {
  convertCurrencyToUsd,
  convertUsdToCurrency,
  findCurrencyOption,
  formatCurrencyAmount,
} from '../data/worldCurrencies';
import { buildInvoicePrintHtml, printHtmlDocument } from '../utils/printDocument';

interface PublicInvoicePageProps {
  invoiceId: string;
  onBackHome: () => void;
}

interface PublicPaymentConfig {
  paypalClientId?: string;
  paypalBusinessEmail?: string;
  paypalMeHandle?: string;
  paypalSandbox?: boolean;
}

function formatSingle(amountUsd: number, amountLocal: number | undefined, cur: string): string {
  if (cur === 'USD') return formatCurrencyAmount(amountUsd, 'USD');
  const val =
    typeof amountLocal === 'number' && !Number.isNaN(amountLocal)
      ? amountLocal
      : convertUsdToCurrency(amountUsd, cur);
  return formatCurrencyAmount(val, cur);
}

export default function PublicInvoicePage({ invoiceId, onBackHome }: PublicInvoicePageProps) {
  const [invoice, setInvoice] = useState<InvoiceRecord | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PublicPaymentConfig>({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [donationLocal, setDonationLocal] = useState<number>(0);
  const [payerName, setPayerName] = useState('');
  const [payerEmail, setPayerEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodChoice>('Debit / Credit Card');
  const [transactionRef, setTransactionRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [paypalStarting, setPaypalStarting] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const loadInvoice = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/public/invoice/${encodeURIComponent(invoiceId)}`);
      const json = (await res.json()) as {
        ok?: boolean;
        invoice?: InvoiceRecord;
        paymentConfig?: PublicPaymentConfig;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.invoice) {
        setErrorMsg(json.error || 'Invoice link could not be found.');
        return;
      }
      setInvoice(json.invoice);
      setPaymentConfig(json.paymentConfig || {});
      setPayerName((prev) => prev || json.invoice?.recipientName || '');
      setPayerEmail((prev) => prev || json.invoice?.recipientEmail || '');
      if (json.invoice.donationAmount && json.invoice.donationAmount > 0) {
        setDonationLocal(json.invoice.donationAmount);
      }
    } catch {
      setErrorMsg('Unable to reach the billing server right now.');
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    void loadInvoice();
  }, [loadInvoice]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 px-4 py-16">
        <Loader2 className="w-8 h-8 animate-spin text-[#0B3B2E]" />
        <p className="text-sm font-medium text-[#4A6B62]">Loading secure academy invoice...</p>
      </div>
    );
  }

  if (errorMsg || !invoice) {
    return (
      <section className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="rounded-3xl bg-white border border-[#C28E2B]/40 p-8 shadow-sm space-y-4">
          <h1 className="text-2xl font-bold text-[#0F241E]">Invoice Not Found</h1>
          <p className="text-sm text-[#4A6B62]">{errorMsg || 'This payment link is invalid.'}</p>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B3B2E] text-white text-sm font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Alfurqan Academy</span>
          </button>
        </div>
      </section>
    );
  }

  const cur = (invoice.currency || 'USD').toUpperCase();
  const curOpt = findCurrencyOption(cur);
  const isPaid = invoice.status === 'Paid';
  const baseTuitionLocal =
    cur === 'USD'
      ? invoice.finalAmountUsd
      : typeof invoice.finalAmountLocal === 'number'
        ? invoice.finalAmountLocal
        : convertUsdToCurrency(invoice.finalAmountUsd, cur);

  const safeDonationLocal = isPaid
    ? invoice.donationAmount || 0
    : Math.max(0, Number.isFinite(donationLocal) ? donationLocal : 0);
  const totalPayableLocal = baseTuitionLocal + safeDonationLocal;
  const donationUsdEquiv =
    safeDonationLocal > 0
      ? cur === 'USD'
        ? Math.round(safeDonationLocal * 100) / 100
        : convertCurrencyToUsd(safeDonationLocal, cur)
      : 0;
  const totalUsdEquiv =
    Math.round((invoice.finalAmountUsd + donationUsdEquiv) * 100) / 100;

  const currentUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/#invoice/${encodeURIComponent(invoice.id)}`
      : `/#invoice/${encodeURIComponent(invoice.id)}`;

  const quickPresets = curOpt.ratePerUsd >= 50 ? [0, 1000, 2500, 5000] : [0, 10, 25, 50];

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard ignored
    }
  };

  const handlePayPalCheckout = async () => {
    setStatusNotice('');
    setPaypalStarting(true);
    try {
      const res = await fetch('/api/payments/paypal/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemType: 'invoice',
          itemId: invoice.id,
          payerName: payerName.trim() || invoice.recipientName,
          payerEmail: payerEmail.trim() || invoice.recipientEmail,
          paymentMethod,
          donationAmount: safeDonationLocal,
          donationAmountUsd: donationUsdEquiv,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        mode?: 'rest' | 'direct' | 'reference-only';
        approvalUrl?: string;
        paypalCheckoutUrl?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setStatusNotice(json.error || 'Could not start PayPal checkout.');
        return;
      }
      const targetUrl = json.approvalUrl || json.paypalCheckoutUrl;
      if (targetUrl) {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
        setStatusNotice(
          'PayPal checkout opened in a new tab. After completing payment, enter your PayPal Transaction ID below to confirm instantly.'
        );
      } else {
        setStatusNotice(
          'Order prepared. Complete your transfer and enter the confirmation reference below.'
        );
      }
    } catch {
      setStatusNotice('Network error starting PayPal checkout.');
    } finally {
      setPaypalStarting(false);
    }
  };

  const handleSubmitReference = async (e: FormEvent) => {
    e.preventDefault();
    setStatusNotice('');
    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/invoice/${encodeURIComponent(invoice.id)}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payerName: payerName.trim() || invoice.recipientName,
          payerEmail: payerEmail.trim() || invoice.recipientEmail,
          paymentMethod,
          transactionRef: transactionRef.trim(),
          donationAmount: safeDonationLocal,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !json.ok) {
        setStatusNotice(json.error || 'Could not submit payment confirmation.');
        return;
      }
      setTransactionRef('');
      setStatusNotice(
        json.message ||
          'Payment confirmation recorded! Our academy accounting team will verify and mark this invoice Paid.'
      );
      await loadInvoice();
    } catch {
      setStatusNotice('Network error submitting payment reference.');
    } finally {
      setSubmitting(false);
    }
  };

  const rawPayPalMe = paymentConfig.paypalMeHandle?.trim() || '';
  const cleanPayPalMe = rawPayPalMe
    .replace(/^https?:\/\/(www\.)?paypal\.me\//i, '')
    .replace(/^@+/, '')
    .replace(/\/+$/, '');
  const paypalMeUrl = cleanPayPalMe
    ? `https://paypal.me/${cleanPayPalMe}/${totalUsdEquiv}`
    : paymentConfig.paypalBusinessEmail?.trim()
      ? `https://www.paypal.com/cgi-bin/webscr?cmd=_xclick&business=${encodeURIComponent(
          paymentConfig.paypalBusinessEmail.trim()
        )}&item_name=${encodeURIComponent(
          `${invoice.invoiceNumber} - ${invoice.studentName}`
        )}&amount=${totalUsdEquiv}&currency_code=USD`
      : null;

  return (
    <div className="min-h-screen bg-[#FAF9F5] py-6 sm:py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Top utility bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B3B2E] hover:text-[#C28E2B] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {ACADEMY_BRAND_NAME}</span>
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-white border border-[#C28E2B]/50 text-[#0F241E] rounded-lg cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5 text-[#8C6218]" />}
              <span>{copiedLink ? 'Invoice Link Copied' : 'Share Link'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                printHtmlDocument({
                  title: `Invoice ${invoice.invoiceNumber}`,
                  html: buildInvoicePrintHtml(invoice),
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#0B3B2E] text-white rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Main PayPal-style Invoice + Payment Sheet */}
        <div className="rounded-3xl bg-white border border-[#C28E2B]/40 shadow-sm overflow-hidden">
          <div className="bg-[#0B3B2E] text-white px-6 sm:px-8 py-6 border-b-4 border-[#C28E2B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <img
                src={ACADEMY_LOGO_URL}
                alt={ACADEMY_BRAND_NAME}
                className="h-12 w-auto bg-white p-1.5 rounded-xl object-contain"
              />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#F5D68E]">
                  Official Tuition Payment Link
                </p>
                <h1 className="text-xl sm:text-2xl font-extrabold">{ACADEMY_BRAND_NAME}</h1>
                <p className="text-xs text-emerald-100/80">{ACADEMY_CONTACT.email}</p>
              </div>
            </div>
            <div className="sm:text-right space-y-1">
              <p className="text-lg font-extrabold font-mono text-[#F5D68E]">
                #{invoice.invoiceNumber}
              </p>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  isPaid
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-[#FFF5DF] text-[#8C6218]'
                }`}
              >
                {isPaid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                <span>{invoice.status}</span>
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-8 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="rounded-2xl bg-[#FAF9F5] border border-[#E5EAE8] p-4 space-y-1 min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  {invoice.billToSelf ? 'Bill To (Student Self-Pay)' : 'Bill To'}
                </p>
                <p className="text-base font-bold text-[#0F241E] break-words">{invoice.recipientName}</p>
                <p className="text-xs text-[#4A6B62] break-all">{invoice.recipientEmail}</p>
                <p className="text-xs font-bold text-[#0B3B2E] pt-1">
                  Student: {invoice.studentName}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FAF9F5] border border-[#E5EAE8] p-4 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Billing Period:</span>
                  <span className="font-bold text-[#0F241E] text-right">{invoice.billingMonth}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Due Date:</span>
                  <span className="font-bold text-[#0F241E] tabular-nums">{invoice.dueDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Currency:</span>
                  <span className="font-bold text-[#8C6218]">{cur}</span>
                </div>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="overflow-x-auto rounded-2xl border border-[#E5EAE8]">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F8FAF8] border-b border-[#E5EAE8] text-[11px] uppercase tracking-wider text-[#4A6B62]">
                    <th className="py-3 px-4">Item Description</th>
                    <th className="py-3 px-4">Month / Period</th>
                    <th className="py-3 px-4 text-right">Amount ({cur})</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.lineItems && invoice.lineItems.length > 0 ? (
                    invoice.lineItems.map((li, idx) => (
                      <tr key={`${li.period}-${idx}`} className="border-b border-[#E5EAE8] last:border-b-0">
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-[#0F241E]">{li.description}</p>
                          {(li.hoursBilled || li.attendedCount !== undefined) && (
                            <p className="text-xs text-[#4A6B62] mt-0.5 tabular-nums">
                              {li.hoursBilled ? `${li.hoursBilled} hrs attended` : ''}
                              {li.hoursBilled && li.attendedCount !== undefined ? ' · ' : ''}
                              {li.attendedCount !== undefined
                                ? `${li.attendedCount}${li.scheduledCount ? `/${li.scheduledCount}` : ''} classes`
                                : ''}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-[#0B3B2E]">
                          {li.period || li.monthKey || invoice.billingMonth}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold tabular-nums">
                          {formatSingle(li.amountUsd, li.amountLocal, cur)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-3.5 px-4 font-bold text-[#0F241E]">
                        {invoice.planOrTitle}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#4A6B62]">{invoice.billingMonth}</td>
                      <td className="py-3.5 px-4 text-right font-bold tabular-nums">
                        {formatSingle(invoice.amountUsd, invoice.amountLocal, cur)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {invoice.notes && (
              <div className="rounded-xl bg-[#FFFDF7] border border-[#E8D59C] px-4 py-3 text-xs text-[#3F3A2B]">
                <strong className="text-[#8C6218]">Academy Note:</strong> {invoice.notes}
              </div>
            )}

            {/* Optional Donation / Sadqa + Live Total */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 rounded-2xl border border-[#C28E2B]/50 bg-gradient-to-br from-[#FFFDF7] to-[#FAF4E4] p-5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <HeartHandshake className="w-5 h-5 text-[#8C6218] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-extrabold text-[#0F241E]">
                      Optional Charity / Sadqa Contribution (Separate from Academy Fees)
                    </h2>
                    <p className="text-xs text-[#4A6B62] mt-0.5 leading-relaxed">
                      If you wish to contribute Sadqa or scholarship support alongside this tuition
                      payment, enter any amount in <strong>{cur}</strong>. 100% of donations go into
                      our dedicated Charity Ledger.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {quickPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={isPaid}
                      onClick={() => setDonationLocal(preset)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer disabled:opacity-50 ${
                        donationLocal === preset
                          ? 'bg-[#0B3B2E] text-white border-[#0B3B2E]'
                          : 'bg-white text-[#8C6218] border-[#C28E2B]/40'
                      }`}
                    >
                      {preset === 0 ? 'No Extra Donation' : `+${curOpt.symbol} ${preset.toLocaleString()}`}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F241E] mb-1">
                    Custom Donation Amount ({cur})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={isPaid}
                    value={donationLocal || ''}
                    onChange={(e) => setDonationLocal(Math.max(0, Number(e.target.value) || 0))}
                    placeholder={`Enter custom amount in ${cur} (optional)`}
                    className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-[#C28E2B]/60 bg-white tabular-nums disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-[#D9E2DF] bg-[#F8FAF8] p-5 space-y-2.5">
                <div className="flex justify-between text-xs text-[#4A6B62]">
                  <span>Tuition Total</span>
                  <span className="font-bold text-[#0F241E] tabular-nums">
                    {formatCurrencyAmount(baseTuitionLocal, cur)}
                  </span>
                </div>
                {safeDonationLocal > 0 && (
                  <div className="flex justify-between text-xs text-[#8C6218] font-bold">
                    <span>Charity / Sadqa Donation</span>
                    <span className="tabular-nums">
                      +{formatCurrencyAmount(safeDonationLocal, cur)}
                    </span>
                  </div>
                )}
                <div className="pt-2.5 border-t border-[#CBD5E1] flex justify-between items-baseline">
                  <span className="text-sm font-extrabold text-[#0B3B2E]">
                    {isPaid ? 'Total Paid' : 'Total Payable'}
                  </span>
                  <span className="text-2xl font-extrabold text-[#0B3B2E] tabular-nums">
                    {formatCurrencyAmount(totalPayableLocal, cur)}
                  </span>
                </div>
              </div>
            </div>

            {statusNotice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm font-medium text-emerald-950">
                {statusNotice}
              </div>
            )}

            {/* Online Checkout Controls */}
            {!isPaid ? (
              <div className="rounded-2xl border border-[#D9E2DF] bg-white p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#0F241E]">
                  <ShieldCheck className="w-4 h-4 text-[#0070BA]" />
                  <span>Complete Secure Online Payment</span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={paypalStarting}
                    onClick={handlePayPalCheckout}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#0070BA] hover:bg-[#005EA6] disabled:opacity-60 rounded-xl shadow-xs cursor-pointer"
                  >
                    {paypalStarting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CreditCard className="w-4 h-4" />
                    )}
                    <span>Pay via PayPal / Debit or Credit Card</span>
                  </button>
                  {paypalMeUrl && (
                    <a
                      href={paypalMeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-3 text-xs font-bold text-[#0070BA] border border-[#0070BA]/40 bg-[#F4F9FD] rounded-xl hover:bg-[#E7F3FC]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Direct PayPal Link</span>
                    </a>
                  )}
                </div>

                <form onSubmit={handleSubmitReference} className="pt-4 border-t border-[#E5EAE8] space-y-3">
                  <p className="text-xs font-bold text-[#4A6B62]">
                    Already paid via PayPal, Card, Apple Pay, or Bank Transfer? Confirm your
                    reference below:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                      placeholder="Payer Full Name"
                      className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#D9E2DF]"
                    />
                    <input
                      type="email"
                      required
                      value={payerEmail}
                      onChange={(e) => setPayerEmail(e.target.value)}
                      placeholder="Payer Email"
                      className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#D9E2DF]"
                    />
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodChoice)}
                      className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#D9E2DF] bg-white"
                    >
                      <option value="Debit / Credit Card">Debit / Credit Card</option>
                      <option value="PayPal Wallet">PayPal Wallet</option>
                      <option value="Apple Pay">Apple Pay</option>
                      <option value="Pay Later">Pay Later / Bank Transfer</option>
                    </select>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      placeholder="Transaction / Receipt ID"
                      className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#D9E2DF]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#0B3B2E] hover:bg-[#08261E] disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Submit Payment &amp; Donation Confirmation</span>
                  </button>
                </form>
              </div>
            ) : (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 flex items-center gap-3 text-emerald-900">
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
                <div>
                  <p className="text-sm font-extrabold">This invoice has been paid in full.</p>
                  <p className="text-xs">
                    JazakAllahu Khayran! You may print or save your PDF receipt using the button above.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
