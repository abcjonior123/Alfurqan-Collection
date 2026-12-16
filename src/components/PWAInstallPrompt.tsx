import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Download,
  Laptop,
  MonitorDown,
  PlusSquare,
  Share,
  Smartphone,
  Tablet,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { usePushNotifications } from '../hooks/usePushNotifications';

interface PWAInstallPromptProps {
  /** When true (e.g. launching a Virtual Classroom link), proactively offers install banner */
  autoPromptForClassroom?: boolean;
  /** When true (e.g. visiting #portal / #coordinator / #admin), adapts floating copy to Portal App */
  portalMode?: boolean;
  /** 'floating' = bottom card; 'inline-card' = classroom header card; 'portal-banner' = portal workspace banner */
  variant?: 'floating' | 'inline-card' | 'portal-banner';
  contextTitle?: string;
  /** Required in 'portal-banner' variant to bind Web Push subscriptions to the authenticated portal user */
  authToken?: string | null;
}

const DISMISS_STORAGE_KEY = 'afq_pwa_prompt_dismissed_v2';
const PORTAL_BANNER_DISMISS_KEY = 'afq_portal_pwa_banner_hidden_v1';

export default function PWAInstallPrompt({
  autoPromptForClassroom = false,
  portalMode = false,
  variant = 'floating',
  contextTitle,
  authToken,
}: PWAInstallPromptProps) {
  const { canPromptNative, isInstalled, deviceTarget, isOnline, promptInstall } =
    usePWAInstall();
  const {
    isSupported: isPushSupported,
    permission: pushPermission,
    isSubscribed: isPushSubscribed,
    isBusy: isPushBusy,
    statusMessage: pushStatusMsg,
    errorMessage: pushErrorMsg,
    enablePushNotifications,
    disablePushNotifications,
    sendTestPushNotification,
  } = usePushNotifications(variant === 'portal-banner' ? authToken : undefined);

  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1';
  });
  const [portalInstallHidden, setPortalInstallHidden] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem(PORTAL_BANNER_DISMISS_KEY) === '1';
  });
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  const resolvedTitle =
    contextTitle ||
    (portalMode
      ? 'Al-Furqan Academy Portal'
      : 'Alfurqan Live Classroom App');

  // Auto-open floating prompt when entering classroom or portal on supported browsers if not dismissed
  useEffect(() => {
    if ((autoPromptForClassroom || portalMode) && !isInstalled && canPromptNative) {
      setDismissed(false);
    }
  }, [autoPromptForClassroom, portalMode, isInstalled, canPromptNative]);

  const handleInstallClick = async () => {
    const res = await promptInstall();
    if (res === 'accepted') {
      setJustInstalled(true);
    } else if (res === 'manual') {
      setShowGuideModal(true);
    }
  };

  const handleDismissFloating = () => {
    setDismissed(true);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    }
  };

  const handleDismissPortalBanner = () => {
    setPortalInstallHidden(true);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(PORTAL_BANNER_DISMISS_KEY, '1');
    }
  };

  const DeviceIcon =
    deviceTarget === 'desktop'
      ? Laptop
      : deviceTarget === 'tablet'
        ? Tablet
        : Smartphone;

  const deviceLabel =
    deviceTarget === 'ios'
      ? 'iPhone / iPad App'
      : deviceTarget === 'android'
        ? 'Android App'
        : deviceTarget === 'tablet'
          ? 'Tablet App'
          : 'Desktop App';

  if (variant === 'portal-banner') {
    const showInstallBlock = !isInstalled && !justInstalled && !portalInstallHidden;
    const showPushBlock = isPushSupported && Boolean(authToken);

    // Compact unified strip once both App & Push Alerts are active
    if (!showInstallBlock && isPushSubscribed) {
      return (
        <div className="rounded-xl border border-[#C28E2B]/35 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-[#0F241E]">
            {isInstalled && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0D4D3B]">
                <CheckCircle2 className="w-4 h-4 text-[#0D4D3B]" aria-hidden="true" />
                <span>Standalone Portal App</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0D4D3B]">
              <BellRing className="w-4 h-4 text-[#C28E2B]" aria-hidden="true" />
              <span>Native Class &amp; Portal Push Alerts Active</span>
            </span>
            {pushStatusMsg && (
              <span className="text-[#4A6B62] font-medium">{pushStatusMsg}</span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isPushBusy}
              onClick={() => void sendTestPushNotification()}
              className="px-3 py-1.5 rounded-lg border border-[#C28E2B]/50 bg-[#FFF9E8] hover:bg-[#F5E7BC] text-[#08261E] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              Send Test Alert
            </button>
            <button
              type="button"
              disabled={isPushBusy}
              onClick={() => void disablePushNotifications()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] text-[#4A6B62] hover:bg-[#FAF7F2] font-medium cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pause Alerts</span>
            </button>
          </div>
        </div>
      );
    }

    if (!showInstallBlock && !showPushBlock) {
      return null;
    }

    return (
      <>
        <section
          aria-label="Portal app installation and push reminders"
          className="rounded-2xl border border-[#C28E2B]/55 bg-gradient-to-r from-[#0B3B2E] via-[#0E4A3A] to-[#08261E] text-white p-4 sm:p-5 shadow-sm"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <img
                src="/pwa-192x192.png"
                alt="Al-Furqan Academy Portal Icon"
                className="w-12 h-12 rounded-xl border border-[#F5D68E]/50 shrink-0 bg-white/10"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-bold text-white leading-snug">
                    {showInstallBlock
                      ? 'Install Al-Furqan Academy Portal as an App'
                      : 'Enable Automated Class & Portal Push Alerts'}
                  </h2>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F5D68E] bg-white/10 border border-[#F5D68E]/30 px-2 py-0.5 rounded-md">
                    <DeviceIcon className="w-3 h-3" aria-hidden="true" />
                    <span>{deviceLabel}</span>
                  </span>
                </div>
                <p className="text-xs text-emerald-100/90 leading-relaxed max-w-2xl">
                  {showInstallBlock
                    ? 'Open your portal full-screen from your home screen or desktop dock without browser tabs, and receive native notification bar reminders before every live class.'
                    : 'Receive instant background notification bar alerts 1 hour before class, 30 minutes before with Join Class button, at exact class start, and live attendance check-ins.'}
                </p>
                {(pushStatusMsg || pushErrorMsg) && (
                  <p
                    className={`text-xs font-semibold pt-0.5 ${
                      pushErrorMsg ? 'text-amber-200' : 'text-[#F5D68E]'
                    }`}
                  >
                    {pushErrorMsg || pushStatusMsg}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {showInstallBlock && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F5D68E] hover:bg-[#E7C26E] text-[#08261E] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{canPromptNative ? 'Install Portal App' : 'Install as App'}</span>
                </button>
              )}

              {showPushBlock && !isPushSubscribed && (
                <button
                  type="button"
                  disabled={isPushBusy}
                  onClick={() => void enablePushNotifications()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-white hover:bg-[#FFF9E8] text-[#08261E] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Bell className="w-3.5 h-3.5 text-[#0D4D3B]" aria-hidden="true" />
                  <span>
                    {pushPermission === 'denied'
                      ? 'Notifications Blocked (Check Settings)'
                      : isPushBusy
                        ? 'Enabling...'
                        : 'Enable Class Push Alerts'}
                  </span>
                </button>
              )}

              {showPushBlock && isPushSubscribed && (
                <button
                  type="button"
                  disabled={isPushBusy}
                  onClick={() => void sendTestPushNotification()}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#F5D68E]/60 bg-white/10 hover:bg-white/20 text-[#F5D68E] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
                >
                  <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Test Alert</span>
                </button>
              )}

              {showInstallBlock && (
                <button
                  type="button"
                  onClick={handleDismissPortalBanner}
                  aria-label="Hide install prompt"
                  className="p-2 rounded-xl text-emerald-100/75 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </section>

        {showGuideModal && (
          <InstallGuideModal
            deviceTarget={deviceTarget}
            title="Install Al-Furqan Academy Portal"
            onClose={() => setShowGuideModal(false)}
          />
        )}
      </>
    );
  }

  if (variant === 'inline-card') {
    if (isInstalled) {
      return (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span className="whitespace-nowrap">Installed as Standalone App</span>
        </div>
      );
    }
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#1C2128] border border-white/15 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0B3B2E] border border-[#C28E2B]/50 flex items-center justify-center shrink-0">
              <DeviceIcon className="w-5 h-5 text-[#F5D68E]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-white truncate">
                Install {resolvedTitle} ({deviceLabel})
              </p>
              <p className="text-[11px] text-slate-300 truncate">
                Launch 1-click live classes directly from your home screen or desktop dock.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleInstallClick}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0E71EB] hover:bg-[#0B5CC2] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{canPromptNative ? 'Install Now' : 'Install App'}</span>
          </button>
        </div>

        {showGuideModal && (
          <InstallGuideModal
            deviceTarget={deviceTarget}
            title="Install Al-Furqan Academy App"
            onClose={() => setShowGuideModal(false)}
          />
        )}
      </>
    );
  }

  // Floating subtle install & offline indicator
  const shouldShowFloating =
    !isInstalled &&
    !justInstalled &&
    !dismissed &&
    (autoPromptForClassroom || portalMode || canPromptNative);

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-xl bg-amber-950/95 text-amber-100 border border-amber-400/40 shadow-lg flex items-center gap-2 text-xs font-semibold"
        >
          <WifiOff className="w-3.5 h-3.5 text-amber-300" />
          <span>Offline mode — Reconnecting automatically when online</span>
        </div>
      )}

      {shouldShowFloating && (
        <aside
          aria-label="Install Al-Furqan Academy Portal App"
          className="fixed bottom-4 left-4 right-4 sm:left-4 sm:right-auto sm:max-w-sm z-[110] rounded-2xl bg-[#0B3B2E] text-white border border-[#C28E2B]/60 p-4 shadow-2xl"
        >
          <div className="flex items-start gap-3">
            <img
              src="/pwa-192x192.png"
              alt="Alfurqan Academy App Icon"
              className="w-11 h-11 rounded-xl shrink-0 border border-[#F5D68E]/40"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold text-white leading-snug">
                  {portalMode
                    ? 'Install Al-Furqan Academy Portal as an App'
                    : `Install ${deviceLabel}`}
                </p>
                <button
                  type="button"
                  onClick={handleDismissFloating}
                  aria-label="Dismiss install banner"
                  className="p-1 rounded-lg text-emerald-200/80 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-emerald-100/90 mt-1 leading-relaxed">
                {portalMode
                  ? 'Launch your academy portal full-screen on your phone or desktop and receive live class notifications.'
                  : `Save Alfurqan Virtual Classroom on your ${deviceTarget === 'desktop' ? 'laptop/PC' : 'device'} for instant 1-tap classes.`}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="px-3.5 py-2 rounded-xl bg-[#F5D68E] hover:bg-[#E7C26E] text-[#08261E] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <MonitorDown className="w-3.5 h-3.5" />
                  <span>Install App</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissFloating}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-emerald-100 hover:bg-white/10 whitespace-nowrap cursor-pointer"
                >
                  Not now
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {showGuideModal && (
        <InstallGuideModal
          deviceTarget={deviceTarget}
          title={
            portalMode
              ? 'Install Al-Furqan Academy Portal'
              : 'Install Alfurqan Classroom App'
          }
          onClose={() => setShowGuideModal(false)}
        />
      )}
    </>
  );
}

function InstallGuideModal({
  deviceTarget,
  title = 'Install Alfurqan Classroom App',
  onClose,
}: {
  deviceTarget: string;
  title?: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[130] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#181B1F] border border-white/15 text-white p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/pwa-192x192.png"
              alt="Alfurqan App"
              className="w-9 h-9 rounded-lg border border-white/15"
            />
            <div>
              <h3 className="text-base font-bold text-white">{title}</h3>
              <p className="text-xs text-slate-400">Works on Laptop, Tablet &amp; Phone</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {deviceTarget === 'ios' ? (
          <ol className="space-y-3 text-sm text-slate-200 bg-white/5 rounded-xl p-4 border border-white/10">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#0E71EB] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Tap the <Share className="inline w-4 h-4 mx-1 text-sky-400" />{' '}
                <strong>Share</strong> button in Safari&apos;s toolbar.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#0E71EB] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Scroll and tap{' '}
                <PlusSquare className="inline w-4 h-4 mx-1 text-sky-400" />{' '}
                <strong>Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#0E71EB] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Tap <strong>Add</strong> — the portal opens full-screen without browser bars.
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-sm text-slate-200 bg-white/5 rounded-xl p-4 border border-white/10">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#0E71EB] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Open your browser menu (<strong>⋮</strong> on Chrome/Edge or the install icon in the address bar).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#0E71EB] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Select <strong>Install App</strong> or{' '}
                <strong>Install Al-Furqan Academy Portal</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#0E71EB] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Launch anytime directly from your desktop, start menu, or home screen.
              </span>
            </li>
          </ol>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#0E71EB] hover:bg-[#0B5CC2] text-white text-xs font-semibold cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
