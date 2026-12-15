import { Award, Mail, Printer, Send, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { AdminPortalUser, CertificateRecord } from '../../server/store';
import { COURSES } from '../data/academyData';
import { ACADEMY_BRAND_NAME, ACADEMY_LOGO_URL, type SelfPacedCourse } from '../data/catalogData';
import type { InteractiveCourse } from '../data/interactiveCoursesData';
import { buildCertificatePrintHtml, printHtmlDocument } from '../utils/printDocument';
import { SearchableSelect } from './SearchableSelect';

interface AdminCertificatesPanelProps {
  token: string;
  students: AdminPortalUser[];
  certificates: CertificateRecord[];
  selfPacedCourses: SelfPacedCourse[];
  interactiveCourses: InteractiveCourse[];
  onRefreshDashboard: () => Promise<void>;
  onStatusMessage: (msg: string) => void;
}

export default function AdminCertificatesPanel({
  token,
  students,
  certificates,
  selfPacedCourses,
  interactiveCourses,
  onRefreshDashboard,
  onStatusMessage,
}: AdminCertificatesPanelProps) {
  const [studentId, setStudentId] = useState(students[0]?.id || '');
  const [customStudentName, setCustomStudentName] = useState('');
  const [courseTitle, setCourseTitle] = useState(
    COURSES[0]?.title || 'Quran Reading with Tajweed'
  );
  const [categoryLabel, setCategoryLabel] = useState('Certificate of Completion');
  const [gradeLabel, setGradeLabel] = useState('Mumtaz · With Distinction');
  const [completionDate, setCompletionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [issuedByName, setIssuedByName] = useState(
    'Muhammad Usman · Principal, Alfurqan Academy'
  );
  const [remarks, setRemarks] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);

  const courseSuggestions = [
    ...COURSES.map((c) => c.title),
    ...interactiveCourses.map((c) => c.title),
    ...selfPacedCourses.map((c) => c.title),
  ];

  const handleGenerateCertificate = async (e: FormEvent, sendEmail: boolean) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/certificates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentId,
          studentName: customStudentName.trim() || undefined,
          courseTitle,
          categoryLabel,
          gradeLabel,
          completionDate,
          issuedByName,
          remarks,
          sendEmail,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        certificate?: CertificateRecord;
        emailSent?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.certificate) {
        onStatusMessage(data.error || 'Could not generate certificate.');
        return;
      }
      setPreviewCert(data.certificate);
      setRemarks('');
      await onRefreshDashboard();
      onStatusMessage(
        sendEmail && data.emailSent
          ? `Certificate ${data.certificate.serialNumber} generated & emailed cleanly.`
          : `Certificate ${data.certificate.serialNumber} generated and saved to Student Portal.`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleEmailCertificate = async (certId: string) => {
    const res = await fetch(
      `/api/admin/certificates/${encodeURIComponent(certId)}/email`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      }
    );
    const data = (await res.json()) as {
      ok?: boolean;
      emailSent?: boolean;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      onStatusMessage(data.error || 'Could not email certificate.');
      return;
    }
    await onRefreshDashboard();
    onStatusMessage(
      data.emailSent
        ? 'Certificate dispatched to student/parent email.'
        : 'SMTP not configured; certificate stays available inside Student & Parent Portal.'
    );
  };

  const handleDeleteCertificate = async (certId: string) => {
    const res = await fetch(`/api/admin/certificates/${encodeURIComponent(certId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      onStatusMessage(data.error || 'Could not delete certificate.');
      return;
    }
    if (previewCert?.id === certId) setPreviewCert(null);
    await onRefreshDashboard();
    onStatusMessage('Certificate deleted.');
  };

  return (
    <div className="space-y-6">
      {/* Ornate Printable Certificate Preview Modal */}
      {previewCert && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Certificate Preview"
        >
          <div className="w-full max-w-4xl rounded-2xl bg-white border border-[var(--border)] shadow-2xl overflow-hidden my-auto">
            <div className="no-print bg-[#F8FAFC] border-b border-[var(--border)] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--primary)]">
                Official Certificate · {previewCert.serialNumber}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    printHtmlDocument({
                      title: `Certificate_${previewCert.serialNumber}`,
                      html: buildCertificatePrintHtml(previewCert),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewCert(null)}
                  className="w-8 h-8 rounded-lg border border-[var(--border)] bg-white flex items-center justify-center cursor-pointer"
                  aria-label="Close certificate preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="print-document-root p-6 sm:p-10 bg-[#FFFDF7]">
              <div className="border-[6px] border-double border-[#C28E2B] rounded-2xl p-6 sm:p-10 bg-white text-center space-y-6 relative overflow-hidden">
                <div className="flex flex-col items-center gap-2">
                  <img
                    src={ACADEMY_LOGO_URL}
                    alt={ACADEMY_BRAND_NAME}
                    className="h-14 w-auto object-contain"
                  />
                  <p
                    lang="ar"
                    dir="rtl"
                    className="font-uthmani text-xl text-[#8C6218]"
                  >
                    بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                  </p>
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#0B3B2E]">
                    {ACADEMY_BRAND_NAME}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B3B2E] tracking-tight">
                    {previewCert.categoryLabel}
                  </h2>
                </div>

                <div className="space-y-2 py-2">
                  <p className="text-xs uppercase tracking-widest text-[#6B7280] font-semibold">
                    This is proudly presented to
                  </p>
                  <p className="text-3xl sm:text-4xl font-extrabold text-[#0B3B2E] font-serif">
                    {previewCert.studentName}
                  </p>
                  <p className="text-sm sm:text-base text-[#374151] max-w-xl mx-auto leading-relaxed pt-1">
                    In recognition of dedication, discipline, and successful completion of
                  </p>
                  <p className="text-lg sm:text-xl font-bold text-[#8C6218]">
                    {previewCert.courseTitle}
                  </p>
                </div>

                <div className="inline-flex flex-wrap items-center justify-center gap-3 px-5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#C28E2B]/40 text-xs sm:text-sm font-bold text-[#0B3B2E]">
                  <span>Honors / Grade: {previewCert.gradeLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Date: {previewCert.completionDate}</span>
                </div>

                {previewCert.remarks && (
                  <p className="text-xs sm:text-sm italic text-[#4B5563] max-w-lg mx-auto">
                    “{previewCert.remarks}”
                  </p>
                )}

                <div className="pt-6 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-3 gap-4 items-end text-xs">
                  <div className="sm:text-left">
                    <p className="font-bold text-[#0B3B2E] tabular-nums">
                      {previewCert.serialNumber}
                    </p>
                    <p className="text-[#6B7280]">Official Verification ID</p>
                  </div>

                  <div className="flex justify-center">
                    <div className="w-16 h-16 rounded-full border-2 border-[#C28E2B] bg-[#FFF5DF] flex flex-col items-center justify-center text-[#8C6218]">
                      <Award className="w-6 h-6" />
                      <span className="text-[9px] font-extrabold uppercase">Verified</span>
                    </div>
                  </div>

                  <div className="sm:text-right">
                    <p className="font-bold text-[#0B3B2E]">{previewCert.issuedByName}</p>
                    <p className="text-[#6B7280]">Authorized Academy Signature</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Composer */}
        <form
          onSubmit={(e) => handleGenerateCertificate(e, false)}
          className="lg:col-span-5 rounded-2xl border border-[#C28E2B]/40 bg-white p-6 space-y-4"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
              Course Completion &amp; Excellence Awards
            </p>
            <h2 className="text-lg font-bold text-[var(--foreground)]">
              Certificate Generator
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Select Student</label>
            <SearchableSelect
              ariaLabel="Select Student"
              value={studentId}
              onChange={setStudentId}
              searchPlaceholder="Search student by name or course..."
              options={[
                { value: '', label: '-- Enter Custom Student Name Below --' },
                ...students.map((st) => ({
                  value: st.id,
                  label: st.fullName,
                  sublabel: st.courseTitle || 'Student',
                  keywords: `${st.email || ''} ${st.courseTitle || ''}`,
                })),
              ]}
            />
          </div>

          {!studentId && (
            <div>
              <label className="block text-xs font-semibold mb-1">Student Full Name</label>
              <input
                type="text"
                required={!studentId}
                value={customStudentName}
                onChange={(e) => setCustomStudentName(e.target.value)}
                placeholder="Enter student's full name"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-semibold">Course / Program Completed</label>
            <SearchableSelect
              ariaLabel="Course / Program Completed"
              value={courseSuggestions.includes(courseTitle) ? courseTitle : '__custom__'}
              onChange={(val) => {
                if (val === '__custom__') {
                  if (courseSuggestions.includes(courseTitle)) setCourseTitle('');
                } else {
                  setCourseTitle(val);
                }
              }}
              searchPlaceholder="Search catalog course..."
              options={[
                ...Array.from(new Set(courseSuggestions)).map((title) => ({
                  value: title,
                  label: title,
                })),
                { value: '__custom__', label: 'Other / Custom Course Title...' },
              ]}
            />
            {(!courseSuggestions.includes(courseTitle) || courseTitle === '') && (
              <input
                type="text"
                required
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="Type custom course or program title"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Certificate Title</label>
              <SearchableSelect
                ariaLabel="Certificate Title"
                value={categoryLabel}
                onChange={setCategoryLabel}
                searchPlaceholder="Search certificate title..."
                options={[
                  { value: 'Certificate of Completion', label: 'Certificate of Completion' },
                  { value: 'Certificate of Achievement', label: 'Certificate of Achievement' },
                  { value: 'Certificate of Tajweed Excellence', label: 'Certificate of Tajweed Excellence' },
                  { value: 'Hifz Milestone Award', label: 'Hifz Milestone Award' },
                  { value: 'Spoken Arabic Mastery Certificate', label: 'Spoken Arabic Mastery' },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Grade / Distinction</label>
              <input
                type="text"
                required
                value={gradeLabel}
                onChange={(e) => setGradeLabel(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Completion Date</label>
              <input
                type="date"
                required
                value={completionDate}
                onChange={(e) => setCompletionDate(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Issued By</label>
              <input
                type="text"
                required
                value={issuedByName}
                onChange={(e) => setIssuedByName(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Optional Citation / Remarks
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g., Awarded for fluent recitation and consistent attendance."
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-60 rounded-xl cursor-pointer"
            >
              <Award className="w-4 h-4 text-[#F5D68E]" />
              <span>{isSaving ? 'Generating...' : 'Generate & Preview'}</span>
            </button>
            <button
              type="button"
              disabled={isSaving || !studentId}
              onClick={(e) => handleGenerateCertificate(e, true)}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] disabled:opacity-50 rounded-xl cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Generate &amp; Email</span>
            </button>
          </div>
        </form>

        {/* Archive List */}
        <div className="lg:col-span-7 rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold text-[var(--foreground)]">
            Issued Certificates ({certificates.length})
          </h2>

          {certificates.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">
              No certificates issued yet. Create one on the left to preview, print PDF, or send
              to a student&apos;s portal.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {certificates.map((cert) => (
                <div
                  key={cert.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#8C6218] tabular-nums">
                        {cert.serialNumber}
                      </span>
                      <span className="text-[var(--muted-foreground)]">
                        · {cert.completionDate} · {cert.gradeLabel}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[var(--foreground)] mt-0.5">
                      {cert.studentName} — {cert.courseTitle}
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {cert.categoryLabel}
                      {cert.emailedAt
                        ? ` · Emailed ${new Date(cert.emailedAt).toLocaleDateString()}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewCert(cert)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[var(--primary)] rounded-lg cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>View / PDF</span>
                    </button>
                    {cert.studentId !== 'custom' && (
                      <button
                        type="button"
                        onClick={() => handleEmailCertificate(cert.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#08261E] bg-[#F5D68E] rounded-lg cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Email</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteCertificate(cert.id)}
                      className="p-1.5 text-red-700 border border-red-200 rounded-lg cursor-pointer"
                      aria-label={`Delete ${cert.serialNumber}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
