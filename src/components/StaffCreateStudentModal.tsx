import { type FormEvent } from 'react';
import { X } from 'lucide-react';
import { COURSES, TUITION_PLANS, type TuitionPlan } from '../data/academyData';
import type { TuitionSettings } from './AdminPortalPage';
import { CountryTimezoneFields, SearchableSelect } from './SearchableSelect';
import {
  WORLD_CURRENCIES,
  convertUsdToCurrency,
  findCurrencyOption,
  inferCurrencyForCountry,
} from '../data/worldCurrencies';
import type { PublicPortalUser } from './PortalPage';

interface StaffCreateStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  token: string | null;
  teachers: PublicPortalUser[];
  coordinators: PublicPortalUser[];
  tuitionSettings?: TuitionSettings;
  studentFullName: string;
  setStudentFullName: (v: string) => void;
  studentEmail: string;
  setStudentEmail: (v: string) => void;
  studentPassword: string;
  setStudentPassword: (v: string) => void;
  studentPhone: string;
  setStudentPhone: (v: string) => void;
  studentCountry: string;
  setStudentCountry: (v: string) => void;
  studentTimezone: string;
  setStudentTimezone: (v: string) => void;
  studentCourseTitle: string;
  setStudentCourseTitle: (v: string) => void;
  studentTeacherId: string;
  setStudentTeacherId: (v: string) => void;
  studentCoordinatorId: string;
  setStudentCoordinatorId: (v: string) => void;
  studentPlanName: string;
  setStudentPlanName: (v: string) => void;
  studentDuration: 30 | 40 | 60;
  setStudentDuration: (v: 30 | 40 | 60) => void;
  studentCurrency: string;
  setStudentCurrency: (v: string) => void;
  studentFeeUsd: number;
  setStudentFeeUsd: (v: number) => void;
  studentFeeLocal: number;
  setStudentFeeLocal: (v: number) => void;
  studentIsAdult: boolean;
  setStudentIsAdult: (v: boolean) => void;
  studentIsFlexibleSchedule?: boolean;
  setStudentIsFlexibleSchedule?: (v: boolean) => void;
  onSuccess: () => Promise<void>;
  onError: (msg: string) => void;
}

export default function StaffCreateStudentModal({
  isOpen,
  onClose,
  token,
  teachers,
  coordinators,
  tuitionSettings,
  studentFullName,
  setStudentFullName,
  studentEmail,
  setStudentEmail,
  studentPassword,
  setStudentPassword,
  studentPhone,
  setStudentPhone,
  studentCountry,
  setStudentCountry,
  studentTimezone,
  setStudentTimezone,
  studentCourseTitle,
  setStudentCourseTitle,
  studentTeacherId,
  setStudentTeacherId,
  studentCoordinatorId,
  setStudentCoordinatorId,
  studentPlanName,
  setStudentPlanName,
  studentDuration,
  setStudentDuration,
  studentCurrency,
  setStudentCurrency,
  studentFeeUsd,
  setStudentFeeUsd,
  studentFeeLocal,
  setStudentFeeLocal,
  studentIsAdult,
  setStudentIsAdult,
  studentIsFlexibleSchedule = false,
  setStudentIsFlexibleSchedule,
  onSuccess,
  onError,
}: StaffCreateStudentModalProps) {
  if (!isOpen) return null;

  const isPayPerHour = studentPlanName === 'Pay Per Hour';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const matchedTeacher = teachers.find((t) => t.id === studentTeacherId);
    const resolvedCoordinatorId =
      studentCoordinatorId || matchedTeacher?.assignedCoordinatorId || undefined;

    try {
      const res = await fetch('/api/staff/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          role: 'student',
          fullName: studentFullName,
          email: studentEmail,
          password: studentPassword,
          phone: studentPhone,
          country: studentCountry,
          timezone: studentTimezone,
          courseTitle: studentCourseTitle,
          assignedTeacherId: studentTeacherId || undefined,
          assignedCoordinatorId: resolvedCoordinatorId,
          tuitionPlanName: studentPlanName,
          classDurationMinutes: studentDuration,
          tuitionCurrency: studentCurrency,
          customMonthlyFeeUsd:
            !isPayPerHour && studentFeeUsd > 0 ? studentFeeUsd : undefined,
          customMonthlyFeeLocal:
            !isPayPerHour && studentFeeLocal > 0 ? studentFeeLocal : undefined,
          hourlyRateUsd: isPayPerHour && studentFeeUsd > 0 ? studentFeeUsd : undefined,
          hourlyRateLocal: isPayPerHour && studentFeeLocal > 0 ? studentFeeLocal : undefined,
          isFlexibleSchedule: Boolean(studentIsFlexibleSchedule || isPayPerHour),
          isAdultStudent: studentIsAdult,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        onError(json.error || 'Could not enroll student.');
        return;
      }
      setStudentFullName('');
      setStudentEmail('');
      setStudentPassword('');
      setStudentPhone('');
      setStudentIsAdult(false);
      setStudentIsFlexibleSchedule?.(false);
      onClose();
      await onSuccess();
    } catch {
      onError('Network error enrolling student.');
    }
  };

  const activePlans: TuitionPlan[] = tuitionSettings?.plans?.length
    ? tuitionSettings.plans
    : TUITION_PLANS;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl my-8 rounded-2xl bg-white border border-[#C28E2B] p-6 sm:p-7 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
          <div>
            <p className="text-xs font-semibold text-[#8C6218]">
              Direct Student Admission &amp; Billing Profile
            </p>
            <h3 className="text-lg font-bold text-[var(--foreground)]">
              Enroll New Student Account
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Student Name</label>
              <input
                type="text"
                required
                value={studentFullName}
                onChange={(e) => setStudentFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                placeholder="Full Name"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input
                type="email"
                required
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                placeholder="student@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Password (6+ chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={studentPassword}
                onChange={(e) => setStudentPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                placeholder="••••••"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Course</label>
              <SearchableSelect
                value={studentCourseTitle}
                onChange={setStudentCourseTitle}
                options={COURSES.map((c) => ({ value: c.title, label: c.title }))}
                searchPlaceholder="Select course..."
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Assigned Teacher (Auto-fills Coordinator)
              </label>
              <SearchableSelect
                value={studentTeacherId}
                onChange={(tid) => {
                  setStudentTeacherId(tid);
                  const matched = teachers.find((t) => t.id === tid);
                  if (matched?.assignedCoordinatorId) {
                    setStudentCoordinatorId(matched.assignedCoordinatorId);
                  }
                }}
                options={[
                  { value: '', label: 'Assign later' },
                  ...teachers.map((t) => ({ value: t.id, label: t.fullName })),
                ]}
                searchPlaceholder="Select teacher..."
              />
            </div>
            {coordinators.length > 0 && (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Assigned Coordinator
                </label>
                <SearchableSelect
                  value={studentCoordinatorId}
                  onChange={setStudentCoordinatorId}
                  options={[
                    { value: '', label: 'Auto / Unassigned' },
                    ...coordinators.map((c) => ({ value: c.id, label: c.fullName })),
                  ]}
                  searchPlaceholder="Select coordinator..."
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Phone</label>
              <input
                type="text"
                value={studentPhone}
                onChange={(e) => setStudentPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                placeholder="+1 234 567 8900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Monthly Tuition Plan</label>
              <SearchableSelect
                value={studentPlanName}
                onChange={(val) => {
                  setStudentPlanName(val);
                  if (val === 'Pay Per Hour') {
                    setStudentIsFlexibleSchedule?.(true);
                    const defaultHrUsd = 12;
                    setStudentFeeUsd(defaultHrUsd);
                    setStudentFeeLocal(convertUsdToCurrency(defaultHrUsd, studentCurrency));
                    return;
                  }
                  const matchedPlan = activePlans.find(
                    (p) => `${p.name} ($${p.baseMonthlyUsd30})` === val || p.name === val
                  );
                  if (matchedPlan) {
                    const mult =
                      studentDuration === 60 ? 2 : studentDuration === 40 ? 1.33 : 1;
                    const nextUsd = Math.round(matchedPlan.baseMonthlyUsd30 * mult);
                    setStudentFeeUsd(nextUsd);
                    setStudentFeeLocal(convertUsdToCurrency(nextUsd, studentCurrency));
                  }
                }}
                searchPlaceholder="Select tuition plan..."
                options={[
                  ...activePlans.map((p) => ({
                    value: `${p.name} ($${p.baseMonthlyUsd30})`,
                    label: `${p.name} — $${p.baseMonthlyUsd30}/mo (30m)`,
                    sublabel: `${p.classesPerWeek} days/wk`,
                  })),
                  { value: 'Custom Plan', label: 'Custom Plan' },
                  { value: 'Pay Per Hour', label: 'Pay Per Hour (Flexible Timing)' },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Class Duration</label>
              <SearchableSelect
                value={String(studentDuration)}
                onChange={(val) => {
                  const dur = Number(val) as 30 | 40 | 60;
                  setStudentDuration(dur);
                  const matchedPlan = activePlans.find(
                    (p) =>
                      `${p.name} ($${p.baseMonthlyUsd30})` === studentPlanName ||
                      p.name === studentPlanName
                  );
                  if (matchedPlan) {
                    const mult = dur === 60 ? 2 : dur === 40 ? 1.33 : 1;
                    const nextUsd = Math.round(matchedPlan.baseMonthlyUsd30 * mult);
                    setStudentFeeUsd(nextUsd);
                    setStudentFeeLocal(convertUsdToCurrency(nextUsd, studentCurrency));
                  }
                }}
                searchPlaceholder="Select duration..."
                options={[
                  { value: '30', label: '30 Minutes per Class' },
                  { value: '40', label: '40 Minutes per Class' },
                  { value: '60', label: '60 Minutes per Class' },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Student Billing Currency
              </label>
              <SearchableSelect
                value={studentCurrency}
                onChange={(c) => {
                  setStudentCurrency(c);
                  setStudentFeeLocal(
                    convertUsdToCurrency(studentFeeUsd || (isPayPerHour ? 12 : 45), c)
                  );
                }}
                options={WORLD_CURRENCIES.map((cur) => ({
                  value: cur.code,
                  label: `${cur.code} (${cur.symbol}) — ${cur.name}`,
                  sublabel: cur.countryHint,
                }))}
                searchPlaceholder="Search currency..."
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">
                {isPayPerHour
                  ? `Hourly Rate (${studentCurrency} / hour)`
                  : `Monthly Tuition Fee (${studentCurrency})`}
              </label>
              <input
                type="number"
                min={1}
                max={5000000}
                value={studentFeeLocal}
                onChange={(e) => {
                  const loc = Number(e.target.value) || 0;
                  setStudentFeeLocal(loc);
                  const curOpt = findCurrencyOption(studentCurrency);
                  if (curOpt.ratePerUsd > 0) {
                    setStudentFeeUsd(Math.max(1, Math.round(loc / curOpt.ratePerUsd)));
                  }
                }}
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[var(--input)] bg-white tabular-nums"
                placeholder={
                  isPayPerHour
                    ? `Hourly rate in ${studentCurrency}`
                    : `Monthly fee in ${studentCurrency}`
                }
              />
            </div>
          </div>

          <CountryTimezoneFields
            country={studentCountry}
            timezone={studentTimezone}
            onChange={({ country, timezone }) => {
              setStudentCountry(country);
              setStudentTimezone(timezone);
              const nextCur = inferCurrencyForCountry(country);
              setStudentCurrency(nextCur);
              setStudentFeeLocal(
                convertUsdToCurrency(studentFeeUsd || (isPayPerHour ? 12 : 45), nextCur)
              );
            }}
            compact
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
            <div className="flex flex-col gap-1.5">
              {setStudentIsFlexibleSchedule && (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--foreground)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(studentIsFlexibleSchedule || isPayPerHour)}
                    onChange={(e) => setStudentIsFlexibleSchedule(e.target.checked)}
                    className="accent-[var(--primary)]"
                  />
                  <span>
                    Flexible / Any-Time Schedule (Pay Per Hour or ad-hoc Virtual Classroom timing)
                  </span>
                </label>
              )}
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--foreground)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={studentIsAdult}
                  onChange={(e) => setStudentIsAdult(e.target.checked)}
                  className="accent-[var(--primary)]"
                />
                <span>
                  Adult Student (Self-Managed Billing, PayPal Invoices &amp; Support inside Student Portal)
                </span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold border border-[var(--border)] rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
              >
                Save Student Admission
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
