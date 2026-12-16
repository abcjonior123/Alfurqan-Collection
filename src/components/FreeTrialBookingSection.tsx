import {
  Award,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ACADEMY_CONTACT,
  COURSES,
  TUITION_PLANS,
  type CurrencyCode,
  type RegionCode,
  type TuitionPlan,
} from '../data/academyData';
import {
  detectVisitorCountry,
  GLOBAL_COUNTRIES,
} from '../data/catalogData';
import {
  sortFeaturedTeachers,
  type FeaturedTeacherProfile,
} from '../data/featuredTeachersData';
import {
  getCountryOption,
  getTimezonesForCountry,
  WORLD_COUNTRIES_TIMEZONES,
} from '../data/worldCountriesTimezones';
import { convertUsdToCurrency, findCurrencyOption } from '../data/worldCurrencies';
import {
  formatSimplePrice,
  inferCurrencyFromCountryCode,
  resolveHourlyRateForCurrency,
} from '../utils/currencyEngine';
import CurrencySelectorDropdown from './CurrencySelectorDropdown';
import type { PageRoute } from './Header';
import InstructorProfilePage from './InstructorProfilePage';
import {
  CountryTimezoneFields,
  SearchableSelect,
  type SearchableSelectOption,
} from './SearchableSelect';
import { SmartBackBar } from './SmartNavigationControls';
import TrialBookingPopupModal from './TrialBookingPopupModal';

interface FreeTrialBookingSectionProps {
  selectedCourseId: string;
  selectedRegion: RegionCode;
  preferredTutorGender: 'any' | 'male' | 'female';
  selectedPlanSummary: string;
  onRegionChange: (region: RegionCode) => void;
  isStandalonePage?: boolean;
  onBackHome?: () => void;
  featuredTeachers?: FeaturedTeacherProfile[];
  currency?: CurrencyCode;
  onCurrencyChange?: (nextCurrency: CurrencyCode) => void;
  detectedCountryName?: string;
  isManualCurrencyOverride?: boolean;
  tuitionPlans?: TuitionPlan[];
  familyDiscountPercent?: number;
  onNavigate?: (route: PageRoute, sectionId?: string) => void;
}

const CUSTOM_TIME_OPTION = 'CUSTOM_TIME';

interface TrialFormData {
  fullName: string;
  email: string;
  dialCode: string;
  phoneNumber: string;
  countryName: string;
  timezone: string;
  courseId: string;
  selectedPackageId: string;
  tutorGender: 'any' | 'male' | 'female';
  preferredSlot: string;
  customTimeText: string;
  notes: string;
}

interface SubmissionReceipt {
  referenceId: string;
  whatsappDirectUrl: string;
  finalPreferredTime: string;
}

const TIME_PREFERENCES = [
  'Weekday After-School (3:30 PM – 7:30 PM local)',
  'Weekday Morning (6:30 AM – 10:00 AM local)',
  'Weekday Evening Adults (7:30 PM – 10:00 PM local)',
  'Weekend Morning / Afternoon (Sat & Sun)',
];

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

function mapCountryCodeToRegion(code: string): RegionCode {
  const upper = code.toUpperCase();
  if (upper === 'GB') return 'UK';
  if (upper === 'CA') return 'CA';
  if (upper === 'AU' || upper === 'NZ') return 'AU';
  return 'USA';
}

export default function FreeTrialBookingSection({
  selectedCourseId,
  selectedRegion,
  preferredTutorGender,
  selectedPlanSummary,
  onRegionChange,
  isStandalonePage = false,
  onBackHome,
  featuredTeachers = [],
  currency = 'USD',
  onCurrencyChange,
  detectedCountryName,
  isManualCurrencyOverride = false,
  tuitionPlans,
  familyDiscountPercent = 10,
  onNavigate,
}: FreeTrialBookingSectionProps) {
  const [detectedOnBoot, setDetectedOnBoot] = useState(false);
  const [autoDetectedNotice, setAutoDetectedNotice] = useState<string>('');

  // Dual registration accordion state on Standalone #book-trial page
  const [openRegOption, setOpenRegOption] = useState<'hourly' | 'monthly' | null>('monthly');
  const hourlyOptionRef = useRef<HTMLDivElement | null>(null);
  const monthlyOptionRef = useRef<HTMLDivElement | null>(null);

  // Nested Modal Popup States (keeps visitor inside Registration Page!)
  const [profileModalTeacher, setProfileModalTeacher] =
    useState<FeaturedTeacherProfile | null>(null);
  const [quickBookTeacher, setQuickBookTeacher] =
    useState<FeaturedTeacherProfile | null>(null);

  const orderedFeaturedTeachers = useMemo(
    () => sortFeaturedTeachers(featuredTeachers.filter((t) => t.active !== false)),
    [featuredTeachers]
  );

  // Single-expanded teacher accordion in Option 1 (Founder open by default, remaining closed)
  const [expandedTeacherId, setExpandedTeacherId] = useState<string | null>(() => {
    return orderedFeaturedTeachers[0]?.id || null;
  });

  const curOpt = findCurrencyOption(currency);
  const [detectedCountryCurrency, setDetectedCountryCurrency] = useState<string | null>(null);
  const packageCurOpt = findCurrencyOption(
    isManualCurrencyOverride ? curOpt.code : detectedCountryCurrency || curOpt.code
  );
  const plansList = tuitionPlans && tuitionPlans.length > 0 ? tuitionPlans : TUITION_PLANS;
  const startingMonthlyLocal = Math.round(
    convertUsdToCurrency(
      Math.min(...plansList.map((p) => p.baseMonthlyUsd30)),
      packageCurOpt.code
    )
  );

  // Escape closes Profile Popup cleanly if no sub-popup (`quickBookTeacher`) is stacked above it
  useEffect(() => {
    if (!profileModalTeacher) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileModalTeacher(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [profileModalTeacher]);

  const toggleRegistrationOption = (target: 'hourly' | 'monthly') => {
    setOpenRegOption((prev) => {
      const next = prev === target ? null : target;
      if (next) {
        window.requestAnimationFrame(() => {
          window.setTimeout(() => {
            const node =
              next === 'hourly' ? hourlyOptionRef.current : monthlyOptionRef.current;
            node?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 50);
        });
      }
      return next;
    });
  };

  const defaultPlanId = useMemo(() => {
    if (selectedPlanSummary) {
      const normalized = selectedPlanSummary.toLowerCase();
      const matched = plansList.find((p) => normalized.includes(p.name.toLowerCase()));
      if (matched) return matched.id;
    }
    return plansList[1]?.id || plansList[0]?.id || 'plan-3days';
  }, [plansList, selectedPlanSummary]);

  const [formData, setFormData] = useState<TrialFormData>({
    fullName: '',
    email: '',
    dialCode: '+1',
    phoneNumber: '',
    countryName: 'United States',
    timezone: 'America/New_York (EST UTC-05:00)',
    courseId: selectedCourseId || COURSES[0].id,
    selectedPackageId: defaultPlanId,
    tutorGender: preferredTutorGender,
    preferredSlot: TIME_PREFERENCES[0],
    customTimeText: '',
    notes: selectedPlanSummary ? `Interested in: ${selectedPlanSummary}` : '',
  });

  const [errors, setErrors] = useState<Partial<Record<keyof TrialFormData, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);

  // Auto-detect visitor Country, Dial Code, and Timezone from IP (/api/geo) + browser Intl
  useEffect(() => {
    if (detectedOnBoot) return;
    let cancelled = false;

    const detect = async () => {
      let browserTz = '';
      try {
        browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      } catch {
        browserTz = '';
      }

      let geoCode = '';
      let geoTz = '';
      let geoCur = '';
      try {
        const res = await fetch('/api/geo');
        if (res.ok) {
          const data = (await res.json()) as {
            ok?: boolean;
            countryCode?: string;
            timezone?: string;
            currencyCode?: string;
          };
          if (data.ok) {
            geoCode = (data.countryCode || '').toUpperCase();
            geoTz = data.timezone || '';
            geoCur = (data.currencyCode || '').toUpperCase();
          }
        }
      } catch {
        // Ignore network error, fall back to browser detection
      }

      if (cancelled) return;

      const targetTz = geoTz || browserTz;
      let matchedCountry = geoCode
        ? WORLD_COUNTRIES_TIMEZONES.find((c) => c.code === geoCode)
        : undefined;

      if (!matchedCountry && targetTz) {
        matchedCountry = WORLD_COUNTRIES_TIMEZONES.find((c) =>
          c.timezones.some((tz) => tz.toLowerCase().startsWith(targetTz.toLowerCase()))
        );
      }

      if (!matchedCountry) {
        const fallback = detectVisitorCountry();
        matchedCountry =
          getCountryOption(fallback.name) ||
          WORLD_COUNTRIES_TIMEZONES.find((c) => c.dialCode === fallback.dialCode) ||
          WORLD_COUNTRIES_TIMEZONES.find((c) => c.code === 'US')!;
      }

      const countryTzs = getTimezonesForCountry(matchedCountry.name);
      const matchedTz =
        (targetTz &&
          countryTzs.find((tz) =>
            tz.toLowerCase().startsWith(targetTz.toLowerCase())
          )) ||
        countryTzs[0] ||
        'UTC';

      const globalMatch = GLOBAL_COUNTRIES.find(
        (g) => g.code === matchedCountry!.code || g.name === matchedCountry!.name
      );

      setFormData((prev) => ({
        ...prev,
        countryName: matchedCountry!.name,
        dialCode: matchedCountry!.dialCode,
        timezone: matchedTz,
      }));
      const inferredCur = geoCur || inferCurrencyFromCountryCode(matchedCountry.code);
      if (inferredCur && !isManualCurrencyOverride) {
        setDetectedCountryCurrency(inferredCur);
      }
      setAutoDetectedNotice(
        geoCode
          ? `Detected via IP (${matchedCountry.name})`
          : `Detected (${matchedCountry.name})`
      );

      const region = globalMatch?.regionCode || mapCountryCodeToRegion(matchedCountry.code);
      if (region && region !== selectedRegion) {
        onRegionChange(region);
      }
      setDetectedOnBoot(true);
    };

    void detect();
    return () => {
      cancelled = true;
    };
  }, [detectedOnBoot, onRegionChange, selectedRegion, isManualCurrencyOverride]);

  // Sync incoming hero/course/tuition selections
  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      courseId: selectedCourseId || prev.courseId,
      selectedPackageId: selectedPlanSummary ? defaultPlanId : prev.selectedPackageId,
      tutorGender: preferredTutorGender,
      notes: selectedPlanSummary ? `Interested in: ${selectedPlanSummary}` : prev.notes,
    }));
  }, [selectedCourseId, preferredTutorGender, selectedPlanSummary, defaultPlanId]);

  const courseOptions = useMemo<SearchableSelectOption[]>(
    () =>
      COURSES.map((c) => ({
        value: c.id,
        label: c.title,
        sublabel: c.audience,
        keywords: `${c.title} ${c.audience}`,
      })),
    []
  );

  const resolvedPreferredTime =
    formData.preferredSlot === CUSTOM_TIME_OPTION
      ? formData.customTimeText.trim()
      : formData.preferredSlot;

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof TrialFormData, string>> = {};
    if (!formData.fullName.trim() || formData.fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter parent or student full name.';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    const fullPhone = `${formData.dialCode} ${formData.phoneNumber}`.replace(/\D/g, '');
    if (fullPhone.length < 7) {
      nextErrors.phoneNumber = 'Please enter a valid WhatsApp or phone number.';
    }
    if (
      formData.preferredSlot === CUSTOM_TIME_OPTION &&
      formData.customTimeText.trim().length < 3
    ) {
      nextErrors.customTimeText = 'Please type your preferred class time and days.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const selectedCourseObj =
    COURSES.find((c) => c.id === formData.courseId) ?? COURSES[0];

  const packageOptions = useMemo(
    () =>
      plansList.map((plan) => {
        const localMonthly = Math.round(
          convertUsdToCurrency(plan.baseMonthlyUsd30, packageCurOpt.code)
        );
        const priceFormatted = formatSimplePrice(localMonthly, packageCurOpt.code);
        const displayName = plan.name.replace(/\s*\/\s*/g, ' per ');
        return {
          id: plan.id,
          name: displayName,
          priceFormatted,
          classesPerMonth: plan.classesPerMonth,
          summary: `${displayName} — ${priceFormatted}/month (${plan.classesPerMonth} classes)`,
        };
      }),
    [plansList, packageCurOpt.code]
  );

  const selectedPackageObj =
    packageOptions.find((p) => p.id === formData.selectedPackageId) ?? packageOptions[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    const cleanLocalPhone = formData.phoneNumber.trim().replace(/^\+/, '');
    const combinedPhone = cleanLocalPhone.startsWith(formData.dialCode.replace('+', ''))
      ? `+${cleanLocalPhone}`
      : `${formData.dialCode} ${formData.phoneNumber.trim()}`.trim();

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/notify-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'trial',
          fullName: formData.fullName.trim(),
          email: formData.email.trim(),
          phone: combinedPhone,
          regionOrCountry: formData.countryName,
          preferredTimezone: formData.timezone,
          courseTitle: selectedCourseObj.title,
          learnerType: selectedPackageObj?.summary || '2 Days per Week',
          tutorGender:
            formData.tutorGender === 'any'
              ? 'Best Available Match'
              : `${formData.tutorGender} Tutor`,
          preferredSlot: resolvedPreferredTime,
          notesOrMessage: formData.notes.trim(),
        }),
      });

      const result = (await response.json()) as {
        ok?: boolean;
        referenceId?: string;
        whatsappDirectUrl?: string;
        error?: string;
      };

      if (!response.ok || !result.ok || !result.referenceId) {
        setSubmitError(
          result.error ||
            'Could not submit right now. Please try again or message us on WhatsApp.'
        );
        return;
      }

      setReceipt({
        referenceId: result.referenceId,
        whatsappDirectUrl: result.whatsappDirectUrl || ACADEMY_CONTACT.whatsappUrl,
        finalPreferredTime: resolvedPreferredTime,
      });
    } catch {
      setSubmitError(
        'Network error while sending your booking. Please try again or reach us via WhatsApp.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const standardBookingCard = (
    <div className="rounded-3xl border border-[var(--border)] bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-elegant">
      {/* Left Authority & Promise Column */}
      <div className="lg:col-span-5 bg-[var(--primary)] text-white p-5 sm:p-8 lg:p-10 flex flex-col justify-between">
        <div>
          <div className="pb-5 mb-5 border-b border-white/15">
            <p className="text-[11px] uppercase tracking-wider font-bold text-[#F5D68E]">
              100% Free · Zero Commitment
            </p>
            <h3 className="text-xl sm:text-2xl font-bold text-white mt-1">
              Your 2 Free 1-on-1 Evaluation Classes
            </h3>
            <p className="text-xs sm:text-sm text-white/85 mt-1.5 leading-relaxed">
              Experience our live classroom, Digital Pen Tablet Mushaf, and personalized roadmap with certified male or female tutors before starting any plan.
            </p>
          </div>

          {(selectedPlanSummary || selectedCourseObj) && (
            <div className="rounded-2xl border border-white/20 bg-white/10 p-4 space-y-1">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[#F5D68E]">
                Selected Enrollment Focus
              </p>
              <p className="text-sm font-bold text-white">{selectedCourseObj.title}</p>
              {selectedPlanSummary && (
                <p className="text-xs text-white/85">{selectedPlanSummary}</p>
              )}
            </div>
          )}

          <ul className="mt-7 space-y-4 text-sm text-white/90">
            <li className="flex items-start gap-3">
              <CheckCircle2
                className="w-5 h-5 text-[#F5D68E] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                <strong className="text-white">2 free 1-on-1 evaluation sessions</strong>{' '}
                matched to student level and local timezone
              </span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2
                className="w-5 h-5 text-[#F5D68E] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                <strong className="text-white">Instant Email Confirmation Sent</strong>{' '}
                with your registration details and next steps
              </span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2
                className="w-5 h-5 text-[#F5D68E] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                <strong className="text-white">
                  {familyDiscountPercent}% Family Discount on monthly plans
                </strong>{' '}
                starting from {formatSimplePrice(startingMonthlyLocal, packageCurOpt.code)}/month
              </span>
            </li>
          </ul>

          <div className="mt-8 pt-6 border-t border-white/15">
            <p className="text-xs text-white/75 mb-2.5">
              Prefer direct scheduling on WhatsApp?
            </p>
            <a
              href={ACADEMY_CONTACT.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/20 text-white rounded-xl transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#F5D68E]" aria-hidden="true" />
              <span>Message Us on WhatsApp ({ACADEMY_CONTACT.whatsappDisplay})</span>
            </a>
          </div>
        </div>

        <div className="mt-8 pt-5 border-t border-white/15 flex items-center gap-3 text-xs text-white/80">
          <ShieldCheck className="w-4 h-4 text-[#F5D68E] shrink-0" aria-hidden="true" />
          <span>Your family’s information remains strictly private and secure.</span>
        </div>
      </div>

      {/* Right Form or Confirmation Column */}
      <div className="lg:col-span-7 p-5 sm:p-8 lg:p-10">
        {receipt ? (
          <div className="h-full flex flex-col justify-center py-6">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--primary)]">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              <span>Free Trial Request Confirmed</span>
            </div>

            <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
              JazakAllahu Khayran, {formData.fullName}
            </h2>
            <p className="mt-2 text-base text-[var(--muted-foreground)] leading-relaxed">
              Your request for <strong>2 free trial classes</strong> has been saved for{' '}
              <strong>{formData.countryName}</strong> ({formData.timezone}), and a
              confirmation email has been dispatched to <strong>{formData.email}</strong>.
              Our coordinator will message you on WhatsApp shortly.
            </p>

            <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[var(--muted-foreground)]">Reference ID</span>
                <span className="font-semibold text-[var(--foreground)] tabular-nums">
                  {receipt.referenceId}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--muted-foreground)]">Selected Course</span>
                <span className="font-semibold text-[var(--foreground)] text-right">
                  {selectedCourseObj.title}
                </span>
              </div>
              {selectedPackageObj && (
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--muted-foreground)]">Selected Package</span>
                  <span className="font-semibold text-[var(--foreground)] text-right">
                    {selectedPackageObj.summary}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-[var(--muted-foreground)]">Country &amp; Timezone</span>
                <span className="font-semibold text-[var(--foreground)] text-right">
                  {formData.countryName} · {formData.timezone}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--muted-foreground)]">Preferred Window</span>
                <span className="font-semibold text-[var(--foreground)] text-right">
                  {receipt.finalPreferredTime}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--muted-foreground)]">Tutor Preference</span>
                <span className="font-semibold text-[var(--foreground)] capitalize">
                  {formData.tutorGender === 'any'
                    ? 'Best Available Match'
                    : `${formData.tutorGender} Tutor`}
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={receipt.whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Send Booking on WhatsApp Now</span>
              </a>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="px-5 py-2.5 text-sm font-semibold text-[var(--primary)] border border-[var(--primary)]/30 hover:bg-[var(--secondary)] rounded-xl transition-colors cursor-pointer"
              >
                Book Another Trial for a Sibling
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {submitError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="trial-name"
                  className="block text-sm font-medium text-[var(--foreground)] mb-1.5"
                >
                  Parent or Adult Student Name
                </label>
                <input
                  id="trial-name"
                  type="text"
                  value={formData.fullName}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, fullName: e.target.value }))
                  }
                  placeholder="e.g., Bilal Siddiqui"
                  className={`w-full px-3.5 py-2.5 text-sm rounded-xl border bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] ${
                    errors.fullName ? 'border-red-600' : 'border-[var(--input)]'
                  }`}
                />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-red-700">{errors.fullName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="trial-email"
                  className="block text-sm font-medium text-[var(--foreground)] mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="trial-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="you@example.com"
                  className={`w-full px-3.5 py-2.5 text-sm rounded-xl border bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] ${
                    errors.email ? 'border-red-600' : 'border-[var(--input)]'
                  }`}
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-700">{errors.email}</p>
                )}
              </div>
            </div>

            {/* Smart Auto-Detected Country + Country-Scoped Timezone Directly Underneath */}
            <div className="rounded-2xl border border-[var(--border)] bg-[#FAFBF9] p-4">
              <CountryTimezoneFields
                country={formData.countryName}
                timezone={formData.timezone}
                autoDetectedBadge={autoDetectedNotice || undefined}
                onChange={({ country, timezone, dialCode }) => {
                  const matchedCountry = getCountryOption(country);
                  const globalMatch = GLOBAL_COUNTRIES.find(
                    (g) => g.code === matchedCountry?.code || g.name === country
                  );
                  setFormData((prev) => ({
                    ...prev,
                    countryName: country,
                    timezone,
                    dialCode: dialCode || matchedCountry?.dialCode || prev.dialCode,
                  }));
                  if (matchedCountry && !isManualCurrencyOverride) {
                    const nextCur = inferCurrencyFromCountryCode(matchedCountry.code);
                    if (nextCur) setDetectedCountryCurrency(nextCur);
                  }
                  const region =
                    globalMatch?.regionCode ||
                    (matchedCountry ? mapCountryCodeToRegion(matchedCountry.code) : undefined);
                  if (region) onRegionChange(region);
                }}
                countryLabel="Country (Auto-Detected by IP)"
                timezoneLabel="Your Country Timezone"
              />
            </div>

            {/* WhatsApp / Phone Number with Searchable Dial Code */}
            <div>
              <label
                htmlFor="trial-phone"
                className="block text-sm font-medium text-[var(--foreground)] mb-1.5"
              >
                WhatsApp / Phone Number
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="sm:w-44 shrink-0">
                  <SearchableSelect
                    ariaLabel="Country dial code"
                    value={formData.dialCode}
                    onChange={(nextDial) =>
                      setFormData((prev) => ({ ...prev, dialCode: nextDial }))
                    }
                    options={UNIQUE_DIAL_CODES}
                    placeholder="Dial code"
                    searchPlaceholder="Search +code or country..."
                  />
                </div>
                <input
                  id="trial-phone"
                  type="tel"
                  value={formData.phoneNumber}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, phoneNumber: e.target.value }))
                  }
                  placeholder="555 019 4820"
                  className={`flex-1 min-w-0 px-3.5 py-2.5 text-sm rounded-xl border bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] ${
                    errors.phoneNumber ? 'border-red-600' : 'border-[var(--input)]'
                  }`}
                />
              </div>
              {errors.phoneNumber && (
                <p className="mt-1 text-xs text-red-700">{errors.phoneNumber}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="trial-course"
                  className="block text-sm font-medium text-[var(--foreground)] mb-1.5"
                >
                  Select Course
                </label>
                <SearchableSelect
                  id="trial-course"
                  ariaLabel="Select Course"
                  value={formData.courseId}
                  onChange={(nextCourseId) =>
                    setFormData((prev) => ({ ...prev, courseId: nextCourseId }))
                  }
                  options={courseOptions}
                  placeholder="Select course..."
                  searchPlaceholder="Search Quran, Tajweed, Arabic..."
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="trial-package"
                    className="block text-sm font-medium text-[var(--foreground)]"
                  >
                    Package Selection
                  </label>
                  <span className="text-[11px] font-semibold text-[#8C6218] tabular-nums">
                    Prices in {packageCurOpt.code} ({packageCurOpt.symbol})
                  </span>
                </div>
                <select
                  id="trial-package"
                  value={formData.selectedPackageId}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      selectedPackageId: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] cursor-pointer tabular-nums"
                >
                  {packageOptions.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name} — {pkg.priceFormatted}/month ({pkg.classesPerMonth} classes)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="trial-window"
                  className="block text-sm font-medium text-[var(--foreground)] mb-1.5"
                >
                  Preferred Time Window
                </label>
                <select
                  id="trial-window"
                  value={formData.preferredSlot}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      preferredSlot: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-white text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                >
                  {TIME_PREFERENCES.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                  <option value={CUSTOM_TIME_OPTION}>
                    Custom Time (Type Your Own Exact Time)
                  </option>
                </select>
              </div>

              <div>
                <span className="block text-sm font-medium text-[var(--foreground)] mb-1.5">
                  Tutor Preference
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[var(--secondary)] rounded-xl border border-[var(--border)]">
                  {(
                    [
                      { id: 'any', label: 'Any' },
                      { id: 'female', label: 'Female' },
                      { id: 'male', label: 'Male' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, tutorGender: opt.id }))
                      }
                      className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        formData.tutorGender === opt.id
                          ? 'bg-[var(--primary)] text-white'
                          : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {formData.preferredSlot === CUSTOM_TIME_OPTION && (
              <div>
                <label
                  htmlFor="trial-custom-time"
                  className="block text-sm font-medium text-[var(--foreground)] mb-1.5"
                >
                  Enter Your Preferred Time &amp; Days
                </label>
                <input
                  id="trial-custom-time"
                  type="text"
                  value={formData.customTimeText}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, customTimeText: e.target.value }))
                  }
                  placeholder="e.g., Mon/Wed/Fri 5:30 PM or 6:15 PM local"
                  className={`w-full px-3.5 py-2.5 text-sm rounded-xl border bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] ${
                    errors.customTimeText ? 'border-red-600' : 'border-[var(--input)]'
                  }`}
                />
                {errors.customTimeText && (
                  <p className="mt-1 text-xs text-red-700">{errors.customTimeText}</p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="trial-notes"
                className="block text-sm font-medium text-[var(--foreground)] mb-1.5"
              >
                Learning Notes / Plan Preference (Optional)
              </label>
              <input
                id="trial-notes"
                type="text"
                value={formData.notes}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="Current level, preferred plan (2–5 days/week), or siblings"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 text-sm sm:text-base font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C28E2B] focus-visible:ring-offset-2"
            >
              {isSubmitting && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {isSubmitting
                  ? 'Submitting Request...'
                  : 'Confirm My 2 Free Trial Classes'}
              </span>
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-[var(--muted-foreground)]">
              <Lock className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
              <span>No credit card needed · Zero commitment · {familyDiscountPercent}% sibling discount</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );

  return (
    <section
      id="free-trial"
      className={`${
        isStandalonePage ? 'py-10 lg:py-14 min-h-[calc(100vh-4rem)]' : 'py-16 lg:py-24'
      } bg-[var(--background)] islamic-lattice-bg`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {isStandalonePage && onBackHome && (
          <SmartBackBar label="Back to Previous Page" onBack={onBackHome} />
        )}

        {/* Dual Option Registration Architecture on Standalone #book-trial Page */}
        {isStandalonePage && orderedFeaturedTeachers.length > 0 ? (
          <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[var(--border)]">
              <div className="max-w-3xl">
                <p className="text-xs sm:text-sm font-semibold text-[#8C6218]">
                  Two Flexible Ways to Start · 100% Free First Evaluation
                </p>
                <h1
                  className="mt-1 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[var(--foreground)]"
                  style={{ textWrap: 'balance' }}
                >
                  Choose How You Would Like to{' '}
                  <span className="text-[var(--gold-heading)]">
                    Book Your Free Trial Class
                  </span>
                </h1>
              </div>

              {onCurrencyChange && (
                <CurrencySelectorDropdown
                  currency={curOpt.code}
                  onChange={onCurrencyChange}
                  detectedCountryName={detectedCountryName}
                  isManualOverride={isManualCurrencyOverride}
                  label="Rates currency"
                />
              )}
            </div>

            {/* Professional Dual-Choice Quick Switcher */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-1.5 rounded-2xl bg-[#0B3B2E]/5 border border-[#C28E2B]/25">
              <button
                type="button"
                onClick={() => {
                  setOpenRegOption('monthly');
                  window.requestAnimationFrame(() => {
                    monthlyOptionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  });
                }}
                className={`py-3 px-4 rounded-xl text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  openRegOption === 'monthly'
                    ? 'bg-[#0B3B2E] text-white shadow-md'
                    : 'bg-white text-[var(--foreground)] border border-[var(--border)] hover:border-[#C28E2B]/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
                      Recommended For Families
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-700/80 text-white">
                      2 Free Trials
                    </span>
                  </div>
                  <div className="text-sm font-bold break-words leading-snug mt-0.5">
                    Standard Monthly Packages (2–5 Days/Wk)
                  </div>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                    openRegOption === 'monthly'
                      ? 'bg-[#F5D68E] text-[#08261E]'
                      : 'bg-[#FAF7EF] text-[var(--primary)]'
                  }`}
                >
                  From {formatSimplePrice(startingMonthlyLocal, packageCurOpt.code)}/mo
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenRegOption('hourly');
                  window.requestAnimationFrame(() => {
                    hourlyOptionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  });
                }}
                className={`py-3 px-4 rounded-xl text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  openRegOption === 'hourly'
                    ? 'bg-[#0B3B2E] text-white shadow-md'
                    : 'bg-white text-[var(--foreground)] border border-[var(--border)] hover:border-[#C28E2B]/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
                      Senior Mentorship
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#8C6218] text-white">
                      1 Free Trial
                    </span>
                  </div>
                  <div className="text-sm font-bold break-words leading-snug mt-0.5">
                    Hourly Scholars &amp; Founder Muhammad Usman
                  </div>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                    openRegOption === 'hourly'
                      ? 'bg-[#F5D68E] text-[#08261E]'
                      : 'bg-[#FAF7EF] text-[var(--primary)]'
                  }`}
                >
                  Pay-As-You-Go
                </span>
              </button>
            </div>

            {/* OPTION 1: Hourly Rate Trial Class with Experienced Teachers & Founder */}
            <div
              ref={hourlyOptionRef}
              className="scroll-mt-24 rounded-3xl border border-[#C28E2B]/55 bg-white overflow-hidden shadow-sm"
            >
              <button
                type="button"
                aria-expanded={openRegOption === 'hourly'}
                onClick={() => toggleRegistrationOption('hourly')}
                className="w-full px-6 py-5 sm:px-8 sm:py-6 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7EF] transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-[#0B3B2E] text-[#F5D68E] flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                      Option 1 · Bespoke Hourly Mentorship ({orderedFeaturedTeachers.length} Scholars)
                    </p>
                    <h2 className="mt-0.5 text-lg sm:text-xl font-bold text-[var(--foreground)]">
                      Hourly Rate Trial Class With Experienced Teachers &amp; Founder
                    </h2>
                    <p className="mt-1 text-xs sm:text-sm text-[var(--muted-foreground)]">
                      Book directly with Academy Founder Muhammad Usman or our senior certified scholars—inspect profiles &amp; book right here without leaving this page.
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-[var(--primary)] shrink-0 transition-transform ${
                    openRegOption === 'hourly' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openRegOption === 'hourly' && (
                <div className="px-5 sm:px-8 pb-8 pt-2 border-t border-[var(--border)] bg-[#FAF7EF]/55">
                  <div className="mt-4 space-y-3.5">
                    {orderedFeaturedTeachers.map((teacher) => {
                      const isExpanded = expandedTeacherId === teacher.id;
                      const rate = resolveHourlyRateForCurrency(
                        teacher.hourlyRatesByCurrency,
                        curOpt.code
                      );
                      return (
                        <article
                          key={teacher.id}
                          className={`rounded-2xl border transition-all overflow-hidden ${
                            teacher.isFounder
                              ? isExpanded
                                ? 'bg-[#0B3B2E] text-white border-[#C28E2B] shadow-elegant'
                                : 'bg-[#08261E] text-white border-[#C28E2B]/80 hover:border-[#F5D68E] shadow-sm'
                              : isExpanded
                                ? 'bg-white text-[var(--foreground)] border-[#C28E2B] shadow-md'
                                : 'bg-white text-[var(--foreground)] border-[var(--border)] hover:border-[#C28E2B]/60 shadow-xs'
                          }`}
                        >
                          {/* Teacher Bar Header */}
                          <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            {/* Left: Avatar + Identity + Rating/Experience */}
                            <div
                              onClick={() =>
                                setExpandedTeacherId((prev) => (prev === teacher.id ? null : teacher.id))
                              }
                              className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer select-none group"
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setExpandedTeacherId((prev) => (prev === teacher.id ? null : teacher.id));
                                }
                              }}
                              aria-expanded={isExpanded}
                              aria-label={`Toggle details for ${teacher.name}`}
                            >
                              {teacher.photoUrl ? (
                                <img
                                  src={teacher.photoUrl}
                                  alt={teacher.name}
                                  referrerPolicy="no-referrer"
                                  className="w-13 h-13 rounded-xl object-cover border border-[#C28E2B]/50 shrink-0 group-hover:scale-105 transition-transform"
                                />
                              ) : (
                                <div
                                  className={`w-13 h-13 rounded-xl font-bold text-sm flex items-center justify-center shrink-0 ${
                                    teacher.isFounder
                                      ? 'bg-[#07261D] border border-[#F5D68E]/60 text-[#F5D68E]'
                                      : 'bg-[var(--primary)] text-[#F5D68E]'
                                  }`}
                                >
                                  {teacher.initials}
                                </div>
                              )}

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span
                                    className={`text-[11px] font-bold uppercase tracking-wider ${
                                      teacher.isFounder ? 'text-[#F5D68E]' : 'text-[#8C6218]'
                                    }`}
                                  >
                                    {teacher.isFounder
                                      ? 'Founder · Principal'
                                      : `${teacher.gender === 'female' ? 'Female' : 'Male'} Scholar`}
                                  </span>
                                  <span
                                    className={`hidden sm:inline text-xs ${
                                      teacher.isFounder ? 'text-white/40' : 'text-gray-300'
                                    }`}
                                  >
                                    ·
                                  </span>
                                  <h3 className="text-sm sm:text-base font-bold leading-snug break-words group-hover:underline">
                                    {teacher.name}
                                  </h3>
                                </div>
                                <p
                                  className={`text-xs mt-0.5 break-words ${
                                    teacher.isFounder
                                      ? 'text-white/80'
                                      : 'text-[var(--muted-foreground)]'
                                  }`}
                                >
                                  {teacher.title}
                                </p>

                                {/* Experience & Rating */}
                                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums">
                                  <span className="inline-flex items-center gap-1 font-bold">
                                    <Star
                                      className="w-3.5 h-3.5 text-[#C28E2B] fill-[#C28E2B]"
                                      aria-hidden="true"
                                    />
                                    <span>{teacher.rating.toFixed(2)}</span>
                                    <span
                                      className={`font-normal ${
                                        teacher.isFounder
                                          ? 'text-white/70'
                                          : 'text-[var(--muted-foreground)]'
                                      }`}
                                    >
                                      ({teacher.reviewCount})
                                    </span>
                                  </span>
                                  <span className="opacity-40">·</span>
                                  <span
                                    className={`inline-flex items-center gap-1 ${
                                      teacher.isFounder
                                        ? 'text-white/85'
                                        : 'text-[var(--muted-foreground)]'
                                    }`}
                                  >
                                    <Award className="w-3 h-3 text-[var(--primary)]" aria-hidden="true" />
                                    <span>{teacher.yearsExperience}+ Yrs Exp</span>
                                  </span>
                                  <span className="opacity-40">·</span>
                                  <span
                                    className={`text-[11px] ${
                                      teacher.isFounder
                                        ? 'text-white/70'
                                        : 'text-[var(--muted-foreground)]'
                                    }`}
                                  >
                                    {teacher.languages.join('/')}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Right: Hourly Rate + Action Buttons (shown in closed bar) + Dropdown Toggle */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-3 sm:pt-0 border-t sm:border-t-0 border-current/10">
                              {/* Rate and Details Row */}
                              <div className="flex items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto">
                                {/* Hourly Rate Badge (Always prominently mentioned!) */}
                                <div
                                  className={`flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border text-xs tabular-nums ${
                                    teacher.isFounder
                                      ? 'bg-white/12 border-[#F5D68E]/40 text-white'
                                      : 'bg-[#FAF7EF] border-[#C28E2B]/40 text-[var(--foreground)]'
                                  }`}
                                >
                                  <span
                                    className={`text-[11px] font-semibold uppercase tracking-wider ${
                                      teacher.isFounder ? 'text-[#F5D68E]' : 'text-[#8C6218]'
                                    }`}
                                  >
                                    Rate:
                                  </span>
                                  <strong
                                    className={`text-sm sm:text-base font-extrabold ${
                                      teacher.isFounder ? 'text-[#F5D68E]' : 'text-[var(--primary)]'
                                    }`}
                                  >
                                    {formatSimplePrice(rate, curOpt.code)}
                                  </strong>
                                  <span className="text-[11px] font-medium opacity-85">
                                    {curOpt.code}/hr
                                  </span>
                                </div>

                                {/* Dropdown / Details Toggle Button */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedTeacherId((prev) => (prev === teacher.id ? null : teacher.id))
                                  }
                                  className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                                    teacher.isFounder
                                      ? 'bg-white/10 hover:bg-white/20 text-[#F5D68E]'
                                      : 'bg-[var(--secondary)] hover:bg-[var(--border)] text-[var(--primary)]'
                                  }`}
                                  aria-expanded={isExpanded}
                                  aria-label={`${isExpanded ? 'Hide' : 'Show'} details for ${teacher.name}`}
                                >
                                  <span>{isExpanded ? 'Less' : 'Details'}</span>
                                  <ChevronDown
                                    className={`w-4 h-4 transition-transform duration-200 ${
                                      isExpanded ? 'rotate-180' : ''
                                    }`}
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>

                              {/* Action Buttons: Displayed in closed state directly on the card bar */}
                              {!isExpanded && (
                                <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:items-center">
                                  <button
                                    type="button"
                                    onClick={() => setQuickBookTeacher(teacher)}
                                    className={`w-full sm:w-auto py-2.5 px-3.5 text-xs font-bold rounded-xl transition-colors cursor-pointer text-center whitespace-nowrap shadow-xs ${
                                      teacher.isFounder
                                        ? 'bg-[#F5D68E] hover:bg-[#E7C26E] text-[#08261E]'
                                        : 'bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white'
                                    }`}
                                  >
                                    Book Trial
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setProfileModalTeacher(teacher)}
                                    className={`w-full sm:w-auto py-2.5 px-3.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer text-center whitespace-nowrap ${
                                      teacher.isFounder
                                        ? 'border-white/35 text-white hover:bg-white/10'
                                        : 'border-[var(--primary)]/35 text-[var(--primary)] bg-white hover:bg-[var(--primary-tint)]'
                                    }`}
                                  >
                                    Visit Profile
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Expanded Content: Details + Action Buttons Repositioned at Bottom */}
                          {isExpanded && (
                            <div className="px-5 pb-6 pt-2 border-t border-current/15 space-y-4 animate-in fade-in duration-200">
                              {/* Methodology & Overview */}
                              <div>
                                <p
                                  className={`text-[11px] font-bold uppercase tracking-wider mb-1 ${
                                    teacher.isFounder ? 'text-[#F5D68E]' : 'text-[#8C6218]'
                                  }`}
                                >
                                  Teaching Methodology &amp; Background
                                </p>
                                <p
                                  className={`text-xs sm:text-sm leading-relaxed ${
                                    teacher.isFounder ? 'text-white/90' : 'text-[#374151]'
                                  }`}
                                >
                                  {teacher.methodology || teacher.headline}
                                </p>
                              </div>

                              {/* Specialized Subjects & Courses */}
                              <div>
                                <p
                                  className={`text-[11px] font-bold uppercase tracking-wider mb-1.5 ${
                                    teacher.isFounder ? 'text-[#F5D68E]' : 'text-[#8C6218]'
                                  }`}
                                >
                                  Specialized Subjects &amp; Courses Taught
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {teacher.specialties.map((spec) => (
                                    <span
                                      key={spec}
                                      className={`text-xs font-medium px-2.5 py-1 rounded-lg border ${
                                        teacher.isFounder
                                          ? 'bg-white/10 border-white/20 text-white'
                                          : 'bg-[#FAF7EF] border-[#C28E2B]/30 text-[var(--primary)]'
                                      }`}
                                    >
                                      {spec}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              {/* Authority Metrics Strip */}
                              <div
                                className={`flex flex-wrap items-center gap-x-6 gap-y-2 text-xs pt-1 tabular-nums ${
                                  teacher.isFounder ? 'text-white/85' : 'text-[var(--muted-foreground)]'
                                }`}
                              >
                                <span className="inline-flex items-center gap-1.5">
                                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    <strong>{teacher.studentsTaught}+ students</strong> mentored
                                  </span>
                                </span>
                                <span>·</span>
                                <span>{teacher.ratingSummary}</span>
                                <span>·</span>
                                <span>
                                  Languages: <strong>{teacher.languages.join(' · ')}</strong>
                                </span>
                              </div>

                              {/* Action Buttons: Positioned Below Dropdown Details as Requested! */}
                              <div className="pt-3 border-t border-current/15 space-y-3">
                                <div className="text-xs opacity-90 flex flex-wrap items-center justify-between gap-2">
                                  <span>First evaluation session is <strong>100% Free</strong></span>
                                  <strong
                                    className={
                                      teacher.isFounder ? 'text-[#F5D68E]' : 'text-[var(--primary)]'
                                    }
                                  >
                                    Subsequent: {formatSimplePrice(rate, curOpt.code)} {curOpt.code}/hr
                                  </strong>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setQuickBookTeacher(teacher)}
                                    className={`w-full py-2.5 px-3 text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer text-center shadow-sm ${
                                      teacher.isFounder
                                        ? 'bg-[#F5D68E] hover:bg-[#E7C26E] text-[#08261E]'
                                        : 'bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white'
                                    }`}
                                  >
                                    Book Trial with {teacher.name.split(' ')[0]} →
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setProfileModalTeacher(teacher)}
                                    className={`w-full py-2.5 px-3 text-xs sm:text-sm font-semibold rounded-xl border transition-colors cursor-pointer text-center ${
                                      teacher.isFounder
                                        ? 'border-white/35 text-white hover:bg-white/10'
                                        : 'border-[var(--primary)]/35 text-[var(--primary)] bg-white hover:bg-[var(--primary-tint)]'
                                    }`}
                                  >
                                    Visit Complete Profile
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedTeacherId(null)}
                                    className={`w-full py-2.5 px-3 text-xs sm:text-sm font-semibold rounded-xl text-center opacity-80 hover:opacity-100 transition-opacity cursor-pointer sm:col-span-2 lg:col-span-1 ${
                                      teacher.isFounder
                                        ? 'text-[#F5D68E]'
                                        : 'text-[var(--muted-foreground)]'
                                    }`}
                                  >
                                    Close Details ↑
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* OPTION 2: Standard Monthly Fee Packages + Trial Form */}
            <div
              ref={monthlyOptionRef}
              className="scroll-mt-24 rounded-3xl border border-[var(--border)] bg-white overflow-hidden shadow-sm"
            >
              <button
                type="button"
                aria-expanded={openRegOption === 'monthly'}
                onClick={() => toggleRegistrationOption('monthly')}
                className="w-full px-6 py-5 sm:px-8 sm:py-6 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7EF] transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                    Option 2 · Ongoing 2–5 Days/Week Monthly Plans ({familyDiscountPercent}% Sibling Discount)
                  </p>
                  <h2 className="mt-0.5 text-lg sm:text-xl font-bold text-[var(--foreground)]">
                    Standard Monthly Fee Packages &amp; 2 Free Evaluation Trials
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[var(--muted-foreground)]">
                    Affordable monthly tuition starting from {formatSimplePrice(startingMonthlyLocal, packageCurOpt.code)}/month with automatic IP country &amp; timezone detection.
                  </p>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-[var(--primary)] shrink-0 transition-transform ${
                    openRegOption === 'monthly' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openRegOption === 'monthly' && (
                <div className="p-4 sm:p-6 border-t border-[var(--border)] bg-[var(--background)]">
                  {standardBookingCard}
                </div>
              )}
            </div>
          </div>
        ) : (
          standardBookingCard
        )}
      </div>

      {/* NESTED POPUP 1: Full Instructor Profile Inside Modal Overlay (Never Leaves Registration Page) */}
      {profileModalTeacher && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${profileModalTeacher.name} Profile`}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-xs p-1.5 sm:p-4 md:p-6 overflow-y-auto"
          onClick={() => setProfileModalTeacher(null)}
        >
          <div
            className="w-full max-w-6xl rounded-2xl sm:rounded-3xl border border-[#C28E2B]/60 bg-white shadow-2xl overflow-hidden max-h-[96dvh] sm:max-h-[92dvh] overflow-y-auto my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <InstructorProfilePage
              teacher={profileModalTeacher}
              allTeachers={orderedFeaturedTeachers}
              currency={curOpt.code}
              onCurrencyChange={(next) => {
                if (onCurrencyChange) onCurrencyChange(next as CurrencyCode);
              }}
              detectedCountryName={detectedCountryName}
              isManualCurrencyOverride={isManualCurrencyOverride}
              onNavigate={onNavigate || (() => {})}
              onSelectTeacher={(nextTeacher) => setProfileModalTeacher(nextTeacher)}
              isModal
              onCloseModal={() => setProfileModalTeacher(null)}
            />
          </div>
        </div>
      )}

      {/* NESTED POPUP 2: Direct Trial Booking Popup From Hourly Compact Card */}
      {quickBookTeacher && (
        <TrialBookingPopupModal
          open={Boolean(quickBookTeacher)}
          teacher={quickBookTeacher}
          selectedSlot={null}
          currencyCode={curOpt.code}
          hourlyRate={resolveHourlyRateForCurrency(
            quickBookTeacher.hourlyRatesByCurrency,
            curOpt.code
          )}
          onClose={() => setQuickBookTeacher(null)}
          zIndexClass="z-[60]"
        />
      )}
    </section>
  );
}
