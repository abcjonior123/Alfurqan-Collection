import {
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { detectVisitorCountry } from '../data/catalogData';
import type {
  FeaturedTeacherProfile,
  FeaturedTeacherTrialBooking,
} from '../data/featuredTeachersData';
import {
  getCountryOption,
  getTimezonesForCountry,
  WORLD_COUNTRIES_TIMEZONES,
} from '../data/worldCountriesTimezones';
import { formatSimplePrice } from '../utils/currencyEngine';
import {
  buildConvertedTeacherBuckets,
  getDefaultBrowserTimezone,
} from '../utils/instructorSlots';
import {
  SearchableSelect,
  type SearchableSelectOption,
} from './SearchableSelect';

export interface SelectedTrialSlot {
  dateIso: string;
  dateLabel: string;
  studentTimeSlot: string;
  studentTimezone: string;
  teacherTimeSlot: string;
}

interface TrialBookingPopupModalProps {
  open: boolean;
  teacher: FeaturedTeacherProfile;
  selectedSlot?: SelectedTrialSlot | null;
  currencyCode: string;
  hourlyRate: number;
  onClose: () => void;
  onSuccess?: (booking: FeaturedTeacherTrialBooking) => void;
  zIndexClass?: string;
}

const COUNTRY_OPTIONS: SearchableSelectOption[] = WORLD_COUNTRIES_TIMEZONES.map((c) => ({
  value: c.name,
  label: c.name,
  keywords: `${c.name} ${c.code} ${c.dialCode}`,
}));

const UNIQUE_DIAL_CODES: SearchableSelectOption[] = Array.from(
  new Map(
    WORLD_COUNTRIES_TIMEZONES.map((c) => [
      c.dialCode,
      {
        value: c.dialCode,
        label: c.dialCode,
        badge: c.code,
        sublabel: c.name,
        keywords: `${c.name} ${c.code} ${c.dialCode}`,
      },
    ])
  ).values()
);

export default function TrialBookingPopupModal({
  open,
  teacher,
  selectedSlot: externalSlot = null,
  currencyCode,
  hourlyRate,
  onClose,
  onSuccess,
  zIndexClass = 'z-[60]',
}: TrialBookingPopupModalProps) {
  const [studentName, setStudentName] = useState('');
  const [email, setEmail] = useState('');
  const [countryName, setCountryName] = useState('United States');
  const [dialCode, setDialCode] = useState('+1');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [visitorTimezone, setVisitorTimezone] = useState<string>(
    externalSlot?.studentTimezone || getDefaultBrowserTimezone()
  );
  const [geoNotice, setGeoNotice] = useState('');
  const [geoDetectedOnce, setGeoDetectedOnce] = useState(false);

  const [weeklyHours, setWeeklyHours] = useState<number>(2);
  const [manualSlot, setManualSlot] = useState<SelectedTrialSlot | null>(externalSlot);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(0);

  const [isVerifyingContact, setIsVerifyingContact] = useState(false);
  const [verifiedContactKey, setVerifiedContactKey] = useState<string>('');
  const [contactWarning, setContactWarning] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] =
    useState<FeaturedTeacherTrialBooking | null>(null);

  const resetAndClose = useCallback(() => {
    setConfirmedBooking(null);
    setErrorMsg(null);
    setContactWarning(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        resetAndClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, resetAndClose]);

  useEffect(() => {
    if (externalSlot) {
      setManualSlot(externalSlot);
      if (externalSlot.studentTimezone) {
        setVisitorTimezone(externalSlot.studentTimezone);
      }
    }
  }, [externalSlot]);

  // Auto-fetch Country, Dial Code, and Timezone on open
  useEffect(() => {
    if (!open || geoDetectedOnce) return;
    let cancelled = false;

    const autoFetchCountry = async () => {
      let browserTz = '';
      try {
        browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      } catch {
        browserTz = '';
      }

      let geoCode = '';
      let geoTz = '';
      try {
        const res = await fetch('/api/geo');
        if (res.ok) {
          const data = (await res.json()) as {
            ok?: boolean;
            countryCode?: string;
            timezone?: string;
          };
          if (data.ok) {
            geoCode = (data.countryCode || '').toUpperCase();
            geoTz = data.timezone || '';
          }
        }
      } catch {
        // Fallback smoothly to browser detection
      }

      if (cancelled) return;

      const targetTz = geoTz || browserTz;
      let matched = geoCode
        ? WORLD_COUNTRIES_TIMEZONES.find((c) => c.code === geoCode)
        : undefined;

      if (!matched && targetTz) {
        matched = WORLD_COUNTRIES_TIMEZONES.find((c) =>
          c.timezones.some((tz) => tz.toLowerCase().startsWith(targetTz.toLowerCase()))
        );
      }

      if (!matched) {
        const fallback = detectVisitorCountry();
        matched =
          getCountryOption(fallback.name) ||
          WORLD_COUNTRIES_TIMEZONES.find((c) => c.dialCode === fallback.dialCode) ||
          WORLD_COUNTRIES_TIMEZONES.find((c) => c.code === 'US')!;
      }

      const rawCountryTzs = getTimezonesForCountry(matched.name);
      const bestTzIana =
        (targetTz &&
          rawCountryTzs
            .map((tz) => tz.split(' ')[0])
            .find((iana) => iana.toLowerCase() === targetTz.toLowerCase())) ||
        rawCountryTzs[0]?.split(' ')[0] ||
        browserTz ||
        'America/New_York';

      setCountryName(matched.name);
      setDialCode(matched.dialCode);
      if (!externalSlot?.studentTimezone) {
        setVisitorTimezone(bestTzIana);
      }
      setGeoNotice(
        geoCode ? `Auto-detected: ${matched.name}` : `Detected: ${matched.name}`
      );
      setGeoDetectedOnce(true);
    };

    void autoFetchCountry();
    return () => {
      cancelled = true;
    };
  }, [open, geoDetectedOnce, externalSlot]);

  const availableBuckets = useMemo(
    () => buildConvertedTeacherBuckets(teacher, visitorTimezone, 7),
    [teacher, visitorTimezone]
  );

  // When opened directly without a pre-picked slot, choose the earliest upcoming slot automatically
  const activeSlot: SelectedTrialSlot | null = useMemo(() => {
    if (externalSlot) return externalSlot;
    if (manualSlot) return manualSlot;
    const firstDay = availableBuckets.find((b) => b.slots.length > 0);
    if (firstDay && firstDay.slots[0]) {
      const s = firstDay.slots[0];
      return {
        dateIso: s.studentDateIso,
        dateLabel: s.studentDateLabel,
        studentTimeSlot: s.studentTime12,
        studentTimezone: visitorTimezone,
        teacherTimeSlot: s.teacherTime12,
      };
    }
    return null;
  }, [externalSlot, manualSlot, availableBuckets, visitorTimezone]);

  useEffect(() => {
    if (activeSlot && availableBuckets.length > 0) {
      const idx = availableBuckets.findIndex((b) => b.dateIso === activeSlot.dateIso);
      if (idx !== -1) {
        setSelectedDayIdx(idx);
      }
    }
  }, [activeSlot, availableBuckets]);

  const activeDay = availableBuckets[selectedDayIdx] || availableBuckets[0];

  if (!open) return null;

  const cleanLocalPhone = phoneNumber.trim().replace(/^\+/, '');
  const combinedPhone = cleanLocalPhone
    ? cleanLocalPhone.startsWith(dialCode.replace('+', ''))
      ? `+${cleanLocalPhone}`
      : `${dialCode} ${phoneNumber.trim()}`
    : '';
  const currentContactKey = `${email.trim().toLowerCase()}|${combinedPhone}`;
  const isContactVerified =
    Boolean(verifiedContactKey) && verifiedContactKey === currentContactKey;

  const verifyContactNow = async (): Promise<boolean> => {
    setErrorMsg(null);
    setContactWarning(null);
    if (!email.trim()) {
      setContactWarning('Please enter your email address first.');
      return false;
    }
    if (!phoneNumber.trim() || phoneNumber.replace(/\D/g, '').length < 6) {
      setContactWarning('Phone / WhatsApp number is required. Please enter your real number.');
      return false;
    }

    setIsVerifyingContact(true);
    try {
      const res = await fetch('/api/featured-teachers/verify-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          phone: combinedPhone,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setVerifiedContactKey('');
        setContactWarning(
          data.error || 'Please enter a valid email address and WhatsApp phone number.'
        );
        return false;
      }
      setVerifiedContactKey(currentContactKey);
      return true;
    } catch {
      setContactWarning('Could not reach verification check. Please try again.');
      return false;
    } finally {
      setIsVerifyingContact(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (studentName.trim().length < 2) {
      setErrorMsg('Please enter student or parent full name.');
      return;
    }

    if (!activeSlot) {
      setErrorMsg('Please pick a preferred trial date and time slot.');
      return;
    }

    if (!isContactVerified) {
      const verifiedOk = await verifyContactNow();
      if (!verifiedOk) return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/featured-teachers/book-trial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId: teacher.id,
          studentName: studentName.trim(),
          email: email.trim(),
          phone: combinedPhone,
          countryName,
          weeklyHours,
          selectedDateIso: activeSlot.dateIso,
          selectedTimeSlotStudent: activeSlot.studentTimeSlot,
          studentTimezone: activeSlot.studentTimezone,
          selectedTimeSlotTeacher: activeSlot.teacherTimeSlot,
          currencyCode,
          hourlyRateQuoted: hourlyRate,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        booking?: FeaturedTeacherTrialBooking;
      };
      if (!res.ok || !data.ok || !data.booking) {
        setErrorMsg(data.error || 'Could not confirm your trial booking. Please check details.');
        return;
      }
      setConfirmedBooking(data.booking);
      onSuccess?.(data.booking);
    } catch {
      setErrorMsg('Network error submitting trial request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Book Trial Class with ${teacher.name}`}
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-black/65 backdrop-blur-xs p-2.5 sm:p-4 overflow-y-auto`}
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl sm:rounded-3xl border border-[#C28E2B]/55 bg-white shadow-2xl overflow-hidden my-auto max-h-[95vh] sm:max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="bg-[#0B3B2E] text-white px-5 py-4 sm:px-6 sm:py-4 flex items-start justify-between gap-4 shrink-0">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
              {teacher.isFounder ? 'Priority Trial With Founder' : '1-on-1 Free Trial Class'}
            </p>
            <h3 className="text-lg sm:text-xl font-bold text-white mt-0.5">
              Book Trial With {teacher.name}
            </h3>
            <p className="text-xs text-white/80 mt-0.5">
              {teacher.title} · Hourly Rate After Trial:{' '}
              <strong className="text-[#F5D68E] tabular-nums">
                {formatSimplePrice(hourlyRate, currencyCode)} {currencyCode}/hr
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close trial booking popup"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Selected Date & Time Slot Banner (or Quick Slot Picker if booked directly from card) */}
        {activeSlot && (
          <div className="bg-[#FAF7EF] border-b border-[var(--border)] px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <div className="inline-flex items-center gap-2 font-semibold text-[var(--foreground)]">
              <Calendar className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
              <span>{activeSlot.dateLabel}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 font-bold text-[var(--primary)] tabular-nums">
              <Clock className="w-4 h-4 text-[#8C6218]" aria-hidden="true" />
              <span>
                {activeSlot.studentTimeSlot} ({activeSlot.studentTimezone})
              </span>
            </div>
          </div>
        )}

        <div className="overflow-y-auto">
          {confirmedBooking ? (
            <div className="p-6 sm:p-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                  Booking Reference · {confirmedBooking.referenceId}
                </p>
                <h4 className="mt-1 text-xl font-bold text-[var(--foreground)]">
                  Your Free Trial Request Is Confirmed!
                </h4>
                <p className="mt-2 text-sm text-[var(--muted-foreground)] leading-relaxed">
                  JazakAllah Khair, <strong>{confirmedBooking.studentName}</strong>. Our coordinator
                  will send your live classroom link for{' '}
                  <strong>
                    {confirmedBooking.selectedDateIso} at {confirmedBooking.selectedTimeSlotStudent}
                  </strong>{' '}
                  ({confirmedBooking.studentTimezone}) with{' '}
                  <strong>{confirmedBooking.teacherName}</strong> shortly.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 text-left text-xs space-y-1">
                <div>
                  <span className="text-[var(--muted-foreground)]">Contact:</span>{' '}
                  <strong>
                    {confirmedBooking.email} · {confirmedBooking.phone}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)]">Weekly Study Goal:</span>{' '}
                  <strong>{confirmedBooking.weeklyHours} hours / week</strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)]">Rate After Free Trial:</span>{' '}
                  <strong>
                    {formatSimplePrice(
                      confirmedBooking.hourlyRateQuoted,
                      confirmedBooking.currencyCode
                    )}{' '}
                    {confirmedBooking.currencyCode} / hour
                  </strong>
                </div>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                className="w-full py-3 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="p-5 sm:p-6 space-y-4">
              {/* Day Selection Tabs + Time Slots Grid when launched from Registration Card */}
              {!externalSlot && availableBuckets.length > 0 && (
                <div className="rounded-2xl border border-[var(--border)] bg-[#FAFBF9] p-3.5 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--primary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#8C6218]" aria-hidden="true" />
                      Choose Date &amp; Time ({visitorTimezone})
                    </span>
                    <span className="text-[11px] text-[#8C6218]">1st Class Free</span>
                  </div>

                  {/* Day selection tabs */}
                  <div className="flex overflow-x-auto gap-2 pb-1 gold-scrollbar">
                    {availableBuckets.map((day, idx) => {
                      const isSelected = idx === selectedDayIdx;
                      return (
                        <button
                          key={day.dateIso}
                          type="button"
                          onClick={() => setSelectedDayIdx(idx)}
                          className={`px-3 py-2 rounded-xl border text-left shrink-0 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                              : 'bg-white text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)]/50'
                          }`}
                        >
                          <div className="text-xs font-bold">{day.dateLabel}</div>
                          <div
                            className={`text-[10px] tabular-nums ${
                              isSelected ? 'text-[#F5D68E]' : 'text-[var(--muted-foreground)]'
                            }`}
                          >
                            {day.slots.length} slot{day.slots.length === 1 ? '' : 's'}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Available time slots grid for activeDay */}
                  {activeDay && activeDay.slots.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 max-h-40 overflow-y-auto gold-scrollbar">
                      {activeDay.slots.map((slot) => {
                        const isChosen =
                          activeSlot?.dateIso === slot.studentDateIso &&
                          activeSlot?.studentTimeSlot === slot.studentTime12;
                        return (
                          <button
                            key={slot.key}
                            type="button"
                            onClick={() =>
                              setManualSlot({
                                dateIso: slot.studentDateIso,
                                dateLabel: slot.studentDateLabel,
                                studentTimeSlot: slot.studentTime12,
                                studentTimezone: visitorTimezone,
                                teacherTimeSlot: slot.teacherTime12,
                              })
                            }
                            className={`rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                              isChosen
                                ? 'bg-[#0B3B2E] text-white border-[#C28E2B] ring-1 ring-[#C28E2B]/40 shadow-xs'
                                : 'bg-white text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)]'
                            }`}
                          >
                            <div className="text-xs font-bold tabular-nums inline-flex items-center gap-1">
                              <Clock
                                className={`w-3 h-3 ${isChosen ? 'text-[#F5D68E]' : 'text-[var(--primary)]'}`}
                                aria-hidden="true"
                              />
                              <span>{slot.studentTime12}</span>
                            </div>
                            <div
                              className={`mt-0.5 text-[10px] truncate ${
                                isChosen ? 'text-[#F5D68E]' : 'text-[var(--muted-foreground)]'
                              }`}
                            >
                              {slot.studentDateLabel}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--muted-foreground)] py-2 text-center">
                      No open slots on {activeDay?.dateLabel || 'this date'}. Choose another date tab above.
                    </p>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="ft-book-name"
                  className="block text-xs font-semibold text-[var(--foreground)] mb-1"
                >
                  Student or Parent Full Name *
                </label>
                <input
                  id="ft-book-name"
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Amina Rahman"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                />
              </div>

              {/* Auto-Detected Country + Dial Code */}
              <div className="rounded-2xl border border-[var(--border)] bg-[#FAFBF9] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--foreground)] inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                    <span>Country (Auto-Detected by IP)</span>
                  </span>
                  {geoNotice && (
                    <span className="text-[11px] font-medium text-[#8C6218]">{geoNotice}</span>
                  )}
                </div>

                <SearchableSelect
                  ariaLabel="Country"
                  value={countryName}
                  onChange={(nextCountry) => {
                    const found = getCountryOption(nextCountry);
                    setCountryName(nextCountry);
                    if (found) {
                      setDialCode(found.dialCode);
                      if (!externalSlot?.studentTimezone) {
                        const tzs = getTimezonesForCountry(found.name);
                        if (tzs[0]) setVisitorTimezone(tzs[0].split(' ')[0]);
                      }
                    }
                    setVerifiedContactKey('');
                  }}
                  options={COUNTRY_OPTIONS}
                  placeholder="Select country..."
                  searchPlaceholder="Search USA, UK, Canada, Singapore..."
                />
              </div>

              {/* Email + Mandatory WhatsApp/Phone + Verify Control */}
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="ft-book-email"
                    className="block text-xs font-semibold text-[var(--foreground)] mb-1"
                  >
                    Email Address *
                  </label>
                  <input
                    id="ft-book-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setVerifiedContactKey('');
                      setContactWarning(null);
                    }}
                    placeholder="parent@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ft-book-phone"
                    className="block text-xs font-semibold text-[var(--foreground)] mb-1"
                  >
                    WhatsApp / Phone Number (Compulsory) *
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="sm:w-36 shrink-0">
                      <SearchableSelect
                        ariaLabel="Country dial code"
                        value={dialCode}
                        onChange={(nextDial) => {
                          setDialCode(nextDial);
                          setVerifiedContactKey('');
                          setContactWarning(null);
                        }}
                        options={UNIQUE_DIAL_CODES}
                        placeholder="+Code"
                        searchPlaceholder="Code or country..."
                      />
                    </div>
                    <input
                      id="ft-book-phone"
                      type="tel"
                      required
                      value={phoneNumber}
                      onChange={(e) => {
                        setPhoneNumber(e.target.value);
                        setVerifiedContactKey('');
                        setContactWarning(null);
                      }}
                      placeholder="555 019 4820"
                      className="flex-1 min-w-0 px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                    />
                  </div>
                </div>

                {contactWarning && (
                  <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {contactWarning}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="ft-book-hours"
                  className="block text-xs font-semibold text-[var(--foreground)] mb-1"
                >
                  Weekly Required Hours (After Free Trial) *
                </label>
                <select
                  id="ft-book-hours"
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white focus:outline-none focus:ring-2 focus:ring-[var(--ring)] cursor-pointer"
                >
                  <option value={1}>1 hour / week</option>
                  <option value={2}>2 hours / week (Most Popular)</option>
                  <option value={3}>3 hours / week</option>
                  <option value={4}>4 hours / week</option>
                  <option value={5}>5 hours / week (Intensive)</option>
                  <option value={6}>6+ hours / week</option>
                </select>
              </div>

              {errorMsg && (
                <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isVerifyingContact}
                className="w-full py-3.5 px-5 text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-65 rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-2 shadow-elegant"
              >
                {isSubmitting || isVerifyingContact ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Confirming Free Trial...</span>
                  </>
                ) : (
                  <span>Confirm Free Trial Class →</span>
                )}
              </button>

              <p className="text-[11px] text-center text-[var(--muted-foreground)]">
                No credit card required · First session is a free 1-on-1 evaluation
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
