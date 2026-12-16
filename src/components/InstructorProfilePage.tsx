import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Headphones,
  Languages,
  Play,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { COURSES, type CourseItem } from '../data/academyData';
import {
  sortFeaturedTeachers,
  type FeaturedTeacherProfile,
} from '../data/featuredTeachersData';
import { useSlowAutoSlider } from '../hooks/useSlowAutoSlider';
import {
  formatSimplePrice,
  resolveHourlyRateForCurrency,
} from '../utils/currencyEngine';
import {
  buildConvertedTeacherBuckets,
  getDefaultBrowserTimezone,
  VISITOR_TZ_PRESETS,
} from '../utils/instructorSlots';
import CourseSyllabusModal from './CourseSyllabusModal';
import CurrencySelectorDropdown from './CurrencySelectorDropdown';
import type { PageRoute } from './Header';
import MediaPreviewModal, { type MediaModalItem } from './MediaPreviewModal';
import { SmartBackBar } from './SmartNavigationControls';
import TrialBookingPopupModal, {
  type SelectedTrialSlot,
} from './TrialBookingPopupModal';

interface InstructorProfilePageProps {
  teacher: FeaturedTeacherProfile;
  allTeachers?: FeaturedTeacherProfile[];
  currency: string;
  onCurrencyChange: (nextCurrency: string) => void;
  detectedCountryName?: string;
  isManualCurrencyOverride?: boolean;
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onSelectTeacher?: (teacher: FeaturedTeacherProfile) => void;
  isModal?: boolean;
  onCloseModal?: () => void;
  onGoBack?: () => void;
}

export default function InstructorProfilePage({
  teacher,
  allTeachers = [],
  currency,
  onCurrencyChange,
  detectedCountryName,
  isManualCurrencyOverride = false,
  onNavigate,
  onSelectTeacher,
  isModal = false,
  onCloseModal,
  onGoBack,
}: InstructorProfilePageProps) {
  const browserTz = useMemo(() => getDefaultBrowserTimezone(), []);

  const [visitorTimezone, setVisitorTimezone] = useState<string>(browserTz);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(0);
  const [selectedSlot, setSelectedSlot] = useState<SelectedTrialSlot | null>(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [mediaModalItem, setMediaModalItem] = useState<MediaModalItem | null>(null);
  const [syllabusCourse, setSyllabusCourse] = useState<CourseItem | null>(null);
  const scheduleSectionRef = useRef<HTMLDivElement | null>(null);
  const reviewsSliderRef = useRef<HTMLDivElement | null>(null);
  const profileTopRef = useRef<HTMLDivElement | null>(null);

  const hasSubModalOpen = Boolean(bookingModalOpen || mediaModalItem || syllabusCourse);

  const { scrollByStep: scrollReviewsStep } = useSlowAutoSlider({
    containerRef: reviewsSliderRef,
    enabled: (teacher.reviews?.length || 0) > 1 && !hasSubModalOpen,
    speedPxPerSec: 18,
    resetKey: teacher.id,
  });

  // Scroll back to top of teacher profile when switching to a related teacher
  useEffect(() => {
    setSelectedSlot(null);
    setSelectedDayIdx(0);
    if (isModal) {
      profileTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [teacher.id, isModal]);

  const hourlyRate = resolveHourlyRateForCurrency(teacher.hourlyRatesByCurrency, currency);

  const dayBuckets = useMemo(
    () => buildConvertedTeacherBuckets(teacher, visitorTimezone, 8),
    [teacher, visitorTimezone]
  );

  // Automatically select the first day that has open slots if current day is empty
  useEffect(() => {
    if (dayBuckets.length > 0) {
      const cur = dayBuckets[selectedDayIdx];
      if (!cur || cur.slots.length === 0) {
        const firstValid = dayBuckets.findIndex((b) => b.slots.length > 0);
        if (firstValid !== -1 && firstValid !== selectedDayIdx) {
          setSelectedDayIdx(firstValid);
        }
      }
    }
  }, [dayBuckets, selectedDayIdx]);

  const activeDay = dayBuckets[selectedDayIdx] || dayBuckets[0];

  const scrollToSchedulePicker = () => {
    scheduleSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleBookTrialClick = () => {
    if (selectedSlot) {
      setBookingModalOpen(true);
      return;
    }
    const firstBucket = dayBuckets.find((b) => b.slots.length > 0);
    if (firstBucket && firstBucket.slots[0]) {
      const s = firstBucket.slots[0];
      setSelectedSlot({
        dateIso: s.studentDateIso,
        dateLabel: s.studentDateLabel,
        studentTimeSlot: s.studentTime12,
        studentTimezone: visitorTimezone,
        teacherTimeSlot: s.teacherTime12,
      });
      setBookingModalOpen(true);
      return;
    }
    scrollToSchedulePicker();
  };

  const matchedCourses = COURSES.filter((c) => teacher.courseIds.includes(c.id));

  const relatedTeachers = useMemo(() => {
    const source = allTeachers.length > 0 ? allTeachers : [teacher];
    return sortFeaturedTeachers(
      source.filter((t) => t.active !== false && t.id !== teacher.id)
    );
  }, [allTeachers, teacher]);

  const handleBackNavigation = () => {
    if (onCloseModal) {
      onCloseModal();
      return;
    }
    if (onGoBack) {
      onGoBack();
      return;
    }
    onNavigate({ type: 'home' }, 'featured-teachers');
  };

  const subModalZClass = isModal ? 'z-[70]' : 'z-[60]';

  return (
    <div ref={profileTopRef} className="bg-[var(--background)]">
      {/* HERO SECTION: Bespoke Ultra-Premium Founder Layout OR Clean Scholarly Layout */}
      <section
        className={
          teacher.isFounder
            ? 'bg-[#08261E] text-white border-b-4 border-[#C28E2B] pt-7 pb-12 lg:pt-10 lg:pb-16'
            : 'bg-white border-b border-[var(--border)] pt-7 pb-12 lg:pt-10 lg:pb-14'
        }
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {isModal && onCloseModal ? (
            <div
              className={`sticky top-0 z-20 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 pb-3 pt-2 mb-6 border-b border-current/15 flex items-center justify-between gap-3 backdrop-blur-md ${
                teacher.isFounder ? 'bg-[#08261E]/95' : 'bg-white/95'
              }`}
            >
              <button
                type="button"
                onClick={onCloseModal}
                className={`inline-flex items-center gap-2 text-xs sm:text-sm font-semibold cursor-pointer ${
                  teacher.isFounder
                    ? 'text-[#F5D68E] hover:text-white'
                    : 'text-[var(--primary)] hover:text-[var(--primary-deep)]'
                }`}
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Registration Options</span>
              </button>
              <button
                type="button"
                onClick={onCloseModal}
                aria-label="Close instructor profile popup"
                className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                  teacher.isFounder
                    ? 'bg-white/10 hover:bg-white/20 text-white'
                    : 'bg-[var(--secondary)] hover:bg-[var(--border)] text-[var(--foreground)]'
                }`}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className={teacher.isFounder ? '[&_button]:!text-[#F5D68E]' : ''}>
              <SmartBackBar
                label="Back to Previous View"
                onBack={handleBackNavigation}
              />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Instructor Identity + Highlighted Expertise & Credentials + Media Samples */}
            <div className="lg:col-span-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                {teacher.photoUrl ? (
                  <img
                    src={teacher.photoUrl}
                    alt={teacher.name}
                    referrerPolicy="no-referrer"
                    className={`w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-cover shrink-0 ${
                      teacher.isFounder
                        ? 'border-2 border-[#F5D68E]'
                        : 'border-2 border-[var(--primary)]/25'
                    }`}
                  />
                ) : (
                  <div
                    className={`w-24 h-24 sm:w-28 sm:h-28 rounded-3xl font-bold text-3xl flex items-center justify-center shrink-0 ${
                      teacher.isFounder
                        ? 'bg-[#0D4D3B] border-2 border-[#F5D68E]/70 text-[#F5D68E]'
                        : 'bg-[var(--primary)] text-[#F5D68E]'
                    }`}
                  >
                    {teacher.initials}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs sm:text-sm font-bold uppercase tracking-wider ${
                      teacher.isFounder ? 'text-[#F5D68E]' : 'text-[#8C6218]'
                    }`}
                  >
                    {teacher.title}
                  </p>
                  <h1
                    className={`mt-1 text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight break-words ${
                      teacher.isFounder ? 'text-white' : 'text-[var(--foreground)]'
                    }`}
                  >
                    {teacher.name}
                  </h1>
                  <p
                    className={`mt-1.5 text-xs sm:text-sm font-semibold ${
                      teacher.isFounder ? 'text-emerald-100/95' : 'text-[var(--primary)]'
                    }`}
                  >
                    {teacher.credentials}
                  </p>

                  {/* Mobile-Only Instant Hourly Rate Pill for Immediate Clarity */}
                  <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs tabular-nums lg:hidden">
                    <span className={teacher.isFounder ? 'text-[#F5D68E] font-bold' : 'text-[#8C6218] font-bold'}>
                      Hourly Rate:
                    </span>
                    <strong className={teacher.isFounder ? 'text-white text-sm font-extrabold' : 'text-[var(--primary)] text-sm font-extrabold'}>
                      {formatSimplePrice(hourlyRate, currency)}
                    </strong>
                    <span className={teacher.isFounder ? 'text-white/70' : 'text-[var(--muted-foreground)]'}>
                      {currency}/hr
                    </span>
                  </div>
                </div>
              </div>

              <p
                className={`text-base sm:text-lg leading-relaxed max-w-3xl ${
                  teacher.isFounder ? 'text-white/90' : 'text-[var(--muted-foreground)]'
                }`}
              >
                {teacher.headline}
              </p>

              {/* Prominent Highlighted Core Expertise & Subjects Strip */}
              <div
                className={`rounded-2xl border p-4 ${
                  teacher.isFounder
                    ? 'bg-white/8 border-[#F5D68E]/40 text-white'
                    : 'bg-[#FAF7EF] border-[#C28E2B]/40 text-[var(--foreground)]'
                }`}
              >
                <div
                  className={`text-[11px] font-bold uppercase tracking-wider mb-1.5 ${
                    teacher.isFounder ? 'text-[#F5D68E]' : 'text-[#8C6218]'
                  }`}
                >
                  Core Expertise &amp; Specialized Courses
                </div>
                <p className="text-xs sm:text-sm font-semibold leading-relaxed">
                  {teacher.specialties.join('  ·  ')}
                </p>
              </div>

              {/* Authority Metrics Row */}
              <div
                className={`grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-x-7 sm:gap-y-2.5 pt-2 pb-4 border-b text-xs sm:text-sm ${
                  teacher.isFounder
                    ? 'border-white/15 text-white/95'
                    : 'border-[var(--border)] text-[var(--foreground)]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Star
                    className="w-4 h-4 text-[#C28E2B] fill-[#C28E2B]"
                    aria-hidden="true"
                  />
                  <strong className={teacher.isFounder ? 'text-[#F5D68E]' : 'text-[#8C6218]'}>
                    {teacher.rating.toFixed(2)} / 5.0
                  </strong>{' '}
                  ({teacher.reviewCount} Reviews)
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Users
                    className={`w-4 h-4 ${teacher.isFounder ? 'text-[#F5D68E]' : 'text-[var(--primary)]'}`}
                    aria-hidden="true"
                  />
                  <strong>{teacher.studentsTaught}+ Students</strong> Mentored
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Award
                    className={`w-4 h-4 ${teacher.isFounder ? 'text-[#F5D68E]' : 'text-[var(--primary)]'}`}
                    aria-hidden="true"
                  />
                  <strong>{teacher.yearsExperience}+ Years</strong> Exp
                </span>
                <span className="inline-flex items-center gap-1.5 col-span-2 sm:col-span-1">
                  <Languages
                    className={`w-4 h-4 ${teacher.isFounder ? 'text-[#F5D68E]' : 'text-[var(--primary)]'}`}
                    aria-hidden="true"
                  />
                  {teacher.languages.join(' · ')}
                </span>
              </div>

              {/* In-Page Audio / Video Showcase Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setMediaModalItem({
                      kind: 'tilawat',
                      instructorName: teacher.name,
                      title: teacher.tilawatSample.title,
                      subtitle: teacher.tilawatSample.surahLabel,
                      durationLabel: teacher.tilawatSample.durationLabel,
                      description: teacher.tilawatSample.description,
                      mediaUrl: teacher.tilawatSample.mediaUrl,
                      mediaType: teacher.tilawatSample.mediaType,
                    })
                  }
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    teacher.isFounder
                      ? 'bg-[#F5D68E] hover:bg-[#E7C26E] text-[#08261E]'
                      : 'bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white'
                  }`}
                >
                  <Headphones className="w-4 h-4" aria-hidden="true" />
                  <span>Listen to Tilawat Sample</span>
                </button>

                {teacher.courseDemos.map((demo) => (
                  <button
                    key={demo.id}
                    type="button"
                    onClick={() =>
                      setMediaModalItem({
                        kind: 'demo',
                        instructorName: teacher.name,
                        title: demo.title,
                        subtitle: `${demo.courseTitle} · ${demo.durationLabel}`,
                        durationLabel: demo.durationLabel,
                        description: demo.description,
                        mediaUrl: demo.mediaUrl,
                        mediaType: demo.mediaType,
                      })
                    }
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                      teacher.isFounder
                        ? 'border-white/30 hover:border-[#F5D68E] text-white'
                        : 'border-[var(--primary)]/30 hover:bg-[var(--primary-tint)] text-[var(--primary)]'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{demo.courseTitle} Demo</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Right Hourly Rate & Instant Trial Box */}
            <aside
              className={`lg:col-span-4 rounded-2xl border p-6 space-y-5 ${
                teacher.isFounder
                  ? 'bg-white text-[var(--foreground)] border-[#C28E2B] shadow-2xl'
                  : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] shadow-sm'
              }`}
            >
              <div className="flex items-start justify-between gap-2 pb-4 border-b border-[var(--border)]">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                    Private 1-on-1 Hourly Rate
                  </p>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-3xl sm:text-4xl font-bold text-[var(--primary)] tabular-nums">
                      {formatSimplePrice(hourlyRate, currency)}
                    </span>
                    <span className="text-sm font-semibold text-[var(--muted-foreground)]">
                      {currency} / hour
                    </span>
                  </div>
                </div>
              </div>

              <CurrencySelectorDropdown
                currency={currency}
                onChange={onCurrencyChange}
                detectedCountryName={detectedCountryName}
                isManualOverride={isManualCurrencyOverride}
                label="Currency for hourly rate"
              />

              <ul className="space-y-2 text-xs sm:text-sm text-[#374151]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>First 1-on-1 evaluation trial class is 100% Free</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Digital Pen Tablet Mushaf &amp; personalized study plan</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Flexible weekly hours (cancel or reschedule anytime)</span>
                </li>
              </ul>

              <button
                type="button"
                onClick={scrollToSchedulePicker}
                className="w-full py-3.5 px-5 text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors cursor-pointer shadow-elegant"
              >
                Select Your Time Below ↓
              </button>
            </aside>
          </div>
        </div>
      </section>

      {/* SMART TIMEZONE AVAILABILITY PICKER */}
      <section
        ref={scheduleSectionRef}
        id="schedule-picker"
        className="scroll-mt-20 py-12 lg:py-16 border-b border-[var(--border)] bg-white"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[var(--border)]">
            <div className="max-w-2xl">
              <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-1.5">
                Live Smart Timezone Scheduler
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
                Select Your Preferred Date &amp; Time Slot
              </h2>
              <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                All opening times below are automatically converted from {teacher.name}’s schedule into{' '}
                <strong className="text-[var(--foreground)]">{visitorTimezone}</strong>—zero timezone
                math required.
              </p>
            </div>

            <div className="flex flex-col gap-1 shrink-0">
              <label htmlFor="visitor-tz-select" className="text-xs font-semibold text-[var(--foreground)] inline-flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                <span>Your Viewing Timezone</span>
              </label>
              <select
                id="visitor-tz-select"
                value={visitorTimezone}
                onChange={(e) => {
                  setVisitorTimezone(e.target.value);
                  setSelectedSlot(null);
                }}
                className="px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl border border-[var(--input)] bg-[var(--background)] text-[var(--foreground)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
              >
                {!VISITOR_TZ_PRESETS.some((z) => z.value === browserTz) && (
                  <option value={browserTz}>{browserTz} (Detected Browser Time)</option>
                )}
                {VISITOR_TZ_PRESETS.map((z) => (
                  <option key={z.value} value={z.value}>
                    {z.label} ({z.value})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 7-Day Selector Tabs */}
          <div className="mt-6 flex overflow-x-auto gap-2.5 pb-2 gold-scrollbar">
            {dayBuckets.map((day, idx) => {
              const isSelected = idx === selectedDayIdx;
              return (
                <button
                  key={day.dateIso}
                  type="button"
                  onClick={() => setSelectedDayIdx(idx)}
                  className={`px-4 py-2.5 rounded-xl border text-left shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)]/50'
                  }`}
                >
                  <div className="text-xs font-bold">{day.dateLabel}</div>
                  <div
                    className={`text-[11px] tabular-nums ${
                      isSelected ? 'text-[#F5D68E]' : 'text-[var(--muted-foreground)]'
                    }`}
                  >
                    {day.slots.length} open slot{day.slots.length === 1 ? '' : 's'}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Available Converted Time Slots Grid */}
          {activeDay && activeDay.slots.length > 0 ? (
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {activeDay.slots.map((slot) => {
                const isChosen =
                  selectedSlot?.dateIso === slot.studentDateIso &&
                  selectedSlot?.studentTimeSlot === slot.studentTime12;
                return (
                  <button
                    key={slot.key}
                    type="button"
                    onClick={() =>
                      setSelectedSlot({
                        dateIso: slot.studentDateIso,
                        dateLabel: slot.studentDateLabel,
                        studentTimeSlot: slot.studentTime12,
                        studentTimezone: visitorTimezone,
                        teacherTimeSlot: slot.teacherTime12,
                      })
                    }
                    className={`rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer ${
                      isChosen
                        ? 'bg-[#0B3B2E] text-white border-[#C28E2B] ring-2 ring-[#C28E2B]/40 shadow-sm'
                        : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)]'
                    }`}
                  >
                    <div className="text-sm font-bold tabular-nums inline-flex items-center gap-1.5">
                      <Clock
                        className={`w-3.5 h-3.5 ${isChosen ? 'text-[#F5D68E]' : 'text-[var(--primary)]'}`}
                        aria-hidden="true"
                      />
                      <span>{slot.studentTime12}</span>
                    </div>
                    <div
                      className={`mt-1 text-[11px] ${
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
            <div className="mt-6 rounded-2xl border border-dashed border-[#C28E2B]/50 p-6 sm:p-8 text-center bg-[#FAF7EF]/60 space-y-2">
              <Clock className="w-7 h-7 text-[#C28E2B] mx-auto opacity-80" aria-hidden="true" />
              <p className="text-sm font-bold text-[var(--foreground)]">
                No open evaluation slots for {activeDay?.dateLabel || 'this date'}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
                All scheduled slots on this day are currently booked or past the booking window. Please choose another date tab above, or switch your viewing timezone.
              </p>
              {dayBuckets.some((b) => b.slots.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    const firstWithSlots = dayBuckets.findIndex((b) => b.slots.length > 0);
                    if (firstWithSlots !== -1) setSelectedDayIdx(firstWithSlots);
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[var(--primary)] bg-white border border-[var(--primary)]/30 rounded-xl hover:bg-[var(--primary)] hover:text-white transition-colors cursor-pointer"
                >
                  Jump to First Available Day →
                </button>
              )}
            </div>
          )}

          {/* Selected Slot Action Strip */}
          <div className="mt-8 rounded-2xl border border-[#C28E2B]/45 bg-[#FAF7EF] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                {selectedSlot ? 'Selected Trial Window' : 'Pick a Time Above to Continue'}
              </div>
              {selectedSlot ? (
                <p className="text-sm sm:text-base font-bold text-[var(--foreground)] inline-flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
                  <span>
                    {selectedSlot.dateLabel} at {selectedSlot.studentTimeSlot} ({selectedSlot.studentTimezone})
                  </span>
                </p>
              ) : (
                <p className="text-sm text-[var(--muted-foreground)]">
                  Click any time slot above, then press Book Trial Class to reserve your free 1-on-1 evaluation.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleBookTrialClick}
              className="px-6 py-3.5 text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-elegant"
            >
              {teacher.isFounder ? 'Book Trial Class With Founder →' : 'Book Trial Class →'}
            </button>
          </div>
        </div>
      </section>

      {/* BIOGRAPHY, TEACHING METHODOLOGY, COURSES (IN-PAGE SYLLABUS POPUP) & ACHIEVEMENTS */}
      <section className="py-12 lg:py-16 border-b border-[var(--border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <article className="rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8 space-y-3">
              <p className="text-xs font-semibold text-[#8C6218]">Scholarly Biography</p>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)]">
                About {teacher.name}
              </h2>
              <p className="text-sm sm:text-base text-[#374151] leading-relaxed whitespace-pre-line">
                {teacher.bio}
              </p>
            </article>

            <article className="rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8 space-y-3">
              <p className="text-xs font-semibold text-[#8C6218]">How Lessons Are Taught</p>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)]">
                1-on-1 Teaching Methodology
              </h2>
              <p className="text-sm sm:text-base text-[#374151] leading-relaxed whitespace-pre-line">
                {teacher.methodology}
              </p>
            </article>
          </div>

          <div className="lg:col-span-5 space-y-6">
            {/* Achievements */}
            <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--primary)]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[var(--foreground)]">
                  Qualifications &amp; Achievements
                </h2>
              </div>
              <ul className="space-y-3 text-sm text-[#374151]">
                {teacher.achievements.map((ach) => (
                  <li key={ach} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[var(--primary)] shrink-0 mt-1" aria-hidden="true" />
                    <span>{ach}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Courses Taught -> Opens Syllabus Popup (Zero Page Redirect) */}
            <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-4">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[var(--primary)]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[var(--foreground)]">
                  Subjects &amp; Courses Taught
                </h2>
              </div>
              <p className="text-xs text-[var(--muted-foreground)]">
                Click any subject below to inspect its complete curriculum syllabus right here in a popup.
              </p>
              <div className="space-y-2.5">
                {matchedCourses.map((course) => (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => setSyllabusCourse(course)}
                    className="w-full text-left rounded-xl border border-[var(--border)] bg-[var(--background)] hover:border-[#C28E2B] hover:bg-white px-4 py-3 transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-bold text-[var(--foreground)]">{course.title}</div>
                      <div className="text-xs text-[var(--muted-foreground)]">{course.audience}</div>
                    </div>
                    <span className="text-xs font-semibold text-[var(--primary)] shrink-0">
                      View Syllabus →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-10 rounded-2xl border border-[#C28E2B]/50 bg-[#FAF7EF] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                Ready to Start With {teacher.name}?
              </p>
              <p className="text-sm sm:text-base font-bold text-[var(--foreground)]">
                Pick an open slot above in your local timezone for your free 1-on-1 evaluation
              </p>
            </div>
            <button
              type="button"
              onClick={scrollToSchedulePicker}
              className="px-6 py-3.5 text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-elegant"
            >
              Book Your Time Slot ↑
            </button>
          </div>
        </div>
      </section>

      {/* 6 VERIFIED STUDENT & FAMILY REVIEWS IN SLOW AUTO-SLIDER */}
      {teacher.reviews.length > 0 && (
        <section className="py-12 lg:py-16 bg-white border-b border-[var(--border)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8">
              <div className="max-w-2xl">
                <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-1.5">
                  Verified Parent &amp; Adult Student Feedback · {teacher.reviews.length} Featured Reviews
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[var(--foreground)]">
                  What Families Say About {teacher.name}
                </h2>
              </div>
              <div className="inline-flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollReviewsStep('prev', 0.72)}
                  aria-label="Previous review"
                  className="w-9 h-9 rounded-xl border border-[var(--border)] bg-white hover:border-[#C28E2B] flex items-center justify-center text-[var(--primary)] cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollReviewsStep('next', 0.72)}
                  aria-label="Next review"
                  className="w-9 h-9 rounded-xl border border-[var(--border)] bg-white hover:border-[#C28E2B] flex items-center justify-center text-[var(--primary)] cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              ref={reviewsSliderRef}
              className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory gold-scrollbar"
            >
              {teacher.reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="w-[86vw] min-w-[285px] sm:w-[360px] sm:min-w-[360px] snap-start shrink-0 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5 text-[#C28E2B]" aria-label={`${rev.rating} out of 5 stars`}>
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${i < Math.round(rev.rating) ? 'fill-[#C28E2B]' : 'opacity-30'}`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                      <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
                        {rev.verifiedDate}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-[var(--foreground)] leading-relaxed">
                      &ldquo;{rev.quote}&rdquo;
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[var(--border)] text-xs">
                    <div className="font-bold text-[var(--foreground)]">
                      {rev.authorName} · {rev.location}
                    </div>
                    <div className="text-[var(--primary)] font-medium mt-0.5">
                      {rev.courseTitle}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* RELATED TEACHERS & FOUNDER AT BOTTOM OF PROFILE */}
      {relatedTeachers.length > 0 && (
        <section className="py-12 lg:py-16 bg-[var(--background)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl pb-7">
              <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-1">
                Explore Other Hourly Mentors
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)]">
                {teacher.isFounder
                  ? 'Senior Certified Scholars Teaching Alongside Our Founder'
                  : 'Compare With Our Founder & Senior Certified Scholars'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {relatedTeachers.map((other) => {
                const otherRate = resolveHourlyRateForCurrency(
                  other.hourlyRatesByCurrency,
                  currency
                );
                return (
                  <article
                    key={other.id}
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                      other.isFounder
                        ? 'bg-[#0B3B2E] text-white border-[#C28E2B]'
                        : 'bg-white text-[var(--foreground)] border-[var(--border)] hover:border-[#C28E2B]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-11 h-11 rounded-xl font-bold text-sm flex items-center justify-center shrink-0 ${
                            other.isFounder
                              ? 'bg-[#07261D] border border-[#F5D68E]/60 text-[#F5D68E]'
                              : 'bg-[var(--primary)] text-[#F5D68E]'
                          }`}
                        >
                          {other.initials}
                        </div>
                        <div className="min-w-0">
                          <p
                            className={`text-[11px] font-bold ${
                              other.isFounder ? 'text-[#F5D68E]' : 'text-[#8C6218]'
                            }`}
                          >
                            {other.isFounder ? 'Founder · Principal' : `${other.yearsExperience}+ Yrs Exp`}
                          </p>
                          <h3 className="text-base font-bold leading-snug">{other.name}</h3>
                          <p
                            className={`text-xs mt-0.5 ${
                              other.isFounder ? 'text-white/80' : 'text-[var(--muted-foreground)]'
                            }`}
                          >
                            {other.title}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`mt-3 pt-3 border-t text-xs space-y-1 tabular-nums ${
                          other.isFounder ? 'border-white/15' : 'border-[var(--border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Star className="w-3.5 h-3.5 text-[#C28E2B] fill-[#C28E2B]" aria-hidden="true" />
                            {other.rating.toFixed(2)} ({other.reviewCount})
                          </span>
                          <span
                            className={`font-bold ${
                              other.isFounder ? 'text-[#F5D68E]' : 'text-[var(--primary)]'
                            }`}
                          >
                            {formatSimplePrice(otherRate, currency)}/hr
                          </span>
                        </div>
                        <p
                          className={`line-clamp-2 ${
                            other.isFounder ? 'text-white/80' : 'text-[var(--muted-foreground)]'
                          }`}
                        >
                          {other.specialties.slice(0, 2).join(' · ')}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (onSelectTeacher) {
                          onSelectTeacher(other);
                        } else {
                          onNavigate({ type: 'tutor', slug: other.slug });
                        }
                      }}
                      className={`w-full py-2.5 px-3 text-xs font-semibold rounded-xl transition-colors cursor-pointer text-center ${
                        other.isFounder
                          ? 'bg-[#F5D68E] hover:bg-[#E7C26E] text-[#08261E]'
                          : 'bg-[var(--background)] hover:bg-[var(--primary)] hover:text-white text-[var(--primary)] border border-[var(--primary)]/30'
                      }`}
                    >
                      Visit {other.isFounder ? 'Founder' : 'Scholar'} Profile →
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Nested In-Page Popups (Stacked Cleanly Above Profile Modal If Embedded) */}
      <CourseSyllabusModal
        course={syllabusCourse}
        instructorName={teacher.name}
        onClose={() => setSyllabusCourse(null)}
        onBookTrial={handleBookTrialClick}
        zIndexClass={subModalZClass}
      />

      <MediaPreviewModal
        item={mediaModalItem}
        onClose={() => setMediaModalItem(null)}
        onBookTrial={handleBookTrialClick}
        zIndexClass={subModalZClass}
      />

      <TrialBookingPopupModal
        open={bookingModalOpen}
        teacher={teacher}
        selectedSlot={selectedSlot}
        currencyCode={currency}
        hourlyRate={hourlyRate}
        onClose={() => setBookingModalOpen(false)}
        zIndexClass={subModalZClass}
      />
    </div>
  );
}
