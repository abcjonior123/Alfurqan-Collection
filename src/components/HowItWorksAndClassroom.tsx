import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Globe,
  MonitorPlay,
} from 'lucide-react';
import { useState } from 'react';
import {
  REGION_SCHEDULES,
  TEN_REASONS,
  type RegionCode,
} from '../data/academyData';

interface HowItWorksAndClassroomProps {
  selectedRegion: RegionCode;
  onRegionChange: (region: RegionCode) => void;
  onBookTrial: () => void;
}

export default function HowItWorksAndClassroom({
  selectedRegion,
  onRegionChange,
  onBookTrial,
}: HowItWorksAndClassroomProps) {
  const [familyImgError, setFamilyImgError] = useState(false);
  const [mushafImgError, setMushafImgError] = useState(false);

  const activeSchedule =
    REGION_SCHEDULES.find((r) => r.code === selectedRegion) ?? REGION_SCHEDULES[0];

  return (
    <section
      id="how-it-works"
      className="py-16 lg:py-24 bg-[var(--background)] border-b border-[var(--border)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 10 Reasons Editorial Split Layout (All 10 Scannable at Once) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start pb-14 border-b border-[var(--border)]">
          {/* Left Sticky Editorial Anchor */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
                Why Families Choose Alfurqan Academy
              </p>
              <h2
                className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[var(--primary)]"
                style={{ textWrap: 'balance' }}
              >
                10 Reasons Students &amp; Parents{' '}
                <span className="text-[var(--gold-heading)]">Trust Our 1-on-1 Method</span>
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
                Thoughtfully structured around clarity, patience, modern Digital Pen Tablet
                instruction, and transparent monthly plans with zero long-term contracts.
              </p>
            </div>

            <div className="pt-4 border-t border-[var(--border)] space-y-2 text-xs text-[var(--muted-foreground)]">
              <p className="font-semibold text-[var(--foreground)]">
                Private 1-on-1 · 2 Free Trial Classes · Plans From $35/mo
              </p>
              <p>
                Every benefit below is included across all kids, adults, sisters, and family
                programs.
              </p>
            </div>

            <button
              type="button"
              onClick={onBookTrial}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors cursor-pointer whitespace-nowrap shadow-elegant"
            >
              <span>Claim 2 Free Trial Classes</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Right 2-Column Editorial Numbered Index (01–10 Always Visible) */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {TEN_REASONS.map((reason) => (
              <div
                key={reason.number}
                className="rounded-2xl border border-[var(--border)] bg-white p-5 flex items-start gap-4 hover:border-[#C28E2B]/70 transition-colors duration-150"
              >
                <span className="text-lg font-bold text-[#9E6E19] tabular-nums leading-none pt-0.5 shrink-0">
                  {String(reason.number).padStart(2, '0')}
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[var(--foreground)] leading-snug">
                    {reason.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                    {reason.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Regional Timezone Scheduler + Digital Classroom Showcase */}
        <div className="mt-14 lg:mt-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Interactive Western Timezone Window Explorer */}
          <div className="lg:col-span-6 rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--primary)]">
                <Globe className="w-4 h-4 text-[#C28E2B]" aria-hidden="true" />
                <span>Live Local Timezone Availability</span>
              </div>

              <h3
                className="mt-2 text-2xl font-bold tracking-tight text-[var(--foreground)]"
                style={{ textWrap: 'balance' }}
              >
                Ultra-Flexible Timings Across USA, UK, Canada, Australia, Singapore &amp; Worldwide
              </h3>
              <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                Classes run live inside our Alfurqan Virtual Classroom Studio, Zoom, Teams, or
                Google Meet. Select your region below to inspect daily windows.
              </p>

              {/* Region Selector Tabs */}
              <div
                role="tablist"
                aria-label="Select your region timezone"
                className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[var(--secondary)] rounded-xl border border-[var(--border)]"
              >
                {REGION_SCHEDULES.map((region) => {
                  const isActive = region.code === selectedRegion;
                  return (
                    <button
                      key={region.code}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => onRegionChange(region.code)}
                      className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                        isActive
                          ? 'bg-[var(--primary)] text-white'
                          : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                      }`}
                    >
                      {region.label}
                    </button>
                  );
                })}
              </div>

              {/* Active Region Details */}
              <div className="mt-6 pt-5 border-t border-[var(--border)]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]">
                  <span className="font-semibold text-[var(--foreground)]">
                    {activeSchedule.label} Coverage
                  </span>
                  <span>{activeSchedule.timezones}</span>
                </div>

                <div className="mt-4 divide-y divide-[var(--border)] border border-[var(--border)] rounded-xl overflow-hidden bg-[var(--background)]">
                  {activeSchedule.popularWindows.map((win) => (
                    <div
                      key={win.slot}
                      className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-semibold text-[var(--foreground)] tabular-nums">
                          {win.slot}
                        </div>
                        <div className="text-xs text-[var(--muted-foreground)]">
                          {win.label}
                        </div>
                      </div>
                      <span className="text-xs font-medium text-[var(--primary)] whitespace-nowrap shrink-0">
                        {win.availability}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-[var(--muted-foreground)]">
                {activeSchedule.supportNote}
              </p>
              <button
                type="button"
                onClick={onBookTrial}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CalendarCheck className="w-4 h-4" aria-hidden="true" />
                <span>Reserve {activeSchedule.code} Trial</span>
              </button>
            </div>
          </div>

          {/* Right: Editorial Classroom Visuals + Digital Pen Tablet Method Box */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 flex-1">
              <div className="relative rounded-2xl overflow-hidden border border-[var(--border)] bg-[var(--secondary)] min-h-[240px]">
                {!familyImgError ? (
                  <img
                    src="/src/assets/images/classroom_digital_learning_1796316218885.jpg"
                    alt="Mother and child smiling together during a live 1-on-1 online Quran lesson at home"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    onError={() => setFamilyImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[240px] flex flex-col items-center justify-center p-6 bg-[var(--primary)] text-white text-center">
                    <MonitorPlay className="w-8 h-8 mb-2 text-[#E4B85A]" aria-hidden="true" />
                    <p className="text-sm font-medium">Child-Safe Live 1-on-1 Classroom</p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-4">
                  <p className="text-xs font-medium text-white">
                    Patient 1-on-1 instruction with zero commute
                  </p>
                </div>
              </div>

              <div className="relative rounded-2xl overflow-hidden border border-[var(--border)] bg-[var(--secondary)] min-h-[240px]">
                {!mushafImgError ? (
                  <img
                    src="/src/assets/images/mushaf_uthmani_detail_1796316220007.jpg"
                    alt="Open Uthmani script Quran Mushaf on a carved wooden rehal in warm daylight"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    onError={() => setMushafImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[240px] flex flex-col items-center justify-center p-6 bg-[#145341] text-white text-center">
                    <p className="font-uthmani text-2xl" lang="ar">
                      اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ
                    </p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-4">
                  <p className="text-xs font-medium text-white">
                    Authentic Uthmani Madinah script shared live
                  </p>
                </div>
              </div>
            </div>

            {/* Digital Pen Tablet & Student Progress Highlight */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--primary)] text-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/15">
                <div>
                  <p className="text-xs font-medium text-[#F5D68E]">
                    Interactive Online Pedagogy
                  </p>
                  <h4 className="text-base font-bold text-white mt-0.5">
                    Digital Pen Tablet Teaching Method &amp; Progress Reports
                  </h4>
                </div>
                <span className="text-xs text-white/80">
                  Live Studio · Zoom · Meet
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div className="flex items-start gap-2">
                  <CheckCircle2
                    className="w-4 h-4 text-[#F5D68E] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="text-white/90 text-xs leading-relaxed">
                    Teachers draw letter shapes, Tajweed marks &amp; grammar trees live
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2
                    className="w-4 h-4 text-[#F5D68E] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="text-white/90 text-xs leading-relaxed">
                    Recorded lessons &amp; written rules shared for effortless home revision
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2
                    className="w-4 h-4 text-[#F5D68E] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="text-white/90 text-xs leading-relaxed">
                    Make-up classes &amp; Certificate of Completion included
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
