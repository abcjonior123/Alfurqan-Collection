import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Settings2,
  Sparkles,
} from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ACADEMY_BRAND_NAME, ACADEMY_ICON_URL } from '../data/catalogData';

export const ADMIN_PREVIEW_STORAGE_KEY = 'alfurqan_admin_preview_mode';

export function readDevPreviewFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const val = window.localStorage.getItem(ADMIN_PREVIEW_STORAGE_KEY);
    return val === 'true' || val === '1';
  } catch {
    return false;
  }
}

export function writeDevPreviewFlag(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.localStorage.setItem(ADMIN_PREVIEW_STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(ADMIN_PREVIEW_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent('alfurqan:preview-flag-changed'));
  } catch {
    // Ignore storage quota / privacy mode errors cleanly
  }
}

interface ComingSoonOverlayProps {
  active: boolean;
  hasAdminAccess: boolean;
  targetType: 'page' | 'self-paced' | 'interactive';
  targetId: string;
  targetLabel: string;
  subtitle?: string;
  backLabel?: string;
  onBack?: () => void;
  browseLiveLabel?: string;
  onBrowseLive?: () => void;
  onOpenAdmin?: () => void;
  children: ReactNode;
}

export default function ComingSoonOverlay({
  active,
  hasAdminAccess,
  targetType,
  targetId,
  targetLabel,
  subtitle,
  backLabel = 'Return to Homepage',
  onBack,
  browseLiveLabel,
  onBrowseLive,
  onOpenAdmin,
  children,
}: ComingSoonOverlayProps) {
  const [testingVisitorView, setTestingVisitorView] = useState(false);
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitError, setSubmitError] = useState('');

  if (!active) {
    return <>{children}</>;
  }

  const showUnblurredPreview = hasAdminAccess && !testingVisitorView;

  if (showUnblurredPreview) {
    return (
      <div className="relative">
        {children}

        {/* Subtle Admin/Developer Preview Control Bar */}
        <aside
          aria-label="Admin preview controls"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-lg z-40 rounded-2xl border border-[#C28E2B]/60 bg-[#08261E]/95 backdrop-blur-md text-white px-4 py-3 shadow-2xl flex flex-wrap items-center justify-between gap-3"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E] flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Admin Preview Mode</span>
            </p>
            <p className="text-xs text-white/90 truncate">
              &ldquo;{targetLabel}&rdquo; is blurred with Coming Soon overlay for visitors.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTestingVisitorView(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-[#F5D68E] hover:bg-[#E7C26E] text-[#08261E] cursor-pointer whitespace-nowrap"
            >
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Test Visitor Blur</span>
            </button>
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-white/25 hover:border-[#F5D68E] text-white cursor-pointer whitespace-nowrap"
              >
                <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Settings</span>
              </button>
            )}
          </div>
        </aside>
      </div>
    );
  }

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
      setSubmitError('Please enter a valid email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/coming-soon/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmed,
          targetType,
          targetId,
          targetLabel,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        alreadySubscribed?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setSubmitError(data.error || 'Could not save your notification request.');
        return;
      }
      setSubmitSuccess(
        data.alreadySubscribed
          ? 'You are already on our launch list! We will email you as soon as this goes live, InshaAllah.'
          : 'JazakAllahu Khayran! You will be notified as soon as this module launches, InshaAllah.'
      );
      setEmail('');
    } catch {
      setSubmitError('Network error. Please try again in a moment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-[78vh] w-full overflow-hidden">
      {/* Live Page / Course Content Rendered & Heavily Blurred in Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none blur-[10px] scale-[1.01] opacity-85"
        style={{ filter: 'blur(11px)' }}
      >
        {children}
      </div>

      {/* Centered Frosted Backdrop & Coming Soon Modal */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="coming-soon-modal-title"
        className="fixed inset-0 z-40 backdrop-blur-md bg-[#08261E]/38 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      >
        <div className="w-full max-w-lg rounded-3xl border-2 border-[#C28E2B]/60 bg-white shadow-2xl overflow-hidden my-auto">
          {/* Header Banner */}
          <div className="bg-[#0B3B2E] px-6 py-5 border-b-2 border-[#C28E2B] text-white flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={ACADEMY_ICON_URL}
                alt={ACADEMY_BRAND_NAME}
                className="w-9 h-9 rounded-xl object-contain bg-white/10 p-1 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E] inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>Launching Soon</span>
                </p>
                <p className="text-xs font-semibold text-white/85 truncate">
                  {ACADEMY_BRAND_NAME}
                </p>
              </div>
            </div>
            <p
              lang="ar"
              dir="rtl"
              className="font-uthmani text-lg sm:text-xl text-[#F5D68E] shrink-0"
            >
              قَرِيبًا إِنْ شَاءَ اللَّهُ
            </p>
          </div>

          {/* Modal Body */}
          <div className="p-6 sm:p-8 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                {subtitle ||
                  (targetType === 'self-paced'
                    ? 'Upcoming Recorded Course'
                    : targetType === 'interactive'
                    ? 'Upcoming Learning App Module'
                    : 'Module Under Active Development')}
              </p>
              <h2
                id="coming-soon-modal-title"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F241E]"
                style={{ textWrap: 'balance' }}
              >
                {targetLabel} — Coming Soon
              </h2>
              <p className="text-sm text-[#4A6B62] leading-relaxed">
                This module is currently under active development and careful review by our
                curriculum team. It will be live soon, InshaAllah.
              </p>
            </div>

            {/* Optional Email Waitlist Signup */}
            <form
              onSubmit={handleSubscribe}
              className="rounded-2xl border border-[#E6DED0] bg-[#FAF7EF] p-4 space-y-3"
            >
              <label
                htmlFor="coming-soon-email"
                className="flex items-center gap-1.5 text-xs font-bold text-[#0B3B2E]"
              >
                <Bell className="w-3.5 h-3.5 text-[#C28E2B]" aria-hidden="true" />
                <span>Get Notified at Launch (Optional)</span>
              </label>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="coming-soon-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (submitError) setSubmitError('');
                  }}
                  placeholder="Enter your email address..."
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-sm rounded-xl border border-[#D4CAB8] bg-white text-[#0F241E] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0B3B2E]"
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm font-bold text-white bg-[#0B3B2E] hover:bg-[#08261E] disabled:opacity-65 rounded-xl cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSubmitting ? 'Saving...' : 'Notify Me'}</span>
                </button>
              </div>

              {submitError && (
                <p className="text-xs font-medium text-red-700">{submitError}</p>
              )}
              {submitSuccess && (
                <p className="text-xs font-semibold text-[#0B3B2E] flex items-start gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>{submitSuccess}</span>
                </p>
              )}
            </form>

            {/* Navigation Actions */}
            <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0F241E] border border-[#D4CAB8] bg-white hover:bg-[#FAF7EF] rounded-xl cursor-pointer transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>{backLabel}</span>
                  </button>
                )}
                {onBrowseLive && browseLiveLabel && (
                  <button
                    type="button"
                    onClick={onBrowseLive}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl cursor-pointer transition-colors"
                  >
                    <span>{browseLiveLabel}</span>
                  </button>
                )}
              </div>

              {testingVisitorView && hasAdminAccess && (
                <button
                  type="button"
                  onClick={() => setTestingVisitorView(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0B3B2E] hover:bg-[#08261E] rounded-xl cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Exit Blur Test</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
