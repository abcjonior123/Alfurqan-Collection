import { ChevronLeft, ChevronRight, Quote, Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { TESTIMONIALS } from '../data/academyData';

export interface CourseReviewItem {
  id: string;
  author: string;
  location: string;
  track: string;
  outcome: string;
  source: string;
  quote: string;
  keywords: string[];
}

const EXTENDED_REVIEWS: CourseReviewItem[] = [
  ...TESTIMONIALS.map((t) => ({
    id: t.id,
    author: t.author,
    location: t.source.split('·')[0]?.trim() || 'Verified Family',
    track: t.track,
    outcome: t.outcome,
    source: t.source,
    quote: t.quote,
    keywords: [t.track.toLowerCase(), t.outcome.toLowerCase()],
  })),
  {
    id: 'rev-quran-kids',
    author: 'Amina Farooq',
    location: 'Toronto, Canada',
    track: 'Noorani Qaida & Kids Quran Reading',
    outcome: 'Fluency in 5 Months',
    source: 'Toronto · Verified Parent Review',
    quote:
      'My 7-year-old son struggled with joining letters before joining Alfurqan Academy. Using the Digital Pen Tablet on screen, his teacher made every makhraj visual and joyful. He now reads Mushaf smoothly.',
    keywords: ['qaida', 'reading', 'kids', 'noorani'],
  },
  {
    id: 'rev-tajweed-adult',
    author: 'Dr. Imran Qureshi',
    location: 'London, UK',
    track: 'Rules of Tajweed & Fluency',
    outcome: 'Noticeable Recitation Mastery',
    source: 'London · Google 5-Star Review',
    quote:
      'As a busy physician, having flexible early-morning 1-on-1 slots in UK time changed everything. My Ustadh corrects subtle Idgham and Madd mistakes live with patience and clear notes after every class.',
    keywords: ['tajweed', 'recitation', 'adult', 'fluency'],
  },
  {
    id: 'rev-hifz-teen',
    author: 'Sister Nadia Al-Mansoor',
    location: 'Dallas, TX (USA)',
    track: 'Quran Memorization (Hifz)',
    outcome: '14 Juz Memorized with Revision',
    source: 'Texas · Verified Parent Review',
    quote:
      'The three-tier Sabaq, Sabqi, and Manzil structure ensures my daughter never forgets earlier Surahs. Monthly PDF progress reports keep our whole family motivated and accountable.',
    keywords: ['hifz', 'memorization', 'juz', 'revision'],
  },
  {
    id: 'rev-arabic-spoken',
    author: 'Yusuf & Sara Rahman',
    location: 'Melbourne, Australia',
    track: 'Arabic Grammar & Understand Quran',
    outcome: 'Understanding Salah & Khutbah',
    source: 'Melbourne · Verified Family Review',
    quote:
      'Learning Quranic root words in context made Arabic click immediately. Within four months we started recognizing verbs and pronouns directly during daily Salah and Surah Al-Kahf.',
    keywords: ['arabic', 'grammar', 'understand', 'quran', 'spoken'],
  },
  {
    id: 'rev-islamic-short',
    author: 'Zainab Patel',
    location: 'Singapore',
    track: '40 Hadith, Seerah & Daily Adab',
    outcome: 'Confident Islamic Identity',
    source: 'Singapore · Verified Parent Review',
    quote:
      'The short courses on Seerah, Wudu, and daily Duas gave our kids practical love for the Sunnah alongside their Quran reading. Every lesson ends with an encouraging reflection.',
    keywords: ['hadith', 'seerah', 'islamic', 'studies', 'salah', 'short'],
  },
];

interface CourseReviewsCarouselProps {
  courseTitle?: string;
}

export default function CourseReviewsCarousel({ courseTitle }: CourseReviewsCarouselProps) {
  const orderedReviews = useMemo(() => {
    const titleLower = (courseTitle || '').toLowerCase();
    if (!titleLower) return EXTENDED_REVIEWS;
    const matched = EXTENDED_REVIEWS.filter((r) =>
      r.keywords.some((kw) => titleLower.includes(kw) || r.track.toLowerCase().includes(kw))
    );
    const rest = EXTENDED_REVIEWS.filter((r) => !matched.includes(r));
    return [...matched, ...rest];
  }, [courseTitle]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [userStopped, setUserStopped] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
  }, [courseTitle]);

  useEffect(() => {
    if (userStopped || orderedReviews.length <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % orderedReviews.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [userStopped, orderedReviews.length]);

  const visiblePair = useMemo(() => {
    if (orderedReviews.length === 0) return [];
    const first = orderedReviews[activeIndex % orderedReviews.length];
    const second = orderedReviews[(activeIndex + 1) % orderedReviews.length];
    return orderedReviews.length > 1 ? [first, second] : [first];
  }, [orderedReviews, activeIndex]);

  const goPrev = () => {
    setUserStopped(true);
    setActiveIndex((prev) => (prev - 1 + orderedReviews.length) % orderedReviews.length);
  };

  const goNext = () => {
    setUserStopped(true);
    setActiveIndex((prev) => (prev + 1) % orderedReviews.length);
  };

  return (
    <section
      className="py-14 lg:py-18 bg-white border-b border-[var(--border)]"
      onPointerDown={() => setUserStopped(true)}
      onTouchStart={() => setUserStopped(true)}
      aria-label="Verified student and parent reviews"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[var(--border)]">
          <div>
            <p className="text-xs sm:text-sm font-semibold text-[#8C6218]">
              Verified Student &amp; Parent Experiences · 4.9 / 5 Average Rating
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
              {courseTitle
                ? `What Families Say About ${courseTitle}`
                : 'Trusted by Families Worldwide'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous review"
              className="w-9 h-9 rounded-full border border-[var(--border)] bg-[var(--background)] hover:border-[#C28E2B] hover:bg-white flex items-center justify-center text-[var(--primary)] cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next review"
              className="w-9 h-9 rounded-full border border-[var(--border)] bg-[var(--background)] hover:border-[#C28E2B] hover:bg-white flex items-center justify-center text-[var(--primary)] cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {visiblePair.map((review) => (
            <article
              key={`${review.id}-${activeIndex}`}
              className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 sm:p-7 flex flex-col justify-between transition-all duration-300"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold text-[var(--primary)]">
                    {review.track} · {review.outcome}
                  </span>
                  <Quote className="w-5 h-5 text-[#C28E2B]/60 shrink-0" aria-hidden="true" />
                </div>

                <blockquote className="mt-4 text-sm sm:text-base text-[var(--foreground)] leading-relaxed">
                  &ldquo;{review.quote}&rdquo;
                </blockquote>
              </div>

              <div className="mt-6 pt-4 border-t border-[var(--border)] flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[var(--foreground)]">{review.author}</p>
                  <p className="text-xs text-[var(--muted-foreground)]">{review.source}</p>
                </div>
                <div className="flex items-center text-[#C28E2B]" aria-label="5 out of 5 stars">
                  <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Slide Dots */}
        <div className="mt-6 flex items-center justify-center gap-2">
          {orderedReviews.map((rev, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={rev.id}
                type="button"
                aria-label={`Show review slide ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  active ? 'w-7 bg-[var(--primary)]' : 'w-2 bg-[var(--border)] hover:bg-[#C28E2B]'
                }`}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
