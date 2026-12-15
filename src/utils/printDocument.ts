import type {
  CertificateRecord,
  InvoiceRecord,
  LiveClassAiReportRecord,
  ProgressReportRecord,
} from '../../server/store';
import { ACADEMY_BRAND_NAME, ACADEMY_LOGO_URL } from '../data/catalogData';

import {
  convertUsdToCurrency,
  formatCurrencyAmount,
} from '../data/worldCurrencies';

function esc(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatSingleMoney(
  amountUsd: number,
  amountLocal: number | undefined,
  currencyCode?: string
): string {
  const cur = (currencyCode || 'USD').toUpperCase();
  if (cur === 'USD') {
    return formatCurrencyAmount(amountUsd, 'USD');
  }
  const resolvedLocal =
    typeof amountLocal === 'number' && !Number.isNaN(amountLocal)
      ? amountLocal
      : convertUsdToCurrency(amountUsd, cur);
  return formatCurrencyAmount(resolvedLocal, cur);
}

export function printHtmlDocument({
  title,
  html,
  landscape = false,
}: {
  title: string;
  html: string;
  landscape?: boolean;
}): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;

  const fullDoc = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <style>
    @page {
      size: ${landscape ? 'landscape' : 'portrait'};
      margin: 12mm;
    }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif; color: #0f241e; background: #ffffff; }
    .no-print { display: none !important; }
  </style>
</head>
<body>${html}</body>
</html>`;

  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (frameDoc && iframe.contentWindow) {
      frameDoc.open();
      frameDoc.write(fullDoc);
      frameDoc.close();
      const triggerPrint = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          window.print();
        } finally {
          window.setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          }, 1500);
        }
      };
      window.setTimeout(triggerPrint, 280);
      return true;
    }
  } catch {
    // Fallback to DOM print if iframe blocked
  }

  window.print();
  return false;
}

export function buildInvoicePrintHtml(invoice: InvoiceRecord): string {
  const isPaid = invoice.status === 'Paid';
  const cur = (invoice.currency || 'USD').toUpperCase();
  const baseAmtDisplay = formatSingleMoney(invoice.amountUsd, invoice.amountLocal, cur);
  const finalAmtDisplay = formatSingleMoney(
    invoice.finalAmountUsd,
    invoice.finalAmountLocal,
    cur
  );
  const discountUsd = Math.max(0, invoice.amountUsd - invoice.finalAmountUsd);
  const discountLocal =
    cur !== 'USD' &&
    typeof invoice.amountLocal === 'number' &&
    typeof invoice.finalAmountLocal === 'number'
      ? Math.max(0, invoice.amountLocal - invoice.finalAmountLocal)
      : undefined;
  const discountDisplay = formatSingleMoney(discountUsd, discountLocal, cur);
  const hasDonation = typeof invoice.donationAmount === 'number' && invoice.donationAmount > 0;
  const donationDisplay = hasDonation
    ? formatCurrencyAmount(invoice.donationAmount || 0, cur)
    : '';
  const totalWithDonationLocal =
    cur !== 'USD'
      ? (typeof invoice.finalAmountLocal === 'number'
          ? invoice.finalAmountLocal
          : convertUsdToCurrency(invoice.finalAmountUsd, cur)) +
        (invoice.donationAmount || 0)
      : undefined;
  const totalWithDonationUsd = invoice.finalAmountUsd + (invoice.donationAmountUsd || 0);
  const grandTotalDisplay = hasDonation
    ? formatSingleMoney(totalWithDonationUsd, totalWithDonationLocal, cur)
    : finalAmtDisplay;

  const payUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/#invoice/${encodeURIComponent(invoice.id)}`
      : `/#invoice/${encodeURIComponent(invoice.id)}`;

  const rowsHtml =
    invoice.lineItems && invoice.lineItems.length > 0
      ? invoice.lineItems
          .map((li) => {
            const metaNotes: string[] = [];
            if (typeof li.hoursBilled === 'number' && li.hoursBilled > 0) {
              metaNotes.push(`${li.hoursBilled} hrs attended`);
            }
            if (typeof li.attendedCount === 'number') {
              metaNotes.push(
                `${li.attendedCount}${typeof li.scheduledCount === 'number' ? `/${li.scheduledCount}` : ''} classes`
              );
            }
            const amtText = formatSingleMoney(li.amountUsd, li.amountLocal, cur);
            return `
          <tr style="border-bottom:1px solid #E5EAE8;">
            <td style="padding:12px 10px;font-size:13px;font-weight:600;color:#0F241E;">
              ${esc(li.description)}
              ${metaNotes.length > 0 ? `<div style="font-size:11px;color:#4A6B62;font-weight:500;margin-top:2px;">${esc(metaNotes.join(' · '))}</div>` : ''}
            </td>
            <td style="padding:12px 10px;font-size:12px;color:#4A6B62;">${esc(li.period || li.monthKey || invoice.billingMonth)}</td>
            <td style="padding:12px 10px;font-size:13px;font-weight:700;color:#0F241E;text-align:right;font-variant-numeric:tabular-nums;">${esc(amtText)}</td>
          </tr>`;
          })
          .join('')
      : `
          <tr style="border-bottom:1px solid #E5EAE8;">
            <td style="padding:12px 10px;font-size:13px;font-weight:600;color:#0F241E;">
              ${esc(invoice.planOrTitle)}
              ${
                invoice.billingMode === 'hourly' && invoice.billedHours
                  ? `<div style="font-size:11px;color:#4A6B62;font-weight:500;margin-top:2px;">${invoice.billedHours} hrs attended</div>`
                  : ''
              }
            </td>
            <td style="padding:12px 10px;font-size:12px;color:#4A6B62;">${esc(invoice.billingMonth)}</td>
            <td style="padding:12px 10px;font-size:13px;font-weight:700;color:#0F241E;text-align:right;font-variant-numeric:tabular-nums;">${esc(baseAmtDisplay)}</td>
          </tr>`;

  return `
    <div style="max-width:760px;margin:0 auto;border:1px solid #D9E2DF;border-radius:16px;overflow:hidden;background:#FFFFFF;">
      <div style="background:#0B3B2E;color:#FFFFFF;padding:24px 28px;border-bottom:4px solid #C28E2B;display:flex;justify-content:space-between;align-items:center;gap:16px;">
        <div style="display:flex;align-items:center;gap:14px;">
          <img src="${esc(ACADEMY_LOGO_URL)}" alt="${esc(ACADEMY_BRAND_NAME)}" style="height:44px;background:#FFFFFF;padding:5px 9px;border-radius:8px;object-fit:contain;" />
          <div>
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#F5D68E;font-weight:700;">Official Tuition Invoice</div>
            <div style="font-size:20px;font-weight:800;margin-top:2px;">${esc(ACADEMY_BRAND_NAME)}</div>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:18px;font-weight:800;color:#F5D68E;font-family:monospace;">${esc(invoice.invoiceNumber)}</div>
          <div style="margin-top:4px;display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;background:${isPaid ? '#DCFCE7' : '#FEF3C7'};color:${isPaid ? '#166534' : '#92400E'};">
            ${esc(invoice.status)}
          </div>
        </div>
      </div>

      <div style="padding:26px 28px;">
        <div style="display:flex;justify-content:space-between;gap:20px;margin-bottom:22px;padding-bottom:18px;border-bottom:1px solid #E5EAE8;">
          <div>
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#64748B;font-weight:700;">
              ${invoice.billToSelf ? 'Bill To (Student Self-Pay)' : 'Bill To'}
            </div>
            <div style="font-size:15px;font-weight:800;color:#0F241E;margin-top:4px;">${esc(invoice.recipientName)}</div>
            <div style="font-size:12px;color:#4A6B62;margin-top:2px;">${esc(invoice.recipientEmail)}</div>
            ${invoice.recipientPhone ? `<div style="font-size:12px;color:#4A6B62;">${esc(invoice.recipientPhone)}</div>` : ''}
            <div style="font-size:12px;color:#0B3B2E;font-weight:700;margin-top:6px;">Student: ${esc(invoice.studentName)}</div>
          </div>
          <div style="text-align:right;font-size:12px;color:#4A6B62;line-height:1.7;">
            <div><strong>Issue Date:</strong> ${new Date(invoice.createdAt).toLocaleDateString()}</div>
            <div><strong>Due Date:</strong> <span style="color:#0F241E;font-weight:700;">${esc(invoice.dueDate)}</span></div>
            <div><strong>Billing Period:</strong> ${esc(invoice.billingMonth)}</div>
            ${invoice.paidAt ? `<div style="color:#166534;font-weight:700;"><strong>Paid On:</strong> ${new Date(invoice.paidAt).toLocaleDateString()}</div>` : ''}
          </div>
        </div>

        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
          <thead>
            <tr style="background:#F8FAF8;border-bottom:2px solid #D9E2DF;">
              <th style="padding:10px;text-align:left;font-size:11px;text-transform:uppercase;color:#4A6B62;">Description</th>
              <th style="padding:10px;text-align:left;font-size:11px;text-transform:uppercase;color:#4A6B62;">Month / Period</th>
              <th style="padding:10px;text-align:right;font-size:11px;text-transform:uppercase;color:#4A6B62;">Amount (${esc(cur)})</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div style="max-width:340px;margin-left:auto;background:#FAFBF9;border:1px solid #E5EAE8;border-radius:12px;padding:14px 16px;">
          <div style="display:flex;justify-content:space-between;font-size:12px;color:#4A6B62;margin-bottom:6px;">
            <span>Subtotal</span>
            <span style="font-weight:600;color:#0F241E;">${esc(baseAmtDisplay)}</span>
          </div>
          ${
            invoice.discountPercent > 0
              ? `<div style="display:flex;justify-content:space-between;font-size:12px;color:#047857;margin-bottom:6px;">
                  <span>Discount (${invoice.discountPercent}%)</span>
                  <span style="font-weight:700;">-${esc(discountDisplay)}</span>
                </div>`
              : ''
          }
          ${
            hasDonation
              ? `<div style="display:flex;justify-content:space-between;font-size:12px;color:#8C6218;margin-bottom:6px;">
                  <span>Voluntary Charity / Sadqa Donation</span>
                  <span style="font-weight:700;">+${esc(donationDisplay)}</span>
                </div>`
              : ''
          }
          <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:16px;font-weight:800;color:#0B3B2E;padding-top:8px;border-top:1px solid #D9E2DF;">
            <span>${isPaid ? 'Total Paid' : 'Total Due'}</span>
            <span style="text-align:right;">${esc(grandTotalDisplay)}</span>
          </div>
        </div>

        ${
          invoice.attendanceBilled
            ? `<div style="margin-top:14px;padding:10px 14px;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;font-size:12px;color:#1E3A8A;"><strong>Attendance-Prorated Tuition (${esc(invoice.billingMonth)}):</strong> ${invoice.attendedClassesCount ?? 0} of ${invoice.scheduledClassesCount ?? 0} scheduled classes attended = ${esc(finalAmtDisplay)}.</div>`
            : ''
        }

        ${
          invoice.notes
            ? `<div style="margin-top:14px;padding:12px 14px;background:#FFFDF7;border:1px solid #E8D59C;border-radius:10px;font-size:12px;color:#3F3A2B;"><strong>Notes:</strong> ${esc(invoice.notes)}</div>`
            : ''
        }

        <div style="margin-top:22px;padding-top:14px;border-top:1px solid #E5EAE8;display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#64748B;">
          <span>${esc(ACADEMY_BRAND_NAME)} · Live 1-on-1 Quran &amp; Arabic Education</span>
          <span>Pay Link: ${esc(payUrl)}</span>
        </div>
      </div>
    </div>
  `;
}

export function buildCertificatePrintHtml(cert: CertificateRecord): string {
  return `
    <div style="max-width:960px;margin:0 auto;padding:18px;background:linear-gradient(135deg,#FFFDF7,#FAF4E4);border:6px double #C28E2B;border-radius:18px;position:relative;">
      <div style="border:2px solid #0B3B2E;border-radius:12px;padding:34px 40px;text-align:center;background:#FFFFFF;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
          <img src="${esc(ACADEMY_LOGO_URL)}" alt="${esc(ACADEMY_BRAND_NAME)}" style="height:48px;object-fit:contain;" />
          <div style="text-align:right;font-family:monospace;font-size:11px;color:#8C6218;font-weight:700;">
            SERIAL: ${esc(cert.serialNumber)}
          </div>
        </div>

        <div style="font-size:22px;color:#0B3B2E;font-family:'Noto Naskh Arabic','Amiri',serif;margin-bottom:6px;">
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </div>
        <div style="font-size:12px;font-weight:800;letter-spacing:0.22em;text-transform:uppercase;color:#8C6218;">
          ${esc(ACADEMY_BRAND_NAME)} · Official Academic Honor
        </div>
        <h1 style="margin:10px 0 8px 0;font-size:34px;font-weight:800;color:#0B3B2E;letter-spacing:-0.01em;">
          ${esc(cert.categoryLabel)}
        </h1>

        <p style="margin:16px 0 6px 0;font-size:13px;color:#64748B;text-transform:uppercase;letter-spacing:0.1em;">
          This certificate is proudly conferred upon
        </p>
        <div style="font-size:36px;font-weight:800;color:#0F241E;padding:6px 24px;display:inline-block;border-bottom:2px solid #C28E2B;">
          ${esc(cert.studentName)}
        </div>

        <p style="margin:18px auto 6px auto;font-size:15px;color:#334155;max-width:650px;line-height:1.6;">
          in recognition of dedicated effort, authentic recitation, and successful completion of
        </p>
        <div style="font-size:22px;font-weight:800;color:#0B3B2E;">
          ${esc(cert.courseTitle)}
        </div>
        <div style="margin-top:8px;font-size:14px;font-weight:700;color:#8C6218;">
          Standing: ${esc(cert.gradeLabel)} &nbsp;·&nbsp; Conferred on ${esc(cert.completionDate)}
        </div>

        ${
          cert.remarks
            ? `<p style="margin:14px auto 0 auto;max-width:620px;font-size:13px;font-style:italic;color:#475569;">“${esc(cert.remarks)}”</p>`
            : ''
        }

        <div style="margin-top:34px;padding-top:18px;border-top:1px solid #E5E7EB;display:flex;justify-content:space-between;align-items:flex-end;text-align:left;">
          <div>
            <div style="font-size:14px;font-weight:800;color:#0B3B2E;">${esc(cert.issuedByName)}</div>
            <div style="font-size:11px;color:#64748B;">Authorized Academy Signature</div>
          </div>
          <div style="width:76px;height:76px;border-radius:999px;border:3px solid #C28E2B;background:#FFFBEB;display:flex;align-items:center;justify-content:center;text-align:center;font-size:10px;font-weight:800;color:#8C6218;line-height:1.25;">
            VERIFIED<br/>SEAL
          </div>
          <div style="text-align:right;">
            <div style="font-size:13px;font-weight:700;color:#0F241E;">${esc(cert.completionDate)}</div>
            <div style="font-size:11px;color:#64748B;">Date of Issuance</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function buildProgressReportPrintHtml(
  rep: ProgressReportRecord,
  studentCourse?: string
): string {
  const stars = '★'.repeat(rep.tajweedScore) + '☆'.repeat(Math.max(0, 5 - rep.tajweedScore));
  return `
    <div style="max-width:760px;margin:0 auto;border:1px solid #D9E2DF;border-radius:16px;overflow:hidden;background:#FFFFFF;">
      <div style="background:#0B3B2E;color:#FFFFFF;padding:24px 28px;border-bottom:4px solid #C28E2B;display:flex;justify-content:space-between;align-items:center;">
        <div style="display:flex;align-items:center;gap:14px;">
          <img src="${esc(ACADEMY_LOGO_URL)}" alt="${esc(ACADEMY_BRAND_NAME)}" style="height:42px;background:#FFFFFF;padding:4px 8px;border-radius:8px;object-fit:contain;" />
          <div>
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#F5D68E;font-weight:700;">
              ${esc(rep.periodType === 'weekly' ? 'Weekly' : 'Monthly')} Academic Progress Report
            </div>
            <div style="font-size:20px;font-weight:800;">${esc(ACADEMY_BRAND_NAME)}</div>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:15px;font-weight:700;color:#F5D68E;">${esc(rep.periodLabel)}</div>
          <div style="font-size:11px;color:#D1FAE5;margin-top:2px;">Issued ${new Date(rep.createdAt).toLocaleDateString()}</div>
        </div>
      </div>

      <div style="padding:26px 28px;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;background:#F8FAF8;border:1px solid #E5EAE8;border-radius:12px;padding:16px 18px;margin-bottom:20px;">
          <div>
            <div style="font-size:11px;color:#64748B;font-weight:700;text-transform:uppercase;">Student</div>
            <div style="font-size:16px;font-weight:800;color:#0F241E;margin-top:2px;">${esc(rep.studentName)}</div>
            ${studentCourse ? `<div style="font-size:12px;color:#4A6B62;">Program: ${esc(studentCourse)}</div>` : ''}
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;color:#64748B;font-weight:700;text-transform:uppercase;">Instructor &amp; Rating</div>
            <div style="font-size:14px;font-weight:700;color:#0B3B2E;margin-top:2px;">${esc(rep.teacherName || 'Assigned Faculty')}</div>
            <div style="font-size:15px;color:#C28E2B;font-weight:800;margin-top:2px;">${stars} (${rep.tajweedScore}/5)</div>
          </div>
        </div>

        <div style="margin-bottom:14px;padding:14px 16px;border:1px solid #E5EAE8;border-radius:12px;">
          <div style="font-size:11px;font-weight:800;color:#0B3B2E;text-transform:uppercase;">Attendance Summary</div>
          <div style="font-size:14px;color:#0F241E;margin-top:4px;">${esc(rep.attendanceSummary)}</div>
        </div>

        <div style="margin-bottom:14px;padding:14px 16px;border:1px solid #E5EAE8;border-radius:12px;">
          <div style="font-size:11px;font-weight:800;color:#0B3B2E;text-transform:uppercase;">Sabaq &amp; Curriculum Covered</div>
          <div style="font-size:14px;color:#0F241E;margin-top:4px;white-space:pre-line;">${esc(rep.sabaqCovered)}</div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px;">
          <div style="padding:14px 16px;border:1px solid #D1FAE5;background:#F0FDF4;border-radius:12px;">
            <div style="font-size:11px;font-weight:800;color:#166534;text-transform:uppercase;">Key Strengths</div>
            <div style="font-size:13px;color:#1E293B;margin-top:4px;white-space:pre-line;">${esc(rep.strengths || 'Consistent participation and focus')}</div>
          </div>
          <div style="padding:14px 16px;border:1px solid #FDE68A;background:#FFFBEB;border-radius:12px;">
            <div style="font-size:11px;font-weight:800;color:#92400E;text-transform:uppercase;">Areas for Improvement &amp; Home Practice</div>
            <div style="font-size:13px;color:#1E293B;margin-top:4px;white-space:pre-line;">${esc(rep.areasToImprove || 'Daily 15-minute revision of previous Sabaq')}</div>
          </div>
        </div>

        ${
          rep.remarks
            ? `<div style="padding:14px 16px;border:1px solid #E5EAE8;border-radius:12px;background:#FAFBF9;">
                <div style="font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;">Principal / Teacher Remarks</div>
                <div style="font-size:13px;color:#0F241E;margin-top:4px;white-space:pre-line;">${esc(rep.remarks)}</div>
              </div>`
            : ''
        }

        <div style="margin-top:24px;padding-top:14px;border-top:1px solid #E5EAE8;display:flex;justify-content:space-between;font-size:11px;color:#64748B;">
          <span>Issued by: ${esc(rep.sentBy)}</span>
          <span>${esc(ACADEMY_BRAND_NAME)} · Official Academic Record</span>
        </div>
      </div>
    </div>
  `;
}

export function buildReceiptPrintHtml(params: {
  receiptNo: string;
  studentName: string;
  payerName?: string;
  monthLabel: string;
  amountUsd: number;
  currency?: string;
  amountLocal?: number;
  donationAmount?: number;
  method?: string;
  paidAt?: string;
  referenceNote?: string;
}): string {
  const paidDisplay = formatSingleMoney(
    params.amountUsd,
    params.amountLocal,
    params.currency || 'USD'
  );
  return `
    <div style="max-width:640px;margin:0 auto;border:1px solid #D9E2DF;border-radius:16px;overflow:hidden;background:#FFFFFF;">
      <div style="background:#0B3B2E;color:#FFFFFF;padding:22px 26px;border-bottom:4px solid #C28E2B;display:flex;justify-content:space-between;align-items:center;">
        <div style="display:flex;align-items:center;gap:12px;">
          <img src="${esc(ACADEMY_LOGO_URL)}" alt="${esc(ACADEMY_BRAND_NAME)}" style="height:38px;background:#FFFFFF;padding:4px 8px;border-radius:8px;object-fit:contain;" />
          <div>
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#F5D68E;font-weight:700;">Official Tuition Receipt</div>
            <div style="font-size:18px;font-weight:800;">${esc(ACADEMY_BRAND_NAME)}</div>
          </div>
        </div>
        <div style="text-align:right;font-family:monospace;font-size:14px;color:#F5D68E;font-weight:800;">
          ${esc(params.receiptNo)}
        </div>
      </div>

      <div style="padding:24px 26px;font-size:13px;color:#0F241E;">
        <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #F1F5F9;">
          <span style="color:#64748B;">Student Name</span>
          <strong>${esc(params.studentName)}</strong>
        </div>
        ${
          params.payerName
            ? `<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #F1F5F9;">
                <span style="color:#64748B;">Paid By</span>
                <strong>${esc(params.payerName)}</strong>
              </div>`
            : ''
        }
        <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #F1F5F9;">
          <span style="color:#64748B;">Billing Month / Period</span>
          <strong>${esc(params.monthLabel)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #F1F5F9;">
          <span style="color:#64748B;">Payment Method</span>
          <strong>${esc(params.method || 'PayPal / Portal Payment')}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #F1F5F9;">
          <span style="color:#64748B;">Payment Date</span>
          <strong>${params.paidAt ? new Date(params.paidAt).toLocaleString() : new Date().toLocaleDateString()}</strong>
        </div>
        ${
          params.donationAmount && params.donationAmount > 0
            ? `<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #F1F5F9;color:#8C6218;">
                <span>Voluntary Charity / Sadqa Donation</span>
                <strong>+${esc(formatCurrencyAmount(params.donationAmount, params.currency || 'USD'))}</strong>
              </div>`
            : ''
        }
        <div style="display:flex;justify-content:space-between;padding:14px 16px;margin-top:16px;background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;font-size:16px;font-weight:800;color:#166534;">
          <span>Amount Paid</span>
          <span>${esc(paidDisplay)}</span>
        </div>
        ${
          params.referenceNote
            ? `<div style="margin-top:12px;font-size:12px;color:#475569;"><strong>Reference Note:</strong> ${esc(params.referenceNote)}</div>`
            : ''
        }
        <div style="margin-top:20px;font-size:11px;color:#64748B;text-align:center;">
          Thank you for trusting ${esc(ACADEMY_BRAND_NAME)}. JazakAllahu Khayran.
        </div>
      </div>
    </div>
  `;
}

export function buildLiveClassAiReportPrintHtml(report: LiveClassAiReportRecord): string {
  const renderList = (items: string[], emptyLabel: string) =>
    items.length === 0
      ? `<p style="font-size:12px;color:#64748B;margin:0;">${esc(emptyLabel)}</p>`
      : `<ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.65;color:#1E293B;">${items
          .map((item) => `<li style="margin-bottom:4px;">${esc(item)}</li>`)
          .join('')}</ul>`;

  const tajweedHtml =
    report.arabicAndTajweedNotes.length === 0
      ? ''
      : `
        <div style="margin-bottom:18px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#0B3B2E;font-weight:800;margin-bottom:8px;border-left:4px solid #C28E2B;padding-left:8px;">
            Arabic, Quranic Tilawat &amp; Tajweed Terminology
          </div>
          ${report.arabicAndTajweedNotes
            .map(
              (n) => `
            <div style="background:#FFFDF7;border:1px solid #E5D5A8;border-radius:10px;padding:10px 14px;margin-bottom:8px;">
              <div style="font-size:13px;font-weight:800;color:#0B3B2E;">${esc(n.term)} <span style="font-size:11px;font-weight:600;color:#8C6218;">(${esc(n.category)})</span></div>
              <div style="font-size:12px;color:#1F2937;margin-top:3px;">${esc(n.explanation)}</div>
              ${n.context ? `<div style="font-size:11px;color:#6B7280;margin-top:3px;">Context: ${esc(n.context)}</div>` : ''}
            </div>`
            )
            .join('')}
        </div>`;

  return `
    <div style="max-width:780px;margin:0 auto;border:1px solid #D9E2DF;border-radius:16px;overflow:hidden;background:#FFFFFF;">
      <div style="background:#0B3B2E;color:#FFFFFF;padding:22px 26px;border-bottom:4px solid #C28E2B;display:flex;justify-content:space-between;align-items:center;gap:14px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <img src="${esc(ACADEMY_LOGO_URL)}" alt="${esc(ACADEMY_BRAND_NAME)}" style="height:40px;background:#FFFFFF;padding:4px 8px;border-radius:8px;object-fit:contain;" />
          <div>
            <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.12em;color:#F5D68E;font-weight:700;">Alfurqan Workplace · Automated Live Class Report</div>
            <div style="font-size:18px;font-weight:800;margin-top:2px;">${esc(report.title || report.courseTitle)}</div>
            <div style="font-size:12px;color:#CFE0DA;margin-top:2px;">${esc(ACADEMY_BRAND_NAME)} · ${esc(report.courseTitle)}</div>
          </div>
        </div>
        <div style="text-align:right;font-family:monospace;font-size:11px;color:#F5D68E;">
          ${esc(report.id.toUpperCase())}
        </div>
      </div>

      <div style="padding:22px 26px;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;background:#FAF7EF;border:1px solid #E5D5A8;border-radius:12px;padding:12px 16px;margin-bottom:18px;font-size:12px;">
          <div><strong style="color:#8C6218;">Teacher:</strong> ${esc(report.teacherName)}</div>
          <div><strong style="color:#8C6218;">Student:</strong> ${esc(report.studentName)}</div>
          <div><strong style="color:#8C6218;">Date &amp; Duration:</strong> ${new Date(report.startedAt).toLocaleString()} · ${Math.max(1, report.durationMinutes)} min</div>
          <div><strong style="color:#8C6218;">Languages:</strong> ${esc(report.detectedLanguages.join(', ') || 'Multilingual')}</div>
        </div>

        <div style="background:#F4F8F6;border:1px solid #D3E2DC;border-radius:12px;padding:14px 16px;margin-bottom:18px;">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#0B3B2E;font-weight:800;margin-bottom:5px;">Executive Lesson Summary</div>
          <div style="font-size:13px;line-height:1.65;color:#0F241E;">${esc(report.summary)}</div>
        </div>

        <div style="margin-bottom:16px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#0B3B2E;font-weight:800;margin-bottom:6px;border-left:4px solid #C28E2B;padding-left:8px;">Topics Covered</div>
          ${renderList(report.topicsCovered, 'No topics recorded.')}
        </div>

        <div style="margin-bottom:16px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#0B3B2E;font-weight:800;margin-bottom:6px;border-left:4px solid #C28E2B;padding-left:8px;">What Was Taught &amp; Explanations</div>
          ${renderList(report.teacherExplanations, 'No specific instructional rules noted.')}
        </div>

        ${tajweedHtml}

        <div style="margin-bottom:16px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#0B3B2E;font-weight:800;margin-bottom:6px;border-left:4px solid #C28E2B;padding-left:8px;">Student Participation &amp; Corrections</div>
          ${renderList(report.studentParticipationAndCorrections, 'No specific corrections recorded.')}
        </div>

        <div style="margin-bottom:16px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#0B3B2E;font-weight:800;margin-bottom:6px;border-left:4px solid #C28E2B;padding-left:8px;">Assigned Homework &amp; Practice</div>
          ${renderList(report.homeworkAssigned, 'No specific homework assigned.')}
        </div>

        ${
          report.nextSteps.length > 0
            ? `<div style="margin-bottom:16px;">
                <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#0B3B2E;font-weight:800;margin-bottom:6px;border-left:4px solid #C28E2B;padding-left:8px;">Next Steps Before Next Class</div>
                ${renderList(report.nextSteps, '')}
              </div>`
            : ''
        }

        <div style="margin-top:18px;padding-top:12px;border-top:1px solid #E5EAE8;font-size:11px;color:#64748B;text-align:center;">
          ${esc(ACADEMY_BRAND_NAME)} · Alfurqan Workplace Automated Live Class PDF Report
        </div>
      </div>
    </div>
  `;
}
