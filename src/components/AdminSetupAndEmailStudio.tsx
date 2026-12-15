import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { ACADEMY_BRAND_NAME, ACADEMY_LOGO_URL } from '../data/catalogData';
import {
  ACADEMY_EMAIL_TEMPLATE_PRESETS,
  type EmailTemplateCategory,
  type EmailTemplateId,
} from '../data/emailTemplatePresets';
import {
  AdminBackupAndSyncPanel,
  type ContentSyncSummary,
} from './AdminBackupAndSyncPanel';

export interface SetupIntegrationSettings {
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

export interface ServerSecretsStatus {
  geminiApiKey: boolean;
  adminPasswordEnv: boolean;
  smtpPass: boolean;
  resendApiKey: boolean;
  callMeBotApiKey: boolean;
  whatsappCloudToken: boolean;
  twilioAccountSid: boolean;
  twilioAuthToken: boolean;
  paypalClientSecret: boolean;
  dataDirEnv: boolean;
  effectiveEmailReady: boolean;
  effectiveWhatsappReady: boolean;
}

export interface SentEmailLogItem {
  id: string;
  templateId: string;
  templateName: string;
  recipientName: string;
  recipientEmail: string;
  subject: string;
  provider: string;
  sentAt: string;
}

export interface DirectoryRecipientOption {
  id: string;
  group: string;
  name: string;
  email: string;
  studentName?: string;
  courseTitle?: string;
}

interface AdminSetupIntegrationsPanelProps {
  token: string;
  integrations: SetupIntegrationSettings;
  secretsStatus: ServerSecretsStatus;
  contentSummary?: ContentSyncSummary;
  onContentSynced?: () => void;
  onIntegrationsUpdated: (next: SetupIntegrationSettings) => void;
  onStatusMessage: (msg: string) => void;
  onOpenPayPalAnalytics: () => void;
}

type GuideSection = 'email' | 'whatsapp' | 'secrets';

export function AdminSetupIntegrationsPanel({
  token,
  integrations,
  secretsStatus,
  contentSummary,
  onContentSynced,
  onIntegrationsUpdated,
  onStatusMessage,
  onOpenPayPalAnalytics,
}: AdminSetupIntegrationsPanelProps) {
  const [form, setForm] = useState<SetupIntegrationSettings>(integrations);
  const [isSaving, setIsSaving] = useState(false);
  const [testEmailTarget, setTestEmailTarget] = useState(
    integrations.ownerEmail || ''
  );
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [isTestingWa, setIsTestingWa] = useState(false);
  const [diagnosticFeedback, setDiagnosticFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [activeGuide, setActiveGuide] = useState<GuideSection>('email');
  const [copiedEnv, setCopiedEnv] = useState(false);

  const applySmtpPreset = (provider: 'hostinger' | 'zoho' | 'gmail') => {
    if (provider === 'hostinger') {
      setForm((prev) => ({
        ...prev,
        smtpHost: 'smtp.hostinger.com',
        smtpPort: 465,
        smtpSecure: true,
      }));
    } else if (provider === 'zoho') {
      setForm((prev) => ({
        ...prev,
        smtpHost: 'smtp.zoho.com',
        smtpPort: 465,
        smtpSecure: true,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        smtpHost: 'smtp.gmail.com',
        smtpPort: 465,
        smtpSecure: true,
      }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setDiagnosticFeedback(null);
    try {
      const res = await fetch('/api/admin/integrations', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ownerEmail: form.ownerEmail,
          smtpHost: form.smtpHost,
          smtpPort: Number(form.smtpPort) || 465,
          smtpSecure: form.smtpSecure,
          smtpUser: form.smtpUser,
          smtpFrom: form.smtpFrom,
          ownerWhatsappNumber: form.ownerWhatsappNumber,
          whatsappPhoneNumberId: form.whatsappPhoneNumberId,
          twilioWhatsappFrom: form.twilioWhatsappFrom,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        integrations?: SetupIntegrationSettings;
      };
      if (!res.ok || !data.ok || !data.integrations) {
        setDiagnosticFeedback({
          type: 'err',
          text: data.error || 'Could not save communication settings.',
        });
        return;
      }
      setForm(data.integrations);
      onIntegrationsUpdated(data.integrations);
      onStatusMessage(
        'Email (SMTP) & WhatsApp non-secret settings saved. Private passwords/tokens stay safely in server Secrets / .env.'
      );
      setDiagnosticFeedback({
        type: 'ok',
        text: 'Settings saved to server database. Click Test Email or Test WhatsApp to verify.',
      });
    } catch {
      setDiagnosticFeedback({
        type: 'err',
        text: 'Network error while saving settings.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestEmail = async () => {
    setIsTestingEmail(true);
    setDiagnosticFeedback(null);
    try {
      const res = await fetch('/api/admin/integrations/test-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: testEmailTarget.trim() || form.ownerEmail.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setDiagnosticFeedback({
          type: 'err',
          text: data.error || 'Test email failed.',
        });
        return;
      }
      setDiagnosticFeedback({
        type: 'ok',
        text: data.message || 'Test email delivered successfully.',
      });
    } catch {
      setDiagnosticFeedback({
        type: 'err',
        text: 'Network error while running email connection test.',
      });
    } finally {
      setIsTestingEmail(false);
    }
  };

  const handleTestWhatsApp = async () => {
    setIsTestingWa(true);
    setDiagnosticFeedback(null);
    try {
      const res = await fetch('/api/admin/integrations/test-whatsapp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setDiagnosticFeedback({
          type: 'err',
          text: data.error || 'Test WhatsApp alert failed.',
        });
        return;
      }
      setDiagnosticFeedback({
        type: 'ok',
        text: data.message || 'Test WhatsApp alert delivered successfully.',
      });
    } catch {
      setDiagnosticFeedback({
        type: 'err',
        text: 'Network error while running WhatsApp connection test.',
      });
    } finally {
      setIsTestingWa(false);
    }
  };

  const envTemplateSnippet = useMemo(() => {
    const cleanHost = form.smtpHost || 'smtp.hostinger.com';
    const cleanPort = form.smtpPort || 465;
    const cleanUser = form.smtpUser || 'info@yourdomain.com';
    const cleanOwner = form.ownerEmail || 'manager@yourdomain.com';
    const cleanFrom = form.smtpFrom || `${ACADEMY_BRAND_NAME} <${cleanUser}>`;
    const cleanWa = form.ownerWhatsappNumber || '923235332613';

    return [
      '# === Alfurqan Academy Server Secrets (.env / AI Studio Secrets) ===',
      '# Put sensitive passwords & API keys ONLY on the server — never in browser code.',
      '',
      '# 1. Core App & Persistent Data (Hostinger VPS)',
      'APP_URL=https://yourdomain.com',
      'DATA_DIR=/var/www/alfurqan-data',
      'ADMIN_PASSWORD=Set_A_Strong_Admin_Password',
      '',
      '# 2. Google Gemini AI (Live Class PDF Reports, Arabic Speech Check, TTS)',
      'GEMINI_API_KEY=your_gemini_api_key_here',
      '',
      '# 3. Email Delivery (SMTP or Resend)',
      `OWNER_EMAIL=${cleanOwner}`,
      `SMTP_HOST=${cleanHost}`,
      `SMTP_PORT=${cleanPort}`,
      `SMTP_SECURE=${form.smtpSecure ? 'true' : 'false'}`,
      `SMTP_USER=${cleanUser}`,
      'SMTP_PASS=your_email_or_app_password_here',
      `SMTP_FROM=${cleanFrom}`,
      '# Optional alternative: RESEND_API_KEY=re_xxxxxxxxx',
      '',
      '# 4. Automated Owner WhatsApp Alerts',
      `OWNER_WHATSAPP_NUMBER=${cleanWa}`,
      '# Free Option (CallMeBot):',
      'CALLMEBOT_API_KEY=your_callmebot_key_here',
      '# Official Meta Cloud API Option:',
      `WHATSAPP_PHONE_NUMBER_ID=${form.whatsappPhoneNumberId || ''}`,
      'WHATSAPP_CLOUD_TOKEN=your_meta_permanent_token_here',
      '',
      '# 5. PayPal REST API Secret (if using automated checkout capture)',
      'PAYPAL_CLIENT_SECRET=your_paypal_secret_here',
    ].join('\n');
  }, [form]);

  const handleCopyEnv = async () => {
    try {
      await navigator.clipboard.writeText(envTemplateSnippet);
      setCopiedEnv(true);
      setTimeout(() => setCopiedEnv(false), 2200);
    } catch {
      setCopiedEnv(false);
    }
  };

  const secretRows: Array<{
    envKey: string;
    label: string;
    configured: boolean;
    whereToSet: string;
  }> = [
    {
      envKey: 'SMTP_PASS / RESEND_API_KEY',
      label: 'Outbound Email Secret',
      configured: secretsStatus.smtpPass || secretsStatus.resendApiKey,
      whereToSet: 'Hostinger Email Password, Gmail 16-digit App Password, or Resend Key',
    },
    {
      envKey: 'CALLMEBOT_API_KEY / WHATSAPP_CLOUD_TOKEN',
      label: 'WhatsApp Alert Token',
      configured:
        secretsStatus.callMeBotApiKey ||
        secretsStatus.whatsappCloudToken ||
        (secretsStatus.twilioAccountSid && secretsStatus.twilioAuthToken),
      whereToSet: 'CallMeBot API Key (Free) or Meta WhatsApp Cloud Permanent Token',
    },
    {
      envKey: 'GEMINI_API_KEY',
      label: 'Gemini AI (PDF Class Reports & Speech)',
      configured: secretsStatus.geminiApiKey,
      whereToSet: 'Google AI Studio API Key (for Live Class AI Reports & Arabic Evaluation)',
    },
    {
      envKey: 'ADMIN_PASSWORD',
      label: 'Environment Admin Password',
      configured: secretsStatus.adminPasswordEnv,
      whereToSet: 'Server .env / Secrets (overrides local claimed password)',
    },
    {
      envKey: 'PAYPAL_CLIENT_SECRET',
      label: 'PayPal REST Capture Secret',
      configured: secretsStatus.paypalClientSecret,
      whereToSet: 'PayPal Developer App Secret (for automated order capture)',
    },
    {
      envKey: 'DATA_DIR',
      label: 'External Persistent Data Folder',
      configured: secretsStatus.dataDirEnv,
      whereToSet: 'Recommended on VPS: /var/www/alfurqan-data (keeps DB safe on updates)',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Effective Readiness */}
      <section className="rounded-xl border border-[var(--border)] bg-white p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-[var(--border)]">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#8C6218]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Security-First Configuration · Private Secrets Stay Server-Side</span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-[var(--foreground)]">
              Email (SMTP), WhatsApp &amp; Server Secrets Setup Guide
            </h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)] max-w-3xl">
              Configure non-secret sender addresses, SMTP host/port, and WhatsApp numbers below.
              Passwords and API tokens are never entered or exposed in the browser—they stay strictly inside your server <code className="text-xs px-1.5 py-0.5 rounded bg-[#FAF7EF] border border-[var(--border)]">.env</code> or Secrets panel.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPayPalAnalytics}
            className="px-4 py-2 text-xs font-semibold text-[var(--primary)] border border-[var(--primary)]/30 hover:bg-[#FAF7EF] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            PayPal &amp; Analytics Settings →
          </button>
        </div>

        {/* Readiness Summary Row */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF]">
            <p className="text-xs font-semibold text-[var(--muted-foreground)]">
              Outbound Email Delivery
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              {secretsStatus.effectiveEmailReady ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-bold text-emerald-800">Ready to Send</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-bold text-amber-800">Needs SMTP_PASS / Resend</span>
                </>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF]">
            <p className="text-xs font-semibold text-[var(--muted-foreground)]">
              Automated Owner WhatsApp
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              {secretsStatus.effectiveWhatsappReady ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-bold text-emerald-800">API Active</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-bold text-amber-800">Needs API Key in .env</span>
                </>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF]">
            <p className="text-xs font-semibold text-[var(--muted-foreground)]">
              Gemini AI (Class PDF Reports)
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              {secretsStatus.geminiApiKey ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-bold text-emerald-800">GEMINI_API_KEY Set</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-bold text-amber-800">Not Set in Server</span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Live Server Secrets Status Table (Read-Only Booleans) */}
      <section className="rounded-xl border border-[var(--border)] bg-white p-6">
        <div className="flex items-center gap-2 mb-4">
          <KeyRound className="w-4 h-4 text-[#8C6218]" aria-hidden="true" />
          <h3 className="text-base font-bold text-[var(--foreground)]">
            Server Secrets Checklist (Read-Only Status)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--muted-foreground)]">
                <th className="py-2.5 pr-4">Variable Name (in .env / Secrets)</th>
                <th className="py-2.5 pr-4">Purpose</th>
                <th className="py-2.5 pr-4">Where to Get It</th>
                <th className="py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] text-xs sm:text-sm">
              {secretRows.map((row) => (
                <tr key={row.envKey} className="hover:bg-[#FAF7EF]/70">
                  <td className="py-3 pr-4 font-mono text-xs font-semibold text-[var(--primary)] whitespace-nowrap">
                    {row.envKey}
                  </td>
                  <td className="py-3 pr-4 font-medium text-[var(--foreground)]">{row.label}</td>
                  <td className="py-3 pr-4 text-[var(--muted-foreground)] text-xs">
                    {row.whereToSet}
                  </td>
                  <td className="py-3 text-right whitespace-nowrap">
                    {row.configured ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 text-xs">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Configured
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700 text-xs">
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Not Set
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Non-Secret Email & WhatsApp Settings Form + Live Test */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-[var(--border)] bg-white p-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[var(--border)]">
          <div>
            <h3 className="text-base font-bold text-[var(--foreground)]">
              Non-Secret Email (SMTP) &amp; WhatsApp Settings
            </h3>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Save your sender email, SMTP host, and WhatsApp number here. Add the matching password/API token in <code className="px-1 py-0.5 rounded bg-[#FAF7EF]">.env</code>.
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-[var(--muted-foreground)] mr-1">Quick Fill:</span>
            <button
              type="button"
              onClick={() => applySmtpPreset('hostinger')}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border)] bg-[#FAF7EF] hover:border-[#C28E2B] cursor-pointer whitespace-nowrap"
            >
              Hostinger Mail
            </button>
            <button
              type="button"
              onClick={() => applySmtpPreset('zoho')}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border)] bg-[#FAF7EF] hover:border-[#C28E2B] cursor-pointer whitespace-nowrap"
            >
              Zoho Mail
            </button>
            <button
              type="button"
              onClick={() => applySmtpPreset('gmail')}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border)] bg-[#FAF7EF] hover:border-[#C28E2B] cursor-pointer whitespace-nowrap"
            >
              Gmail SMTP
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
              Owner / Manager Notification Email (OWNER_EMAIL)
            </label>
            <input
              type="email"
              value={form.ownerEmail}
              onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
              placeholder="manager@myquranschool.com"
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
              Sender Display Name &amp; Email (SMTP_FROM)
            </label>
            <input
              type="text"
              value={form.smtpFrom}
              onChange={(e) => setForm({ ...form, smtpFrom: e.target.value })}
              placeholder="Alfurqan Academy <info@myquranschool.com>"
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
              SMTP Username / Login Email (SMTP_USER)
            </label>
            <input
              type="text"
              value={form.smtpUser}
              onChange={(e) => setForm({ ...form, smtpUser: e.target.value })}
              placeholder="info@myquranschool.com"
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
              SMTP Hostname (SMTP_HOST)
            </label>
            <input
              type="text"
              value={form.smtpHost}
              onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
              placeholder="smtp.hostinger.com"
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
              SMTP Port (SMTP_PORT)
            </label>
            <input
              type="number"
              min={1}
              max={65535}
              value={form.smtpPort}
              onChange={(e) =>
                setForm({ ...form, smtpPort: Number(e.target.value) || 465 })
              }
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--input)] bg-white tabular-nums"
            />
          </div>

          <div className="flex items-center gap-2.5 pt-5">
            <input
              id="smtp-secure-checkbox"
              type="checkbox"
              checked={form.smtpSecure}
              onChange={(e) => setForm({ ...form, smtpSecure: e.target.checked })}
              className="w-4 h-4 accent-[var(--primary)]"
            />
            <label
              htmlFor="smtp-secure-checkbox"
              className="text-xs sm:text-sm font-medium text-[var(--foreground)]"
            >
              Use SSL/TLS (True for Port 465; uncheck for 587)
            </label>
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--border)] grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
              Owner WhatsApp Number (No +, with country code)
            </label>
            <input
              type="text"
              value={form.ownerWhatsappNumber}
              onChange={(e) =>
                setForm({
                  ...form,
                  ownerWhatsappNumber: e.target.value.replace(/\D/g, ''),
                })
              }
              placeholder="923235332613"
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--input)] bg-white tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
              Meta WhatsApp Phone Number ID (Optional)
            </label>
            <input
              type="text"
              value={form.whatsappPhoneNumberId}
              onChange={(e) =>
                setForm({ ...form, whatsappPhoneNumberId: e.target.value.trim() })
              }
              placeholder="e.g., 109876543210123"
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--input)] bg-white tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
              Twilio WhatsApp From Number (Optional)
            </label>
            <input
              type="text"
              value={form.twilioWhatsappFrom}
              onChange={(e) =>
                setForm({ ...form, twilioWhatsappFrom: e.target.value.trim() })
              }
              placeholder="whatsapp:+14155238886"
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
            />
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pt-4 border-t border-[var(--border)]">
          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSaving ? 'Saving Settings...' : 'Save Email & WhatsApp Settings'}
          </button>

          {/* 1-Click Live Diagnostics */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="email"
              value={testEmailTarget}
              onChange={(e) => setTestEmailTarget(e.target.value)}
              placeholder="Test email recipient..."
              className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-[#FAF7EF] min-w-[200px]"
            />
            <button
              type="button"
              onClick={handleTestEmail}
              disabled={isTestingEmail}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--primary)]/40 text-[var(--primary)] bg-white hover:bg-[#FAF7EF] cursor-pointer whitespace-nowrap shrink-0"
            >
              {isTestingEmail ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Test Email</span>
            </button>
            <button
              type="button"
              onClick={handleTestWhatsApp}
              disabled={isTestingWa}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#C28E2B]/50 text-[#8C6218] bg-[#FFFDF7] hover:bg-[#FFF9E8] cursor-pointer whitespace-nowrap shrink-0"
            >
              {isTestingWa ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Test WhatsApp Alert</span>
            </button>
          </div>
        </div>

        {diagnosticFeedback && (
          <div
            className={`p-3.5 rounded-lg border text-xs sm:text-sm font-medium ${
              diagnosticFeedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {diagnosticFeedback.text}
          </div>
        )}

        <div className="p-4 rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF7] space-y-2">
          <p className="text-xs font-bold text-[#8C6218] uppercase tracking-wide flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            Inbox Deliverability &amp; Anti-Spam Protection (Active)
          </p>
          <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
            Every automated booking confirmation, invoice link, portal credentials email, payment receipt, and monthly report now includes RFC-5322 <code className="text-[11px]">Message-ID</code>, <code className="text-[11px]">Date</code>, <code className="text-[11px]">Reply-To</code>, hidden preview preheader, and balanced HTML + Plain-Text parts so Gmail, Outlook, and Yahoo route emails to the Primary Inbox.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1 text-[11px] text-[var(--foreground)]">
            <div className="p-2.5 rounded-lg bg-white border border-[var(--border)]">
              <strong>1. Sender Alignment:</strong> Keep <code className="text-[10px]">SMTP_FROM</code> on the same domain as <code className="text-[10px]">SMTP_USER</code> (e.g. <code className="text-[10px]">info@myquranschool.com</code>).
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-[var(--border)]">
              <strong>2. SPF &amp; DKIM Records:</strong> Enable SPF (<code className="text-[10px]">v=spf1</code>) &amp; DKIM TXT keys in Hostinger hPanel / Resend DNS for your domain.
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-[var(--border)]">
              <strong>3. DMARC Policy:</strong> Set <code className="text-[10px]">_dmarc.yourdomain.com</code> TXT to <code className="text-[10px]">v=DMARC1; p=quarantine;</code> to protect brand trust.
            </div>
          </div>
        </div>
      </form>

      {/* Step-by-Step Guide + Ready-to-Copy .env Generator */}
      <section className="rounded-xl border border-[var(--border)] bg-white p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[var(--border)]">
          <div>
            <h3 className="text-base font-bold text-[var(--foreground)]">
              Step-by-Step Setup Instructions &amp; Server <code className="text-xs">.env</code> Template
            </h3>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Follow the exact steps below to obtain your email, WhatsApp, and AI credentials and paste them into AI Studio Secrets or your VPS <code className="text-xs">.env</code> file.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#FAF7EF] rounded-lg border border-[var(--border)]">
            {[
              { id: 'email' as GuideSection, label: 'Email & Domain SMTP' },
              { id: 'whatsapp' as GuideSection, label: 'WhatsApp Alerts' },
              { id: 'secrets' as GuideSection, label: 'AI, PayPal & VPS' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveGuide(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                  activeGuide === tab.id
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {activeGuide === 'email' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
            <div className="p-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF] space-y-2">
              <p className="font-bold text-[var(--primary)]">
                01. Custom Domain Email (Hostinger)
              </p>
              <ol className="list-decimal list-inside space-y-1.5 text-[var(--muted-foreground)] leading-relaxed">
                <li>Open Hostinger hPanel → <strong>Emails</strong> → select your domain.</li>
                <li>Create <code className="text-xs">info@yourdomain.com</code> and <code className="text-xs">manager@yourdomain.com</code>.</li>
                <li>Click <strong>Hostinger Mail</strong> quick-fill above (<code className="text-xs">smtp.hostinger.com</code>, Port <code className="text-xs">465</code>).</li>
                <li>Set <code className="text-xs">SMTP_PASS</code> in your server <code className="text-xs">.env</code> to that mailbox password.</li>
              </ol>
            </div>

            <div className="p-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF] space-y-2">
              <p className="font-bold text-[var(--primary)]">
                02. Free Domain Mail (Zoho) or Gmail
              </p>
              <ol className="list-decimal list-inside space-y-1.5 text-[var(--muted-foreground)] leading-relaxed">
                <li><strong>Zoho Free:</strong> Add MX/SPF/DKIM DNS records → create <code className="text-xs">info@</code> → generate App Password → use <code className="text-xs">smtp.zoho.com</code>.</li>
                <li><strong>Gmail Free:</strong> Enable 2-Step Verification → Google Account → <strong>App Passwords</strong> → generate 16-character password.</li>
                <li>Set <code className="text-xs">SMTP_PASS</code> in <code className="text-xs">.env</code> to that 16-digit App Password.</li>
              </ol>
            </div>

            <div className="p-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF] space-y-2">
              <p className="font-bold text-[var(--primary)]">
                03. Resend HTTP API (Alternative)
              </p>
              <ol className="list-decimal list-inside space-y-1.5 text-[var(--muted-foreground)] leading-relaxed">
                <li>Sign up at <code className="text-xs">resend.com</code> (3,000 emails/month free).</li>
                <li>Verify your domain DNS records inside Resend Dashboard.</li>
                <li>Create an API key and set <code className="text-xs">RESEND_API_KEY=...</code> in <code className="text-xs">.env</code>.</li>
                <li>Your server automatically checks Resend first, then falls back to SMTP.</li>
              </ol>
            </div>
          </div>
        )}

        {activeGuide === 'whatsapp' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div className="p-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF] space-y-2">
              <p className="font-bold text-[var(--primary)]">
                Option A — CallMeBot (100% Free Instant Owner Alerts)
              </p>
              <ol className="list-decimal list-inside space-y-1.5 text-[var(--muted-foreground)] leading-relaxed">
                <li>Save <code className="text-xs font-semibold">+34 644 71 98 39</code> in your phone contacts.</li>
                <li>From your owner WhatsApp number, send: <code className="text-xs">I allow callmebot to send me messages</code></li>
                <li>Copy the API key CallMeBot replies with.</li>
                <li>Save your number above (<code className="text-xs">OWNER_WHATSAPP_NUMBER</code>) and add <code className="text-xs">CALLMEBOT_API_KEY</code> in <code className="text-xs">.env</code>.</li>
              </ol>
            </div>

            <div className="p-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF] space-y-2">
              <p className="font-bold text-[var(--primary)]">
                Option B — Official Meta WhatsApp Cloud API
              </p>
              <ol className="list-decimal list-inside space-y-1.5 text-[var(--muted-foreground)] leading-relaxed">
                <li>Open <code className="text-xs">developers.facebook.com</code> → Create Business App → Add <strong>WhatsApp</strong>.</li>
                <li>Attach a dedicated phone number and copy the <strong>Phone Number ID</strong> into the field above.</li>
                <li>Create a System User in Meta Business Manager → generate a permanent token with <code className="text-xs">whatsapp_business_messaging</code>.</li>
                <li>Add <code className="text-xs">WHATSAPP_CLOUD_TOKEN</code> inside server <code className="text-xs">.env</code>.</li>
              </ol>
            </div>
          </div>
        )}

        {activeGuide === 'secrets' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
            <div className="p-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF] space-y-2">
              <p className="font-bold text-[var(--primary)]">
                Gemini AI Key (Class PDF Reports)
              </p>
              <p className="text-[var(--muted-foreground)] leading-relaxed">
                Used for Live Class AI Transcription &amp; PDF Summary Reports and Learning App Arabic Speech Evaluation. Add <code className="text-xs">GEMINI_API_KEY</code> in AI Studio Secrets or VPS <code className="text-xs">.env</code>.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF] space-y-2">
              <p className="font-bold text-[var(--primary)]">
                PayPal Checkout Secret
              </p>
              <p className="text-[var(--muted-foreground)] leading-relaxed">
                Keep your public PayPal Client ID / Email in <strong>PayPal &amp; Analytics</strong>, and put your confidential <code className="text-xs">PAYPAL_CLIENT_SECRET</code> exclusively in server <code className="text-xs">.env</code>.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF] space-y-2">
              <p className="font-bold text-[var(--primary)]">
                VPS Persistent Data Directory
              </p>
              <p className="text-[var(--muted-foreground)] leading-relaxed">
                On Hostinger VPS, set <code className="text-xs">DATA_DIR=/var/www/alfurqan-data</code> outside your app code directory so code updates never overwrite <code className="text-xs">academy-db.json</code>, uploads, or PDFs.
              </p>
            </div>
          </div>
        )}

        {/* Copyable .env Block */}
        <div className="rounded-xl border border-[var(--border)] bg-[#08261E] text-[#E6F1EC] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#0B3B2E] border-b border-white/10">
            <span className="text-xs font-semibold text-[#F5D68E]">
              Ready-to-Use .env Template (Pre-filled with your non-secret settings)
            </span>
            <button
              type="button"
              onClick={handleCopyEnv}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer whitespace-nowrap"
            >
              {copiedEnv ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy .env Template</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto whitespace-pre">
            {envTemplateSnippet}
          </pre>
        </div>
      </section>

      <AdminBackupAndSyncPanel
        token={token}
        contentSummary={contentSummary}
        onContentSynced={onContentSynced}
        onStatusMessage={onStatusMessage}
      />
    </div>
  );
}

interface AdminEmailStudioPanelProps {
  token: string;
  recipientsDirectory: DirectoryRecipientOption[];
  sentEmailLogs: SentEmailLogItem[];
  ownerEmail: string;
  emailReady: boolean;
  onSentLogsUpdated: (logs: SentEmailLogItem[]) => void;
  onStatusMessage: (msg: string) => void;
  onOpenSetupGuide: () => void;
}

const TEMPLATE_CATEGORIES: Array<'All' | EmailTemplateCategory> = [
  'All',
  'Admissions & Onboarding',
  'Classes & Progress',
  'Billing & Receipts',
  'Announcements & Notices',
];

export function AdminEmailStudioPanel({
  token,
  recipientsDirectory,
  sentEmailLogs,
  ownerEmail,
  emailReady,
  onSentLogsUpdated,
  onStatusMessage,
  onOpenSetupGuide,
}: AdminEmailStudioPanelProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | EmailTemplateCategory>('All');
  const [selectedTemplateId, setSelectedTemplateId] =
    useState<EmailTemplateId>('trial-welcome');

  const initialPreset = ACADEMY_EMAIL_TEMPLATE_PRESETS[0];

  const [selectedDirectoryId, setSelectedDirectoryId] = useState('');
  const [recipientEmails, setRecipientEmails] = useState('');
  const [recipientName, setRecipientName] = useState('Respected Parent / Student');
  const [studentName, setStudentName] = useState('');
  const [subject, setSubject] = useState(initialPreset.defaultSubject);
  const [headline, setHeadline] = useState(initialPreset.headline);
  const [courseOrTopic, setCourseOrTopic] = useState(initialPreset.defaultCourseOrTopic);
  const [scheduleOrDate, setScheduleOrDate] = useState(initialPreset.defaultScheduleOrDate);
  const [amountOrRef, setAmountOrRef] = useState(initialPreset.defaultAmountOrRef);
  const [bodyText, setBodyText] = useState(initialPreset.defaultOpeningBody);
  const [highlightNote, setHighlightNote] = useState(initialPreset.defaultHighlightNote);
  const [ctaLabel, setCtaLabel] = useState(initialPreset.defaultCtaLabel);
  const [ctaUrl, setCtaUrl] = useState(initialPreset.defaultCtaPath);
  const [includeWhatsappButton, setIncludeWhatsappButton] = useState(true);

  const [isSending, setIsSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const activePreset = useMemo(
    () =>
      ACADEMY_EMAIL_TEMPLATE_PRESETS.find((t) => t.id === selectedTemplateId) ||
      ACADEMY_EMAIL_TEMPLATE_PRESETS[0],
    [selectedTemplateId]
  );

  const filteredPresets = useMemo(
    () =>
      selectedCategory === 'All'
        ? ACADEMY_EMAIL_TEMPLATE_PRESETS
        : ACADEMY_EMAIL_TEMPLATE_PRESETS.filter((t) => t.category === selectedCategory),
    [selectedCategory]
  );

  const applyPresetTemplate = (templateId: EmailTemplateId) => {
    const preset = ACADEMY_EMAIL_TEMPLATE_PRESETS.find((t) => t.id === templateId);
    if (!preset) return;
    setSelectedTemplateId(templateId);
    setSubject(preset.defaultSubject);
    setHeadline(preset.headline);
    setCourseOrTopic(preset.defaultCourseOrTopic);
    setScheduleOrDate(preset.defaultScheduleOrDate);
    setAmountOrRef(preset.defaultAmountOrRef);
    setBodyText(preset.defaultOpeningBody);
    setHighlightNote(preset.defaultHighlightNote);
    setCtaLabel(preset.defaultCtaLabel);
    setCtaUrl(preset.defaultCtaPath);
    setSendFeedback(null);
  };

  const handleDirectorySelect = (optionId: string) => {
    setSelectedDirectoryId(optionId);
    if (!optionId) return;
    const found = recipientsDirectory.find((r) => r.id === optionId);
    if (!found) return;
    setRecipientEmails(found.email);
    setRecipientName(found.name);
    if (found.studentName) setStudentName(found.studentName);
    if (found.courseTitle) setCourseOrTopic(found.courseTitle);
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendFeedback(null);
    if (!recipientEmails.trim()) {
      setSendFeedback({
        type: 'err',
        text: 'Select a recipient from the directory or enter at least one email address.',
      });
      return;
    }
    setIsSending(true);
    try {
      const res = await fetch('/api/admin/email-templates/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          templateId: selectedTemplateId,
          recipientEmails,
          recipientName,
          studentName,
          subject,
          headline,
          courseOrTopic,
          scheduleOrDate,
          amountOrRef,
          bodyText,
          highlightNote,
          ctaLabel,
          ctaUrl,
          includeWhatsappButton,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        deliveredCount?: number;
        totalRequested?: number;
        provider?: string;
        sentEmailLogs?: SentEmailLogItem[];
      };
      if (!res.ok || !data.ok) {
        setSendFeedback({
          type: 'err',
          text: data.error || 'Could not send email.',
        });
        return;
      }
      if (Array.isArray(data.sentEmailLogs)) {
        onSentLogsUpdated(data.sentEmailLogs);
      }
      const msg = `Professional email sent to ${data.deliveredCount} recipient(s) via ${data.provider || 'smtp'}.`;
      setSendFeedback({ type: 'ok', text: msg });
      onStatusMessage(msg);
    } catch {
      setSendFeedback({
        type: 'err',
        text: 'Network error while sending email.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const previewParagraphs = useMemo(
    () =>
      bodyText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean),
    [bodyText]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-xl border border-[var(--border)] bg-white p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[var(--foreground)]">
              Professional Academy Email Templates &amp; Dispatch
            </h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)] max-w-3xl">
              Choose a ready-made, branded Alfurqan Academy template for Admissions, Classes, Fees, Receipts, Progress Reports, Certificates, or Launches—customize any line and send directly to Students, Parents, Teachers, or Waitlist Subscribers.
            </p>
          </div>
          {!emailReady && (
            <button
              type="button"
              onClick={onOpenSetupGuide}
              className="px-4 py-2 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              Configure SMTP / Email Secret First →
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-5 flex flex-wrap gap-1.5">
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                  : 'bg-[#FAF7EF] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Template Selector Cards */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {filteredPresets.map((preset) => {
            const selected = preset.id === selectedTemplateId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPresetTemplate(preset.id)}
                className={`p-3 text-left rounded-xl border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#0B3B2E] text-white border-[#C28E2B]'
                    : 'bg-[#FAF7EF] text-[var(--foreground)] border-[var(--border)] hover:border-[#C28E2B]/70'
                }`}
              >
                <p
                  className={`text-[11px] font-semibold ${
                    selected ? 'text-[#F5D68E]' : 'text-[#8C6218]'
                  }`}
                >
                  {preset.headerBadge}
                </p>
                <p className="mt-1 text-xs font-bold leading-snug">{preset.name}</p>
                <p
                  className={`mt-1 text-[11px] leading-tight ${
                    selected ? 'text-white/75' : 'text-[var(--muted-foreground)]'
                  }`}
                >
                  {preset.audience}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Split Workspace: Composer Form + Live Branded Email Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Composer Form */}
        <form
          onSubmit={handleSendEmail}
          className="xl:col-span-6 rounded-xl border border-[var(--border)] bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
            <h3 className="text-base font-bold text-[var(--foreground)]">
              Compose: {activePreset.name}
            </h3>
            <button
              type="button"
              onClick={() => applyPresetTemplate(selectedTemplateId)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C6218] hover:underline cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Copy</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Quick Pick from Directory (Optional)
              </label>
              <select
                value={selectedDirectoryId}
                onChange={(e) => handleDirectorySelect(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-[#FAF7EF]"
              >
                <option value="">-- Select Student, Parent, Teacher, Lead, or Waitlist --</option>
                {recipientsDirectory.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    [{opt.group}] {opt.name} ({opt.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Recipient Email(s) * (comma-separated for up to 10 recipients)
              </label>
              <input
                type="text"
                required
                value={recipientEmails}
                onChange={(e) => setRecipientEmails(e.target.value)}
                placeholder="parent@example.com, student@example.com"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Recipient Greeting Name
              </label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Br. Ahmed / Sr. Fatima"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Student Name (Optional Summary Row)
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g., Maryam Ahmed"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Email Subject *
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Banner Headline
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Program / Subject
              </label>
              <input
                type="text"
                value={courseOrTopic}
                onChange={(e) => setCourseOrTopic(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Date / Timing
              </label>
              <input
                type="text"
                value={scheduleOrDate}
                onChange={(e) => setScheduleOrDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Amount / Status / Reference Highlight
              </label>
              <input
                type="text"
                value={amountOrRef}
                onChange={(e) => setAmountOrRef(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Message Body *
              </label>
              <textarea
                rows={5}
                required
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white leading-relaxed"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Coordinator Guidance Callout (Optional Gold Box)
              </label>
              <textarea
                rows={2}
                value={highlightNote}
                onChange={(e) => setHighlightNote(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Action Button Label
              </label>
              <input
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1">
                Action Button Path or https:// Link
              </label>
              <input
                type="text"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="/portal"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--foreground)] cursor-pointer">
            <input
              type="checkbox"
              checked={includeWhatsappButton}
              onChange={(e) => setIncludeWhatsappButton(e.target.checked)}
              className="w-4 h-4 accent-[var(--primary)]"
            />
            <span>Include "WhatsApp Support" button beside main action button</span>
          </label>

          {sendFeedback && (
            <div
              className={`p-3 rounded-lg border text-xs sm:text-sm font-medium ${
                sendFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {sendFeedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={isSending}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl cursor-pointer"
          >
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isSending ? 'Sending Branded Email...' : 'Send Professional Email Now'}</span>
          </button>
        </form>

        {/* Live Branded Email Preview */}
        <div className="xl:col-span-6 rounded-xl border border-[var(--border)] bg-[#F6F4EE] p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-3 text-xs text-[var(--muted-foreground)]">
            <span className="font-semibold text-[var(--foreground)]">
              Live Email Preview (What Students &amp; Parents Receive)
            </span>
            <span className="truncate max-w-[260px]">Subject: {subject}</span>
          </div>

          <div className="rounded-2xl border border-[#DFDCD3] bg-white overflow-hidden">
            {/* Email Branded Header */}
            <div className="bg-[#0B3B2E] px-6 py-5 border-b-4 border-[#C28E2B]">
              <div className="flex items-center justify-between gap-3">
                <img
                  src={ACADEMY_LOGO_URL}
                  alt={ACADEMY_BRAND_NAME}
                  referrerPolicy="no-referrer"
                  className="h-9 w-auto bg-white px-2 py-1 rounded-md object-contain"
                />
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
                  {activePreset.headerBadge}
                </span>
              </div>
              {activePreset.arabicGreeting && (
                <p
                  dir="rtl"
                  lang="ar"
                  className="mt-4 font-uthmani text-base text-[#F5D68E] text-right"
                >
                  {activePreset.arabicGreeting}
                </p>
              )}
              <h4 className="mt-1 text-lg sm:text-xl font-bold text-white leading-snug">
                {headline || activePreset.headline}
              </h4>
              <p className="mt-0.5 text-xs text-[#DCE8E3]">{activePreset.subheadline}</p>
            </div>

            {/* Email Body */}
            <div className="p-6 text-sm text-[#22332B] space-y-3.5 leading-relaxed">
              <p>
                Assalamu Alaikum <strong>{recipientName || 'Respected Parent / Student'}</strong>,
              </p>

              {previewParagraphs.map((para, idx) => (
                <p key={idx} className="whitespace-pre-line">
                  {para}
                </p>
              ))}

              {/* Summary Table */}
              {(studentName.trim() ||
                courseOrTopic.trim() ||
                scheduleOrDate.trim() ||
                amountOrRef.trim()) && (
                <div className="rounded-xl border border-[#DFDCD3] bg-[#F8FAF8] overflow-hidden">
                  <div className="px-4 py-2 bg-[#EEF3EF] border-b border-[#DFDCD3] text-[11px] font-bold uppercase tracking-wider text-[#0B3B2E]">
                    Official Details
                  </div>
                  <div className="divide-y divide-[#EAEDE8] text-xs">
                    {studentName.trim() && (
                      <div className="px-4 py-2.5 flex justify-between gap-4">
                        <span className="text-[#52645B] font-semibold">Student Name</span>
                        <span className="font-semibold text-right">{studentName}</span>
                      </div>
                    )}
                    {courseOrTopic.trim() && (
                      <div className="px-4 py-2.5 flex justify-between gap-4">
                        <span className="text-[#52645B] font-semibold">Program / Subject</span>
                        <span className="font-semibold text-right">{courseOrTopic}</span>
                      </div>
                    )}
                    {scheduleOrDate.trim() && (
                      <div className="px-4 py-2.5 flex justify-between gap-4">
                        <span className="text-[#52645B] font-semibold">Date / Timing</span>
                        <span className="font-semibold text-right">{scheduleOrDate}</span>
                      </div>
                    )}
                    {amountOrRef.trim() && (
                      <div className="px-4 py-2.5 flex justify-between gap-4">
                        <span className="text-[#52645B] font-semibold">Status / Reference</span>
                        <span className="font-bold text-[#0B3B2E] text-right">
                          {amountOrRef}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {highlightNote.trim() && (
                <div className="rounded-lg border border-[#EBD7A7] bg-[#FFFDF7] px-4 py-3 text-xs text-[#4B3B16]">
                  <strong className="block text-[#8C6218] mb-0.5">Coordinator Guidance</strong>
                  <span className="whitespace-pre-line">{highlightNote}</span>
                </div>
              )}

              {(ctaLabel.trim() || includeWhatsappButton) && (
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {ctaLabel.trim() && (
                    <span className="inline-block px-4 py-2.5 rounded-lg bg-[#0B3B2E] text-white text-xs font-bold">
                      {ctaLabel}
                    </span>
                  )}
                  {includeWhatsappButton && (
                    <span className="inline-block px-4 py-2.5 rounded-lg bg-[#FFF9E8] border border-[#C28E2B] text-[#8C6218] text-xs font-bold">
                      WhatsApp Support
                    </span>
                  )}
                </div>
              )}

              <p className="pt-2 text-xs text-[#0B3B2E] font-semibold">
                JazakAllahu Khayran,
                <br />
                <span className="text-[#465950] font-normal">{activePreset.closingTeam}</span>
              </p>
            </div>

            {/* Email Footer */}
            <div className="bg-[#08261E] px-6 py-3.5 text-[11px] text-[#CFE0DA] leading-relaxed">
              <strong className="text-[#F5D68E]">{ACADEMY_BRAND_NAME}</strong> · Dedicated 1-on-1
              Online Quran &amp; Arabic Education
              <br />
              Support Reply-To: {ownerEmail || 'info@myquranschool.com'}
            </div>
          </div>
        </div>
      </div>

      {/* Sent Email Dispatch Log */}
      <section className="rounded-xl border border-[var(--border)] bg-white p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-bold text-[var(--foreground)]">
            Recent Dispatched Template Emails
          </h3>
          <span className="text-xs text-[var(--muted-foreground)] tabular-nums">
            {sentEmailLogs.length} logged
          </span>
        </div>

        {sentEmailLogs.length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)] py-4">
            No custom template emails have been sent yet. Compose and send a message above to track delivery history here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--muted-foreground)]">
                  <th className="py-2 pr-4">Date &amp; Time</th>
                  <th className="py-2 pr-4">Template</th>
                  <th className="py-2 pr-4">Recipient</th>
                  <th className="py-2 pr-4">Subject</th>
                  <th className="py-2 text-right">Via</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-xs">
                {sentEmailLogs.slice(0, 30).map((log) => (
                  <tr key={log.id} className="hover:bg-[#FAF7EF]/70">
                    <td className="py-2.5 pr-4 whitespace-nowrap tabular-nums text-[var(--muted-foreground)]">
                      {new Date(log.sentAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold text-[var(--primary)] whitespace-nowrap">
                      {log.templateName}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className="font-medium text-[var(--foreground)]">
                        {log.recipientName}
                      </span>{' '}
                      <span className="text-[var(--muted-foreground)]">
                        ({log.recipientEmail})
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-[var(--foreground)] max-w-xs truncate">
                      {log.subject}
                    </td>
                    <td className="py-2.5 text-right font-semibold uppercase text-emerald-700 whitespace-nowrap">
                      {log.provider}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
