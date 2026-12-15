import { ArrowRight, BookOpen } from 'lucide-react';
import { useState } from 'react';

interface HeroSectionProps {
  onBookTrial: () => void;
}

const PROOF_METRICS = [
  {
    value: '9+ Years',
    label: 'Teaching Excellence',
    context: 'Serving students globally since April 2016',
  },
  {
    value: '1,000+',
    label: 'Students Guided',
    context: 'Across USA, UK, Canada, Australia, Singapore & Worldwide',
  },
  {
    value: '4.9 / 5',
    label: 'Parent & Student Rating',
    context: 'Verified reviews on Facebook & Google',
  },
  {
    value: 'From $35',
    label: 'Affordable Monthly Plans',
    context: 'Plus 10% family & sibling discount',
  },
];

export default function HeroSection({ onBookTrial }: HeroSectionProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-18">
        {/* 2-Column Balanced Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Narrative & Conversion Column */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            {/* Uthmani Quranic Opening Verse */}
            <div className="mb-5 pb-5 border-b border-[var(--border)]">
              <p
                lang="ar"
                className="font-uthmani text-2xl sm:text-[28px] text-[var(--primary)] tracking-normal text-right sm:text-left"
              >
                ﴿ وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا ﴾
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[var(--muted-foreground)]">
                “And recite the Quran with measured recitation.” — Surah Al-Muzzammil 73:4
              </p>
            </div>

            {/* Quiet Unboxed Worldwide Audience Line */}
            <p className="text-xs sm:text-sm font-medium text-[#8C6218] mb-3">
              Alfurqan Academy · Live 1-on-1 &amp; Recorded Quran Classes Worldwide
            </p>

            {/* Primary H1 Display Headline (Dual-Color Emerald + Academy Gold) */}
            <h1
              className="text-[var(--primary)] font-bold tracking-tight leading-[1.12] max-w-2xl"
              style={{
                fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                textWrap: 'balance',
              }}
            >
              Learn Quran, Tajweed, Hifz &amp; Arabic{' '}
              <span className="text-[var(--gold-heading)]">Live 1-on-1 From Home</span>
            </h1>

            <p className="mt-5 text-base sm:text-lg text-[var(--muted-foreground)] leading-relaxed max-w-xl">
              Serving students in the USA, UK, Canada, Australia, Singapore, and worldwide
              with personal 1-on-1 live classes plus self-paced video courses and ebooks—in
              Quran Reading with Tajweed, Hifz, Understand Quran, Islamic Studies, and Arabic.
            </p>

            {/* Primary CTA + Quiet Secondary Link */}
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={onBookTrial}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm sm:text-base font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer shadow-elegant focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C28E2B] focus-visible:ring-offset-2"
              >
                <span>Claim 2 Free Trial Classes</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <a
                href="#courses"
                className="inline-flex items-center gap-1.5 text-sm sm:text-base font-semibold text-[var(--primary)] hover:text-[var(--primary-deep)] underline underline-offset-4 decoration-[#C28E2B]/60 hover:decoration-[var(--primary)] transition-colors whitespace-nowrap shrink-0 py-2"
              >
                Explore 9 Courses &amp; Short Tracks
              </a>
            </div>

            {/* Unboxed Metadata Guarantee Line */}
            <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm text-[var(--muted-foreground)]">
              <span>No credit card required</span>
              <span aria-hidden="true" className="text-[#C28E2B]">
                ·
              </span>
              <span>Male &amp; female tutors</span>
              <span aria-hidden="true" className="text-[#C28E2B]">
                ·
              </span>
              <span>10% family discount on all plans</span>
            </div>
          </div>

          {/* Right Editorial Hero Visual */}
          <div className="lg:col-span-6 flex">
            <div className="relative w-full min-h-[280px] sm:min-h-[380px] lg:min-h-full rounded-2xl overflow-hidden border border-[var(--border)] bg-[var(--secondary)] shadow-elegant">
              {!imgError ? (
                <img
                  src="/src/assets/images/hero_quran_study_1796316218868.jpg"
                  alt="Open Quran Mushaf on a walnut wooden stand beside a laptop in a bright sunlit home study"
                  referrerPolicy="no-referrer"
                  fetchPriority="high"
                  decoding="async"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover lg:h-full"
                />
              ) : (
                <div className="w-full h-full min-h-[320px] flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#0B3B2E] to-[#145341] text-white">
                  <BookOpen className="w-10 h-10 mb-3 text-[#E4B85A]" aria-hidden="true" />
                  <p className="font-uthmani text-2xl mb-1" lang="ar">
                    الْفُرْقَانِ لِتَعْلِيمِ الْقُرْآن
                  </p>
                  <p className="text-sm text-white/80">
                    Live 1-on-1 Digital Pen Tablet Classroom
                  </p>
                </div>
              )}

              {/* Measured Contrast Scrim & Editorial Caption */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 sm:p-6">
                <p className="text-xs font-medium text-[#F5D68E]">
                  Digital Pen Tablet Method · Screen-Shared Uthmani Script
                </p>
                <p className="mt-1 text-sm sm:text-base font-medium text-white max-w-md">
                  Patient, judgment-free 1-on-1 Quran and Arabic guidance from home.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Quantitative Proof Strip in Deep Emerald + Gold */}
        <div className="mt-12 lg:mt-14 rounded-2xl bg-[var(--primary)] text-white border border-[#C28E2B]/40 p-6 sm:p-8 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8 shadow-elegant">
          {PROOF_METRICS.map((metric) => (
            <div key={metric.label} className="space-y-1">
              <div className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F5D68E] tabular-nums">
                {metric.value}
              </div>
              <div className="text-sm font-semibold text-white">
                {metric.label}
              </div>
              <div className="text-xs text-white/75">{metric.context}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
