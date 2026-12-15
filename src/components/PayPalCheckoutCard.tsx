import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type {
  PaymentItemType,
  PaymentMethodChoice,
  PaymentRecord,
  PublicPortalUser,
} from '../../server/store';

interface PayPalCheckoutCardProps {
  itemType: PaymentItemType;
  itemId: string;
  itemTitle: string;
  amountUsd: number;
  studentId?: string;
  studentIds?: string[];
  monthKeys?: string[];
  applySiblingDiscount?: boolean;
  durationMinutes?: 30 | 40 | 60;
  defaultPayerName?: string;
  defaultPayerEmail?: string;
  authToken?: string;
  paypalClientId?: string;
  paypalBusinessEmail?: string;
  paypalMeHandle?: string;
  paypalSandbox?: boolean;
  onPaymentSuccess?: (result: {
    payment: PaymentRecord;
    unlockedDownloadUrl?: string | null;
    token?: string | null;
    user?: PublicPortalUser | null;
    isNewAccount?: boolean;
  }) => void;
}

interface PayPalNamespace {
  Buttons?: (options: {
    style?: {
      layout?: 'vertical' | 'horizontal';
      shape?: 'rect' | 'pill';
      label?: 'paypal' | 'checkout' | 'pay';
    };
    createOrder: () => Promise<string>;
    onApprove: (data: { orderID: string }) => Promise<void>;
    onError?: (err: unknown) => void;
  }) => {
    render: (container: HTMLElement) => Promise<void>;
    close?: () => void;
  };
}

const PAYMENT_METHODS: {
  id: PaymentMethodChoice;
  label: string;
  subtitle: string;
  badge: string;
}[] = [
  {
    id: 'Debit / Credit Card',
    label: 'Debit / Credit Card',
    subtitle: 'Visa, Mastercard, Amex — No PayPal account required',
    badge: 'Cards',
  },
  {
    id: 'PayPal Wallet',
    label: 'PayPal Wallet',
    subtitle: 'Balance, Bank, or Instant PayPal Express',
    badge: 'PayPal',
  },
  {
    id: 'Apple Pay',
    label: 'Apple Pay',
    subtitle: 'Available on Safari & Apple devices via PayPal',
    badge: 'Apple Pay',
  },
  {
    id: 'Pay Later',
    label: 'Pay Later / Venmo',
    subtitle: 'Installments & Venmo where supported',
    badge: 'Flexible',
  },
];

export default function PayPalCheckoutCard({
  itemType,
  itemId,
  itemTitle,
  amountUsd,
  studentId,
  studentIds,
  monthKeys,
  applySiblingDiscount,
  durationMinutes,
  defaultPayerName = '',
  defaultPayerEmail = '',
  authToken,
  paypalClientId,
  paypalBusinessEmail,
  paypalMeHandle,
  onPaymentSuccess,
}: PayPalCheckoutCardProps) {
  const [payerName, setPayerName] = useState(defaultPayerName);
  const [payerEmail, setPayerEmail] = useState(defaultPayerEmail);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodChoice>(
    'Debit / Credit Card'
  );
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [submittingRef, setSubmittingRef] = useState(false);
  const [capturingOrder, setCapturingOrder] = useState(false);
  const [error, setError] = useState('');
  const [sdkLoaded, setSdkLoaded] = useState(false);
  const [sdkRendered, setSdkRendered] = useState(false);
  const sdkContainerRef = useRef<HTMLDivElement | null>(null);

  const [activeOrder, setActiveOrder] = useState<{
    referenceId: string;
    mode: 'rest' | 'direct' | 'reference-only';
    paypalOrderId?: string;
    approvalUrl?: string;
    paypalCheckoutUrl?: string;
    payment: PaymentRecord;
  } | null>(null);
  const [transactionRef, setTransactionRef] = useState('');
  const [completedReceipt, setCompletedReceipt] = useState<PaymentRecord | null>(
    null
  );
  const [accountNotice, setAccountNotice] = useState<{
    isNew?: boolean;
    email?: string;
  } | null>(null);

  const cleanClientId = paypalClientId?.trim() || '';
  const hasGatewayConfigured = Boolean(
    cleanClientId || paypalBusinessEmail?.trim() || paypalMeHandle?.trim()
  );

  const effectiveName = (payerName || defaultPayerName).trim();
  const effectiveEmail = (payerEmail || defaultPayerEmail).trim();
  const isPayerValid =
    effectiveName.length >= 2 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(effectiveEmail);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  // Load PayPal JS SDK when a valid Client ID is configured in Admin Portal
  useEffect(() => {
    if (!cleanClientId) {
      setSdkLoaded(false);
      return;
    }

    const win = window as unknown as { paypal?: PayPalNamespace };
    const existingScript = document.getElementById(
      'afq-paypal-sdk'
    ) as HTMLScriptElement | null;

    if (
      existingScript &&
      existingScript.dataset.clientId === cleanClientId &&
      win.paypal?.Buttons
    ) {
      setSdkLoaded(true);
      return;
    }

    if (existingScript) {
      existingScript.remove();
      setSdkLoaded(false);
    }

    const script = document.createElement('script');
    script.id = 'afq-paypal-sdk';
    script.dataset.clientId = cleanClientId;
    script.async = true;
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(
      cleanClientId
    )}&currency=USD&intent=capture&enable-funding=card,paylater,venmo,applepay`;
    script.onload = () => setSdkLoaded(true);
    script.onerror = () => setSdkLoaded(false);
    document.body.appendChild(script);
  }, [cleanClientId]);

  // Render Smart Payment Buttons when PayPal SDK is ready & payer details are present
  useEffect(() => {
    if (
      !sdkLoaded ||
      !isPayerValid ||
      !sdkContainerRef.current ||
      activeOrder ||
      completedReceipt
    ) {
      return;
    }

    const win = window as unknown as { paypal?: PayPalNamespace };
    if (!win.paypal?.Buttons) return;

    const container = sdkContainerRef.current;
    container.innerHTML = '';
    setSdkRendered(false);

    let cancelled = false;
    const buttonsInstance = win.paypal.Buttons({
      style: {
        layout: 'vertical',
        shape: 'rect',
        label: 'pay',
      },
      createOrder: async () => {
        setError('');
        const resp = await fetch('/api/payments/paypal/create-order', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            itemType,
            itemId,
            studentId,
            studentIds,
            monthKeys,
            applySiblingDiscount,
            durationMinutes,
            payerName: effectiveName,
            payerEmail: effectiveEmail,
            paymentMethod,
          }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          mode?: string;
          paypalOrderId?: string;
          error?: string;
        };
        if (!resp.ok || !data.ok || !data.paypalOrderId) {
          throw new Error(
            data.error ||
              'Live PayPal SDK button requires PAYPAL_CLIENT_SECRET on the server. Use the standard PayPal / Card button below.'
          );
        }
        return data.paypalOrderId;
      },
      onApprove: async (data) => {
        setCapturingOrder(true);
        try {
          const capResp = await fetch('/api/payments/paypal/capture-order', {
            method: 'POST',
            headers,
            body: JSON.stringify({ paypalOrderId: data.orderID }),
          });
          const capData = (await capResp.json()) as {
            ok?: boolean;
            error?: string;
            payment?: PaymentRecord;
            unlockedDownloadUrl?: string | null;
            token?: string | null;
            user?: PublicPortalUser | null;
            isNewAccount?: boolean;
          };
          if (!capResp.ok || !capData.ok || !capData.payment) {
            setError(capData.error || 'Could not capture PayPal order.');
            return;
          }
          if (capData.user || capData.token) {
            setAccountNotice({
              isNew: capData.isNewAccount,
              email: capData.user?.email || capData.payment.payerEmail,
            });
          }
          setCompletedReceipt(capData.payment);
          onPaymentSuccess?.({
            payment: capData.payment,
            unlockedDownloadUrl: capData.unlockedDownloadUrl,
            token: capData.token,
            user: capData.user,
            isNewAccount: capData.isNewAccount,
          });
        } finally {
          setCapturingOrder(false);
        }
      },
      onError: (err) => {
        if (!cancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : 'PayPal Smart Checkout requires Client ID + Secret on the server; you can also pay via the Direct Checkout option below.';
          setError(msg);
        }
      },
    });

    buttonsInstance
      .render(container)
      .then(() => {
        if (!cancelled) setSdkRendered(true);
      })
      .catch(() => {
        if (!cancelled) setSdkRendered(false);
      });

    return () => {
      cancelled = true;
      if (buttonsInstance.close) {
        try {
          buttonsInstance.close();
        } catch {
          // Ignore unmount cleanup error
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    sdkLoaded,
    isPayerValid,
    itemId,
    itemType,
    amountUsd,
    studentId,
    durationMinutes,
    paymentMethod,
    activeOrder,
    completedReceipt,
  ]);

  const handleStartPayPal = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isPayerValid) {
      setError('Please enter your full name and a valid email address for the receipt.');
      return;
    }

    setCreatingOrder(true);
    try {
      const resp = await fetch('/api/payments/paypal/create-order', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          itemType,
          itemId,
          studentId,
          studentIds,
          monthKeys,
          applySiblingDiscount,
          durationMinutes,
          payerName: effectiveName,
          payerEmail: effectiveEmail,
          paymentMethod,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        referenceId?: string;
        mode?: 'rest' | 'direct' | 'reference-only';
        paypalOrderId?: string;
        approvalUrl?: string;
        paypalCheckoutUrl?: string;
        payment?: PaymentRecord;
      };
      if (!resp.ok || !data.ok || !data.referenceId || !data.payment) {
        setError(data.error || 'Could not initialize PayPal checkout.');
        return;
      }

      setActiveOrder({
        referenceId: data.referenceId,
        mode: data.mode || 'reference-only',
        paypalOrderId: data.paypalOrderId,
        approvalUrl: data.approvalUrl,
        paypalCheckoutUrl: data.paypalCheckoutUrl,
        payment: data.payment,
      });
    } catch {
      setError('Network error while connecting to PayPal checkout.');
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleCaptureRestOrder = async () => {
    if (!activeOrder?.paypalOrderId) return;
    setError('');
    setCapturingOrder(true);
    try {
      const resp = await fetch('/api/payments/paypal/capture-order', {
        method: 'POST',
        headers,
        body: JSON.stringify({ paypalOrderId: activeOrder.paypalOrderId }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        payment?: PaymentRecord;
        unlockedDownloadUrl?: string | null;
        token?: string | null;
        user?: PublicPortalUser | null;
        isNewAccount?: boolean;
      };
      if (!resp.ok || !data.ok || !data.payment) {
        setError(
          data.error ||
            'PayPal has not completed approval yet. Finish checkout in the PayPal tab first.'
        );
        return;
      }
      if (data.user || data.token) {
        setAccountNotice({
          isNew: data.isNewAccount,
          email: data.user?.email || data.payment.payerEmail,
        });
      }
      setCompletedReceipt(data.payment);
      onPaymentSuccess?.({
        payment: data.payment,
        unlockedDownloadUrl: data.unlockedDownloadUrl,
        token: data.token,
        user: data.user,
        isNewAccount: data.isNewAccount,
      });
    } catch {
      setError('Could not verify PayPal order capture.');
    } finally {
      setCapturingOrder(false);
    }
  };

  const handleSubmitTransactionRef = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    setError('');
    setSubmittingRef(true);
    try {
      const resp = await fetch('/api/payments/submit-paypal-reference', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          referenceId: activeOrder.referenceId,
          paypalTransactionRef: transactionRef.trim(),
          paymentMethod,
          itemType,
          itemId,
          studentId,
          studentIds,
          monthKeys,
          applySiblingDiscount,
          durationMinutes,
          payerName: effectiveName,
          payerEmail: effectiveEmail,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        payment?: PaymentRecord;
        unlockedDownloadUrl?: string | null;
        token?: string | null;
        user?: PublicPortalUser | null;
        isNewAccount?: boolean;
      };
      if (!resp.ok || !data.ok || !data.payment) {
        setError(data.error || 'Could not save PayPal Transaction ID.');
        return;
      }
      if (data.user || data.token) {
        setAccountNotice({
          isNew: data.isNewAccount,
          email: data.user?.email || data.payment.payerEmail,
        });
      }
      setCompletedReceipt(data.payment);
      onPaymentSuccess?.({
        payment: data.payment,
        unlockedDownloadUrl: data.unlockedDownloadUrl,
        token: data.token,
        user: data.user,
        isNewAccount: data.isNewAccount,
      });
    } catch {
      setError('Network error while saving PayPal transaction reference.');
    } finally {
      setSubmittingRef(false);
    }
  };

  if (completedReceipt) {
    return (
      <div className="rounded-xl border border-[#C28E2B]/50 bg-[#F8FAF8] p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--primary)]">
          <CheckCircle2 className="w-5 h-5 text-[#8C6218]" aria-hidden="true" />
          <span>
            {completedReceipt.status === 'Paid · Verified'
              ? 'Payment Verified & Unlocked!'
              : 'Payment Reference Submitted — Pending Verification'}
          </span>
        </div>
        <div className="text-xs sm:text-sm text-[#374151] space-y-1 tabular-nums">
          <p>
            <strong>Order Reference:</strong> {completedReceipt.referenceId}
          </p>
          <p>
            <strong>Method:</strong> {completedReceipt.paymentMethod || 'PayPal'}
          </p>
          <p>
            <strong>Item:</strong> {completedReceipt.itemTitle} (${completedReceipt.amountUsd} USD)
          </p>
          {completedReceipt.paypalTransactionRef && (
            <p>
              <strong>Transaction ID:</strong>{' '}
              {completedReceipt.paypalTransactionRef}
            </p>
          )}
        </div>
        {accountNotice && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            <p className="font-semibold">
              {accountNotice.isNew
                ? 'Student Portal Account Created & Signed In!'
                : 'Signed Into Your Student Portal Automatically!'}
            </p>
            <p className="mt-0.5 text-emerald-800">
              Your receipt and portal login details have been sent to{' '}
              <strong>{accountNotice.email}</strong>.
            </p>
          </div>
        )}
        <p className="text-xs text-[var(--muted-foreground)]">
          {completedReceipt.status === 'Paid · Verified'
            ? 'Save your Order Reference ID above—your access is active immediately.'
            : 'Academy Administration will verify your PayPal / Card receipt shortly and activate access automatically.'}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF8] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EBD7A7]">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
            PayPal All-Methods Secure Checkout
          </p>
          <p className="text-sm font-bold text-[var(--foreground)] mt-0.5">
            {itemTitle}
          </p>
        </div>
        <div className="text-right">
          <span className="text-xl font-bold text-[var(--primary)] tabular-nums">
            ${amountUsd}
          </span>
          <span className="text-xs text-[var(--muted-foreground)] ml-1">USD</span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
        >
          {error}
        </div>
      )}

      {!activeOrder ? (
        <form onSubmit={handleStartPayPal} className="space-y-4">
          {(!defaultPayerName || !defaultPayerEmail) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--foreground)] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={payerName}
                  onChange={(e) => setPayerName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--foreground)] mb-1">
                  Email for Receipt &amp; Access
                </label>
                <input
                  type="email"
                  required
                  value={payerEmail}
                  onChange={(e) => setPayerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                />
              </div>
            </div>
          )}

          {/* Supported PayPal Funding Options */}
          <div>
            <p className="text-xs font-semibold text-[var(--foreground)] mb-2">
              Choose How You Would Like to Pay:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((pm) => {
                const selected = paymentMethod === pm.id;
                const IconComp =
                  pm.id === 'Debit / Credit Card'
                    ? CreditCard
                    : pm.id === 'Apple Pay'
                    ? Smartphone
                    : Wallet;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                      selected
                        ? 'bg-[var(--primary-tint)] border-[var(--primary)] text-[var(--foreground)]'
                        : 'bg-white border-[var(--border)] hover:border-[#C28E2B]'
                    }`}
                  >
                    <IconComp
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        selected ? 'text-[var(--primary)]' : 'text-[#8C6218]'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{pm.label}</span>
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#8C6218]">
                          {pm.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5 leading-snug">
                        {pm.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live PayPal JS SDK Express Buttons container (renders Cards, Apple Pay, Pay Later, Venmo, PayPal Wallet automatically when Client ID is active) */}
          {cleanClientId && isPayerValid && (
            <div className="space-y-2 pt-1">
              {sdkRendered && (
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--primary)]">
                  Instant PayPal Express (Cards, Apple Pay &amp; Wallet)
                </p>
              )}
              <div ref={sdkContainerRef} className="min-h-[40px]" />
            </div>
          )}

          {!hasGatewayConfigured && (
            <p className="text-xs text-[#8C6218] bg-[#FFF8E6] border border-[#EBD7A7] rounded-xl px-3 py-2">
              Order Reference will be generated now; academy coordinator will share your
              PayPal / Card payment link via email and WhatsApp.
            </p>
          )}

          <button
            type="submit"
            disabled={creatingOrder || capturingOrder}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] border border-[#C28E2B]/40 rounded-xl transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {(creatingOrder || capturingOrder) && (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}
            <span>
              {paymentMethod === 'Debit / Credit Card'
                ? `Continue with Debit / Credit Card ($${amountUsd} USD)`
                : paymentMethod === 'Apple Pay'
                ? `Continue with Apple Pay via PayPal ($${amountUsd} USD)`
                : `Proceed with ${paymentMethod} ($${amountUsd} USD)`}
            </span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[var(--muted-foreground)]">
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
              Encrypted via PayPal
            </span>
            <span>·</span>
            <span>Visa · Mastercard · Amex · Apple Pay · PayPal · Pay Later</span>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl bg-white border border-[var(--border)] p-3.5 text-xs space-y-1 tabular-nums">
            <p className="font-bold text-[var(--primary)]">
              Step 1 · Order Created (Ref: {activeOrder.referenceId})
            </p>
            <p className="text-[var(--muted-foreground)]">
              Selected Method:{' '}
              <strong className="text-[var(--foreground)]">
                {activeOrder.payment.paymentMethod || paymentMethod}
              </strong>{' '}
              · Amount Due:{' '}
              <strong className="text-[var(--foreground)]">${amountUsd} USD</strong>
            </p>
          </div>

          {activeOrder.mode === 'rest' && activeOrder.approvalUrl ? (
            <div className="space-y-2.5">
              <a
                href={activeOrder.approvalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl transition-colors"
              >
                <span>Open PayPal / Card Checkout Window</span>
                <ExternalLink className="w-4 h-4" />
              </a>
              <button
                type="button"
                disabled={capturingOrder}
                onClick={handleCaptureRestOrder}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer disabled:opacity-60"
              >
                {capturingOrder ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#F5D68E]" />
                )}
                <span>I Completed Payment — Verify &amp; Unlock</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {activeOrder.paypalCheckoutUrl ? (
                <a
                  href={activeOrder.paypalCheckoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] rounded-xl transition-colors"
                >
                  <span>
                    {paymentMethod === 'Debit / Credit Card'
                      ? `Pay $${amountUsd} USD by Card (via PayPal)`
                      : `Pay $${amountUsd} USD on PayPal`}
                  </span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                paypalBusinessEmail && (
                  <p className="text-xs text-[#374151] bg-white border border-[var(--border)] rounded-xl p-3">
                    Send <strong>${amountUsd} USD</strong> via PayPal to{' '}
                    <strong>{paypalBusinessEmail}</strong> with note{' '}
                    <strong>{activeOrder.referenceId}</strong>.
                  </p>
                )
              )}

              <form
                onSubmit={handleSubmitTransactionRef}
                className="space-y-2.5 pt-2 border-t border-[#EBD7A7]"
              >
                <label className="block text-xs font-semibold text-[var(--foreground)]">
                  Step 2 · Enter PayPal / Card Receipt ID After Payment
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="e.g., 7XY98234AB123456C"
                    className="flex-1 px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                  />
                  <button
                    type="submit"
                    disabled={submittingRef}
                    className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {submittingRef ? 'Saving...' : 'Submit Reference'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
