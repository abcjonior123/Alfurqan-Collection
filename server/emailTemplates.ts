import { ACADEMY_BRAND_NAME, ACADEMY_LOGO_URL } from '../src/data/catalogData.ts';
import {
  ACADEMY_EMAIL_TEMPLATE_PRESETS,
  type EmailTemplateId,
} from '../src/data/emailTemplatePresets.ts';

export interface EmailSummaryRow {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface BrandedAcademyEmailInput {
  headerBadge?: string;
  arabicGreeting?: string;
  headline: string;
  subheadline?: string;
  recipientName: string;
  paragraphs: string[];
  summaryTitle?: string;
  summaryRows?: EmailSummaryRow[];
  calloutTitle?: string;
  calloutBody?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  whatsappUrl?: string;
  closingSalutation?: string;
  closingTeam?: string;
  replyToEmail?: string;
  websiteUrl?: string;
  referenceTag?: string;
  preheader?: string;
}

export function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeEmailHttpUrl(rawUrl: string | undefined, fallback: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/')) {
    const cleanBase = fallback.replace(/\/$/, '');
    return `${cleanBase}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fall through to safe fallback
  }
  return fallback;
}

export function buildBrandedAcademyEmail(input: BrandedAcademyEmailInput): {
  html: string;
  text: string;
} {
  const siteBase = sanitizeEmailHttpUrl(input.websiteUrl, 'https://myquranschool.com');
  const replyTo = (input.replyToEmail || 'info@myquranschool.com').trim();
  const safeBrand = escapeEmailHtml(ACADEMY_BRAND_NAME);
  const safeBadge = escapeEmailHtml(input.headerBadge || 'Official Academy Notice');
  const safeRefTag = input.referenceTag ? escapeEmailHtml(input.referenceTag) : '';
  const safeHeadline = escapeEmailHtml(input.headline);
  const safeSubheadline = input.subheadline ? escapeEmailHtml(input.subheadline) : '';
  const safeRecipient = escapeEmailHtml(input.recipientName || 'Valued Member');
  const safeArabicGreeting = input.arabicGreeting ? escapeEmailHtml(input.arabicGreeting) : '';
  const safeClosingSalutation = escapeEmailHtml(
    input.closingSalutation || 'JazakAllahu Khayran,'
  );
  const safeClosingTeam = escapeEmailHtml(
    input.closingTeam || `${ACADEMY_BRAND_NAME} Team`
  );

  const cleanParagraphs = input.paragraphs
    .map((p) => p.trim())
    .filter(Boolean);

  const paragraphsHtml = cleanParagraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px 0;color:#22332B;font-size:14px;line-height:1.7;">${escapeEmailHtml(p).replace(/\n/g, '<br/>')}</p>`
    )
    .join('\n');

  const summaryRows = (input.summaryRows || []).filter(
    (r) => r.label.trim() && r.value.trim()
  );

  const summaryHtml =
    summaryRows.length > 0
      ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0 20px 0;background-color:#F8FAF8;border:1px solid #DFDCD3;border-radius:12px;overflow:hidden;">
        <tr>
          <td colspan="2" style="padding:12px 18px;background-color:#EEF3EF;border-bottom:1px solid #DFDCD3;font-size:11px;font-weight:700;color:#0B3B2E;letter-spacing:0.6px;text-transform:uppercase;">
            ${escapeEmailHtml(input.summaryTitle || 'Summary & Key Details')}
          </td>
        </tr>
        ${summaryRows
          .map(
            (row, idx) => `
          <tr>
            <td style="padding:10px 18px;font-size:13px;color:#52645B;font-weight:600;width:38%;vertical-align:top;${
              idx < summaryRows.length - 1 ? 'border-bottom:1px solid #EAEDE8;' : ''
            }">${escapeEmailHtml(row.label)}</td>
            <td style="padding:10px 18px;font-size:13px;font-weight:${
              row.highlight ? '700' : '600'
            };color:${row.highlight ? '#0B3B2E' : '#1B2A23'};vertical-align:top;${
              idx < summaryRows.length - 1 ? 'border-bottom:1px solid #EAEDE8;' : ''
            }">${escapeEmailHtml(row.value)}</td>
          </tr>`
          )
          .join('')}
      </table>`
      : '';

  const calloutHtml =
    input.calloutBody && input.calloutBody.trim()
      ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px 0;background-color:#FFFDF7;border:1px solid #EBD7A7;border-radius:10px;">
        <tr>
          <td style="padding:14px 18px;font-size:13px;line-height:1.6;color:#4B3B16;">
            <strong style="color:#8C6218;display:block;margin-bottom:4px;">${escapeEmailHtml(
              input.calloutTitle || 'Important Note'
            )}</strong>
            ${escapeEmailHtml(input.calloutBody.trim()).replace(/\n/g, '<br/>')}
          </td>
        </tr>
      </table>`
      : '';

  const safeCtaUrl = input.ctaLabel?.trim()
    ? escapeEmailHtml(sanitizeEmailHttpUrl(input.ctaUrl, siteBase))
    : '';
  const safeWaUrl = input.whatsappUrl?.trim()
    ? escapeEmailHtml(sanitizeEmailHttpUrl(input.whatsappUrl, ''))
    : '';

  const buttonsHtml =
    safeCtaUrl || safeWaUrl
      ? `
      <table role="presentation" cellspacing="0" cellpadding="0" style="margin:6px 0 22px 0;">
        <tr>
          ${
            safeCtaUrl && input.ctaLabel
              ? `<td style="border-radius:8px;background-color:#0B3B2E;">
                  <a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;color:#FFFFFF;font-size:13px;font-weight:700;text-decoration:none;border-radius:8px;">
                    ${escapeEmailHtml(input.ctaLabel.trim())}
                  </a>
                </td>`
              : ''
          }
          ${safeCtaUrl && safeWaUrl ? '<td style="width:10px;"></td>' : ''}
          ${
            safeWaUrl
              ? `<td style="border-radius:8px;background-color:#FFF9E8;border:1px solid #C28E2B;">
                  <a href="${safeWaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:11px 18px;color:#8C6218;font-size:13px;font-weight:700;text-decoration:none;border-radius:8px;">
                    WhatsApp Support
                  </a>
                </td>`
              : ''
          }
        </tr>
      </table>`
      : '';

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeHeadline}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F6F4EE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111D18;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${escapeEmailHtml(
      input.preheader || input.subheadline || input.headline
    )}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 14px;background-color:#F6F4EE;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #DFDCD3;">
            <tr>
              <td style="background-color:#0B3B2E;padding:24px 28px;border-bottom:4px solid #C28E2B;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="vertical-align:middle;">
                      <img src="${escapeEmailHtml(ACADEMY_LOGO_URL)}" alt="${safeBrand}" style="height:42px;width:auto;display:block;border-radius:6px;background:#FFFFFF;padding:4px 8px;" />
                    </td>
                    <td align="right" style="vertical-align:middle;color:#F5D68E;font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;">
                      ${safeBadge}${safeRefTag ? `<br/><span style="color:#E2ECE8;font-weight:600;text-transform:none;">${safeRefTag}</span>` : ''}
                    </td>
                  </tr>
                </table>
                ${
                  safeArabicGreeting
                    ? `<p dir="rtl" lang="ar" style="margin:18px 0 6px 0;color:#F5D68E;font-size:17px;line-height:1.5;font-weight:600;">${safeArabicGreeting}</p>`
                    : ''
                }
                <h1 style="margin:${safeArabicGreeting ? '4px' : '18px'} 0 6px 0;color:#FFFFFF;font-size:22px;line-height:1.3;font-weight:700;">
                  ${safeHeadline}
                </h1>
                ${
                  safeSubheadline
                    ? `<p style="margin:0;color:#DCE8E3;font-size:13px;line-height:1.5;">${safeSubheadline}</p>`
                    : ''
                }
              </td>
            </tr>
            <tr>
              <td style="padding:28px;font-size:14px;line-height:1.7;color:#22332B;">
                <p style="margin:0 0 14px 0;">Assalamu Alaikum <strong>${safeRecipient}</strong>,</p>
                ${paragraphsHtml}
                ${summaryHtml}
                ${calloutHtml}
                ${buttonsHtml}
                <p style="margin:10px 0 0 0;font-size:13px;line-height:1.6;color:#0B3B2E;font-weight:600;">
                  ${safeClosingSalutation}<br/>
                  <span style="color:#465950;font-weight:500;">${safeClosingTeam}</span>
                </p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#08261E;padding:18px 28px;color:#CFE0DA;font-size:12px;line-height:1.6;">
                <strong style="color:#F5D68E;">${safeBrand}</strong> · Dedicated 1-on-1 Online Quran &amp; Arabic Education<br/>
                Website: <a href="${escapeEmailHtml(siteBase)}" style="color:#F5D68E;text-decoration:none;">${escapeEmailHtml(siteBase.replace(/^https?:\/\//, ''))}</a> · Reply Support: ${escapeEmailHtml(replyTo)}<br/>
                <span style="color:#9CB8AE;font-size:11px;">Transactional academy communication regarding your classes, enrollment, billing, or portal account.</span>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const textLines: string[] = [
    input.arabicGreeting || '',
    `${ACADEMY_BRAND_NAME} — ${input.headline}`,
    '--------------------------------------------------',
    `Assalamu Alaikum ${input.recipientName || 'Valued Member'},`,
    '',
    ...cleanParagraphs,
  ].filter((l, idx) => l !== '' || idx === 4);

  if (summaryRows.length > 0) {
    textLines.push('', input.summaryTitle || 'Summary & Key Details:');
    for (const row of summaryRows) {
      textLines.push(`- ${row.label}: ${row.value}`);
    }
  }
  if (input.calloutBody?.trim()) {
    textLines.push('', `${input.calloutTitle || 'Important Note'}: ${input.calloutBody.trim()}`);
  }
  if (safeCtaUrl && input.ctaLabel) {
    textLines.push('', `${input.ctaLabel.trim()}: ${sanitizeEmailHttpUrl(input.ctaUrl, siteBase)}`);
  }
  if (safeWaUrl) {
    textLines.push(`WhatsApp Support: ${sanitizeEmailHttpUrl(input.whatsappUrl, '')}`);
  }
  textLines.push(
    '',
    input.closingSalutation || 'JazakAllahu Khayran,',
    input.closingTeam || `${ACADEMY_BRAND_NAME} Team`,
    `${siteBase} · ${replyTo}`
  );

  return { html, text: textLines.join('\n') };
}

export interface ComposeTemplatePayload {
  templateId: EmailTemplateId;
  recipientName: string;
  studentName?: string;
  subject: string;
  headline?: string;
  courseOrTopic?: string;
  scheduleOrDate?: string;
  amountOrRef?: string;
  bodyText: string;
  highlightNote?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  siteBaseUrl: string;
  replyToEmail: string;
  whatsappSupportUrl?: string;
}

export function renderAcademyTemplateEmail(payload: ComposeTemplatePayload): {
  subject: string;
  html: string;
  text: string;
  presetName: string;
} {
  const preset =
    ACADEMY_EMAIL_TEMPLATE_PRESETS.find((t) => t.id === payload.templateId) ||
    ACADEMY_EMAIL_TEMPLATE_PRESETS[ACADEMY_EMAIL_TEMPLATE_PRESETS.length - 1];

  const paragraphs = payload.bodyText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const summaryRows: EmailSummaryRow[] = [];
  if (payload.studentName?.trim()) {
    summaryRows.push({ label: 'Student Name', value: payload.studentName.trim() });
  }
  if (payload.courseOrTopic?.trim()) {
    summaryRows.push({ label: 'Program / Subject', value: payload.courseOrTopic.trim() });
  }
  if (payload.scheduleOrDate?.trim()) {
    summaryRows.push({ label: 'Date / Timing', value: payload.scheduleOrDate.trim() });
  }
  if (payload.amountOrRef?.trim()) {
    summaryRows.push({
      label: 'Status / Reference',
      value: payload.amountOrRef.trim(),
      highlight: true,
    });
  }

  const finalCtaUrl = payload.ctaUrl?.trim()
    ? payload.ctaUrl.trim()
    : preset.defaultCtaPath;

  const rendered = buildBrandedAcademyEmail({
    headerBadge: preset.headerBadge,
    arabicGreeting: preset.arabicGreeting,
    headline: payload.headline?.trim() || preset.headline,
    subheadline: preset.subheadline,
    recipientName: payload.recipientName.trim() || 'Respected Parent / Student',
    paragraphs: paragraphs.length > 0 ? paragraphs : [preset.defaultOpeningBody],
    summaryTitle: 'Official Details',
    summaryRows,
    calloutTitle: 'Coordinator Guidance',
    calloutBody: payload.highlightNote?.trim() || '',
    ctaLabel: payload.ctaLabel?.trim() || preset.defaultCtaLabel,
    ctaUrl: finalCtaUrl,
    whatsappUrl: payload.whatsappSupportUrl,
    closingSalutation: 'JazakAllahu Khayran,',
    closingTeam: preset.closingTeam,
    replyToEmail: payload.replyToEmail,
    websiteUrl: payload.siteBaseUrl,
  });

  return {
    subject: payload.subject.trim() || preset.defaultSubject,
    html: rendered.html,
    text: rendered.text,
    presetName: preset.name,
  };
}
